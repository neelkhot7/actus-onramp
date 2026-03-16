import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type ActusSimulationEvent = {
  type: string;
  time: string;
  payoff: number;
  currency: string;
  nominalValue: number;
  nominalRate: number;
  nominalAccrued: number;
};

type ActusSimulationStream = {
  contractID: string;
  status: string;
  message: string;
  events: ActusSimulationEvent[];
};

type ActusSimulationResult = {
  requested: boolean;
  endpoint: string;
  ok: boolean;
  reachable: boolean;
  succeeded: number;
  failed: number;
  results: ActusSimulationStream[];
  error?: string;
};

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const contracts = Array.isArray(body?.contracts) ? body.contracts : [];

  if (contracts.length === 0) {
    return NextResponse.json({ error: "contracts array is required" }, { status: 400 });
  }

  const result = await runActusNativeSimulation(contracts);
  // 502 only when Railway is unreachable; contract-level failures are reported in the body
  return NextResponse.json(result, { status: result.reachable ? 200 : 502 });
}

async function runActusNativeSimulation(
  contracts: Record<string, unknown>[]
): Promise<ActusSimulationResult> {
  const baseUrl =
    process.env.ACTUS_RF20_BASE_URL ??
    "https://actus-onramp-server-rf20-production.up.railway.app";
  const endpoint = `${baseUrl.replace(/\/$/, "")}/eventsBatch`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contracts,
        riskFactors: [],
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      return {
        requested: true,
        endpoint,
        reachable: true,
        ok: false,
        succeeded: 0,
        failed: contracts.length,
        results: [],
        error: `ACTUS simulation failed (${response.status}): ${errorBody.slice(0, 240)}`,
      };
    }

    const parsed = (await response.json()) as unknown;
    const results = Array.isArray(parsed)
      ? parsed.filter(isActusSimulationStream)
      : [];

    const succeeded = results.filter((entry) => entry.status === "Success").length;
    const failed = Math.max(results.length - succeeded, 0);

    return {
      requested: true,
      endpoint,
      reachable: true,
      ok: failed === 0,
      succeeded,
      failed,
      results,
      ...(results.length === 0
        ? { error: "ACTUS simulation response did not include result streams." }
        : {}),
    };
  } catch (error) {
    return {
      requested: true,
      endpoint,
      reachable: false,
      ok: false,
      succeeded: 0,
      failed: contracts.length,
      results: [],
      error: error instanceof Error ? error.message : "Unknown simulation error",
    };
  }
}

function isActusSimulationStream(value: unknown): value is ActusSimulationStream {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.contractID === "string" &&
    typeof candidate.status === "string" &&
    typeof candidate.message === "string" &&
    Array.isArray(candidate.events)
  );
}
