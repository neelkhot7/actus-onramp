import { readFile } from "fs/promises";
import { join } from "path";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const DOC_FILES: { id: string; title: string; file: string }[] = [
  { id: "index", title: "Documentation Home", file: "INDEX.md" },
  { id: "why-mapping-matters", title: "Why Mapping Matters", file: "why-mapping-matters.md" },
  { id: "00-GETTING_STARTED", title: "Getting Started", file: "00-GETTING_STARTED.md" },
  { id: "01-USAGE_GUIDE", title: "Usage Guide", file: "01-USAGE_GUIDE.md" },
  { id: "02-SYSTEM_DESIGN", title: "System Design", file: "02-SYSTEM_DESIGN.md" },
  { id: "03-API_REFERENCE", title: "API Reference", file: "03-API_REFERENCE.md" },
  { id: "04-DATA_FORMAT_GUIDE", title: "Data Format Guide", file: "04-DATA_FORMAT_GUIDE.md" },
  { id: "05-FAQ_TROUBLESHOOTING", title: "FAQ & Troubleshooting", file: "05-FAQ_TROUBLESHOOTING.md" },
  { id: "06-ACTUS_NATIVE_EXPORT", title: "ACTUS Native Export", file: "06-ACTUS_NATIVE_EXPORT.md" },
];

export type SearchHit = {
  docId: string;
  docTitle: string;
  heading: string;
  headingAnchor: string;
  snippet: string;
};

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");
}

/** Strip markdown syntax to plain-text for snippet display. */
function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")               // fenced code blocks
    .replace(/`[^`]*`/g, (m) => m.slice(1, -1))    // inline code — keep content
    .replace(/\*\*([^*]+)\*\*/g, "$1")             // bold
    .replace(/\*([^*]+)\*/g, "$1")                 // italic
    .replace(/!\[.*?\]\(.*?\)/g, "")               // images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")       // links → text
    .replace(/^#{1,6}\s+/gm, "")                   // headings prefix
    .replace(/^[-*+]\s+/gm, "")                    // list bullets
    .replace(/^\d+\.\s+/gm, "")                    // ordered list
    .replace(/^>\s+/gm, "")                        // blockquotes
    .replace(/\|.*\|/g, (m) =>                     // table rows → space-joined cells
      m.split("|").map((s) => s.trim()).filter(Boolean).join("  ")
    )
    .replace(/\s+/g, " ")
    .trim();
}

/** Build a ~200-char snippet centred on the first match of `query` in `text`. */
function buildSnippet(text: string, query: string): string {
  const lower = text.toLowerCase();
  const idx = lower.indexOf(query.toLowerCase());
  if (idx === -1) {
    return text.slice(0, 200) + (text.length > 200 ? "…" : "");
  }
  const start = Math.max(0, idx - 80);
  const end = Math.min(text.length, idx + query.length + 120);
  return (start > 0 ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "");
}

/**
 * Split markdown content into sections by heading.
 * Returns [{heading, anchor, body}] where body is the text under that heading.
 */
function splitIntoSections(markdown: string): { heading: string; anchor: string; body: string }[] {
  const lines = markdown.split("\n");
  const sections: { heading: string; anchor: string; body: string }[] = [];
  let currentHeading = "";
  let currentAnchor = "";
  let currentBody: string[] = [];

  for (const line of lines) {
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(line);
    if (headingMatch) {
      if (currentHeading || currentBody.length > 0) {
        sections.push({
          heading: currentHeading,
          anchor: currentAnchor,
          body: currentBody.join("\n"),
        });
      }
      currentHeading = headingMatch[2].trim();
      currentAnchor = slugify(currentHeading);
      currentBody = [];
    } else {
      currentBody.push(line);
    }
  }

  if (currentHeading || currentBody.length > 0) {
    sections.push({ heading: currentHeading, anchor: currentAnchor, body: currentBody.join("\n") });
  }

  return sections;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawQuery = searchParams.get("q") ?? "";
  const query = rawQuery.trim();

  if (!query || query.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const docsDir = join(process.cwd(), "docs");
  const hits: SearchHit[] = [];
  const queryLower = query.toLowerCase();
  const MAX_HITS = 30;

  for (const doc of DOC_FILES) {
    if (hits.length >= MAX_HITS) break;

    let rawContent: string;
    try {
      rawContent = await readFile(join(docsDir, doc.file), "utf-8");
    } catch {
      continue;
    }

    const sections = splitIntoSections(rawContent);

    for (const section of sections) {
      if (hits.length >= MAX_HITS) break;

      const headingLower = section.heading.toLowerCase();
      const bodyPlain = stripMarkdown(section.body);
      const bodyLower = bodyPlain.toLowerCase();

      const matchesHeading = headingLower.includes(queryLower);
      const matchesBody = bodyLower.includes(queryLower);

      if (!matchesHeading && !matchesBody) continue;

      // Prefer heading matches — put them first by inserting at front of this doc's results
      const snippet = matchesBody
        ? buildSnippet(bodyPlain, query)
        : section.heading;

      hits.push({
        docId: doc.id,
        docTitle: doc.title,
        heading: section.heading || doc.title,
        headingAnchor: section.anchor,
        snippet,
      });
    }
  }

  return NextResponse.json({ results: hits });
}
