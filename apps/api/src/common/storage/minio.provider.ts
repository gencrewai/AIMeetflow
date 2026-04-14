import { Injectable, Logger } from '@nestjs/common'
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import type { StorageProvider } from './storage.provider'

/**
 * MinioProvider — local-development StorageProvider backed by MinIO.
 *
 * Uses @aws-sdk/client-s3 with `forcePathStyle: true` against the MinIO
 * endpoint from docker-compose. Env:
 *   MINIO_ENDPOINT       — e.g. http://localhost:9000
 *   MINIO_REGION         — defaults to us-east-1 (MinIO ignores it)
 *   MINIO_ACCESS_KEY     — root user
 *   MINIO_SECRET_KEY     — root password
 *   MINIO_BUCKET         — bucket name (must exist; created by infra script)
 */
@Injectable()
export class MinioProvider implements StorageProvider {
  private readonly logger = new Logger(MinioProvider.name)
  private readonly client: S3Client
  private readonly bucket: string

  constructor() {
    const endpoint = process.env.MINIO_ENDPOINT ?? 'http://localhost:9000'
    const region = process.env.MINIO_REGION ?? 'us-east-1'
    const accessKeyId = process.env.MINIO_ACCESS_KEY ?? 'minioadmin'
    const secretAccessKey = process.env.MINIO_SECRET_KEY ?? 'minioadmin'
    this.bucket = process.env.MINIO_BUCKET ?? 'meetflow-audio'

    this.client = new S3Client({
      endpoint,
      region,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: true,
      // MinIO does not support AWS SDK v3 automatic checksum calculation.
      // Disable it to prevent AggregateError on PutObject.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    })
    this.logger.log(`minio client ready endpoint=${endpoint} bucket=${this.bucket}`)
  }

  async getUploadUrl(key: string, contentType: string, ttl: number): Promise<string> {
    const cmd = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType
    })
    return getSignedUrl(this.client, cmd, { expiresIn: ttl })
  }

  async uploadBuffer(key: string, buffer: Buffer, contentType: string): Promise<void> {
    await this.client.send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      ContentLength: buffer.length
    }))
    this.logger.log(`uploadBuffer key=${key} bytes=${buffer.length}`)
  }

  async getDownloadUrl(key: string, ttl: number): Promise<string> {
    const cmd = new GetObjectCommand({ Bucket: this.bucket, Key: key })
    return getSignedUrl(this.client, cmd, { expiresIn: ttl })
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }))
  }
}
