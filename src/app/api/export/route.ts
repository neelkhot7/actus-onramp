import { NextRequest, NextResponse } from "next/server";

import { buildPamContract, mapRowToPamAttributes } from "@/lib/actus/pam";
import { validatePam } from "@/lib/validation";
import { createActusContract, getMappingById, getUpload } from "@/lib/persistence";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { uploadId, mappingId, contractType } = body ?? {};

  if (!uploadId || !mappingId) {
    return NextResponse.json({ error: "uploadId and mappingId are required" }, { status: 400 });
  }

  if (contractType && contractType !== "PAM") {
    return NextResponse.json({ error: "Only PAM export is supported" }, { status: 400 });
  }

  const upload = await getUpload(uploadId);
  const mapping = await getMappingById(mappingId);

  if (!upload || !mapping) {
    return NextResponse.json({ error: "Upload or mapping not found" }, { status: 404 });
  }

  const sampleRow = upload.sampleRows[0] ?? {};
  const mapped = mapRowToPamAttributes(sampleRow, mapping.attributeMappings);
  const issues = validatePam(mapped);

  if (issues.length > 0) {
    return NextResponse.json({ error: "Validation errors", validation: { ok: false, errors: issues } }, { status: 422 });
  }

  const payload = buildPamContract(mapped as Record<string, string>);
  const contractId = crypto.randomUUID();

  await createActusContract({
    id: contractId,
    uploadId,
    mappingId,
    contractType: "PAM",
    payload,
  });

  return NextResponse.json({ contractId, payload });
}
