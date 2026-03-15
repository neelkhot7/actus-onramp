import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ALLOWED_DEMO_FILES = new Set([
  "actus_dataset_1200_rows.csv",
  "actus_dataset_8000_rows.csv",
  "actus_dataset_50_rows.csv",
]);

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ fileName: string }> }
) {
  const { fileName } = await params;
  const safeName = basename(fileName);

  if (!ALLOWED_DEMO_FILES.has(safeName)) {
    return NextResponse.json({ error: "Demo file not found" }, { status: 404 });
  }

  const filePath = join(process.cwd(), safeName);

  try {
    const content = await readFile(filePath);
    return new NextResponse(content, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `inline; filename=\"${safeName}\"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Demo file unavailable" }, { status: 404 });
  }
}
