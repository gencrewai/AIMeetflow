import { Injectable, Logger } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import type {
  LoginRequest,
  SignupRequest,
  TokenResponse,
  UserResponse
} from '@meetflow/shared-types'
import { AuthRepository } from './auth.repository'

export interface LoginResult {
  tokens: TokenResponse
  refreshToken: string
  user: UserResponse
}

/**
 * Auth service — orchestrates signup / login / refresh / logout.
 *
 * S1: returns stubbed responses so the wave-2 skeleton compiles. The shape
 * of the return values mirrors the schemas in `@meetflow/shared-types` so the
 * web app can begin integrating against them before S2 lands real persistence.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)

  constructor(
    private readonly repo: AuthRepository,
    private readonly jwt: JwtService
  ) {
    // S1: keep DI wiring live so S2 only needs to add real calls.
    // The void reference satisfies noUnusedLocals without disabling the rule.
    void this.repo
  }

  async signup(input: SignupRequest): Promise<UserResponse> {
    // FIXME(S2): hash password (argon2id), persist via repo, send verification email
    this.logger.log(`signup stub for email=${this.maskEmail(input.email)}`)
    return this.stubUser(input.email, input.name)
  }

  async login(input: LoginRequest): Promise<LoginResult> {
    // FIXME(S2): verify credentials, issue real JWT, mint refresh token + persist hash
    this.logger.log(`login stub for email=${this.maskEmail(input.email)}`)
    const user = this.stubUser(input.email, 'stub user')
    const accessToken = this.tryStubSign(user.id)
    return {
      tokens: {
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: 15 * 60
      },
      refreshToken: 'stub-refresh-token',
      user
    }
  }

  async refresh(_refreshToken: string): Promise<TokenResponse> {
    // FIXME(S2): verify refresh token signature + rotation chain
    return {
      access_token: this.tryStubSign('stub-user-id'),
      token_type: 'Bearer',
      expires_in: 15 * 60
    }
  }

  async logout(_refreshToken: string): Promise<void> {
    // FIXME(S2): revoke refresh token in store
    return
  }

  private stubUser(email: string, name: string): UserResponse {
    const now = new Date().toISOString()
    return {
      id: '00000000-0000-0000-0000-000000000000',
      email,
      name,
      role: 'user',
      created_at: now
    }
  }

  private tryStubSign(subject: string): string {
    try {
      return this.jwt.sign({ sub: subject })
    } catch {
      // JwtModule may not have a secret in some test contexts — fall back to a literal stub.
      return 'stub-access-token'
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
