import { NextRequest, NextResponse } from "next/server";
import { createMapping, getLatestMappingForUpload, getMappingById } from "@/lib/persistence";
import type { PamOptionalMappings } from "@/lib/actus/optionalAttributes";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { uploadId, contractType, attributeMappings, optionalMappings } = body ?? {};

    if (!uploadId || !contractType || !attributeMappings) {
      return NextResponse.json({ error: "uploadId, contractType, and attributeMappings are required" }, { status: 400 });
    }

    const mappingId = crypto.randomUUID();
    const mapping = await createMapping({
      id: mappingId,
      uploadId,
      contractType,
      attributeMappings,
      optionalMappings: (optionalMappings ?? {}) as PamOptionalMappings,
    });

    return NextResponse.json({
      mappingId: mapping.id,
      attributeMappings: mapping.attributeMappings,
      optionalMappings: mapping.optionalMappings,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";

    if (message.includes("Unknown arg `optionalMappings`")) {
      return NextResponse.json(
        { error: "Prisma Client is out of date. Run `npx prisma generate` and restart the dev server." },
        { status: 500 }
      );
    }

    if (
      message.toLowerCase().includes("optionalmappings") &&
      (message.toLowerCase().includes("column") || message.toLowerCase().includes("does not exist"))
    ) {
      return NextResponse.json(
        { error: "Database schema is out of date. Run `npx prisma migrate deploy` and retry." },
        { status: 500 }
      );
    }

    return NextResponse.json({ error: `Failed to save mapping: ${message}` }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const search = req.nextUrl.searchParams;
  const mappingId = search.get("mappingId");
  const uploadId = search.get("uploadId");

  if (!mappingId && !uploadId) {
    return NextResponse.json({ error: "Provide mappingId or uploadId" }, { status: 400 });
  }

  const mapping = mappingId
    ? await getMappingById(mappingId)
    : uploadId
      ? await getLatestMappingForUpload(uploadId)
      : null;

  if (!mapping) {
    return NextResponse.json({ error: "Mapping not found" }, { status: 404 });
  }

  return NextResponse.json({
    mappingId: mapping.id,
    attributeMappings: mapping.attributeMappings,
    optionalMappings: mapping.optionalMappings,
    contractType: mapping.contractType,
  });
}
