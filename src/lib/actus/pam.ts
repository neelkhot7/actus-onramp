export type PamAttributeKey =
  | "contractType"
  | "contractRole"
  | "currency"
  | "initialExchangeDate"
  | "maturityDate"
  | "notionalPrincipal"
  | "nominalInterestRate"
  | "dayCountConvention";

export const pamRequiredAttributes: { key: PamAttributeKey; label: string; description: string }[] = [
  {
    key: "contractType",
    label: "Contract Type",
    description: "Must be PAM for Principal at Maturity contracts.",
  },
  {
    key: "contractRole",
    label: "Contract Role",
    description: "ACTUS role such as RPA (Real Position Asset) or RPL (Real Position Liability).",
  },
  {
    key: "currency",
    label: "Currency",
    description: "ISO 4217 currency code used for all amounts.",
  },
  {
    key: "initialExchangeDate",
    label: "Initial Exchange Date",
    description: "Date the notional is first exchanged.",
  },
  {
    key: "maturityDate",
    label: "Maturity Date",
    description: "Date principal is repaid.",
  },
  {
    key: "notionalPrincipal",
    label: "Notional Principal",
    description: "Outstanding principal amount.",
  },
  {
    key: "nominalInterestRate",
    label: "Nominal Interest Rate",
    description: "Rate applied to the notional for interest accrual.",
  },
  {
    key: "dayCountConvention",
    label: "Day Count Convention",
    description: "Day-count basis, e.g., ACT/360, 30E/360.",
  },
];

export type PamMapping = Partial<Record<PamAttributeKey, string>>;

const keywordHints: Record<PamAttributeKey, string[]> = {
  contractType: ["type", "contracttype"],
  contractRole: ["role", "contractrole"],
  currency: ["ccy", "currency", "iso"],
  initialExchangeDate: ["initial", "start", "issue", "exchange", "dt", "date"],
  maturityDate: ["maturity", "end", "expiry", "mature"],
  notionalPrincipal: ["notional", "principal", "amount", "amt", "loan"],
  nominalInterestRate: ["rate", "interest", "coupon", "%"],
  dayCountConvention: ["dcc", "daycount", "day count", "convention", "cycle"],
};

export function suggestPamMapping(columns: string[]): PamMapping {
  const mapping: PamMapping = { contractType: "PAM" };
  const lowered = columns.map((c) => c.toLowerCase());
  const usedColumns = new Set<string>();

  pamRequiredAttributes.forEach((attr) => {
    if (attr.key === "contractType") return;
    const hints = keywordHints[attr.key] ?? [];
    const matchIndex = lowered.findIndex((col, idx) => {
      if (usedColumns.has(columns[idx])) return false;
      return hints.some((hint) => col.includes(hint));
    });
    if (matchIndex >= 0) {
      mapping[attr.key] = columns[matchIndex];
      usedColumns.add(columns[matchIndex]);
    }
  });

  return mapping;
}

export function mapRowToPamAttributes(
  row: Record<string, string>,
  mapping: PamMapping
): Partial<Record<PamAttributeKey, string>> {
  const result: Partial<Record<PamAttributeKey, string>> = {};
  pamRequiredAttributes.forEach((attr) => {
    const columnName = mapping[attr.key];
    if (!columnName) return;
    const value = row[columnName];
    if (value !== undefined) {
      result[attr.key] = value;
    }
  });
  if (!result.contractType) {
    result.contractType = "PAM";
  }
  return result;
}

function cleanNumeric(value: string): string {
  if (!value) return value;
  return value.replace(/,/g, "").replace(/%/g, "").trim();
}

export function buildPamContract(attributes: Record<PamAttributeKey, string>) {
  return {
    contractType: "PAM",
    contractRole: attributes.contractRole,
    currency: attributes.currency.toUpperCase(),
    initialExchangeDate: attributes.initialExchangeDate,
    maturityDate: attributes.maturityDate,
    notionalPrincipal: cleanNumeric(attributes.notionalPrincipal),
    nominalInterestRate: cleanNumeric(attributes.nominalInterestRate),
    dayCountConvention: attributes.dayCountConvention,
  } satisfies Record<PamAttributeKey, string>;
}
