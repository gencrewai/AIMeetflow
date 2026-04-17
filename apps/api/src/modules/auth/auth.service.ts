import { randomUUID } from 'node:crypto'
import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import { hash, verify } from '@node-rs/argon2'
import type {
  LoginRequest,
  SignupRequest,
  TokenResponse,
  UserResponse
} from '@meetflow/shared-types'
import { AuthRepository, type AuthUserRow } from './auth.repository'
import { RedisBlacklistService } from './redis-blacklist.service'

export interface LoginResult {
  tokens: TokenResponse
  refreshToken: string
  user: UserResponse
}

export interface RefreshResult {
  tokens: TokenResponse
  refreshToken: string
}

interface AccessTokenPayload {
  sub: string
  role: 'user' | 'admin'
  type: 'access'
}

interface RefreshTokenPayload {
  sub: string
  type: 'refresh'
  jti: string
}

/**
 * argon2id parameters — OWASP 2023 minimum recommendation.
 * Do not weaken without explicit user/security review.
 */
const ARGON2_OPTIONS = {
  // Algorithm.Argon2id = 2 — inlined because @node-rs/argon2 exports it as a
  // `const enum`, which TS forbids accessing under `isolatedModules`.
  algorithm: 2,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1
} as const

/**
 * Constant input used for timing-parity hashing when login fails because the
 * email is unknown. Prevents enumeration via response time differences.
 */
const TIMING_DECOY_PASSWORD = 'dummy-password-for-timing-parity'

/**
 * Auth service — orchestrates signup / login / refresh / logout.
 *
 * Security notes (per INTENT.md D003):
 *   - Access tokens: signed with JWT_SECRET, type='access', 15min default
 *   - Refresh tokens: signed with JWT_REFRESH_SECRET (separate secret), type='refresh', 7d
 *   - Type discriminator + secret separation prevents cross-token confusion
 *   - Redis blacklist for refresh rotation — stolen refresh tokens are
 *     invalidated on both refresh() and logout()
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)
  private readonly accessTtlSeconds: number
  private readonly refreshTtlSeconds: number
  private readonly refreshSecret: string

  constructor(
    private readonly repo: AuthRepository,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly blacklist: RedisBlacklistService
  ) {
    this.accessTtlSeconds = Number(
      this.config.get<string>('JWT_ACCESS_TTL_SECONDS') ?? 900
    )
    this.refreshTtlSeconds = Number(
      this.config.get<string>('JWT_REFRESH_TTL_SECONDS') ?? 60 * 60 * 24 * 7
    )
    const refreshSecret = this.config.get<string>('JWT_REFRESH_SECRET')
    if (!refreshSecret) {
      // Fail-fast at boot — never start auth with a missing refresh secret.
      throw new Error('JWT_REFRESH_SECRET is not set — refusing to start auth module')
    }
    this.refreshSecret = refreshSecret
  }

  async signup(input: SignupRequest): Promise<UserResponse> {
    const existing = await this.repo.findByEmail(input.email)
    if (existing) {
      // Uniform message — no enumeration leak via "email already exists".
      throw new ConflictException('account unavailable')
    }
    const passwordHash = await hash(input.password, ARGON2_OPTIONS)
    const row = await this.repo.create({
      email: input.email,
      passwordHash,
      name: input.name
    })
    this.logger.log(`signup success email=${this.maskEmail(input.email)}`)
    return AuthRepository.toUserResponse(row)
  }

  async login(input: LoginRequest): Promise<LoginResult> {
    const row = await this.repo.findByEmail(input.email)
    if (!row) {
      // Timing-parity: hash a decoy so unknown-email and bad-password paths
      // take comparable time. Catch any error so we still throw a uniform 401.
      await hash(TIMING_DECOY_PASSWORD, ARGON2_OPTIONS).catch(() => undefined)
      this.logger.warn(`login failed (no user) email=${this.maskEmail(input.email)}`)
      throw new UnauthorizedException('invalid credentials')
    }
    const ok = await verify(row.passwordHash, input.password, ARGON2_OPTIONS).catch(
      () => false
    )
    if (!ok) {
      this.logger.warn(`login failed (bad password) email=${this.maskEmail(input.email)}`)
      throw new UnauthorizedException('invalid credentials')
    }
    const pair = this.issueTokenPair(row)
    this.logger.log(`login success email=${this.maskEmail(input.email)}`)
    return {
      tokens: pair.access,
      refreshToken: pair.refresh,
      user: AuthRepository.toUserResponse(row)
    }
  }

  async refresh(refreshToken: string): Promise<RefreshResult> {
    if (!refreshToken) {
      throw new UnauthorizedException('missing refresh token')
    }
    let payload: RefreshTokenPayload
    try {
      payload = await this.jwt.verifyAsync<RefreshTokenPayload>(refreshToken, {
        secret: this.refreshSecret
      })
    } catch {
      throw new UnauthorizedException('invalid refresh token')
    }
    if (payload.type !== 'refresh') {
      // Defense against access-as-refresh confusion attacks.
      throw new UnauthorizedException('invalid token type')
    }
    if (payload.jti && await this.blacklist.isBlacklisted(payload.jti)) {
      throw new UnauthorizedException('token has been revoked')
    }
    const row = await this.repo.findById(payload.sub)
    if (!row) {
      throw new UnauthorizedException('user no longer exists')
    }
    const pair = this.issueTokenPair(row)
    // Blacklist the old refresh token's jti so it cannot be replayed.
    if (payload.jti) {
      await this.blacklist.blacklist(payload.jti, this.refreshTtlSeconds)
    }
    return {
      tokens: pair.access,
      refreshToken: pair.refresh
    }
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      const payload = await this.jwt.verifyAsync<RefreshTokenPayload>(refreshToken, {
        secret: this.refreshSecret
      })
      if (payload.jti) {
        await this.blacklist.blacklist(payload.jti, this.refreshTtlSeconds)
      }
    } catch {
      // Token already expired or invalid — nothing to blacklist.
    }
  }

  /**
   * Used by JwtStrategy.validate() — looks up the user behind an access token.
   * Returns the public-safe shape (no passwordHash).
   */
  async findUserForAccessToken(id: string): Promise<UserResponse | null> {
    const row = await this.repo.findById(id)
    return row ? AuthRepository.toUserResponse(row) : null
  }

  private issueTokenPair(row: AuthUserRow): {
    access: TokenResponse
    refresh: string
  } {
    const accessPayload: AccessTokenPayload = {
      sub: row.id,
      role: row.role,
      type: 'access'
    }
    const refreshPayload: RefreshTokenPayload = {
      sub: row.id,
      type: 'refresh',
      jti: randomUUID()
    }
    // Access uses the default secret from JwtModule.registerAsync (JWT_SECRET).
    const accessToken = this.jwt.sign(accessPayload, {
      expiresIn: `${this.accessTtlSeconds}s`
    })
    // Refresh overrides with the separate JWT_REFRESH_SECRET.
    const refreshToken = this.jwt.sign(refreshPayload, {
      secret: this.refreshSecret,
      expiresIn: `${this.refreshTtlSeconds}s`
    })
    return {
      access: {
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: this.accessTtlSeconds
      },
      refresh: refreshToken
    }
  }

  /** Defense in depth: never log full email addresses (PII) per 03-security. */
  private maskEmail(email: string): string {
    const [user, domain] = email.split('@')
    if (!domain || !user) return '***'
    const head = user.slice(0, 1)
    return `${head}***@${domain}`
  }
}
