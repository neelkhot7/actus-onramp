import { NextRequest, NextResponse } from "next/server";
import { createMapping, getLatestMappingForUpload, getMappingById } from "@/lib/persistence";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { uploadId, contractType, attributeMappings } = body ?? {};

  if (!uploadId || !contractType || !attributeMappings) {
    return NextResponse.json({ error: "uploadId, contractType, and attributeMappings are required" }, { status: 400 });
  }

  const mappingId = crypto.randomUUID();
  const mapping = await createMapping({ id: mappingId, uploadId, contractType, attributeMappings });

  return NextResponse.json({ mappingId: mapping.id, attributeMappings: mapping.attributeMappings });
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

  return NextResponse.json({ mappingId: mapping.id, attributeMappings: mapping.attributeMappings, contractType: mapping.contractType });
}
