import Link from "next/link";

const steps = [
  { step: 1, title: "Upload", text: "Load CSVs and capture headers" },
  { step: 2, title: "Contract Type", text: "Declare PAM vs previewed types" },
  { step: 3, title: "Mapping", text: "Bind columns to ACTUS attributes" },
  { step: 4, title: "Validation", text: "Check PAM completeness" },
  { step: 5, title: "Export", text: "Produce ACTUS JSON" },
];

export default function Home() {
  return (
    <div className="stack gap-lg">
      <div className="card stack">
        <div className="section-title">
          <div>
            <h1>ACTUS OnRamp</h1>
            <p className="text-sm">Guided onboarding for ACTUS contract data. Transform raw CSV files into validated ACTUS contracts with transparency and auditability.</p>
          </div>
          <div style={{ display: "flex", gap: "12px" }}>
            <Link className="button" href="/upload">
              Get Started
            </Link>
            <Link className="button secondary" href="/docs">
              📚 Documentation
            </Link>
          </div>
        </div>
      </div>

      <div className="card stack">
        <h2>5-Step Workflow</h2>
        <div className="stepper">
          {steps.map((step) => (
            <div key={step.step} className="step-tile">
              <div style={{ 
                display: "flex", 
                alignItems: "center", 
                justifyContent: "center",
                width: "32px",
                height: "32px",
                borderRadius: "50%",
                background: "linear-gradient(135deg, var(--accent), var(--accent-strong))",
                color: "white",
                fontWeight: "700",
                margin: "0 auto 8px"
              }}>
                {step.step}
              </div>
              <strong>{step.title}</strong>
              <p style={{ fontSize: "12px", color: "var(--muted)", margin: "4px 0 0 0" }}>{step.text}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="card stack gap-md">
        <h3>About This System</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
          <div>
            <h4 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "6px" }}>🎯 Guided Mapping</h4>
            <p className="text-sm">Map your CSV columns directly to ACTUS attributes with smart suggestions.</p>
          </div>
          <div>
            <h4 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "6px" }}>✓ Validation</h4>
            <p className="text-sm">Automatic validation for PAM required fields with clear error messages.</p>
          </div>
          <div>
            <h4 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "6px" }}>📤 ACTUS Export</h4>
            <p className="text-sm">Generate ACTUS-compliant JSON ready for the ACTUS Service.</p>
          </div>
          <div>
            <h4 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "6px" }}>💾 Persistence</h4>
            <p className="text-sm">Resume uploads, mappings, and exports—no data loss between sessions.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
