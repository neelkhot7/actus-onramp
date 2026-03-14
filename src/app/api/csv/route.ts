import { NextRequest, NextResponse } from "next/server";
import { createUpload, getUpload, getPortfolio } from "@/lib/persistence";
import { parseUploadedFile } from "@/lib/uploadParsers";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file");
  const portfolioId = formData.get("portfolioId");

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "A CSV, XLSX, or JSON file is required" }, { status: 400 });
  }

  if (portfolioId && typeof portfolioId === "string") {
    const portfolio = await getPortfolio(portfolioId);
    if (!portfolio) {
      return NextResponse.json({ error: "Portfolio not found" }, { status: 404 });
    }
  }

  try {
    const parsed = await parseUploadedFile(file);
    const uploadId = crypto.randomUUID();

    await createUpload({
      id: uploadId,
      filename: file.name ?? `upload.${parsed.fileType}`,
      fileType: parsed.fileType,
      portfolioId: typeof portfolioId === "string" ? portfolioId : null,
      columns: parsed.columns,
      sampleRows: parsed.rows,
    });

    return NextResponse.json({
      uploadId,
      portfolioId: typeof portfolioId === "string" ? portfolioId : null,
      fileType: parsed.fileType,
      columns: parsed.columns,
      sampleRows: parsed.rows.slice(0, 5),
      totalRows: parsed.rows.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not parse uploaded file" },
      { status: 400 }
    );
  }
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
    portfolioId: upload.portfolioId,
    fileType: upload.fileType,
    filename: upload.filename,
    columns: upload.columns,
    sampleRows: upload.sampleRows.slice(0, 5),
    totalRows: upload.sampleRows.length,
  });
}
