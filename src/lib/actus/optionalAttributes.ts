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
export const DEFAULT_CALENDAR = "TARGET";

const OPTIONAL_ATTRIBUTE_HINTS: Record<PamOptionalAttributeKey, string[]> = {
  businessDayConvention: ["businessdayconvention", "businessday", "bdc", "bdcrule", "bdc_rule_cd", "dt_bdc_adj_rule"],
  endOfMonthConvention: ["endofmonth", "eom", "eomadj", "eom_adj_flag", "dt_eom_adj_ind"],
  calendar: ["calendar", "calendarref", "cal", "cal_ref_sys", "dt_cal_ref_cd"],
  statusDate: ["statusdate", "statdt", "stat_dt_rec", "ctr_stat_eff_dt"],
  creatorIdentifier: ["creator", "createdby", "crtusr", "crt_usr_ref", "src_sys_cre_uid"],
  marketObjectCode: ["marketobjectcode", "marketobject", "mktobj", "mkt_obj_cd", "mkt_obj_inst_cd"],
  counterpartyIdentifier: ["counterparty", "counterpartyid", "cpuid", "cp_uid_ref", "cp_ent_sys_ref"],
  contractPerformance: ["contractperformance", "performance", "ctrperf", "ctr_perf_state", "ctr_perf_stat_cd"],
  seniority: ["seniority", "snrty", "snrty_lvl", "debt_snr_trch_cd"],
  cycleAnchorDateOfFee: ["cycleanchordateoffee", "feeanchor", "fee_anchor_date", "fee_cyc_anch_dt"],
  cycleOfFee: ["cycleoffee", "feecycle", "fee_cycle", "fee_cyc_rule_cd"],
  feeBasis: ["feebasis", "fee_basis", "fee_calc_bas_cd"],
  feeRate: ["feerate", "fee_rt_pct", "feeratepct", "fee_rt_appl_pct"],
  feeAccrued: ["feeaccrued", "feeaccrual", "fee_accr_amt", "fee_accr_bal_amt"],
  accruedInterest: ["accruedinterest", "intaccr", "int_accr_amt", "int_accr_cur_bal"],
  capitalizationEndDate: ["capitalizationenddate", "capitalizationend", "cap_end_date", "int_cap_end_dt"],
  cyclePointOfInterestPayment: ["cyclepointofinterestpayment", "interestcyclepoint", "int_pmt_cyc_point"],
  contractDealDate: ["contractdealdate", "dealdate", "deal_dt", "ctr_deal_txn_dt"],
  premiumDiscountAtIED: ["premiumdiscountatied", "premiumdiscount", "prem_disc", "prm_disc_ied_amt"],
  purchaseDate: ["purchasedate", "purchase_dt", "asset_purch_dt"],
  priceAtPurchaseDate: ["priceatpurchasedate", "purchaseprice", "purchase_price", "purch_price_amt"],
  terminationDate: ["terminationdate", "termination_dt", "ctr_term_evt_dt"],
  priceAtTerminationDate: ["priceatterminationdate", "terminationprice", "termination_price", "term_price_amt"],
  creditLineAmount: ["creditlineamount", "creditline", "credit_line_amt", "cr_line_lmt_amt"],
  optionExerciseEndDate: ["optionexerciseenddate", "optionexerciseend", "opt_exer_end_dt"],
  cycleAnchorDateOfOptionality: ["cycleanchordateofoptionality", "optionalityanchor", "opt_cyc_anch_dt"],
  cycleOfOptionality: ["cycleofoptionality", "optionalitycycle", "opt_cyc_rule_cd"],
  penaltyType: ["penaltytype", "penalty_type", "pnlty_typ_cd"],
  penaltyRate: ["penaltyrate", "penalty_rt", "pnlty_rt_pct"],
  prepaymentEffect: ["prepaymenteffect", "prepayment_effect", "prepay_eff_typ_cd"],
  cycleAnchorDateOfRateReset: ["cycleanchordateofratereset", "rateresetanchor", "rt_rst_anch_dt"],
  cycleOfRateReset: ["cycleofratereset", "rateresetcycle", "rt_rst_cyc_rule"],
  rateSpread: ["ratespread", "spread", "rt_sprd_val", "int_sprd_adj_val"],
  marketObjectCodeOfRateReset: ["marketobjectcodeofratereset", "rateresetmarketobject", "rt_rst_mkt_obj_cd"],
  lifeCap: ["lifecap", "life_cap_lim", "int_life_cap_lmt"],
  lifeFloor: ["lifefloor", "life_flr_lim", "int_life_flr_lmt"],
  periodCap: ["periodcap", "prd_cap_lim", "int_prd_cap_lmt"],
  periodFloor: ["periodfloor", "prd_flr_lim", "int_prd_flr_lmt"],
  cyclePointOfRateReset: ["cyclepointofratereset", "rateresetcyclepoint", "rt_rst_cyc_point"],
  fixingPeriod: ["fixingperiod", "fixing_period", "rt_fix_prd_len"],
  nextResetRate: ["nextresetrate", "next_reset_rate", "rt_next_rst_val"],
  rateMultiplier: ["ratemultiplier", "rt_mult_fact", "int_rt_mult_fact"],
  settlementCurrency: ["settlementcurrency", "stlccy", "stl_ccy_iso", "stl_ccy_iso_cd"],
};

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

