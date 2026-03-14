-- CreateTable
CREATE TABLE "Portfolio" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Portfolio_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Upload"
ADD COLUMN "fileType" TEXT NOT NULL DEFAULT 'csv',
ADD COLUMN "portfolioId" TEXT;

-- AddForeignKey
ALTER TABLE "Upload"
ADD CONSTRAINT "Upload_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "Portfolio"("id") ON DELETE SET NULL ON UPDATE CASCADE;
