import { Injectable } from '@nestjs/common'
import type { StorageProvider } from './storage.provider'

/**
 * S3Provider — production StorageProvider backed by AWS S3.
 *
 * S1: stub. S2 will implement using @aws-sdk/client-s3 with IRSA / IAM role
 * credentials in production deployments.
 */
@Injectable()
export class S3Provider implements StorageProvider {
  async getUploadUrl(_key: string, _contentType: string, _ttl: number): Promise<string> {
    throw new Error(
      'FIXME(S2): implement with @aws-sdk/client-s3 (production S3 presigned PUT URL)'
    )
  }

  async getDownloadUrl(_key: string, _ttl: number): Promise<string> {
    throw new Error(
      'FIXME(S2): implement with @aws-sdk/client-s3 (production S3 presigned GET URL)'
    )
  }

  async uploadBuffer(_key: string, _buffer: Buffer, _contentType: string): Promise<void> {
    throw new Error(
      'FIXME(S2): implement with @aws-sdk/client-s3 (production S3 PutObject)'
    )
  }

  async delete(_key: string): Promise<void> {
    throw new Error(
      'FIXME(S2): implement with @aws-sdk/client-s3 (production S3 DeleteObject)'
    )
  }
}
