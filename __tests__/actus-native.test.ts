/**
 * Unit Tests for ACTUS Native Export
 * 
 * Tests enum conversion, export modes, and validation.
 * Can be run with: npx jest __tests__/actus-native.test.ts
 */

import {
  convertDayCountConvention,
  convertInterestPaymentCycle,
  validateContractRole,
  validateContractType,
  dayCountConventionMap,
  interestPaymentCycleMap,
} from "@/lib/actus/enums";

import {
  buildActusNativePamContract,
  formatActusDate,
  formatActusNumber,
  validateActusNativePamContract,
  ActusNativePamContract,
} from "@/lib/actus/pam-native";

import { exportPamContract } from "@/lib/actus/export";
import { PamAttributeKey } from "@/lib/actus/pam";

// Mock contract attributes
const validPamAttributes: Record<PamAttributeKey, string> = {
  contractType: "PAM",
  contractRole: "RPA",
  currency: "USD",
  initialExchangeDate: "2025-01-01T00:00:00",
  maturityDate: "2028-01-01T00:00:00",
  notionalPrincipal: "1000000",
  nominalInterestRate: "0.06",
  dayCountConvention: "A_365",
  cycleOfInterestPayment: "P1Y",
};

describe("ACTUS Native Enum Conversion", () => {
  describe("Day Count Convention Mapping", () => {
    test("should convert A_365 to A365", () => {
      expect(convertDayCountConvention("A_365")).toBe("A365");
    });

    test("should convert A_360 to A360", () => {
      expect(convertDayCountConvention("A_360")).toBe("A360");
    });

    test("should convert 30E_360 to 30E360", () => {
      expect(convertDayCountConvention("30E_360")).toBe("30E360");
    });

    test("should convert 30_360 to 30/360", () => {
      expect(convertDayCountConvention("30_360")).toBe("30/360");
    });

    test("should be case-insensitive", () => {
      expect(convertDayCountConvention("a_365")).toBe("A365");
    });

    test("should reject unknown formats", () => {
      expect(() => convertDayCountConvention("UNKNOWN")).toThrow();
    });
  });

  describe("Interest Payment Cycle Mapping", () => {
    test("should convert P1Y to P1YL0", () => {
      expect(convertInterestPaymentCycle("P1Y")).toBe("P1YL0");
    });

    test("should convert P6M to P6ML0", () => {
      expect(convertInterestPaymentCycle("P6M")).toBe("P6ML0");
    });

    test("should convert P3M to P3ML0", () => {
      expect(convertInterestPaymentCycle("P3M")).toBe("P3ML0");
    });

    test("should convert P1M to P1ML0", () => {
      expect(convertInterestPaymentCycle("P1M")).toBe("P1ML0");
    });

    test("should be case-insensitive", () => {
      expect(convertInterestPaymentCycle("p1y")).toBe("P1YL0");
    });

    test("should reject unknown formats", () => {
      expect(() => convertInterestPaymentCycle("UNKNOWN")).toThrow();
    });
  });

  describe("Contract Role Validation", () => {
    test("should accept valid roles", () => {
      expect(validateContractRole("RPA")).toBe("RPA");
      expect(validateContractRole("RPL")).toBe("RPL");
      expect(validateContractRole("LRC")).toBe("LRC");
    });

    test("should reject invalid roles", () => {
      expect(() => validateContractRole("INVALID")).toThrow();
    });
  });

  describe("Contract Type Validation", () => {
    test("should accept PAM", () => {
      expect(validateContractType("PAM")).toBe("PAM");
    });

    test("should reject unsupported types", () => {
      expect(() => validateContractType("UNKNOWN")).toThrow();
    });
  });
});

describe("ACTUS Native Date Formatting", () => {
  test("should format date as ISO 8601 with time component", () => {
    const formatted = formatActusDate("2025-01-01");
    expect(formatted).toBe("2025-01-01T00:00:00");
  });

  test("should preserve existing timestamps", () => {
    const formatted = formatActusDate("2025-01-01T12:30:45");
    expect(formatted).toBe("2025-01-01T12:30:45");
  });

  test("should handle empty strings", () => {
    expect(formatActusDate("")).toBe("");
  });
});

describe("ACTUS Native Number Formatting", () => {
  test("should preserve numeric strings as-is", () => {
    expect(formatActusNumber("1000000")).toBe("1000000");
    expect(formatActusNumber("0.06")).toBe("0.06");
  });

  test("should remove commas from numeric strings", () => {
    expect(formatActusNumber("1,000,000")).toBe("1000000");
  });

  test("should remove percentage signs", () => {
    expect(formatActusNumber("6%")).toBe("6");
  });

  test("should handle numeric values", () => {
    expect(formatActusNumber(1000000)).toBe("1000000");
    expect(formatActusNumber(0.06)).toBe("0.06");
  });

  test("should reject invalid numbers", () => {
    expect(() => formatActusNumber("not-a-number")).toThrow();
  });
});

