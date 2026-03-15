# Why Mapping Matters (Failure Example)

This page shows a deterministic failure case using a small CSV sample. It demonstrates exactly how validation fails when mapping is incomplete or incorrect, and how a corrected mapping produces a successful export.

---

## ACTUS OnRamp

> **Developed by [Neel Khot](https://github.com/neelkhot7) and [Rahel Pereira](https://github.com/rahelpereira)**
> for the **ACTUS Algorithmic Financial Contracts Use Case Competition**
>
> *Shaping the Future of Finance with Machine-executable, Single-source-of-truth Algorithmic Financial Contracts.*

---

## Messy CSV Input (Realistic)

```csv
deal_id,role,ccy,start_date,end_date,principal,rate,interest_cycle
BOND-001,RPA,USD,01-01-25,01-01-28,"1,000,000",6,Annual
```

## Failure A: Missing dayCountConvention

### Mapping (Incorrect)
- contractRole -> role
- currency -> ccy
- initialExchangeDate -> start_date
- maturityDate -> end_date
- notionalPrincipal -> principal
- nominalInterestRate -> rate
- dayCountConvention -> (not mapped)
- cycleOfInterestPayment -> interest_cycle

### Validation Error (Exact Output)
```json
{
  "ok": false,
  "errors": [
    {
      "field": "dayCountConvention",
      "message": "Day Count Convention is required for PAM."
    }
  ]
}
```

## Failure B: Invalid Enum Value ("Annual")

### Mapping (Incorrect)
- dayCountConvention -> interest_cycle (value is "Annual")

### Validation Error (Exact Output)
```json
{
  "ok": false,
  "errors": [
    {
      "field": "dayCountConvention",
      "message": "dayCountConvention must be one of: A_365, A_360, 30E_360, 30_360. Valid codes answer \"How do we count days for interest accrual?\""
    }
  ]
}
```

## Corrected Mapping and Successful Export

### Mapping (Correct)
- contractRole -> role
- currency -> ccy
- initialExchangeDate -> start_date
- maturityDate -> end_date
- notionalPrincipal -> principal
- nominalInterestRate -> rate
- dayCountConvention -> A_365
- cycleOfInterestPayment -> interest_cycle

### Example Export (Simple Mode)
```json
{
  "contractIdentifier": "PAM_RPA_1705520400000",
  "contractType": "PAM",
  "contractRole": "RPA",
  "currency": "USD",
  "initialExchangeDate": "2025-01-01",
  "maturityDate": "2028-01-01",
  "notionalPrincipal": 1000000,
  "nominalInterestRate": 0.06,
  "dayCountConvention": "A_365",
  "cycleOfInterestPayment": "P1Y"
}
```

## Why This Matters

Without explicit mapping and validation:
- Missing fields slip through silently.
- Enums end up in the wrong place.
- Downstream ACTUS services reject contracts or compute incorrectly.

ACTUS OnRamp makes these failures visible, deterministic, and easy to correct before export.
