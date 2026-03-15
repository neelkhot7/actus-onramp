import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const EXPORT_DOWNLOAD_DIR = join(tmpdir(), "actus-onramp-exports");

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const safeToken = basename(token).replace(/[^a-zA-Z0-9-]/g, "");

  if (!safeToken) {
    return NextResponse.json({ error: "Invalid download token" }, { status: 400 });
  }

  const filePath = join(EXPORT_DOWNLOAD_DIR, `${safeToken}.json`);

  try {
    const content = await readFile(filePath, "utf8");
    return new NextResponse(content, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename=\"portfolio-export-${safeToken}.json\"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Download token expired or not found" }, { status: 404 });
  }
}
