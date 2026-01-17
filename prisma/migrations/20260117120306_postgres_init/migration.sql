-- CreateTable
CREATE TABLE "Upload" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "columns" TEXT[],
    "sampleRows" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Upload_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MappingConfig" (
    "id" TEXT NOT NULL,
    "uploadId" TEXT NOT NULL,
    "contractType" TEXT NOT NULL,
    "attributeMappings" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MappingConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActusContract" (
    "id" TEXT NOT NULL,
    "uploadId" TEXT NOT NULL,
    "mappingId" TEXT NOT NULL,
    "contractType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActusContract_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "MappingConfig" ADD CONSTRAINT "MappingConfig_uploadId_fkey" FOREIGN KEY ("uploadId") REFERENCES "Upload"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActusContract" ADD CONSTRAINT "ActusContract_uploadId_fkey" FOREIGN KEY ("uploadId") REFERENCES "Upload"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActusContract" ADD CONSTRAINT "ActusContract_mappingId_fkey" FOREIGN KEY ("mappingId") REFERENCES "MappingConfig"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
