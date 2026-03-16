import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { parse as parseCsv } from "csv-parse/sync";

export const runtime = "nodejs";

const ALLOWED_DEMO_FILES = new Set([
  "actus_dataset_1200_rows.csv",
  "actus_dataset_8000_rows.csv",
  "actus_dataset_50_rows.csv",
]);

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ fileName: string }> }
) {
  const { fileName } = await params;
  const safeName = basename(fileName);

  if (!ALLOWED_DEMO_FILES.has(safeName)) {
    return NextResponse.json({ error: "Demo file not found" }, { status: 404 });
  }

  const filePath = join(process.cwd(), safeName);
  const view = req.nextUrl.searchParams.get("view");

  try {
    const content = await readFile(filePath, view === "preview" ? "utf-8" : undefined);

    if (view === "preview") {
      const records = parseCsv(content, {
        columns: true,
        skip_empty_lines: true,
        relax_column_count: true,
      }) as Record<string, unknown>[];

      const columns = records.length > 0 ? Object.keys(records[0]) : [];
      const sampleRows = records.slice(0, 15).map((record) =>
        Object.fromEntries(columns.map((column) => [column, String(record[column] ?? "")]))
      );

      return NextResponse.json({
        fileName: safeName,
        columns,
        sampleRows,
        totalRows: records.length,
      });
    }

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
