# ACTUS Native Export Mode

## Overview

ACTUS OnRamp supports ACTUS Native Export Mode, a production-ready format designed for ACTUS service compatibility.

This document explains:
- How to use ACTUS Native mode
- How it differs from Simple mode
- Enum/date/number conversion behavior
- Portfolio export + lineage behavior

## Quick Start

### Exporting in ACTUS Native Mode

**Single upload:**

```bash
curl -X POST http://localhost:3000/api/export \
  -H "Content-Type: application/json" \
  -d '{
    "uploadId": "upload-uuid",
    "mappingId": "mapping-uuid",
    "mode": "actus-native"
  }'
```

**Portfolio export:**

```bash
curl -X POST http://localhost:3000/api/export \
  -H "Content-Type: application/json" \
  -d '{
    "portfolioId": "portfolio-uuid",
    "mode": "actus-native"
  }'
```

**Response shape (abbreviated):**

```json
{
  "portfolioIdentifier": "PORT_COMMERCIAL_LOAN_BOOK",
  "generatedBy": "actus-onramp",
  "generatedAt": "2026-03-14T12:10:00.000Z",
  "contractsGenerated": 96,
  "validationErrors": [],
  "contracts": [
    {
      "contractIdentifier": "PAM_RPA_ab12cd34_1773490789382_1",
      "contractType": "PAM",
      "contractRole": "RPA",
      "currency": "USD",
      "initialExchangeDate": "2025-01-01T00:00:00",
      "maturityDate": "2028-01-01T00:00:00",
      "notionalPrincipal": "1000000",
      "nominalInterestRate": "0.0600",
      "dayCountConvention": "A365",
      "cycleOfInterestPayment": "P1YL0"
    }
  ],
  "contractLineage": [
    {
      "contractIdentifier": "PAM_RPA_ab12cd34_1773490789382_1",
      "rowIndex": 1,
      "filename": "demo1.csv",
      "fields": [
        {
          "actusField": "notionalPrincipal",
          "csvColumn": "Loan Amt ($)",
          "sourceValue": "1,000,000"
        }
      ]
    }
  ],
  "exportMode": "actus-native"
}
```

## Export Mode Comparison

| Feature | Simple Export | ACTUS Native Export |
|---|---|---|
| Audience | Humans, QA checks | ACTUS service / production pipes |
| Numbers | `1000000` | `"1000000"` |
| Dates | `2025-01-01` | `2025-01-01T00:00:00` |
| Enums | `A_365`, `P1Y` | `A365`, `P1YL0` |
| Validation strictness | Standard | Additional ACTUS-native compatibility checks |
| Portfolio support | Yes | Yes |
| Lineage payload | Yes | Yes |

## Enum Conversion Rules

### Day Count Conventions

| Internal | ACTUS Native |
|---|---|
| `A_365` | `A365` |
| `A_360` | `A360` |
| `30E_360` | `30E360` |
| `30_360` | `30/360` |

### Interest Payment Cycles

| Internal | ACTUS Native |
|---|---|
| `P1Y` | `P1YL0` |
| `P6M` | `P6ML0` |
| `P3M` | `P3ML0` |
| `P1M` | `P1ML0` |
| `P1W` | `P1WL0` |
| `P1D` | `P1DL0` |

OnRamp normalizes common text labels first (for example, `Annual`, `Yearly`, `Y`, `12M`) before native conversion.

## Mandatory Fields (ACTUS Native)

The following fields are expected in native contracts:

| Field | Type | Notes |
|---|---|---|
| `contractIdentifier` | string | generated if not provided |
| `contractType` | string | `PAM` |
| `contractRole` | string | validated role code |
| `currency` | string | ISO 4217 |
| `initialExchangeDate` | string | full ISO timestamp |
| `maturityDate` | string | full ISO timestamp |
| `notionalPrincipal` | string | numeric string |
| `nominalInterestRate` | string | numeric string |
| `dayCountConvention` | string | ACTUS native enum |
| `cycleOfInterestPayment` | string | ACTUS native enum |

## Validation Rules

### Base Validation

All modes validate:
- Required PAM fields
- Date parseability
- Numeric parseability
- Role/currency/code checks

### Native Additional Validation

ACTUS native mode also validates:
- Enum convertibility to native format
- Timestamp formatting suitability
- Native output constraints for required PAM attributes

### Error Handling

If validation fails, invalid rows are reported in `validationErrors` and skipped during portfolio export.

## Technical Implementation

### Code Organization

```text
src/lib/actus/enums.ts
src/lib/actus/pam-native.ts
src/lib/actus/export.ts
src/lib/validation.ts
src/app/api/export/route.ts
```

### UI Notes

On the export screen:
- ACTUS Native Verification section is collapsed by default and expandable
- Projected Cashflows By Year section is collapsed by default and expandable
- Data Lineage section appears below generated JSON and is collapsed by default

## Testing

### Unit Tests

```bash
npm test -- __tests__/actus-native.test.ts
```

### Integration Script

```bash
npx ts-node __tests__/integration-test.ts
```

## ACTUS Service Integration Notes

- Use `mode: "actus-native"` for production handoff
- Validate skipped rows from `validationErrors` before final submission
- Use `contractLineage` for audit evidence when required by governance workflows

---

**Last Updated:** 2026-03-14  
**Version:** 1.1.0
