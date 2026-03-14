export type PamAttributeKey =
  | "contractType"
  | "contractRole"
  | "currency"
  | "initialExchangeDate"
  | "maturityDate"
  | "notionalPrincipal"
  | "nominalInterestRate"
  | "dayCountConvention"
  | "cycleOfInterestPayment";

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
    description: "Rate applied to the notional for interest accrual (e.g., 6 or 6% becomes 0.06).",
  },
  {
    key: "dayCountConvention",
    label: "Day Count Convention",
    description: 'How to count days for interest accrual. Valid codes: A_365, A_360, 30E_360, 30_360. Default: A_365.',
  },
  {
    key: "cycleOfInterestPayment",
    label: "Cycle Of Interest Payment",
    description: 'How often interest is paid. Valid codes: P1Y (Annual), P6M (Semi-annual), P3M (Quarterly), etc.',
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
  dayCountConvention: ["dcc", "daycount", "day count", "convention"],
  cycleOfInterestPayment: ["cycle", "payment", "frequency", "period"],
};

export function normalizeInterestCycle(value: string): string {
  if (!value) return "";
  const normalized = value.toLowerCase().trim();
  
  // Map common variations to ACTUS ISO 8601 period codes
  if (normalized.includes("annual") || normalized.includes("yearly") || normalized === "1y" || normalized === "y" || normalized === "12m" || normalized.includes("once per year")) {
    return "P1Y";
  }
  if (normalized.includes("semi") || normalized === "6m" || normalized.includes("biannual")) {
    return "P6M";
  }
  if (normalized.includes("quarter") || normalized === "3m") {
    return "P3M";
  }
  if (normalized.includes("month") || normalized === "1m") {
    return "P1M";
  }
  if (normalized.includes("week") || normalized === "1w") {
    return "P1W";
  }
  if (normalized.includes("day") || normalized === "1d") {
    return "P1D";
  }
  
  // Return as-is if it already looks like a period code (P...)
  if (normalized.startsWith("p")) {
    return normalized.toUpperCase();
  }
  
  return "";
}

export function normalizeInterestRate(value: string): string {
  if (!value) return "";
  
  // Remove percentage sign and commas
  let cleaned = value.toString().replace(/%/g, "").replace(/,/g, "").trim();
  
  // If value is >= 1, assume it's in percentage form (6 or "6" means 6%)
  const numValue = parseFloat(cleaned);
  if (isNaN(numValue)) return "";
  
  // If the number is >= 1, divide by 100 to convert percentage to decimal
  if (numValue >= 1) {
    return (numValue / 100).toFixed(4);
  }
  
  // Otherwise assume it's already in decimal form
  return numValue.toFixed(4);
}