describe("ACTUS Native PAM Contract Building", () => {
  test("should build valid ACTUS native contract", () => {
    const contract = buildActusNativePamContract(validPamAttributes, "TEST_ID_123");

    expect(contract.contractIdentifier).toBe("TEST_ID_123");
    expect(contract.contractType).toBe("PAM");
    expect(contract.contractRole).toBe("RPA");
    expect(contract.currency).toBe("USD");
    expect(contract.initialExchangeDate).toBe("2025-01-01T00:00:00");
    expect(contract.maturityDate).toBe("2028-01-01T00:00:00");
    expect(contract.notionalPrincipal).toBe("1000000");
    expect(contract.nominalInterestRate).toBe("0.06");
    expect(contract.dayCountConvention).toBe("A365");
    expect(contract.cycleOfInterestPayment).toBe("P1YL0");
  });

  test("should use ACTUS native enums", () => {
    const contract = buildActusNativePamContract(validPamAttributes);

    // Verify enums are in ACTUS native format (no underscores)
    expect(contract.dayCountConvention).not.toContain("_");
    expect(contract.cycleOfInterestPayment).toContain("L0");
  });

  test("should set default cycle anchor date", () => {
    const contract = buildActusNativePamContract(validPamAttributes);

    expect(contract.cycleAnchorDateOfInterestPayment).toBe(
      contract.initialExchangeDate
    );
  });

  test("should add metadata", () => {
    const contract = buildActusNativePamContract(validPamAttributes);

    expect(contract.metadata).toBeDefined();
    expect(contract.metadata?.exportMode).toBe("actus-native");
    expect(contract.metadata?.source).toBe("actus-onramp");
  });

  test("should reject missing required fields", () => {
    const incomplete = { ...validPamAttributes };
    delete incomplete.maturityDate;

    expect(() => buildActusNativePamContract(incomplete as any)).toThrow();
  });

  test("should reject invalid enum values", () => {
    const invalid = {
      ...validPamAttributes,
      dayCountConvention: "INVALID_DCC",
    };

    expect(() => buildActusNativePamContract(invalid)).toThrow();
  });

  test("should reject percentage-style interest rates", () => {
    const invalid = {
      ...validPamAttributes,
      nominalInterestRate: "6",
    };

    expect(() => buildActusNativePamContract(invalid)).toThrow();
  });
});

describe("ACTUS Native Contract Validation", () => {
  test("should validate correct contract", () => {
    const contract = buildActusNativePamContract(validPamAttributes);
    expect(() => validateActusNativePamContract(contract)).not.toThrow();
  });

  test("should reject contract with missing mandatory fields", () => {
    const incomplete: any = buildActusNativePamContract(validPamAttributes);
    delete incomplete.contractIdentifier;

    expect(() => validateActusNativePamContract(incomplete)).toThrow();
  });

  test("should ensure numeric values are strings", () => {
    const contract = buildActusNativePamContract(validPamAttributes);

    expect(typeof contract.notionalPrincipal).toBe("string");
    expect(typeof contract.nominalInterestRate).toBe("string");
  });
});

describe("Export Mode Dispatcher", () => {
  test("should export to simple format by default", () => {
    const simple = exportPamContract(validPamAttributes, "simple");

    expect(simple.contractType).toBe("PAM");
    expect(simple.notionalPrincipal).toBe(1000000); // number
    expect(simple.initialExchangeDate).toBe("2025-01-01"); // date only
  });

  test("should export to ACTUS native format", () => {
    const native = exportPamContract(
      validPamAttributes,
      "actus-native"
    ) as ActusNativePamContract;

    expect(native.contractType).toBe("PAM");
    expect(typeof native.notionalPrincipal).toBe("string"); // string
    expect(native.initialExchangeDate).includes("T"); // full timestamp
    expect(native.dayCountConvention).toBe("A365"); // ACTUS native
  });

  test("should reject invalid export mode", () => {
    expect(() =>
      exportPamContract(validPamAttributes, "invalid" as any)
    ).toThrow();
  });
});

describe("ACTUS GitHub Test Suite Compatibility", () => {
  test("exported JSON should match ACTUS GitHub structure", () => {
    const contract = buildActusNativePamContract(validPamAttributes);

    // Check that structure matches ACTUS GitHub test files
    const keys = Object.keys(contract);
    const mandatoryKeys = [
      "contractIdentifier",
      "contractType",
      "contractRole",
      "currency",
      "initialExchangeDate",
      "maturityDate",
      "notionalPrincipal",
      "nominalInterestRate",
      "dayCountConvention",
      "cycleOfInterestPayment",
    ];

    mandatoryKeys.forEach((key) => {
      expect(keys).toContain(key);
    });
  });

  test("date format should be ACTUS-compatible ISO 8601", () => {
    const contract = buildActusNativePamContract(validPamAttributes);

    // ACTUS requires YYYY-MM-DDTHH:mm:ss format
    const dateRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;

    expect(contract.initialExchangeDate).toMatch(dateRegex);
    expect(contract.maturityDate).toMatch(dateRegex);
  });

  test("numeric values should be strings", () => {
    const contract = buildActusNativePamContract(validPamAttributes);

    expect(typeof contract.notionalPrincipal).toBe("string");
    expect(typeof contract.nominalInterestRate).toBe("string");
  });

  test("enum values should use ACTUS native format", () => {
    const contract = buildActusNativePamContract(validPamAttributes);

    // ACTUS native format: no underscores
    expect(contract.dayCountConvention).not.toContain("_");

    // ACTUS cycle format: includes L0
    expect(contract.cycleOfInterestPayment).toMatch(/^P\d+[A-Z]L0$/);
  });
});
