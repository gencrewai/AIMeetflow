import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  PipeTransform
} from '@nestjs/common'
import type { ZodIssue, ZodSchema } from 'zod'

/**
 * Generic Zod-backed body validator.
 *
 * Used as a per-route pipe (not global) so that requests stay strictly typed
 * to the schemas exported from `@meetflow/shared-types`. We deliberately
 * surface only `error.issues` (no stack traces) to avoid leaking server
 * internals through API responses (per 02-code Hard Bans).
 *
 * Example:
 *   @UsePipes(new ZodValidationPipe(SignupRequestSchema))
 *   @Post('signup')
 *   async signup(@Body() body: SignupRequest) { ... }
 */
@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, Promise<T>> {
  constructor(private readonly schema: ZodSchema<T>) {}

  async transform(value: unknown, _metadata: ArgumentMetadata): Promise<T> {
    const result = await this.schema.safeParseAsync(value)
    if (!result.success) {
      // Strip stack traces — only return field-level issues to the client.
      throw new BadRequestException({
        message: 'Validation failed',
        issues: result.error.issues.map((issue: ZodIssue) => ({
          path: issue.path.join('.'),
          code: issue.code,
          message: issue.message
        }))
      })
    }
    return result.data
  }
}
