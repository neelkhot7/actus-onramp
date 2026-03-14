type CashflowInput = {
  contractIdentifier: string;
  contractType: string;
  currency: string;
  initialExchangeDate: string;
  maturityDate: string;
  notionalPrincipal: string | number;
  nominalInterestRate: string | number;
  cycleOfInterestPayment?: string;
};

export type PortfolioCashflowSummaryRow = {
  year: number;
  currency: string;
  interest: number;
  principal: number;
  total: number;
  contractCount: number;
};

type PortfolioAccumulator = {
  interest: number;
  principal: number;
  contractIds: Set<string>;
};

const DEFAULT_CYCLE = "P1Y";

export function buildPortfolioCashflowSummary(
  contracts: CashflowInput[]
): PortfolioCashflowSummaryRow[] {
  const summary = new Map<string, PortfolioAccumulator>();

  contracts.forEach((contract) => {
    if (contract.contractType !== "PAM") {
      return;
    }

    const initialDate = parseIsoDate(contract.initialExchangeDate);
    const maturityDate = parseIsoDate(contract.maturityDate);
    const notionalPrincipal = toFiniteNumber(contract.notionalPrincipal);
    const nominalInterestRate = toFiniteNumber(contract.nominalInterestRate);
    const cycleSpec = parseCycleSpec(contract.cycleOfInterestPayment ?? DEFAULT_CYCLE);
    const currency = contract.currency.trim().toUpperCase();

    if (!initialDate || !maturityDate || !currency || !cycleSpec) {
      return;
    }

    if (!Number.isFinite(notionalPrincipal) || !Number.isFinite(nominalInterestRate)) {
      return;
    }

    const paymentDates = buildPaymentDates(initialDate, maturityDate, cycleSpec);
    paymentDates.forEach((paymentDate) => {
      const key = `${paymentDate.getUTCFullYear()}-${currency}`;
      const current = summary.get(key) ?? {
        interest: 0,
        principal: 0,
        contractIds: new Set<string>(),
      };

      current.interest += notionalPrincipal * nominalInterestRate * cycleSpec.yearFraction;
      current.contractIds.add(contract.contractIdentifier);
      summary.set(key, current);
    });

    const maturityKey = `${maturityDate.getUTCFullYear()}-${currency}`;
    const maturityBucket = summary.get(maturityKey) ?? {
      interest: 0,
      principal: 0,
      contractIds: new Set<string>(),
    };
    maturityBucket.principal += notionalPrincipal;
    maturityBucket.contractIds.add(contract.contractIdentifier);
    summary.set(maturityKey, maturityBucket);
  });

  return Array.from(summary.entries())
    .map(([key, value]) => {
      const [year, currency] = key.split("-");
      const interest = roundCurrency(value.interest);
      const principal = roundCurrency(value.principal);
      return {
        year: Number(year),
        currency,
        interest,
        principal,
        total: roundCurrency(interest + principal),
        contractCount: value.contractIds.size,
      };
    })
    .sort((left, right) => {
      if (left.year !== right.year) {
        return left.year - right.year;
      }
      return left.currency.localeCompare(right.currency);
    });
}

function buildPaymentDates(
  initialDate: Date,
  maturityDate: Date,
  cycleSpec: CycleSpec
): Date[] {
  const paymentDates: Date[] = [];
  let cursor = addCycle(initialDate, cycleSpec);

  while (cursor && cursor <= maturityDate) {
    paymentDates.push(cursor);
    cursor = addCycle(cursor, cycleSpec);
  }

  return paymentDates;
}

type CycleSpec = {
  unit: "Y" | "M" | "W" | "D";
  amount: number;
  yearFraction: number;
};

function parseCycleSpec(value: string): CycleSpec | null {
  const normalized = value.trim().toUpperCase();
  const nativeMatch = normalized.match(/^P(\d+)([YMWD])L\d+$/);
  const isoMatch = normalized.match(/^P(\d+)([YMWD])$/);
  const match = nativeMatch ?? isoMatch;

  if (!match) {
    return null;
  }

  const amount = Number(match[1]);
  const unit = match[2] as CycleSpec["unit"];
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  let yearFraction = 0;
  if (unit === "Y") yearFraction = amount;
  if (unit === "M") yearFraction = amount / 12;
  if (unit === "W") yearFraction = (amount * 7) / 365;
  if (unit === "D") yearFraction = amount / 365;

  return { amount, unit, yearFraction };
}

function addCycle(date: Date, cycleSpec: CycleSpec): Date {
  const next = new Date(date.getTime());

  if (cycleSpec.unit === "Y") {
    next.setUTCFullYear(next.getUTCFullYear() + cycleSpec.amount);
    return next;
  }

  if (cycleSpec.unit === "M") {
    next.setUTCMonth(next.getUTCMonth() + cycleSpec.amount);
    return next;
  }

  if (cycleSpec.unit === "W") {
    next.setUTCDate(next.getUTCDate() + cycleSpec.amount * 7);
    return next;
  }

  next.setUTCDate(next.getUTCDate() + cycleSpec.amount);
  return next;
}

function parseIsoDate(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const normalized = trimmed.includes("T") ? trimmed : `${trimmed}T00:00:00Z`;
  const date = new Date(normalized.endsWith("Z") ? normalized : `${normalized}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toFiniteNumber(value: string | number): number {
  if (typeof value === "number") {
    return value;
  }

  const parsed = Number(String(value).replace(/,/g, "").trim());
  return parsed;
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}