-- Denormalize currency and notionalPrincipal onto ActusContract
-- for efficient aggregation without per-query JSON extraction and regex cleanup.

ALTER TABLE "ActusContract"
  ADD COLUMN IF NOT EXISTS "currency"          TEXT,
  ADD COLUMN IF NOT EXISTS "notionalPrincipal" DOUBLE PRECISION;

-- Backfill from existing JSON payloads so historical rows are covered
UPDATE "ActusContract"
SET
  "currency" = UPPER(NULLIF(TRIM("payload"->>'currency'), '')),
  "notionalPrincipal" = CAST(
    NULLIF(
      regexp_replace(
        COALESCE("payload"->>'notionalPrincipal', ''),
        '[^0-9.\-]', '', 'g'
      ),
      ''
    ) AS DOUBLE PRECISION
  )
WHERE "currency" IS NULL;

-- Index for GROUP BY on currency in the portfolio dashboard aggregate
CREATE INDEX IF NOT EXISTS "ActusContract_currency_idx" ON "ActusContract"("currency");
