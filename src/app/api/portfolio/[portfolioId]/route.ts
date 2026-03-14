import { NextRequest, NextResponse } from "next/server";

import { getPortfolioWithUploads, prisma } from "@/lib/persistence";
import { buildPortfolioIdentifier } from "@/lib/portfolio";

export const runtime = "nodejs";

type CurrencyBucket = {
  count: number;
  principal: number;
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ portfolioId: string }> }
) {
  const { portfolioId } = await context.params;

  // Run portfolio+uploads fetch and currency aggregate in parallel (saves one sequential RTT)
  const [portfolio, exportedCurrencyRows] = await Promise.all([
    getPortfolioWithUploads(portfolioId),
    prisma.$queryRawUnsafe<Array<{
      currency: string;
      contract_count: number;
      principal_total: string | null;
    }>>(
      `SELECT
         UPPER(ac."currency") AS currency,
         COUNT(*)::int AS contract_count,
         SUM(ac."notionalPrincipal")::text AS principal_total
       FROM "ActusContract" ac
       INNER JOIN "Upload" u ON u."id" = ac."uploadId"
       WHERE u."portfolioId" = $1
         AND ac."currency" IS NOT NULL
         AND ac."currency" <> ''
       GROUP BY UPPER(ac."currency")`,
      portfolioId
    ),
  ]);

  if (!portfolio) {
    return NextResponse.json({ error: "Portfolio not found" }, { status: 404 });
  }

  const currencyMix = new Map<string, CurrencyBucket>();
  let totalContracts = 0;
  let totalPrincipal = 0;

  portfolio.uploads.forEach((upload: (typeof portfolio.uploads)[number]) => {
    totalContracts += upload.rowCount;
  });

  exportedCurrencyRows.forEach((row) => {
    const currency = (row.currency ?? "").trim().toUpperCase();
    const principal = Number(row.principal_total ?? "0");

    if (!currency) {
      return;
    }

    currencyMix.set(currency, {
      count: row.contract_count,
      principal: Number.isFinite(principal) ? principal : 0,
    });

    if (Number.isFinite(principal)) {
      totalPrincipal += principal;
    }
  });

  const currencyMixSummary = Array.from(currencyMix.entries())
    .map(([currency, bucket]) => ({
      currency,
      contractCount: bucket.count,
      principal: roundMoney(bucket.principal),
      share: totalContracts > 0 ? Math.round((bucket.count / totalContracts) * 100) : 0,
    }))
    .sort((left, right) => right.contractCount - left.contractCount);

  return NextResponse.json({
    id: portfolio.id,
    portfolioIdentifier: buildPortfolioIdentifier(portfolio.name, portfolio.id),
    name: portfolio.name,
    description: portfolio.description,
    createdAt: portfolio.createdAt,
    totalUploads: portfolio.uploads.length,
    totalContracts,
    totalPrincipal: roundMoney(totalPrincipal),
    currencyMix: currencyMixSummary,
    uploads: portfolio.uploads.map((upload: (typeof portfolio.uploads)[number]) => ({
      id: upload.id,
      filename: upload.filename,
      fileType: upload.fileType,
      rowCount: upload.rowCount,
      createdAt: upload.createdAt,
      hasMapping: upload.mappingsCount > 0,
      latestMappingId: upload.latestMappingId,
      contractCount: upload.contractsCount,
    })),
  });
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