export function normalizeDate(dateStr: string): string {
  if (!dateStr) return "";
  
  // Try multiple date formats
  const trimmed = dateStr.trim();
  
  // Already ISO-8601 format (YYYY-MM-DD)
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  
  // Try DD-MM-YY or DD-MM-YYYY format (01-01-25 or 01-01-2025)
  if (/^\d{2}-\d{2}-\d{2,4}$/.test(trimmed)) {
    const parts = trimmed.split("-");
    let day = parts[0];
    let month = parts[1];
    let year = parts[2];
    
    // Handle 2-digit year
    if (year.length === 2) {
      const yearNum = parseInt(year);
      // Assume 00-99 maps to 2000-2099
      year = (2000 + yearNum).toString();
    }
    
    return `${year}-${month}-${day}`;
  }
  
  // Try MM/DD/YYYY or DD/MM/YYYY (assume MM/DD/YYYY for US format)
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(trimmed)) {
    const parts = trimmed.split("/");
    let month = parts[0].padStart(2, "0");
    let day = parts[1].padStart(2, "0");
    let year = parts[2];
    
    if (year.length === 2) {
      const yearNum = parseInt(year);
      year = (2000 + yearNum).toString();
    }
    
    return `${year}-${month}-${day}`;
  }
  
  // Try parsing with Date object
  const date = new Date(dateStr);
  if (!isNaN(date.getTime())) {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const day = String(date.getUTCDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  
  return "";
}

export const validDayCountConventions = ["A_365", "A_360", "30E_360", "30_360"];
export const defaultDayCountConvention = "A_365";

const strongNotionalPatterns: RegExp[] = [
  /\bnotional\s*(principal|amount|amt)?\b/i,
  /\bprincipal\s*(amount|amt)?\b/i,
  /\bloan\s*(amount|amt)\b/i,
  /\bloan\b.*\b(principal|amount|amt)\b/i,
  /\b(principal|amount|amt)\b.*\bloan\b/i,
  /\boutstanding\s*(principal|amount|amt)?\b/i,
];

const weakNotionalExclusionPattern = /\b(id|code|number|no|status|type|date|name)\b/i;

export function suggestPamMapping(columns: string[]): PamMapping {
  const mapping: PamMapping = { contractType: "PAM", dayCountConvention: defaultDayCountConvention };
  const lowered = columns.map((c) => c.toLowerCase());
  const usedColumns = new Set<string>();

  pamRequiredAttributes.forEach((attr) => {
    if (attr.key === "contractType" || attr.key === "dayCountConvention") return;

    if (attr.key === "notionalPrincipal") {
      const preferredIndex = findPreferredNotionalPrincipalColumn(columns, lowered, usedColumns);
      if (preferredIndex >= 0) {
        mapping[attr.key] = columns[preferredIndex];
        usedColumns.add(columns[preferredIndex]);
        return;
      }
    }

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

function findPreferredNotionalPrincipalColumn(
  columns: string[],
  lowered: string[],
  usedColumns: Set<string>
): number {
  for (let i = 0; i < columns.length; i += 1) {
    if (usedColumns.has(columns[i])) {
      continue;
    }
    if (strongNotionalPatterns.some((pattern) => pattern.test(columns[i]))) {
      return i;
    }
  }

  let bestIndex = -1;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < lowered.length; i += 1) {
    if (usedColumns.has(columns[i])) {
      continue;
    }

    const header = lowered[i];
    let score = 0;

    if (header.includes("notional")) score += 6;
    if (header.includes("principal")) score += 6;
    if (header.includes("loan")) score += 4;
    if (header.includes("amount")) score += 3;
    if (header.includes("amt")) score += 3;

    if (weakNotionalExclusionPattern.test(header)) {
      score -= 5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }

  return bestScore > 0 ? bestIndex : -1;
}

export function mapRowToPamAttributes(
  row: Record<string, string>,
  mapping: PamMapping
): Partial<Record<PamAttributeKey, string>> {
  const result: Partial<Record<PamAttributeKey, string>> = {};
  pamRequiredAttributes.forEach((attr) => {
    const columnName = mapping[attr.key];
    if (!columnName) {
      return;
    }
    if (attr.key === "dayCountConvention") {
      const normalized = columnName.toUpperCase();
      if (validDayCountConventions.includes(normalized)) {
        result[attr.key] = normalized;
        return;
      }
    }
    const value = row[columnName];
    if (value !== undefined) {
      if (attr.key === "cycleOfInterestPayment") {
        const normalized = normalizeInterestCycle(value);
        result[attr.key] = normalized || value;
        return;
      }
      result[attr.key] = value;
    }
  });
  if (!result.contractType) {
    result.contractType = "PAM";
  }
  return result;
}

export function normalizePamAttributes(
  attributes: Partial<Record<PamAttributeKey, string>>,
  options?: { actusNativeDates?: boolean }
): Partial<Record<PamAttributeKey, string>> {
  const normalized: Partial<Record<PamAttributeKey, string>> = { ...attributes };
  const useActusNativeDates = options?.actusNativeDates ?? false;

  if (attributes.initialExchangeDate) {
    const normalizedDate = normalizeDate(attributes.initialExchangeDate);
    normalized.initialExchangeDate = useActusNativeDates
      ? toActusTimestamp(normalizedDate)
      : normalizedDate;
  }

  if (attributes.maturityDate) {
    const normalizedDate = normalizeDate(attributes.maturityDate);
    normalized.maturityDate = useActusNativeDates
      ? toActusTimestamp(normalizedDate)
      : normalizedDate;
  }

  if (attributes.nominalInterestRate) {
    const normalizedRate = normalizeInterestRate(attributes.nominalInterestRate);
    if (normalizedRate) {
      normalized.nominalInterestRate = normalizedRate;
    }
  }

  if (attributes.cycleOfInterestPayment) {
    const normalizedCycle = normalizeInterestCycle(attributes.cycleOfInterestPayment);
    if (normalizedCycle) {
      normalized.cycleOfInterestPayment = normalizedCycle;
    }
  }

  return normalized;
}

function toActusTimestamp(dateStr: string): string {
  if (!dateStr) return "";
  return dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`;
}

function cleanNumeric(value: string): string {
  if (!value) return value;
  return value.replace(/,/g, "").replace(/%/g, "").trim();
}

export function buildPamContract(
  attributes: Record<PamAttributeKey, string>,
  contractId?: string
) {
  // Normalize dates to ISO-8601
  const initialExchangeDate = normalizeDate(attributes.initialExchangeDate);
  const maturityDate = normalizeDate(attributes.maturityDate);
  
  // Normalize interest rate to decimal number
  const nominalInterestRateStr = normalizeInterestRate(attributes.nominalInterestRate);
  const nominalInterestRate = nominalInterestRateStr ? parseFloat(nominalInterestRateStr) : 0;
  
  // Parse notional principal as number
  const notionalPrincipalStr = cleanNumeric(attributes.notionalPrincipal);
  const notionalPrincipal = notionalPrincipalStr ? parseFloat(notionalPrincipalStr) : 0;
  
  // Normalize interest cycle
  const cycleOfInterestPayment = attributes.cycleOfInterestPayment 
    ? normalizeInterestCycle(attributes.cycleOfInterestPayment)
    : "";
  
  // Use provided dayCountConvention or default
  const dayCountConvention = attributes.dayCountConvention && validDayCountConventions.includes(attributes.dayCountConvention)
    ? attributes.dayCountConvention
    : defaultDayCountConvention;

  // Generate contract identifier if not provided
  const contractIdentifier = contractId || `PAM_${attributes.contractRole}_${Date.now()}`;

  return {
    contractIdentifier,
    contractType: "PAM",
    contractRole: attributes.contractRole,
    currency: attributes.currency.toUpperCase(),
    initialExchangeDate,
    maturityDate,
    notionalPrincipal,
    nominalInterestRate,
    dayCountConvention,
    cycleOfInterestPayment,
  };
}
