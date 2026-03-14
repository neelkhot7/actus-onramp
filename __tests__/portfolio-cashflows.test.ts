import { buildPortfolioCashflowSummary } from "@/lib/portfolioCashflows";

describe("buildPortfolioCashflowSummary", () => {
  test("aggregates annual PAM interest and principal by year", () => {
    const summary = buildPortfolioCashflowSummary([
      {
        contractIdentifier: "PAM_RPA_1",
        contractType: "PAM",
        currency: "USD",
        initialExchangeDate: "2025-01-01",
        maturityDate: "2028-01-01",
        notionalPrincipal: 2250000,
        nominalInterestRate: 0.0644444444,
        cycleOfInterestPayment: "P1Y",
      },
    ]);

    expect(summary).toEqual([
      {
        year: 2026,
        currency: "USD",
        interest: 145000,
        principal: 0,
        total: 145000,
        contractCount: 1,
      },
      {
        year: 2027,
        currency: "USD",
        interest: 145000,
        principal: 0,
        total: 145000,
        contractCount: 1,
      },
      {
        year: 2028,
        currency: "USD",
        interest: 145000,
        principal: 2250000,
        total: 2395000,
        contractCount: 1,
      },
    ]);
  });

  test("groups mixed-currency contracts separately", () => {
    const summary = buildPortfolioCashflowSummary([
      {
        contractIdentifier: "USD_1",
        contractType: "PAM",
        currency: "USD",
        initialExchangeDate: "2025-01-01",
        maturityDate: "2026-01-01",
        notionalPrincipal: "1000",
        nominalInterestRate: "0.1",
        cycleOfInterestPayment: "P1Y",
      },
      {
        contractIdentifier: "EUR_1",
        contractType: "PAM",
        currency: "EUR",
        initialExchangeDate: "2025-01-01",
        maturityDate: "2026-01-01",
        notionalPrincipal: "1000",
        nominalInterestRate: "0.1",
        cycleOfInterestPayment: "P1Y",
      },
    ]);

    expect(summary).toEqual([
      {
        year: 2026,
        currency: "EUR",
        interest: 100,
        principal: 1000,
        total: 1100,
        contractCount: 1,
      },
      {
        year: 2026,
        currency: "USD",
        interest: 100,
        principal: 1000,
        total: 1100,
        contractCount: 1,
      },
    ]);
  });

  test("aggregates sub-annual payment cycles into calendar years", () => {
    const summary = buildPortfolioCashflowSummary([
      {
        contractIdentifier: "PAM_RPA_2",
        contractType: "PAM",
        currency: "USD",
        initialExchangeDate: "2025-01-01",
        maturityDate: "2026-01-01",
        notionalPrincipal: "1200",
        nominalInterestRate: "0.12",
        cycleOfInterestPayment: "P3M",
      },
    ]);

    expect(summary).toEqual([
      {
        year: 2025,
        currency: "USD",
        interest: 108,
        principal: 0,
        total: 108,
        contractCount: 1,
      },
      {
        year: 2026,
        currency: "USD",
        interest: 36,
        principal: 1200,
        total: 1236,
        contractCount: 1,
      },
    ]);
  });
});