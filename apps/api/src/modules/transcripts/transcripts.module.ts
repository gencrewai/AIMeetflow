import { Module } from '@nestjs/common'
import { TranscriptsRepository } from './transcripts.repository'

/**
 * TranscriptsModule — groups transcript persistence components.
 *
 * Exports TranscriptsRepository so other modules (future TranscriptsController,
 * worker cross-package usage) can inject it without re-importing this module.
 *
 * PrismaService is available globally via PrismaModule (app.module.ts).
 */
@Module({
  providers: [TranscriptsRepository],
  exports: [TranscriptsRepository]
})
export class TranscriptsModule {}
