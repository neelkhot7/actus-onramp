import { readFile } from "fs/promises";
import { join } from "path";
import { Marked } from "marked";
import { NextRequest, NextResponse } from "next/server";

function slugifyId(text: string): string {
  return text
    .replace(/<[^>]*>/g, "")         // strip any HTML tags
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")        // remove non-word chars
    .replace(/[\s_]+/g, "-")         // spaces/underscores → hyphens
    .replace(/-{2,}/g, "-")          // collapse consecutive hyphens
    .replace(/^-|-$/g, "");           // trim leading/trailing hyphens
}

function rewriteDocHref(href?: string | null): string | null | undefined {
  if (!href) {
    return href;
  }

  // Keep anchors and absolute URLs unchanged.
  if (
    href.startsWith("#") ||
    href.startsWith("http://") ||
    href.startsWith("https://") ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:")
  ) {
    return href;
  }

  const [pathPart, hashPart] = href.split("#");
  if (!pathPart || !pathPart.toLowerCase().endsWith(".md")) {
    return href;
  }

  const fileName = pathPart.split("/").pop();
  if (!fileName) {
    return href;
  }

  const docId = fileName.replace(/\.md$/i, "");
  const hashSuffix = hashPart ? `#${hashPart}` : "";
  return `/docs?doc=${encodeURIComponent(docId)}${hashSuffix}`;
}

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
      content = await readFile(filePath, "utf-8");
    } catch {
      // Try uppercase version
      filePath = join(docsDir, `${docId.toUpperCase()}.md`);
      try {
        content = await readFile(filePath, "utf-8");
      } catch {
        return NextResponse.json({ error: "Document not found" }, { status: 404 });
      }
    }

    // Build a per-request Marked instance (avoids global-state mutation across
    // concurrent requests) with correct marked v17 API.
    const instance = new Marked({ breaks: true, gfm: true });
    instance.use({
      renderer: {
        // Rewrite relative .md links → /docs?doc=...  and open external links in a new tab.
        link(token) {
          const href = rewriteDocHref(token.href) ?? "";
          const title = token.title ? ` title="${token.title}"` : "";
          const external =
            href.startsWith("http://") || href.startsWith("https://")
              ? ' target="_blank" rel="noopener noreferrer"'
              : "";
          const body = this.parser.parseInline(token.tokens ?? []);
          return `<a href="${href}"${title}${external}>${body}</a>`;
        },
        // Add id attributes to headings so same-page anchor links (#section) work.
        heading(token) {
          const id = slugifyId(token.text);
          const body = this.parser.parseInline(token.tokens ?? []);
          return `<h${token.depth} id="${id}">${body}</h${token.depth}>\n`;
        },
      },
    });

    // Convert markdown to HTML
    const html = await instance.parse(content);

    // Return HTML with proper headers for streaming
    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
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
