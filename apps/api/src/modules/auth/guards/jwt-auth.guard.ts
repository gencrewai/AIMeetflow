import { Injectable } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'

/**
 * Thin wrapper around passport's AuthGuard('jwt') so consumers depend on a
 * stable Nest provider rather than the string token. Apply with
 * `@UseGuards(JwtAuthGuard)` on protected controllers / routes.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
