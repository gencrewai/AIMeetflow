-- CreateEnum
CREATE TYPE "speaker_status" AS ENUM ('auto', 'renamed', 'merged');

-- CreateTable
CREATE TABLE "speakers" (
    "id" UUID NOT NULL,
    "meeting_id" UUID NOT NULL,
    "label" VARCHAR(50) NOT NULL,
    "display_name" VARCHAR(100),
    "status" "speaker_status" NOT NULL DEFAULT 'auto',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "speakers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transcript_versions" (
    "id" UUID NOT NULL,
    "meeting_id" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "is_current" BOOLEAN NOT NULL DEFAULT true,
    "edited_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transcript_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transcript_segments" (
    "id" UUID NOT NULL,
    "version_id" UUID NOT NULL,
    "meeting_id" UUID NOT NULL,
    "speaker_id" UUID,
    "start_ms" INTEGER NOT NULL,
    "end_ms" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transcript_segments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "speakers_meeting_id_idx" ON "speakers"("meeting_id");

-- CreateIndex
CREATE INDEX "transcript_versions_meeting_id_idx" ON "transcript_versions"("meeting_id");

-- CreateIndex
CREATE INDEX "transcript_versions_meeting_id_is_current_idx" ON "transcript_versions"("meeting_id", "is_current");

-- CreateIndex
CREATE INDEX "transcript_segments_version_id_idx" ON "transcript_segments"("version_id");

-- CreateIndex
CREATE INDEX "transcript_segments_meeting_id_idx" ON "transcript_segments"("meeting_id");

-- CreateIndex
CREATE INDEX "transcript_segments_speaker_id_idx" ON "transcript_segments"("speaker_id");

-- CreateIndex
CREATE INDEX "transcript_versions_edited_by_idx" ON "transcript_versions"("edited_by");

-- AddForeignKey
ALTER TABLE "speakers" ADD CONSTRAINT "speakers_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcript_versions" ADD CONSTRAINT "transcript_versions_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcript_segments" ADD CONSTRAINT "transcript_segments_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "transcript_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcript_segments" ADD CONSTRAINT "transcript_segments_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcript_segments" ADD CONSTRAINT "transcript_segments_speaker_id_fkey" FOREIGN KEY ("speaker_id") REFERENCES "speakers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
