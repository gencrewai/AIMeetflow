-- CreateEnum
CREATE TYPE "AudioStatus" AS ENUM ('pending', 'uploaded', 'verified', 'failed');

-- CreateTable
CREATE TABLE "audio_assets" (
    "id" UUID NOT NULL,
    "meeting_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "content_type" VARCHAR(64) NOT NULL,
    "size_bytes" BIGINT NOT NULL,
    "duration_ms" INTEGER,
    "status" "AudioStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "audio_assets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "audio_assets_storage_key_key" ON "audio_assets"("storage_key");

-- CreateIndex
CREATE INDEX "audio_assets_meeting_id_idx" ON "audio_assets"("meeting_id");

-- AddForeignKey
ALTER TABLE "audio_assets" ADD CONSTRAINT "audio_assets_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
