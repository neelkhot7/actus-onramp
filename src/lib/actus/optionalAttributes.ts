import { normalizeDate } from "./pam";

export const PAM_OPTIONAL_GROUPS = {
  calendar: ["businessDayConvention", "endOfMonthConvention", "calendar"],
  contractIdentification: ["statusDate", "creatorIdentifier", "marketObjectCode"],
  counterparty: ["counterpartyIdentifier", "contractPerformance", "seniority"],
  fees: ["cycleAnchorDateOfFee", "cycleOfFee", "feeBasis", "feeRate", "feeAccrued"],
  interest: ["accruedInterest", "capitalizationEndDate", "cyclePointOfInterestPayment"],
  notionalPrincipal: [
    "contractDealDate",
    "premiumDiscountAtIED",
    "purchaseDate",
    "priceAtPurchaseDate",
    "terminationDate",
    "priceAtTerminationDate",
    "creditLineAmount",
  ],
  optionality: [
    "optionExerciseEndDate",
    "cycleAnchorDateOfOptionality",
    "cycleOfOptionality",
    "penaltyType",
    "penaltyRate",
    "prepaymentEffect",
  ],
  rateReset: [
    "cycleAnchorDateOfRateReset",
    "cycleOfRateReset",
    "rateSpread",
    "marketObjectCodeOfRateReset",
    "lifeCap",
    "lifeFloor",
    "periodCap",
    "periodFloor",
    "cyclePointOfRateReset",
    "fixingPeriod",
    "nextResetRate",
    "rateMultiplier",
  ],
  settlement: ["settlementCurrency"],
} as const;

export type PamOptionalGroupKey = keyof typeof PAM_OPTIONAL_GROUPS;

const groupLabels: Record<PamOptionalGroupKey, string> = {
  calendar: "Calendar",
  contractIdentification: "Contract Identification",
  counterparty: "Counterparty",
  fees: "Fees",
  interest: "Interest",
  notionalPrincipal: "Notional Principal",
  optionality: "Optionality",
  rateReset: "Rate Reset",
  settlement: "Settlement",
};

export const PAM_OPTIONAL_GROUP_LABELS = groupLabels;

export type PamOptionalAttributeKey =
  (typeof PAM_OPTIONAL_GROUPS)[keyof typeof PAM_OPTIONAL_GROUPS][number];

export type PamOptionalMappingValue =
  | { source: "column"; value: string }
  | { source: "manual"; value: string };

export type PamOptionalMappings = Partial<Record<PamOptionalAttributeKey, PamOptionalMappingValue>>;

export const PAM_OPTIONAL_ATTRIBUTES: PamOptionalAttributeKey[] = Object.values(PAM_OPTIONAL_GROUPS).flat();

export const PAM_OPTIONAL_NUMERIC_ATTRIBUTES = new Set<PamOptionalAttributeKey>([
  "feeRate",
  "feeAccrued",
  "accruedInterest",
  "premiumDiscountAtIED",
  "priceAtPurchaseDate",
  "priceAtTerminationDate",
  "creditLineAmount",
  "penaltyRate",
  "rateSpread",
  "lifeCap",
  "lifeFloor",
  "periodCap",
  "periodFloor",
  "nextResetRate",
  "rateMultiplier",
]);

export const PAM_OPTIONAL_DATE_ATTRIBUTES = new Set<PamOptionalAttributeKey>([
  "statusDate",
  "cycleAnchorDateOfFee",
  "capitalizationEndDate",
  "contractDealDate",
  "purchaseDate",
  "terminationDate",
  "optionExerciseEndDate",
  "cycleAnchorDateOfOptionality",
  "cycleAnchorDateOfRateReset",
]);

export const PAM_OPTIONAL_BUSINESS_DAY_CONVENTIONS = new Set([
  "NOS",
  "SCF",
  "SCMF",
  "CSF",
  "CSMF",
  "SCP",
  "SCMP",
  "CSP",
  "CSMP",
]);

export function isPamOptionalAttributeKey(value: string): value is PamOptionalAttributeKey {
  return PAM_OPTIONAL_ATTRIBUTES.includes(value as PamOptionalAttributeKey);
}

export function mapOptionalPamAttributes(
  row: Record<string, string>,
  optionalMappings: PamOptionalMappings | null | undefined
): Partial<Record<PamOptionalAttributeKey, string>> {
  const result: Partial<Record<PamOptionalAttributeKey, string>> = {};
  if (!optionalMappings) {
    return result;
  }

  Object.entries(optionalMappings).forEach(([rawKey, mappingValue]) => {
    if (!isPamOptionalAttributeKey(rawKey) || !mappingValue) {
      return;
    }

    const resolved = resolveOptionalMappingValue(row, mappingValue);
    if (!resolved) {
      return;
    }

    result[rawKey] = resolved;
  });

  return result;
}

export function normalizeOptionalPamAttributes(
  attributes: Partial<Record<PamOptionalAttributeKey, string>>,
  options?: { actusNativeDates?: boolean }
): Partial<Record<PamOptionalAttributeKey, string>> {
  const normalized: Partial<Record<PamOptionalAttributeKey, string>> = {};
  const useActusNativeDates = options?.actusNativeDates ?? false;

  Object.entries(attributes).forEach(([rawKey, rawValue]) => {
    const key = rawKey as PamOptionalAttributeKey;
    const value = (rawValue ?? "").toString().trim();
    if (!value) {
      return;
    }

    if (PAM_OPTIONAL_DATE_ATTRIBUTES.has(key)) {
      const normalizedDate = normalizeDate(value);
      if (normalizedDate) {
        normalized[key] = useActusNativeDates ? toActusTimestamp(normalizedDate) : normalizedDate;
        return;
      }
    }

    if (key === "businessDayConvention") {
      normalized[key] = value.toUpperCase();
      return;
    }

    normalized[key] = value;
  });

  return normalized;
}

function resolveOptionalMappingValue(
  row: Record<string, string>,
  mappingValue: PamOptionalMappingValue
): string {
  if (mappingValue.source === "manual") {
    return mappingValue.value.trim();
  }

  const csvValue = row[mappingValue.value];
  if (csvValue === undefined || csvValue === null) {
    return "";
  }

  return String(csvValue).trim();
}

function toActusTimestamp(dateStr: string): string {
  if (!dateStr) return "";
  return dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`;
}
