"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SearchHit } from "@/app/api/docs/search/route";

export const dynamic = "force-dynamic";

type DocPage = {
  id: string;
  title: string;
  description: string;
};

const docPages: DocPage[] = [
  {
    id: "index",
    title: "📚 Documentation Home",
    description: "Start here - Navigation and overview of all documentation"
  },
  {
    id: "why-mapping-matters",
    title: "🧭 Why Mapping Matters",
    description: "Failure example showing why mapping and validation are non-negotiable"
  },
  {
    id: "00-GETTING_STARTED",
    title: "🚀 Getting Started",
    description: "Quick introduction and 5-minute quick start guide"
  },
  {
    id: "01-USAGE_GUIDE",
    title: "📖 Usage Guide",
    description: "Step-by-step instructions for the complete workflow"
  },
  {
    id: "02-SYSTEM_DESIGN",
    title: "🏗️ System Design",
    description: "Technical architecture and design documentation"
  },
  {
    id: "03-API_REFERENCE",
    title: "🔌 API Reference",
    description: "REST API endpoints and integration guide"
  },
  {
    id: "04-DATA_FORMAT_GUIDE",
    title: "📊 Data Format Guide",
    description: "Format specifications and ACTUS codes reference"
  },
  {
    id: "06-ACTUS_NATIVE_EXPORT",
    title: "🚢 ACTUS Native Export",
    description: "Production-ready export mode compatible with ACTUS Service"
  },
  {
    id: "05-FAQ_TROUBLESHOOTING",
    title: "❓ FAQ & Troubleshooting",
    description: "Common questions and solutions"
  },
];

