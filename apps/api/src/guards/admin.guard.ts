import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable
} from '@nestjs/common'
import type { Request } from 'express'
import type { UserResponse } from '@meetflow/shared-types'

type AuthenticatedRequest = Request & { user?: UserResponse }

/**
 * AdminGuard — must be applied AFTER JwtAuthGuard.
 * Checks that the authenticated user has role=admin.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const user = request.user

    if (!user || user.role !== 'admin') {
      throw new ForbiddenException('admin access required')
    }

    return true
  }
}
