import { Injectable, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy, type StrategyOptions } from 'passport-jwt'
import type { UserResponse } from '@meetflow/shared-types'
import { AuthService } from '../auth.service'

interface AccessJwtPayload {
  sub: string
  role: 'user' | 'admin'
  type: 'access' | 'refresh'
  iat?: number
  exp?: number
}

/**
 * JWT strategy for access tokens.
 *
 * CRITICAL: uses JWT_SECRET (NOT JWT_REFRESH_SECRET). Refresh tokens are signed
 * with a different secret and validated only inside AuthService.refresh().
 *
 * The validate() method also checks payload.type === 'access' so a stolen
 * refresh token cannot be presented as a Bearer access token.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly auth: AuthService
  ) {
    const secret = config.get<string>('JWT_SECRET')
    if (!secret) {
      throw new Error('JWT_SECRET is not set — refusing to start JWT strategy')
    }
    const options: StrategyOptions = {
      // Accept Bearer header OR ?access_token= query (the latter is only used
      // by the SSE endpoint since native EventSource cannot attach headers).
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        ExtractJwt.fromUrlQueryParameter('access_token')
      ]),
      ignoreExpiration: false,
      secretOrKey: secret
    }
    super(options)
  }

  async validate(payload: AccessJwtPayload): Promise<UserResponse> {
    if (payload.type !== 'access') {
      throw new UnauthorizedException('invalid token type')
    }
    const user = await this.auth.findUserForAccessToken(payload.sub)
    if (!user) {
      throw new UnauthorizedException('user not found')
    }
    return user
  }
}
