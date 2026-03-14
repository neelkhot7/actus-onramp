import { NextRequest, NextResponse } from "next/server";
import { parse } from "csv-parse/sync";
import { createUpload, getUpload } from "@/lib/persistence";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file");

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "CSV file is required" }, { status: 400 });
  }

  const text = await file.text();
  const records = parse(text, {
    columns: true,
    skip_empty_lines: true,
    relax_column_count: true,
  }) as Record<string, string>[];

  const columns = records[0] ? Object.keys(records[0]) : [];
  const sampleRows = records.slice(0, 5);
  const uploadId = crypto.randomUUID();

  await createUpload({ id: uploadId, filename: file.name ?? "upload.csv", columns, sampleRows: records });

  return NextResponse.json({ uploadId, columns, sampleRows });
}

export async function GET(req: NextRequest) {
  const uploadId = req.nextUrl.searchParams.get("uploadId");
  if (!uploadId) {
    return NextResponse.json({ error: "uploadId query param is required" }, { status: 400 });
  }

  const upload = await getUpload(uploadId);
  if (!upload) {
    return NextResponse.json({ error: "Upload not found" }, { status: 404 });
  }

  return NextResponse.json({
    uploadId: upload.id,
    columns: upload.columns,
    sampleRows: upload.sampleRows.slice(0, 5),
  });
}
