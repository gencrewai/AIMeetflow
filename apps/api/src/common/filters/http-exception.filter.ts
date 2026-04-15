import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger
} from '@nestjs/common'
import type { Response } from 'express'

/**
 * Global HTTP exception filter — normalizes every error response to
 * `{ code, message }`.
 *
 * - HttpException: honor its status, extract `code` from the response payload
 *   if present, otherwise derive a default code from the HTTP status.
 * - Anything else: log the original stack on the server and return a generic
 *   500 INTERNAL_ERROR body (per 03-security — never leak server paths or
 *   stack traces to clients).
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpExceptionFilter')

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>()

    if (exception instanceof HttpException) {
      const status = exception.getStatus()
      const payload = exception.getResponse()
      const body =
        typeof payload === 'string'
          ? { code: this.defaultCode(status), message: payload }
          : {
              code:
                (payload as { code?: unknown }).code !== undefined
                  ? String((payload as { code: unknown }).code)
                  : this.defaultCode(status),
              message:
                (payload as { message?: unknown }).message !== undefined
                  ? String((payload as { message: unknown }).message)
                  : exception.message
            }
      res.status(status).json(body)
      return
    }

    this.logger.error(
      'Unhandled exception',
      exception instanceof Error ? exception.stack : String(exception)
    )
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      code: 'INTERNAL_ERROR',
      message: 'internal server error'
    })
  }

  private defaultCode(status: number): string {
    if (status === 400) return 'BAD_REQUEST'
    if (status === 401) return 'UNAUTHORIZED'
    if (status === 403) return 'FORBIDDEN'
    if (status === 404) return 'NOT_FOUND'
    if (status === 409) return 'CONFLICT'
    if (status === 413) return 'PAYLOAD_TOO_LARGE'
    if (status === 422) return 'UNPROCESSABLE_ENTITY'
    if (status === 502) return 'BAD_GATEWAY'
    if (status === 503) return 'SERVICE_UNAVAILABLE'
    return 'ERROR'
  }
}
