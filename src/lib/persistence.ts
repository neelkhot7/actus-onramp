import { Prisma, PrismaClient, Upload, MappingConfig, ActusContract } from "@prisma/client";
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

export type MappingRecord = Omit<MappingConfig, "attributeMappings" | "optionalMappings"> & {
  attributeMappings: Record<string, string>;
  optionalMappings: PamOptionalMappings;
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
      sampleRows: params.sampleRows as Prisma.InputJsonValue,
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
  optionalMappings?: PamOptionalMappings;
}): Promise<MappingRecord> {
  const optionalMappings = params.optionalMappings ?? {};

  try {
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
  } catch (err) {
    const message = err instanceof Error ? err.message : "";

    // Compatibility fallback for stale generated Prisma clients that do not yet know optionalMappings.
    if (message.includes("Unknown arg `optionalMappings`")) {
      await ensureOptionalMappingsColumn();

      const created = await prisma.mappingConfig.create({
        data: {
          id: params.id,
          uploadId: params.uploadId,
          contractType: params.contractType,
          attributeMappings: params.attributeMappings as Prisma.InputJsonValue,
        },
      });

      await writeOptionalMappingsRaw(created.id, optionalMappings);

      return {
        ...(created as MappingRecord),
        optionalMappings,
      };
    }

    throw err;
  }
}

export async function getMappingById(mappingId: string): Promise<MappingRecord | null> {
  const row = await prisma.mappingConfig.findUnique({ where: { id: mappingId } });
  if (!row) {
    return null;
  }

  const rowOptional = (row as unknown as { optionalMappings?: PamOptionalMappings }).optionalMappings;
  const optionalMappings = rowOptional ?? (await readOptionalMappingsRaw(mappingId));

  return {
    ...(row as MappingRecord),
    optionalMappings,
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

  const rowOptional = (row as unknown as { optionalMappings?: PamOptionalMappings }).optionalMappings;
  const optionalMappings = rowOptional ?? (await readOptionalMappingsRaw(row.id));

  return {
    ...(row as MappingRecord),
    optionalMappings,
  };
}

async function ensureOptionalMappingsColumn(): Promise<void> {
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "MappingConfig" ADD COLUMN IF NOT EXISTS "optionalMappings" JSONB NOT NULL DEFAULT '{}'::jsonb;`
  );
}

async function writeOptionalMappingsRaw(mappingId: string, optionalMappings: PamOptionalMappings): Promise<void> {
  await ensureOptionalMappingsColumn();

  await prisma.$executeRaw`
    UPDATE "MappingConfig"
    SET "optionalMappings" = ${JSON.stringify(optionalMappings)}::jsonb
    WHERE "id" = ${mappingId}
  `;
}

async function readOptionalMappingsRaw(mappingId: string): Promise<PamOptionalMappings> {
  try {
    await ensureOptionalMappingsColumn();

    const rows = await prisma.$queryRaw<Array<{ optional_mappings: string }>>`
      SELECT COALESCE("optionalMappings", '{}'::jsonb)::text AS optional_mappings
      FROM "MappingConfig"
      WHERE "id" = ${mappingId}
      LIMIT 1
    `;

    if (!rows[0]?.optional_mappings) {
      return {};
    }

    return JSON.parse(rows[0].optional_mappings) as PamOptionalMappings;
  } catch {
    return {};
  }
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

export async function getContract(contractId: string): Promise<ActusContractRecord | null> {
  const row = await prisma.actusContract.findUnique({ where: { id: contractId } });
  return row as ActusContractRecord | null;
}
