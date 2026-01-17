import { readFileSync } from "fs";
import { join } from "path";
import { marked } from "marked";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest, { params }: { params: Promise<{ docId: string }> }) {
  try {
    const resolvedParams = await params;
    const docId = resolvedParams.docId;

    // Validate docId to prevent directory traversal
    if (!docId || docId.includes("..") || docId.includes("/")) {
      return NextResponse.json({ error: "Invalid document ID" }, { status: 400 });
    }

    // Read the markdown file from the docs directory
    const docsDir = join(process.cwd(), "docs");
    
    // Try lowercase first, then uppercase if not found
    let filePath = join(docsDir, `${docId}.md`);
    
    // Read the file
    let content: string;
    try {
      content = readFileSync(filePath, "utf-8");
    } catch {
      // Try uppercase version
      filePath = join(docsDir, `${docId.toUpperCase()}.md`);
      try {
        content = readFileSync(filePath, "utf-8");
      } catch {
        return NextResponse.json({ error: "Document not found" }, { status: 404 });
      }
    }

    // Configure marked options
    marked.setOptions({
      breaks: true,
      gfm: true,
    });

    // Convert markdown to HTML
    const html = await marked(content);

    // Return HTML with proper headers for streaming
    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Error serving documentation:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
