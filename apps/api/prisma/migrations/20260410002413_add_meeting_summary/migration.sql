-- CreateTable
CREATE TABLE "meeting_summaries" (
    "id" UUID NOT NULL,
    "meeting_id" UUID NOT NULL,
    "transcript_version_id" UUID NOT NULL,
    "summary" TEXT NOT NULL,
    "decisions" TEXT[],
    "action_items" TEXT[],
    "is_outdated" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meeting_summaries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "meeting_summaries_meeting_id_idx" ON "meeting_summaries"("meeting_id");

-- CreateIndex
CREATE INDEX "meeting_summaries_transcript_version_id_idx" ON "meeting_summaries"("transcript_version_id");

-- AddForeignKey
ALTER TABLE "meeting_summaries" ADD CONSTRAINT "meeting_summaries_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_summaries" ADD CONSTRAINT "meeting_summaries_transcript_version_id_fkey" FOREIGN KEY ("transcript_version_id") REFERENCES "transcript_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
