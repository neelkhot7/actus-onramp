import { NextRequest, NextResponse } from "next/server";
import { createUpload, getUpload, getPortfolio } from "@/lib/persistence";
import { parseUploadedFile } from "@/lib/uploadParsers";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const files = formData.getAll("files").filter((entry): entry is File => entry instanceof File);
  const fallbackFile = formData.get("file");
  const portfolioId = formData.get("portfolioId");
  const uploadFiles = files.length > 0 ? files : fallbackFile instanceof File ? [fallbackFile] : [];

  if (uploadFiles.length === 0) {
    return NextResponse.json({ error: "A CSV, XLSX, or JSON file is required" }, { status: 400 });
  }

  if (portfolioId && typeof portfolioId === "string") {
    const portfolio = await getPortfolio(portfolioId);
    if (!portfolio) {
      return NextResponse.json({ error: "Portfolio not found" }, { status: 404 });
    }
  }

  try {
    const uploadResults = [] as Array<{
      uploadId: string;
      fileType: string;
      filename: string;
      columns: string[];
      sampleRows: Record<string, string>[];
      totalRows: number;
    }>;

    for (const file of uploadFiles) {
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

      uploadResults.push({
        uploadId,
        fileType: parsed.fileType,
        filename: file.name ?? `upload.${parsed.fileType}`,
        columns: parsed.columns,
        sampleRows: parsed.rows.slice(0, 5),
        totalRows: parsed.rows.length,
      });
    }

    const primaryUpload = uploadResults[0];

    return NextResponse.json({
      ...(uploadResults.length === 1 ? primaryUpload : {}),
      portfolioId: typeof portfolioId === "string" ? portfolioId : null,
      uploads: uploadResults,
      totalFiles: uploadResults.length,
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
