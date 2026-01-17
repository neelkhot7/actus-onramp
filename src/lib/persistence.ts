import { Prisma, PrismaClient, Upload, MappingConfig, ActusContract } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export type UploadRecord = Omit<Upload, "columns" | "sampleRows"> & {
  columns: string[];
  sampleRows: Record<string, string>[];
};

export type MappingRecord = Omit<MappingConfig, "attributeMappings"> & {
  attributeMappings: Record<string, string>;
};

export type ActusContractRecord = Omit<ActusContract, "payload"> & {
  payload: Record<string, unknown>;
};

export async function createUpload(params: {
  id: string;
  filename: string;
  columns: string[];
  sampleRows: Record<string, string>[];
}): Promise<UploadRecord> {
  const created = await prisma.upload.create({
    data: {
      id: params.id,
      filename: params.filename,
      columns: params.columns,
      sampleRows: params.sampleRows as unknown as Prisma.JsonValue,
    },
  });
  return created as UploadRecord;
}

export async function getUpload(uploadId: string): Promise<UploadRecord | null> {
  const row = await prisma.upload.findUnique({ where: { id: uploadId } });
  return row as UploadRecord | null;
}

export async function createMapping(params: {
  id: string;
  uploadId: string;
  contractType: string;
  attributeMappings: Record<string, string>;
}): Promise<MappingRecord> {
  const created = await prisma.mappingConfig.create({
    data: {
      id: params.id,
      uploadId: params.uploadId,
      contractType: params.contractType,
      attributeMappings: params.attributeMappings as unknown as Prisma.JsonValue,
    },
  });
  return created as MappingRecord;
}

export async function getMappingById(mappingId: string): Promise<MappingRecord | null> {
  const row = await prisma.mappingConfig.findUnique({ where: { id: mappingId } });
  return row as MappingRecord | null;
}

export async function getLatestMappingForUpload(uploadId: string): Promise<MappingRecord | null> {
  const row = await prisma.mappingConfig.findFirst({
    where: { uploadId },
    orderBy: { createdAt: "desc" },
  });
  return row as MappingRecord | null;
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
      payload: params.payload as unknown as Prisma.JsonValue,
    },
  });
  return created as ActusContractRecord;
}

export async function getContract(contractId: string): Promise<ActusContractRecord | null> {
  const row = await prisma.actusContract.findUnique({ where: { id: contractId } });
  return row as ActusContractRecord | null;
}
