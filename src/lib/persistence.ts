import { Prisma, PrismaClient, Upload, MappingConfig, ActusContract, Portfolio } from "@prisma/client";
import type { PamOptionalMappings } from "@/lib/actus/optionalAttributes";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export type UploadRecord = Omit<Upload, "columns" | "sampleRows"> & {
  columns: string[];
  sampleRows: Record<string, string>[];
};

export type UploadSummaryRecord = Omit<Upload, "columns" | "sampleRows"> & {
  rowCount: number;
  latestMappingId: string | null;
  mappingsCount: number;
  contractsCount: number;
};

export type PortfolioWithUploadSummariesRecord = Portfolio & {
  uploads: UploadSummaryRecord[];
};

export type PortfolioRecord = Portfolio;

export type MappingRecord = Omit<MappingConfig, "attributeMappings" | "optionalMappings"> & {
  attributeMappings: Record<string, string>;
  optionalMappings: PamOptionalMappings;
};

export type ActusContractRecord = Omit<ActusContract, "payload"> & {
  payload: Record<string, unknown>;
};

export async function createPortfolio(params: {
  id: string;
  name: string;
  description?: string;
}): Promise<PortfolioRecord> {
  return prisma.portfolio.create({
    data: {
      id: params.id,
      name: params.name,
      description: params.description?.trim() || null,
    },
  });
}

export async function getPortfolio(portfolioId: string): Promise<PortfolioRecord | null> {
  return prisma.portfolio.findUnique({ where: { id: portfolioId } });
}

export async function getPortfolioWithUploads(portfolioId: string) {
  // Single query - fetch portfolio and all upload summaries together
  const portfolio = await prisma.portfolio.findUnique({
    where: { id: portfolioId },
    include: {
      uploads: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          filename: true,
          fileType: true,
          portfolioId: true,
          rowCount: true,
          createdAt: true,
          updatedAt: true,
          mappings: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { id: true },
          },
          _count: {
            select: {
              mappings: true,
              contracts: true,
            },
          },
        },
      },
    },
  });

  if (!portfolio) {
    return null;
  }

  const normalizedUploads: UploadSummaryRecord[] = portfolio.uploads.map((upload) => ({
    id: upload.id,
    filename: upload.filename,
    fileType: upload.fileType,
    portfolioId: upload.portfolioId,
    rowCount: upload.rowCount,
    createdAt: upload.createdAt,
    updatedAt: upload.updatedAt,
    latestMappingId: upload.mappings[0]?.id ?? null,
    mappingsCount: upload._count.mappings,
    contractsCount: upload._count.contracts,
  }));

  return {
    ...portfolio,
    uploads: normalizedUploads,
  } as PortfolioWithUploadSummariesRecord;
}

export async function listPortfolios(): Promise<PortfolioRecord[]> {
  return prisma.portfolio.findMany({
    orderBy: { createdAt: "desc" },
  });
}

export async function createUpload(params: {
  id: string;
  filename: string;
  fileType?: string;
  portfolioId?: string | null;
  columns: string[];
  sampleRows: Record<string, string>[];
}): Promise<UploadRecord> {
  const created = await prisma.upload.create({
    data: {
      id: params.id,
      filename: params.filename,
      fileType: params.fileType ?? "csv",
      portfolioId: params.portfolioId ?? null,
      columns: params.columns,
      sampleRows: params.sampleRows as Prisma.InputJsonValue,
      rowCount: params.sampleRows.length,
    },
  });
  return created as UploadRecord;
}

export async function getUpload(uploadId: string): Promise<UploadRecord | null> {
  const row = await prisma.upload.findUnique({ where: { id: uploadId } });
  return row as UploadRecord | null;
}

export async function getUploadsForPortfolio(portfolioId: string): Promise<UploadRecord[]> {
  const rows = await prisma.upload.findMany({
    where: { portfolioId },
    orderBy: { createdAt: "desc" },
  });
  return rows as UploadRecord[];
}

export async function createMapping(params: {
  id: string;
  uploadId: string;
  contractType: string;
  attributeMappings: Record<string, string>;
  optionalMappings?: PamOptionalMappings;
}): Promise<MappingRecord> {
  const optionalMappings = params.optionalMappings ?? {};

  const created = await prisma.mappingConfig.create({
    data: {
      id: params.id,
      uploadId: params.uploadId,
      contractType: params.contractType,
      attributeMappings: params.attributeMappings as Prisma.InputJsonValue,
      optionalMappings: optionalMappings as Prisma.InputJsonValue,
    },
  });

  return {
    ...(created as MappingRecord),
    optionalMappings: ((created as unknown as { optionalMappings?: PamOptionalMappings }).optionalMappings ?? {}),
  };
}

export async function getMappingById(mappingId: string): Promise<MappingRecord | null> {
  const row = await prisma.mappingConfig.findUnique({ where: { id: mappingId } });
  if (!row) {
    return null;
  }

  return {
    ...(row as MappingRecord),
    optionalMappings: ((row as unknown as { optionalMappings?: PamOptionalMappings }).optionalMappings ?? {}),
  };
}

export async function getLatestMappingForUpload(uploadId: string): Promise<MappingRecord | null> {
  const row = await prisma.mappingConfig.findFirst({
    where: { uploadId },
    orderBy: { createdAt: "desc" },
  });
  if (!row) {
    return null;
  }

  return {
    ...(row as MappingRecord),
    optionalMappings: ((row as unknown as { optionalMappings?: PamOptionalMappings }).optionalMappings ?? {}),
  };
}

export async function createActusContract(params: {
  id: string;
  uploadId: string;
  mappingId: string;
  contractType: string;
  payload: Record<string, unknown>;
}): Promise<ActusContractRecord> {
  const created = await prisma.actusContract.create({
    data: {
      id: params.id,
      uploadId: params.uploadId,
      mappingId: params.mappingId,
      contractType: params.contractType,
      payload: params.payload as Prisma.InputJsonValue,
    },
  });
  return created as ActusContractRecord;
}

export async function createActusContracts(params: Array<{
  id: string;
  uploadId: string;
  mappingId: string;
  contractType: string;
  payload: Record<string, unknown>;
  currency?: string | null;
  notionalPrincipal?: number | null;
}>): Promise<void> {
  if (params.length === 0) {
    return;
  }

  await prisma.actusContract.createMany({
    data: params.map((entry) => ({
      id: entry.id,
      uploadId: entry.uploadId,
      mappingId: entry.mappingId,
      contractType: entry.contractType,
      payload: entry.payload as Prisma.InputJsonValue,
      currency: entry.currency ?? null,
      notionalPrincipal: entry.notionalPrincipal ?? null,
    })),
  });
}

export async function getContract(contractId: string): Promise<ActusContractRecord | null> {
  const row = await prisma.actusContract.findUnique({ where: { id: contractId } });
  return row as ActusContractRecord | null;
}
