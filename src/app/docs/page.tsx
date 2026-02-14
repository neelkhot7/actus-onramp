"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

// Skip static generation for this page since it uses useSearchParams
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
    id: "why-mapping-matters",
    title: "🧭 Why Mapping Matters",
    description: "Failure example showing why mapping and validation are non-negotiable"
  },
  {
    id: "05-FAQ_TROUBLESHOOTING",
    title: "❓ FAQ & Troubleshooting",
    description: "Common questions and solutions"
  },
  {
    id: "06-ACTUS_NATIVE_EXPORT",
    title: "🚢 ACTUS Native Export",
    description: "Production-ready export mode compatible with ACTUS Service"
  }
];

export default function DocsPage() {
  const [selectedDoc, setSelectedDoc] = useState<string>("index");
  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  // Set initial doc from query params after hydration
  useEffect(() => {
    setIsHydrated(true);
    try {
      const params = new URLSearchParams(window.location.search);
      const docFromUrl = params.get("doc") || "index";
      setSelectedDoc(docFromUrl);
    } catch (err) {
      // Fallback if URLSearchParams fails
      setSelectedDoc("index");
    }
  }, []);

  // Auto-load documentation when selectedDoc changes
  useEffect(() => {
    if (isHydrated && selectedDoc) {
      loadDoc(selectedDoc);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDoc, isHydrated]);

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
    <div style={{ display: "flex", minHeight: "100vh", background: "var(--bg)" }}>
      {/* Sidebar Navigation */}
      <div
        style={{
          width: "280px",
          background: "var(--bg-secondary)",
          borderRight: "1px solid var(--border)",
          overflowY: "auto",
          padding: "20px",
          gap: "12px",
          display: "flex",
          flexDirection: "column"
        }}
      >
        <div style={{ marginBottom: "8px" }}>
          <h2 style={{ margin: "0 0 16px 0", fontSize: "16px", fontWeight: "600", color: "var(--text)" }}>
            📚 OnRamp Docs
          </h2>
        </div>

        {docPages.map((doc) => (
          <button
            key={doc.id}
            onClick={() => loadDoc(doc.id)}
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

        <hr style={{ margin: "12px 0", borderColor: "var(--border)" }} />

        <Link
          href="/"
          style={{
            padding: "12px",
            background: "transparent",
            color: "var(--text-secondary)",
            textDecoration: "none",
            borderRadius: "8px",
            fontSize: "14px",
            textAlign: "left",
            display: "block",
            transition: "all 0.2s"
          }}
        >
          ← Back to App
        </Link>
      </div>

      {/* Content Area */}
      <div style={{ flex: 1, overflowY: "auto" }}>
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
            style={{
              padding: "40px 60px",
              maxWidth: "900px"
            }}
            dangerouslySetInnerHTML={{ __html: content }}
          />
        )}

        {!loading && !error && !content && (
          <div style={{ padding: "40px", textAlign: "center", color: "var(--text-secondary)" }}>
            <div style={{ fontSize: "16px" }}>Select a documentation page to view</div>
          </div>
        )}
      </div>

      <style>{`
        /* Documentation Styles */
        div h1 {
          color: var(--text);
          font-size: 28px;
          margin-bottom: 24px;
          margin-top: 0;
        }

        div h2 {
          color: var(--text);
          font-size: 22px;
          margin-top: 32px;
          margin-bottom: 16px;
          border-bottom: 2px solid var(--accent);
          padding-bottom: 8px;
        }

        div h3 {
          color: var(--text);
          font-size: 18px;
          margin-top: 24px;
          margin-bottom: 12px;
        }

        div p {
          color: var(--text-secondary);
          line-height: 1.6;
          margin-bottom: 12px;
        }

        div ul,
        div ol {
          color: var(--text-secondary);
          line-height: 1.8;
          margin-bottom: 16px;
          padding-left: 24px;
        }

        div li {
          margin-bottom: 8px;
        }

        div code {
          background: var(--bg-code);
          color: var(--text-code);
          padding: 2px 6px;
          border-radius: 4px;
          font-family: monospace;
          font-size: 14px;
        }

        div pre {
          background: var(--bg-code);
          color: var(--text-code);
          padding: 16px;
          border-radius: 8px;
          overflow-x: auto;
          margin-bottom: 16px;
          line-height: 1.5;
        }

        div pre code {
          background: none;
          padding: 0;
          color: inherit;
        }

        div table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 20px;
          border: 1px solid var(--border);
          border-radius: 8px;
          overflow: hidden;
        }

        div table th {
          background: var(--bg-secondary);
          color: var(--text);
          padding: 12px;
          text-align: left;
          font-weight: 600;
          border-bottom: 2px solid var(--border);
        }

        div table td {
          color: var(--text-secondary);
          padding: 12px;
          border-bottom: 1px solid var(--border);
        }

        div table tbody tr:hover {
          background: var(--bg-hover);
        }

        div a {
          color: var(--accent);
          text-decoration: none;
          font-weight: 500;
          transition: color 0.2s;
        }

        div a:hover {
          color: var(--accent-strong);
          text-decoration: underline;
        }

        div blockquote {
          border-left: 4px solid var(--accent);
          padding-left: 16px;
          margin-left: 0;
          margin-bottom: 16px;
          color: var(--text-secondary);
          font-style: italic;
        }

        div hr {
          border: none;
          border-top: 1px solid var(--border);
          margin: 32px 0;
        }

        @media (max-width: 768px) {
          div {
            padding: 20px 24px !important;
          }

          div h1 {
            font-size: 24px;
          }

          div h2 {
            font-size: 20px;
          }
        }
      `}</style>
    </div>
  );
}
