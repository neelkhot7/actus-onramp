import { NextRequest, NextResponse } from "next/server";

import { mapRowToPamAttributes } from "@/lib/actus/pam";
import { validatePam } from "@/lib/validation";
import { getMappingById, getUpload } from "@/lib/persistence";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { uploadId, mappingId, contractType } = body ?? {};

  if (!uploadId || !mappingId) {
    return NextResponse.json({ error: "uploadId and mappingId are required" }, { status: 400 });
  }

  if (contractType && contractType !== "PAM") {
    return NextResponse.json(
      { ok: false, errors: [{ field: "contractType", message: "Only PAM validation is implemented." }] },
      { status: 200 }
    );
  }

  const upload = await getUpload(uploadId);
  const mapping = await getMappingById(mappingId);

  if (!upload || !mapping) {
    return NextResponse.json({ error: "Upload or mapping not found" }, { status: 404 });
  }

  const sampleRow = upload.sampleRows[0];
  const mapped = mapRowToPamAttributes(sampleRow ?? {}, mapping.attributeMappings);
  const errors = validatePam(mapped);

  return NextResponse.json({ ok: errors.length === 0, errors, mappedAttributes: mapped });
}
