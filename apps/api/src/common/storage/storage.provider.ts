/**
 * StorageProvider — abstraction over object storage backends.
 *
 * Implementations:
 *   - MinioProvider — local docker MinIO instance (S3-compatible)
 *   - S3Provider    — AWS S3 (production)
 *
 * Selection happens in `storage.module.ts` based on STORAGE_DRIVER env var.
 */
export interface StorageProvider {
  /**
   * Mint a presigned PUT URL the client can use to upload an object directly
   * to the storage backend, bypassing the API. The TTL is in seconds.
   */
  getUploadUrl(key: string, contentType: string, ttl: number): Promise<string>

  /**
   * Mint a presigned GET URL for downloading an object. The TTL is in seconds.
   */
  getDownloadUrl(key: string, ttl: number): Promise<string>

  /**
   * Upload a buffer directly to storage (server-side proxy upload).
   * Used when the browser cannot PUT to the presigned URL due to CORS.
   */
  uploadBuffer(key: string, buffer: Buffer, contentType: string): Promise<void>

  /**
   * Delete an object by key. Idempotent — should not throw if the key is missing.
   */
  delete(key: string): Promise<void>
}

/**
 * Nest DI token for the active StorageProvider implementation.
 * Inject with `@Inject(STORAGE_PROVIDER)`.
 */
export const STORAGE_PROVIDER = Symbol('STORAGE_PROVIDER')
