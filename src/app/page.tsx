import Link from "next/link";

const steps = [
  { title: "Upload", text: "Load CSVs and capture headers" },
  { title: "Contract Type", text: "Declare PAM vs previewed types" },
  { title: "Mapping", text: "Bind columns to ACTUS attributes" },
  { title: "Validation", text: "Check PAM completeness" },
  { title: "Export", text: "Produce ACTUS JSON" },
];

export default function Home() {
  return (
    <div className="stack">
      <div className="card stack">
        <div className="section-title">
          <div>
            <p className="muted">Reference-grade onboarding</p>
            <h1>ACTUS OnRamp</h1>
          </div>
          <Link className="button" href="/upload">
            Start with a CSV
          </Link>
        </div>
        <p className="muted">
          Built for teams adopting ACTUS. Upload real-world PAM contract data, map your columns to
          ACTUS attributes, validate correctness, and export JSON ready for the ACTUS Service. ANN and
          LAM are previewed only—no hidden analytics, no cashflow engines here.
        </p>
        <div className="pill-list">
          <span className="pill">Deterministic serverless APIs</span>
          <span className="pill">SQLite via Prisma</span>
          <span className="pill">Vercel-ready</span>
          <span className="pill">Transparent validation</span>
        </div>
      </div>

      <div className="card stack">
        <div className="section-title">
          <h3>Guided flow</h3>
          <span className="badge">PAM fully supported</span>
        </div>
        <div className="stepper">
          {steps.map((step) => (
            <div key={step.title} className="step-tile">
              <strong>{step.title}</strong>
              <p className="muted">{step.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
