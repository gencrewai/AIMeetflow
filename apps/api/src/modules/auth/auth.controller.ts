import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UsePipes
} from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import type { Request, Response } from 'express'
import {
  LoginRequestSchema,
  SignupRequestSchema,
  type LoginRequest,
  type SignupRequest,
  type TokenResponse,
  type UserResponse
} from '@meetflow/shared-types'
import { AuthService } from './auth.service'
import { ZodValidationPipe } from './dto/zod-validation.pipe'

const REFRESH_COOKIE_NAME = 'refreshToken'
const REFRESH_COOKIE_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000 // 14 days

interface SignupResponseBody {
  user: UserResponse
}

interface LoginResponseBody {
  tokens: TokenResponse
  user: UserResponse
}

interface RefreshResponseBody {
  tokens: TokenResponse
}

interface LogoutResponseBody {
  ok: true
}

/**
 * Auth controller — public endpoints (signup/login/refresh/logout).
 *
 * No JwtAuthGuard is applied here because these endpoints either issue tokens
 * or rotate the refresh cookie. All other resource controllers MUST apply
 * JwtAuthGuard once it lands in S2.
 */
@Controller('auth')
export class AuthController {
  private readonly isProduction = process.env.NODE_ENV === 'production'

  constructor(private readonly auth: AuthService) {}

  @Post('signup')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @UsePipes(new ZodValidationPipe(SignupRequestSchema))
  async signup(@Body() body: SignupRequest): Promise<SignupResponseBody> {
    const user = await this.auth.signup(body)
    return { user }
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @UsePipes(new ZodValidationPipe(LoginRequestSchema))
  async login(
    @Body() body: LoginRequest,
    @Res({ passthrough: true }) res: Response
  ): Promise<LoginResponseBody> {
    const result = await this.auth.login(body)
    this.setRefreshCookie(res, result.refreshToken)
    return { tokens: result.tokens, user: result.user }
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ): Promise<RefreshResponseBody> {
    const cookies = (req as Request & { cookies?: Record<string, string> }).cookies ?? {}
    const refreshToken = cookies[REFRESH_COOKIE_NAME] ?? ''
    const result = await this.auth.refresh(refreshToken)
    // Rotate the cookie with the freshly issued refresh token (not the old one).
    this.setRefreshCookie(res, result.refreshToken)
    return { tokens: result.tokens }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ): Promise<LogoutResponseBody> {
    const cookies = (req as Request & { cookies?: Record<string, string> }).cookies ?? {}
    const refreshToken = cookies[REFRESH_COOKIE_NAME] ?? ''
    await this.auth.logout(refreshToken)
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'lax',
      path: '/'
    })
    return { ok: true }
  }

  private setRefreshCookie(res: Response, token: string): void {
    res.cookie(REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: REFRESH_COOKIE_MAX_AGE_MS
    })
  }
}