export default function DocsPage() {
  const [selectedDoc, setSelectedDoc] = useState<string>("index");
  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [pendingAnchor, setPendingAnchor] = useState<string | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchHit[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setIsHydrated(true);
    try {
      const params = new URLSearchParams(window.location.search);
      const docFromUrl = params.get("doc") || "index";
      setSelectedDoc(docFromUrl);
    } catch {
      setSelectedDoc("index");
    }
  }, []);

  useEffect(() => {
    if (!isHydrated || !selectedDoc) {
      return;
    }
    loadDoc(selectedDoc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDoc, isHydrated]);

  useEffect(() => {
    if (!isHydrated || !selectedDoc) {
      return;
    }

    const navItem = document.getElementById(`doc-nav-${selectedDoc}`);
    navItem?.scrollIntoView({
      block: "nearest",
      behavior: "smooth"
    });
  }, [selectedDoc, isHydrated]);

  const scrollAnchorInPane = (anchorId: string, smooth = true): boolean => {
    const container = document.querySelector(".docs-content") as HTMLElement | null;
    const target = document.getElementById(anchorId);
    if (!container || !target) {
      return false;
    }

    const top = target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 12;
    container.scrollTo({
      top,
      behavior: smooth ? "smooth" : "auto",
    });
    return true;
  };

  useEffect(() => {
    if (!pendingAnchor || !content) {
      return;
    }

    const id = pendingAnchor;
    const rafId = window.requestAnimationFrame(() => {
      scrollAnchorInPane(id, false);
      setPendingAnchor(null);
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [pendingAnchor, content]);

  const handleContentClick = (e: React.MouseEvent<HTMLElement>) => {
    const anchor = (e.target as HTMLElement).closest("a");
    if (!anchor) return;

    const href = anchor.getAttribute("href");
    if (!href) return;

    // Same-page anchor: scroll inside the content pane instead of the window.
    if (href.startsWith("#")) {
      e.preventDefault();
      scrollAnchorInPane(href.slice(1));
      return;
    }

    // Internal docs link: load the doc in-pane without a full page navigation.
    if (href.startsWith("/docs?")) {
      e.preventDefault();
      try {
        const url = new URL(href, window.location.origin);
        const doc = url.searchParams.get("doc");
        const hash = url.hash.replace(/^#/, "");
        if (doc) {
          setPendingAnchor(hash || null);
          loadDoc(doc);
        }
      } catch {
        // If URL parsing fails, fall back to default behavior.
      }
    }
  };

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);

    if (!value.trim() || value.trim().length < 2) {
      setSearchResults([]);
      setSearchOpen(false);
      setSearchLoading(false);
      return;
    }

    setSearchLoading(true);
    setSearchOpen(true);
    searchDebounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/docs/search?q=${encodeURIComponent(value.trim())}`);
        const data = (await res.json()) as { results: SearchHit[] };
        setSearchResults(data.results ?? []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 280);
  }, []);

  const handleSearchResultClick = (hit: SearchHit) => {
    setSearchOpen(false);
    setSearchQuery("");
    setSearchResults([]);
    if (hit.headingAnchor) {
      setPendingAnchor(hit.headingAnchor);
    }
    loadDoc(hit.docId);
  };

  const highlightMatch = (text: string, query: string): string => {
    if (!query || !text) return text;
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return text.replace(
      new RegExp(`(${escaped})`, "gi"),
      '<mark style="background:rgba(99,102,241,0.2);color:inherit;border-radius:2px;padding:0 2px;">$1</mark>'
    );
  };

  const loadDoc = async (docId: string) => {
    setLoading(true);
    setError(null);
    setSelectedDoc(docId);

    try {
      const response = await fetch(`/api/docs/${docId}`);
      if (!response.ok) {
        setError(`Failed to load documentation: ${response.statusText}`);
        setContent("");
        return;
      }

      const html = await response.text();
      setContent(html);
    } catch (err) {
      setError(`Error loading documentation: ${err instanceof Error ? err.message : "Unknown error"}`);
      setContent("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="stack gap-md">
      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div
          className="docs-layout"
          style={{
            display: "flex",
            minHeight: "75vh",
            maxHeight: "calc(100vh - 220px)",
            overflow: "hidden",
            background: "var(--panel)"
          }}
        >
          <aside
            className="docs-sidebar"
            style={{
              width: "280px",
              background: "var(--bg-secondary)",
              borderRight: "1px solid var(--border)",
              overflowY: "hidden",
              flexShrink: 0,
              padding: "20px",
              gap: "12px",
              display: "flex",
              flexDirection: "column"
            }}
          >
            <h2
              style={{
                margin: "0 0 10px 0",
                fontSize: "16px",
                fontWeight: "700",
                color: "var(--ink)",
                borderBottom: "none",
                paddingBottom: 0
              }}
            >
              📚 OnRamp Docs
            </h2>

            {/* Search bar */}
            <div ref={searchRef} style={{ position: "relative" }}>
              <div style={{ position: "relative" }}>
                <span style={{
                  position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)",
                  color: "var(--muted)", fontSize: "14px", pointerEvents: "none"
                }}>🔍</span>
                <input
                  type="search"
                  placeholder="Search docs…"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onFocus={() => { if (searchResults.length > 0) setSearchOpen(true); }}
                  style={{
                    width: "100%",
                    padding: "8px 10px 8px 32px",
                    fontSize: "13px",
                    border: "1px solid var(--border)",
                    borderRadius: "8px",
                    background: "var(--bg)",
                    color: "var(--text)",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              {searchOpen && (
                <div style={{
                  position: "absolute",
                  top: "calc(100% + 4px)",
                  left: 0,
                  right: 0,
                  background: "var(--bg)",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
                  zIndex: 100,
                  maxHeight: "420px",
                  overflowY: "auto",
                }}>
                  {searchLoading && (
                    <div style={{ padding: "14px 16px", fontSize: "13px", color: "var(--muted)" }}>
                      Searching…
                    </div>
                  )}
                  {!searchLoading && searchResults.length === 0 && (
                    <div style={{ padding: "14px 16px", fontSize: "13px", color: "var(--muted)" }}>
                      No results for &ldquo;{searchQuery}&rdquo;
                    </div>
                  )}
                  {!searchLoading && searchResults.length > 0 && (
                    <>
                      <div style={{ padding: "8px 12px 4px", fontSize: "11px", color: "var(--muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        {searchResults.length} result{searchResults.length !== 1 ? "s" : ""}
                      </div>
                      {searchResults.map((hit, i) => (
                        <button
                          key={`${hit.docId}-${hit.headingAnchor}-${i}`}
                          onClick={() => handleSearchResultClick(hit)}
                          style={{
                            display: "block",
                            width: "100%",
                            padding: "10px 14px",
                            textAlign: "left",
                            background: "transparent",
                            border: "none",
                            borderTop: i > 0 ? "1px solid var(--border)" : "1px solid var(--border)",
                            cursor: "pointer",
                            transition: "background 0.15s",
                          }}
                          onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "var(--bg-hover)"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; }}
                        >
                          <div style={{ fontSize: "11px", color: "var(--accent)", fontWeight: 600, marginBottom: "2px" }}>
                            {hit.docTitle}
                          </div>
                          {hit.heading && (
                            <div
                              style={{ fontSize: "13px", fontWeight: 600, color: "var(--text)", marginBottom: "4px" }}
                              dangerouslySetInnerHTML={{ __html: highlightMatch(hit.heading, searchQuery) }}
                            />
                          )}
                          <div
                            style={{ fontSize: "12px", color: "var(--muted)", lineHeight: "1.5", whiteSpace: "pre-wrap", wordBreak: "break-word" }}
                            dangerouslySetInnerHTML={{ __html: highlightMatch(hit.snippet, searchQuery) }}
                          />
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>

            {docPages.map((doc) => (
              <button
                key={doc.id}
                id={`doc-nav-${doc.id}`}
                onClick={() => loadDoc(doc.id)}
                title={doc.description}
                style={{
                  padding: "12px",
                  background: selectedDoc === doc.id ? "var(--accent)" : "transparent",
                  color: selectedDoc === doc.id ? "white" : "var(--text-secondary)",
                  border: "none",
                  borderRadius: "8px",
                  cursor: "pointer",
                  fontSize: "14px",
                  fontWeight: selectedDoc === doc.id ? "600" : "400",
                  textAlign: "left",
                  transition: "all 0.2s"
                }}
                onMouseEnter={(e) => {
                  if (selectedDoc !== doc.id) {
                    (e.target as HTMLButtonElement).style.background = "var(--bg-hover)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (selectedDoc !== doc.id) {
                    (e.target as HTMLButtonElement).style.background = "transparent";
                  }
                }}
              >
                {doc.title}
              </button>
            ))}
          </aside>

          <section className="docs-content" style={{ flex: 1, minWidth: 0, overflowY: "auto" }} onClick={handleContentClick}>
            {loading && (
              <div style={{ padding: "40px", textAlign: "center" }}>
                <div style={{ fontSize: "16px", color: "var(--text-secondary)" }}>Loading documentation...</div>
              </div>
            )}

            {error && (
              <div style={{ padding: "40px" }}>
                <div style={{ background: "var(--error-bg)", color: "var(--error)", padding: "16px", borderRadius: "8px" }}>
                  {error}
                </div>
              </div>
            )}

            {!loading && !error && content && (
              <div
                className="docs-content-inner"
                style={{
                  padding: "40px 60px",
                  maxWidth: "900px",
                  margin: "0 auto"
                }}
                dangerouslySetInnerHTML={{ __html: content }}
              />
            )}

            {!loading && !error && !content && (
              <div style={{ padding: "40px", textAlign: "center", color: "var(--text-secondary)" }}>
                <div style={{ fontSize: "16px" }}>Select a documentation page to view</div>
              </div>
            )}
          </section>
        </div>
      </div>

      <style>{`
        .docs-layout {
          min-height: 0;
          overscroll-behavior: contain;
        }

        .docs-content-inner h1 {
          color: var(--text);
          font-size: 28px;
          margin-bottom: 24px;
          margin-top: 0;
        }

        .docs-content-inner h2 {
          color: var(--text);
          font-size: 22px;
          margin-top: 32px;
          margin-bottom: 16px;
          border-bottom: 2px solid var(--accent);
          padding-bottom: 8px;
        }

        .docs-content-inner h3 {
          color: var(--text);
          font-size: 18px;
          margin-top: 24px;
          margin-bottom: 12px;
        }

        .docs-content-inner p {
          color: var(--text-secondary);
          line-height: 1.6;
          margin-bottom: 12px;
        }

        .docs-content-inner ul,
        .docs-content-inner ol {
          color: var(--text-secondary);
          line-height: 1.8;
          margin-bottom: 16px;
          padding-left: 24px;
        }

        .docs-content-inner li {
          margin-bottom: 8px;
        }

        .docs-content-inner code {
          background: var(--bg-code);
          color: var(--text-code);
          padding: 2px 6px;
          border-radius: 4px;
          font-family: monospace;
          font-size: 14px;
        }

        .docs-content-inner pre {
          background: var(--bg-code);
          color: var(--text-code);
          padding: 16px;
          border-radius: 8px;
          overflow-x: auto;
          margin-bottom: 16px;
          line-height: 1.5;
        }

        .docs-content-inner pre code {
          background: none;
          padding: 0;
          color: inherit;
        }

        .docs-content-inner table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 20px;
          border: 1px solid var(--border);
          border-radius: 8px;
          overflow: hidden;
        }

        .docs-content-inner table th {
          background: var(--bg-secondary);
          color: var(--text);
          padding: 12px;
          text-align: left;
          font-weight: 600;
          border-bottom: 2px solid var(--border);
        }

        .docs-content-inner table td {
          color: var(--text-secondary);
          padding: 12px;
          border-bottom: 1px solid var(--border);
        }

        .docs-content-inner table tbody tr:hover {
          background: var(--bg-hover);
        }

        .docs-content-inner a {
          color: var(--accent);
          text-decoration: none;
          font-weight: 500;
          transition: color 0.2s;
        }

        .docs-content-inner a:hover {
          color: var(--accent-strong);
          text-decoration: underline;
        }

        .docs-content-inner blockquote {
          border-left: 4px solid var(--accent);
          padding-left: 16px;
          margin-left: 0;
          margin-bottom: 16px;
          color: var(--text-secondary);
          font-style: italic;
        }

        .docs-content-inner hr {
          border: none;
          border-top: 1px solid var(--border);
          margin: 32px 0;
        }

        @media (max-width: 768px) {
          .docs-layout {
            flex-direction: column;
            max-height: none;
            min-height: 0;
          }

          .docs-sidebar {
            width: 100% !important;
            max-height: none;
            overflow: hidden;
          }

          .docs-content {
            max-height: 75vh;
          }

          .docs-content-inner {
            padding: 20px 24px !important;
          }

          .docs-content-inner h1 {
            font-size: 24px;
          }

          .docs-content-inner h2 {
            font-size: 20px;
          }
        }
      `}</style>
    </div>
  );
}
