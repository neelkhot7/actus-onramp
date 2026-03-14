ALTER TABLE "MappingConfig"
ADD COLUMN "optionalMappings" JSONB NOT NULL DEFAULT '{}'::jsonb;
