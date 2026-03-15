"use client";

import { useMemo } from "react";

type WorkflowStage = "upload" | "mapping" | "validation" | "json" | "simulation";

type WorkflowProgressProps = {
  activeStage: WorkflowStage;
  busy: boolean;
  percent: number;
  message?: string;
};

const stageLabelMap: Record<WorkflowStage, string> = {
  upload: "Uploading & preparing preview",
  mapping: "Saving mapping",
  validation: "Running validation",
  json: "Generating JSON",
  simulation: "Running simulation",
};

export default function WorkflowProgress({
  activeStage,
  busy,
  percent,
  message,
}: WorkflowProgressProps) {
  const title = useMemo(() => stageLabelMap[activeStage] ?? "Processing", [activeStage]);
  const safePercent = Math.max(0, Math.min(100, Math.round(percent)));

  if (!busy) {
    return null;
  }

  return (
    <div className="progress-popup-backdrop" aria-live="polite" role="status" aria-label="Progress popup">
      <div className="progress-popup card stack gap-sm">
        <div className="workflow-progress-header">
          <strong>{title}</strong>
          <span className="text-sm">{safePercent}%</span>
        </div>
        <div
          className="workflow-progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={safePercent}
        >
          <div className="workflow-progress-fill" style={{ width: `${safePercent}%` }} />
        </div>
        <p className="text-sm" style={{ marginBottom: 0 }}>
          {message ?? "Please wait while this step completes."}
        </p>
      </div>
    </div>
  );
}
