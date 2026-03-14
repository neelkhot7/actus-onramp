-- Ensure Portfolio table exists (for environments created from older snapshots)
CREATE TABLE IF NOT EXISTS "Portfolio" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Portfolio_pkey" PRIMARY KEY ("id")
);

-- Upload table hardening
ALTER TABLE "Upload"
    ADD COLUMN IF NOT EXISTS "fileType" TEXT NOT NULL DEFAULT 'csv',
    ADD COLUMN IF NOT EXISTS "portfolioId" TEXT,
    ADD COLUMN IF NOT EXISTS "rowCount" INTEGER NOT NULL DEFAULT 0;

-- Backfill rowCount from stored JSON rows
UPDATE "Upload"
SET "rowCount" = COALESCE(jsonb_array_length("sampleRows"), 0)
WHERE "rowCount" = 0;

-- MappingConfig table hardening
ALTER TABLE "MappingConfig"
    ADD COLUMN IF NOT EXISTS "optionalMappings" JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Add missing relation from Upload to Portfolio when absent
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'Upload_portfolioId_fkey'
  ) THEN
    ALTER TABLE "Upload"
      ADD CONSTRAINT "Upload_portfolioId_fkey"
      FOREIGN KEY ("portfolioId") REFERENCES "Portfolio"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Indexes for common access paths
CREATE INDEX IF NOT EXISTS "Upload_portfolioId_idx" ON "Upload"("portfolioId");
CREATE INDEX IF NOT EXISTS "MappingConfig_uploadId_idx" ON "MappingConfig"("uploadId");
CREATE INDEX IF NOT EXISTS "ActusContract_uploadId_idx" ON "ActusContract"("uploadId");
CREATE INDEX IF NOT EXISTS "ActusContract_mappingId_idx" ON "ActusContract"("mappingId");
