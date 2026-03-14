import { NextRequest, NextResponse } from "next/server";

import { createPortfolio, listPortfolios } from "@/lib/persistence";

export const runtime = "nodejs";

export async function GET() {
  const portfolios = await listPortfolios();

  return NextResponse.json({
    portfolios: portfolios.map((portfolio) => ({
      id: portfolio.id,
      name: portfolio.name,
      description: portfolio.description,
      createdAt: portfolio.createdAt,
    })),
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const name = String(body?.name ?? "").trim();
  const description = String(body?.description ?? "").trim();

  if (!name) {
    return NextResponse.json({ error: "Portfolio name is required" }, { status: 400 });
  }

  const portfolio = await createPortfolio({
    id: crypto.randomUUID(),
    name,
    description,
  });

  return NextResponse.json({
    id: portfolio.id,
    name: portfolio.name,
    description: portfolio.description,
    createdAt: portfolio.createdAt,
  });
}