export const PAM_OPTIONAL_CONTRACT_PERFORMANCES = new Set([
  "PERFORMING",
  "DELINQUENT",
  "DEFAULT",
  "MATURED",
]);

const BUSINESS_DAY_CONVENTION_ALIASES: Record<string, string> = {
  NOS: "NOS",
  NONE: "NOS",
  NO_SHIFT: "NOS",
  NO_SHIFTING: "NOS",
  UNADJUSTED: "NOS",
  SCF: "SCF",
  FOLLOWING: "SCF",
  CSMF: "CSMF",
  MODFOLLOWING: "SCMF",
  MODIFIEDFOLLOWING: "SCMF",
  SCMF: "SCMF",
  CSF: "CSF",
  SCP: "SCP",
  PRECEDING: "SCP",
  CSMP: "CSMP",
  MODPRECEDING: "SCMP",
  MODIFIEDPRECEDING: "SCMP",
  SCMP: "SCMP",
  CSP: "CSP",
};

const CONTRACT_PERFORMANCE_ALIASES: Record<string, string> = {
  PERFORMING: "PERFORMING",
  CURRENT: "PERFORMING",
  DELINQUENT: "DELINQUENT",
  LATE: "DELINQUENT",
  DEFAULT: "DEFAULT",
  DEFAULTED: "DEFAULT",
  MATURED: "MATURED",
  MATURE: "MATURED",
};

export function isPamOptionalAttributeKey(value: string): value is PamOptionalAttributeKey {
  return PAM_OPTIONAL_ATTRIBUTES.includes(value as PamOptionalAttributeKey);
}

export function suggestPamOptionalMappings(
  columns: string[],
  reservedColumns: string[] = []
): PamOptionalMappings {
  const mappings: PamOptionalMappings = {};
  const usedColumns = new Set<string>(reservedColumns);

  PAM_OPTIONAL_ATTRIBUTES.forEach((attributeKey) => {
    const candidate = findBestOptionalColumn(columns, OPTIONAL_ATTRIBUTE_HINTS[attributeKey] ?? [], usedColumns);
    if (!candidate) {
      return;
    }

    mappings[attributeKey] = { source: "column", value: candidate };
    usedColumns.add(candidate);
  });

  return mappings;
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
      normalized[key] = normalizeBusinessDayConvention(value);
      return;
    }

    if (key === "contractPerformance") {
      normalized[key] = normalizeContractPerformance(value);
      return;
    }

    if (key === "calendar") {
      normalized[key] = normalizeCalendar(value);
      return;
    }

    normalized[key] = value;
  });

  if (!normalized.calendar) {
    normalized.calendar = DEFAULT_CALENDAR;
  }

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

function findBestOptionalColumn(
  columns: string[],
  hints: string[],
  usedColumns: Set<string>
): string | null {
  if (hints.length === 0 || columns.length === 0) {
    return null;
  }

  const normalizedHints = hints.map(normalizeIdentifier);
  let bestColumn: string | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;

  columns.forEach((column) => {
    if (usedColumns.has(column)) {
      return;
    }

    const normalizedColumn = normalizeIdentifier(column);
    let score = 0;

    normalizedHints.forEach((hint) => {
      if (!hint) {
        return;
      }

      if (normalizedColumn === hint) {
        score = Math.max(score, 10);
        return;
      }

      if (normalizedColumn.includes(hint)) {
        score = Math.max(score, 7);
        return;
      }

      if (hint.includes(normalizedColumn) && normalizedColumn.length >= 4) {
        score = Math.max(score, 5);
      }
    });

    if (score > bestScore) {
      bestScore = score;
      bestColumn = column;
    }
  });

  return bestScore >= 5 ? bestColumn : null;
}

function normalizeIdentifier(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function normalizeBusinessDayConvention(value: string): string {
  const canonical = value.toUpperCase().replace(/[^A-Z]/g, "");
  return BUSINESS_DAY_CONVENTION_ALIASES[canonical] ?? value.toUpperCase();
}

function normalizeContractPerformance(value: string): string {
  const canonical = value.toUpperCase().replace(/[^A-Z]/g, "");
  return CONTRACT_PERFORMANCE_ALIASES[canonical] ?? value.toUpperCase();
}

function normalizeCalendar(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9_]/g, "");
}
