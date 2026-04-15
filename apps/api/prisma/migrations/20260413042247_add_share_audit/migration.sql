/*
  Warnings:

  - You are about to drop the column `keywords` on the `meeting_summaries` table. All the data in the column will be lost.
  - You are about to drop the column `search_vector` on the `meeting_summaries` table. All the data in the column will be lost.
  - You are about to drop the column `search_vector` on the `meetings` table. All the data in the column will be lost.
  - You are about to drop the column `search_vector` on the `transcript_segments` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "SharePermission" AS ENUM ('view', 'comment');

-- DropIndex
-- IF EXISTS: the next migration (20260413120000_add_fts_indexes) re-creates these indexes.
-- On a fresh DB they don't exist yet, so the drops must be tolerant.
DROP INDEX IF EXISTS "idx_meeting_summaries_search";

-- DropIndex
DROP INDEX IF EXISTS "idx_meetings_search";

-- DropIndex
DROP INDEX IF EXISTS "idx_transcript_segments_search";

-- AlterTable
-- IF EXISTS: same reasoning — search_vector/keywords are re-added later.
ALTER TABLE "meeting_summaries" DROP COLUMN IF EXISTS "keywords",
DROP COLUMN IF EXISTS "search_vector";

-- AlterTable
ALTER TABLE "meetings" DROP COLUMN IF EXISTS "search_vector";

-- AlterTable
ALTER TABLE "transcript_segments" DROP COLUMN IF EXISTS "search_vector";

-- CreateTable
CREATE TABLE "share_links" (
    "id" UUID NOT NULL,
    "meeting_id" UUID NOT NULL,
    "token" VARCHAR(64) NOT NULL,
    "permission" "SharePermission" NOT NULL DEFAULT 'view',
    "expires_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "share_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "action" VARCHAR(100) NOT NULL,
    "resource" VARCHAR(100) NOT NULL,
    "resource_id" UUID,
    "metadata" JSONB,
    "ip_address" VARCHAR(45),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "share_links_token_key" ON "share_links"("token");

-- CreateIndex
CREATE INDEX "share_links_meeting_id_idx" ON "share_links"("meeting_id");

-- CreateIndex
CREATE INDEX "share_links_token_idx" ON "share_links"("token");

-- CreateIndex
CREATE INDEX "share_links_created_by_idx" ON "share_links"("created_by");

-- CreateIndex
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- AddForeignKey
ALTER TABLE "share_links" ADD CONSTRAINT "share_links_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "share_links" ADD CONSTRAINT "share_links_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
