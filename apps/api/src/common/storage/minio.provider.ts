import { Injectable } from '@nestjs/common'
import type { StorageProvider } from './storage.provider'

/**
 * MinioProvider — local-development StorageProvider backed by MinIO.
 *
 * S1: stub. S2 will implement using @aws-sdk/client-s3 + @aws-sdk/s3-request-presigner
 * pointed at the MINIO_ENDPOINT in docker-compose. We deliberately do NOT add
 * @aws-sdk/client-s3 to package.json yet — that arrives with the S2 storage wave.
 */
@Injectable()
export class MinioProvider implements StorageProvider {
  async getUploadUrl(_key: string, _contentType: string, _ttl: number): Promise<string> {
    throw new Error(
      'FIXME(S2): implement with @aws-sdk/client-s3 + MinIO endpoint (presigned PUT URL)'
    )
  }

  async getDownloadUrl(_key: string, _ttl: number): Promise<string> {
    throw new Error(
      'FIXME(S2): implement with @aws-sdk/client-s3 + MinIO endpoint (presigned GET URL)'
    )
  }

  async delete(_key: string): Promise<void> {
    throw new Error(
      'FIXME(S2): implement with @aws-sdk/client-s3 + MinIO endpoint (DeleteObject)'
    )
  }
}
