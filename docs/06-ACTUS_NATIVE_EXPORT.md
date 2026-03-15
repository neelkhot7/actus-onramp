# ACTUS Native Export Mode

---

## ACTUS OnRamp

> **Developed by [Neel Khot](https://github.com/neelkhot7) and [Rahel Pereira](https://github.com/rahelpereira)**
> for the **ACTUS Algorithmic Financial Contracts Use Case Competition**
>
> *Shaping the Future of Finance with Machine-executable, Single-source-of-truth Algorithmic Financial Contracts.*

---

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
      "contractID": "PAM_RPA_ab12cd34_1773490789382_1",
      "contractType": "PAM",
      "contractRole": "RPA",
      "currency": "USD",
      "initialExchangeDate": "2025-01-01T00:00:00",
      "maturityDate": "2028-01-01T00:00:00",
      "notionalPrincipal": 1000000,
      "nominalInterestRate": 0.06,
      "dayCountConvention": "A365",
      "cycleOfInterestPayment": "P1YL0",
      "statusDate": "2025-01-01T00:00:00",
      "businessDayConvention": "SCF",
      "calendar": "TARGET"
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
| Numbers | `1000000` | `1000000` |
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
| `contractID` | string | generated if not provided |
| `contractType` | string | `PAM` |
| `contractRole` | string | validated role code |
| `currency` | string | ISO 4217 |
| `initialExchangeDate` | string | full ISO timestamp |
| `maturityDate` | string | full ISO timestamp |
| `notionalPrincipal` | number | finite numeric value |
| `nominalInterestRate` | number | finite decimal rate |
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
- Optional enum constraints for fields like `businessDayConvention` and `contractPerformance`

### Error Handling

If validation fails, invalid rows are reported in `validationErrors` and skipped during portfolio export.

## Optional Attributes in Native Export

Optional PAM attributes are exported directly on each contract object with ACTUS-native key names and engine-safe value types.

Examples:
- Numeric optionals: `rateSpread`, `rateMultiplier`, `accruedInterest`, `lifeCap`, `lifeFloor`, `periodCap`, `periodFloor`
- Enum/string optionals: `calendar`, `businessDayConvention`, `contractPerformance`, `counterpartyIdentifier`, `marketObjectCode`
- Date optionals: `statusDate` (normalized to full ISO timestamp)

Note: the ACTUS engine may ignore optional attributes that do not apply to the specific contract type.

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

## ACTUS Server Simulation

### What is the ACTUS RF20 Server?

ACTUS OnRamp integrates with a hosted **ACTUS RF20** (Reference Framework 2.0) server to run cashflow simulations directly from the UI or API after export. The server is deployed on [Railway](https://railway.app) and exposes a REST endpoint used by this application.

- **Base URL (default):** `https://actus-onramp-server-rf20-production.up.railway.app`
- **Simulation endpoint:** `POST /eventsBatch`
- **Override via env:** set `ACTUS_RF20_BASE_URL` in your environment to point to a different ACTUS server instance.

### PAM Contracts Only

Simulation results are only meaningful for **PAM (Principal at Maturity)** contracts. Other contract types may be silently skipped or produce unexpected events from the engine.

### Payload Contract (`/eventsBatch`)

The RF20 engine expects a JSON object — not a bare array:

```json
{
  "contracts": [
    {
      "contractID": "PAM_RPA_abc_1773490789382_1",
      "contractType": "PAM",
      "contractRole": "RPA",
      "currency": "USD",
      "initialExchangeDate": "2025-01-01T00:00:00",
      "maturityDate": "2028-01-01T00:00:00",
      "notionalPrincipal": 1000000,
      "nominalInterestRate": 0.06,
      "dayCountConvention": "A365",
      "cycleOfInterestPayment": "P1YL0",
      "statusDate": "2025-01-01T00:00:00"
    }
  ],
  "riskFactors": []
}
```

Key rules:
- Root body must be an **object** with `contracts` and `riskFactors` keys — sending a bare array causes a `NullPointerException` on the server.
- `riskFactors` can be an empty array `[]` for fixed-rate PAM contracts.
- `statusDate` should always be present; if omitted, it defaults to `initialExchangeDate` automatically.
- Numeric fields (`notionalPrincipal`, `nominalInterestRate`, optional rates) must be **JSON numbers**, not strings.

### Two Ways to Simulate

#### 1. Inline — via `simulate: true` on export

Runs the simulation as part of the export call. Convenient for small portfolios.

```bash
curl -X POST http://localhost:3000/api/export \
  -H "Content-Type: application/json" \
  -d '{
    "uploadId": "...",
    "mappingId": "...",
    "mode": "actus-native",
    "simulate": true
  }'
```

The export response includes a `simulation` field alongside `contracts`.

#### 2. Standalone — via `/api/actus/simulate`

Runs simulation against an already-generated contracts array without re-exporting. This is what the **Run Simulation** button uses in the UI.

```bash
curl -X POST http://localhost:3000/api/actus/simulate \
  -H "Content-Type: application/json" \
  -d '{
    "contracts": [ ... ]
  }'
```

Use this path when you want to re-run simulation without regenerating the JSON.

### Simulation Response Shape

The `/api/actus/simulate` response:

```json
{
  "requested": true,
  "endpoint": "https://actus-onramp-server-rf20-production.up.railway.app/eventsBatch",
  "ok": true,
  "succeeded": 1200,
  "failed": 0,
  "results": [
    {
      "contractID": "PAM_RPA_abc_1773490789382_1",
      "status": "Success",
      "message": "",
      "events": [
        {
          "type": "IED",
          "time": "2025-01-01T00:00:00",
          "payoff": -1000000,
          "currency": "USD",
          "nominalValue": 1000000,
          "nominalRate": 0.06,
          "nominalAccrued": 0
        }
      ]
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `ok` | `true` if all contracts succeeded |
| `succeeded` | Number of contracts with `status: "Success"` |
| `failed` | Number with any other status |
| `results[].events` | Cashflow event stream for that contract |
| `results[].status` | `"Success"` or engine error state |
| `results[].message` | Engine error detail when status is not `"Success"` |

### Troubleshooting Simulation

| Symptom | Likely cause |
|---|---|
| `fetch failed` / `ECONNREFUSED` | Railway service is sleeping or unreachable from your network |
| `NullPointerException: json is null` from server | Request body was a bare array, not `{ contracts, riskFactors }` |
| `AttributeConversionException` | A field value has the wrong type or an unrecognised enum value |
| 0 succeeded, all failed | Contracts missing `statusDate` or using wrong numeric types (strings instead of numbers) |
| No Railway logs visible | Request originates server-side (from Next.js), not from your browser — check server logs, not browser network tab |

---

**Last Updated:** 2026-03-15  
**Version:** 1.2.0
