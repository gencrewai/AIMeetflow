import { Module, Logger } from '@nestjs/common'
import { STORAGE_PROVIDER, type StorageProvider } from './storage.provider'
import { MinioProvider } from './minio.provider'
import { S3Provider } from './s3.provider'

const logger = new Logger('StorageModule')

@Module({
  providers: [
    {
      provide: STORAGE_PROVIDER,
      useFactory: (): StorageProvider => {
        const driver = (process.env.STORAGE_DRIVER ?? 'minio').toLowerCase()
        switch (driver) {
          case 's3':
            logger.log('storage driver = s3 (production)')
            return new S3Provider()
          case 'minio':
            logger.log('storage driver = minio (local)')
            return new MinioProvider()
          default:
            // Fail-fast: unknown driver is a config bug, not a runtime fallback.
            throw new Error(
              `Unknown STORAGE_DRIVER: "${driver}" (expected "minio" or "s3")`
            )
        }
      }
    }
  ],
  exports: [STORAGE_PROVIDER]
})
export class StorageModule {}
