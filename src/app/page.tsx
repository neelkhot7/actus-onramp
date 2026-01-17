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
          <h1>ACTUS OnRamp</h1>
          <Link className="button" href="/upload">
            Start
          </Link>
        </div>
      </div>

      <div className="card stack">
        <div className="stepper">
          {steps.map((step) => (
            <div key={step.title} className="step-tile">
              <strong>{step.title}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
