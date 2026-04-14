-- AlterTable
ALTER TABLE "meeting_summaries" ADD COLUMN     "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[];
