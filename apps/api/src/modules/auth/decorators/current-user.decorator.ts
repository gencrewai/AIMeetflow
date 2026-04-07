import { createParamDecorator, type ExecutionContext } from '@nestjs/common'
import type { Request } from 'express'
import type { UserResponse } from '@meetflow/shared-types'

type AuthenticatedRequest = Request & { user?: UserResponse }

/**
 * Param decorator that pulls the authenticated user (or a single field) off
 * the request, where JwtStrategy.validate() placed it.
 *
 * Usage:
 *   create(@CurrentUser('id') ownerId: string) { ... }
 *   list(@CurrentUser() user: UserResponse) { ... }
 */
export const CurrentUser = createParamDecorator(
  (data: keyof UserResponse | undefined, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>()
    const user = req.user
    if (!user) return undefined
    return data ? user[data] : user
  }
)
