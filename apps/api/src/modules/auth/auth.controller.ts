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

  // FIXME(S2): wire to AuthService + Prisma User repo (currently stubbed)
  @Post('signup')
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ZodValidationPipe(SignupRequestSchema))
  async signup(@Body() body: SignupRequest): Promise<SignupResponseBody> {
    const user = await this.auth.signup(body)
    return { user }
  }

  // FIXME(S2): wire to AuthService + Prisma User repo (currently stubbed)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(LoginRequestSchema))
  async login(
    @Body() body: LoginRequest,
    @Res({ passthrough: true }) res: Response
  ): Promise<LoginResponseBody> {
    const result = await this.auth.login(body)
    this.setRefreshCookie(res, result.refreshToken)
    return { tokens: result.tokens, user: result.user }
  }

  // FIXME(S2): wire to AuthService + Prisma User repo (currently stubbed)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ): Promise<RefreshResponseBody> {
    const cookies = (req as Request & { cookies?: Record<string, string> }).cookies ?? {}
    const refreshToken = cookies[REFRESH_COOKIE_NAME] ?? ''
    const tokens = await this.auth.refresh(refreshToken)
    // Cookie rotation will be implemented in S2
    this.setRefreshCookie(res, refreshToken || 'stub-refresh-token')
    return { tokens }
  }

  // FIXME(S2): wire to AuthService + Prisma User repo (currently stubbed)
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
