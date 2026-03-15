# ACTUS OnRamp - Data Format Guide

Comprehensive guide to data formats, ACTUS codes, and normalization rules.

---

## ACTUS OnRamp

> **Developed by [Neel Khot](https://github.com/neelkhot7) and [Rahel Pereira](https://github.com/rahelpereira)**
> for the **ACTUS Algorithmic Financial Contracts Use Case Competition**
>
> *Shaping the Future of Finance with Machine-executable, Single-source-of-truth Algorithmic Financial Contracts.*

---

## Table of Contents

1. [Date Formats](#date-formats)
2. [Numeric Formats](#numeric-formats)
3. [ACTUS Codes](#actus-codes)
4. [Field Specifications](#field-specifications)
5. [Normalization Rules](#normalization-rules)
6. [Examples](#examples)

## Date Formats

### Supported Input Formats

ACTUS OnRamp accepts multiple date formats and normalizes all to ISO-8601:

#### Format 1: ISO-8601 (YYYY-MM-DD)
- **Example**: `2025-01-01`
- **Usage**: International standard format
- **Processing**: Passed through unchanged

#### Format 2: DD-MM-YY
- **Example**: `01-01-25`
- **Usage**: European/Australian format
- **Processing**: `01-01-25` → `2025-01-01`
- **Year Handling**: 00-99 mapped to 2000-2099

#### Format 3: DD-MM-YYYY
- **Example**: `01-01-2025`
- **Usage**: European/Australian with full year
- **Processing**: `01-01-2025` → `2025-01-01`

#### Format 4: MM/DD/YYYY
- **Example**: `01/01/2025`
- **Usage**: US format with slashes
- **Processing**: `01/01/2025` → `2025-01-01`

#### Format 5: Date Object
- **Example**: Any parseable JavaScript Date string
- **Usage**: Fallback for other formats
- **Processing**: Parsed and converted to ISO-8601

### Date Normalization Rules

| Input | Output | Notes |
|-------|--------|-------|
| `2025-01-01` | `2025-01-01` | Already ISO, passed through |
| `01-01-25` | `2025-01-01` | 2-digit year expanded |
| `01-01-99` | `2099-01-01` | Year 99 → 2099 |
| `01-01-00` | `2000-01-01` | Year 00 → 2000 |
| `01-01-2025` | `2025-01-01` | 4-digit year |
| `01/01/2025` | `2025-01-01` | US format |
| `1/1/2025` | `2025-01-01` | Single digit month/day |

### Date Validation

Dates are validated for:
- ✓ Valid day (1-31) for given month/year
- ✓ Valid month (1-12)
- ✓ Valid year (1900-2200)
- ✓ Initial date < Maturity date (not validated at field level, business logic check)

### 2-Digit Year Mapping

Years 00-99 are mapped to 2000-2099:
- `01-01-00` → `2000-01-01`
- `01-01-25` → `2025-01-01`
- `01-01-50` → `2050-01-01`
- `01-01-99` → `2099-01-01`

**Note**: Adjust these dates if working with historical contracts (pre-2000) or far future dates.

## Numeric Formats

### Supported Input Formats

#### Format 1: Plain Number
- **Example**: `1000000`
- **Usage**: Without separators
- **Processing**: Passed through as-is

#### Format 2: Comma-Separated
- **Example**: `1,000,000`
- **Usage**: Thousands separator
- **Processing**: Commas removed, value parsed

#### Format 3: With Currency Symbol
- **Example**: `$1,000,000` or `€1000000`
- **Usage**: With currency
- **Processing**: Currency symbol stripped (not validated)

#### Format 4: Decimal
- **Example**: `1000000.50`
- **Usage**: With cents/sub-units
- **Processing**: Parsed as-is

### Interest Rate Formats

#### Percentage Format
- **Input**: `6` or `6%`
- **Output**: `0.06` (decimal)
- **Processing**: Divided by 100 if ≥ 1

#### Decimal Format
- **Input**: `0.06`
- **Output**: `0.06` (no change)
- **Processing**: Assumed already decimal if < 1

#### Percentage with Decimal
- **Input**: `6.5%`
- **Output**: `0.065` (decimal)
- **Processing**: `%` removed, then divided by 100

### Numeric Normalization Rules

| Input | Output | Type | Notes |
|-------|--------|------|-------|
| `1000000` | `1000000` | number | |
| `1,000,000` | `1000000` | number | Comma removed |
| `1.5` | `1.5` | number | Decimal preserved |
| `6` (rate) | `0.06` | number | Percentage assumed |
| `6%` (rate) | `0.06` | number | Percentage sign removed |
| `0.06` (rate) | `0.06` | number | Decimal assumed |

### Numeric Validation

Numbers are validated for:
- ✓ Parsing to float without error
- ✓ Not NaN or Infinity
- ✓ Positive for principal amounts
- ✓ 0-1 range for rates after normalization

## ACTUS Codes

### Contract Roles

Used in `contractRole` field. Indicates your position in the contract.

| Code | Meaning | Used For |
|------|---------|----------|
| RPA | Real Position Asset | You own the contract (asset) |
| RPL | Real Position Liability | You owe the contract (liability) |
| LRC | Legal Receivable | You have legal claim |
| LRA | Legal Asset | Contract is asset to you |
| BOTH | Both | Bilateral position |
| BUY | Buyer | You are buyer |
| SELL | Seller | You are seller |

**Selection Guide**:
- You own a bond → Use RPA (Real Position Asset)
- You issued a loan → Use RPL (Real Position Liability)
- You're the lender → Use RPA
- You're the borrower → Use RPL

### Day Count Conventions

Used in `dayCountConvention` field. Specifies how to count days for interest accrual.

| Code | Full Name | Formula | Use Case |
|------|-----------|---------|----------|
| A_365 | Actual/365 Fixed | Actual days / 365 | Most common, bonds |
| A_360 | Actual/360 | Actual days / 360 | US corporate bonds |
| 30E_360 | 30E/360 ISDA | 30-day months / 360 | European, ISDA standard |
| 30_360 | 30/360 US | 30-day months / 360 | US corporate/municipal |

**Selection Guide**:
- Default choice → A_365
- US government → A_360
- European bonds → 30E_360
- US corporate → 30_360

### Interest Cycle (Payment Frequency)

Used in `cycleOfInterestPayment` field. Specifies how often interest is paid.

#### Text Formats (Auto-Converted)

| Input | Output | Period |
|-------|--------|--------|
| Annual, Yearly | P1Y | 1 year |
| Semi-annual, Semi, 6M | P6M | 6 months |
| Quarterly, Quarter, 3M | P3M | 3 months |
| Monthly, 1M | P1M | 1 month |
| Weekly, 1W | P1W | 1 week |
| Daily, 1D | P1D | 1 day |
| Once per year | P1Y | 1 year |
| Biannual | P6M | 6 months |

#### ISO 8601 Period Formats (Preserved)

| Code | Meaning |
|------|---------|
| P1Y | 1 year |
| P6M | 6 months |
| P3M | 3 months |
| P1M | 1 month |
| P1W | 1 week |
| P1D | 1 day |
| P2Y | 2 years |
| P4M | 4 months |

**Note**: System converts text formats to ISO 8601 periods for ACTUS compliance.

### Currency Codes

Used in `currency` field. ISO 4217 3-letter codes.

#### Common Codes

| Code | Currency |
|------|----------|
| USD | US Dollar |
| EUR | Euro |
| GBP | British Pound |
| JPY | Japanese Yen |
| CHF | Swiss Franc |
| CAD | Canadian Dollar |
| AUD | Australian Dollar |
| NZD | New Zealand Dollar |
| SGD | Singapore Dollar |
| HKD | Hong Kong Dollar |

#### Requirements

- ✓ Exactly 3 letters
- ✓ All uppercase
- ✓ Must be valid ISO 4217 code
- ✓ No spaces or special characters

**Invalid Examples**:
- ✗ `US` (too short)
- ✗ `USDA` (too long)
- ✗ `usd` (not uppercase)
- ✗ `US$` (has symbol)

## Field Specifications

### Required Fields

#### contractRole (String)
- **Description**: Your role in the contract
- **Type**: ACTUS code
- **Valid Values**: RPA, RPL, LRC, LRA, BOTH, BUY, SELL
- **Example**: `RPA`
- **Required**: Yes

#### currency (String)
- **Description**: Currency of all amounts
- **Type**: ISO 4217 code
- **Format**: 3 uppercase letters
- **Valid Values**: USD, EUR, GBP, JPY, CHF, etc.
- **Example**: `USD`
- **Required**: Yes

#### initialExchangeDate (Date)
- **Description**: Contract start/inception date
- **Type**: Date
- **Supported Formats**: Multiple (see Date Formats)
- **Normalized To**: YYYY-MM-DD
- **Example**: `2025-01-01`
- **Required**: Yes

#### maturityDate (Date)
- **Description**: Contract end/maturity date
- **Type**: Date
- **Supported Formats**: Multiple (see Date Formats)
- **Normalized To**: YYYY-MM-DD
- **Example**: `2028-01-01`
- **Required**: Yes
- **Constraint**: Must be > initialExchangeDate

#### notionalPrincipal (Number)
- **Description**: Principal amount of contract
- **Type**: Numeric
- **Supported Formats**: 1000000, 1,000,000
- **Output Type**: Number (not string)
- **Example**: `1000000`
- **Required**: Yes
- **Constraint**: Must be positive

#### nominalInterestRate (Number/Percentage)
- **Description**: Annual interest rate
- **Type**: Numeric or percentage
- **Supported Formats**: 0.06, 6, 6%
- **Normalized To**: Decimal (0-1)
- **Example**: `0.06` (output from 6 or 6% input)
- **Required**: Yes
- **Constraint**: 0-1 range after normalization

#### dayCountConvention (String)
- **Description**: Day counting method for interest accrual
- **Type**: ACTUS code
- **Valid Values**: A_365, A_360, 30E_360, 30_360
- **Common Default**: A_365 (must be explicitly provided)
- **Example**: `A_365`
- **Required**: Yes

### Optional Fields

#### cycleOfInterestPayment (String)
- **Description**: Interest payment frequency
- **Type**: ISO 8601 period or text
- **Supported Formats**: P1Y, Annual, P6M, Semi-annual, etc.
- **Normalized To**: ISO 8601 period (P...)
- **Example**: `P1Y` (output from Annual input)
- **Required**: No
- **Default**: Annual (P1Y) if omitted

## Normalization Rules

### Date Normalization

```
Input Format                 Output Format
─────────────────────────────────────────
2025-01-01           →       2025-01-01
01-01-25             →       2025-01-01
01-01-2025           →       2025-01-01
01/01/2025           →       2025-01-01
1/1/2025             →       2025-01-01
Any parseable date   →       2025-01-01
```

### Numeric Normalization

```
Input Format         Output Format        Type
──────────────────────────────────────────────
1000000       →      1000000             number
1,000,000     →      1000000             number
$1,000,000    →      1000000             number
1000000.50    →      1000000.50          number
```

### Interest Rate Normalization

```
Input Format         Output Format        Notes
──────────────────────────────────────────────
0.06          →      0.06                 Already decimal
6             →      0.06                 Percentage assumed
6%            →      0.06                 Percentage symbol removed
6.5%          →      0.065                Percentage with decimal
0.65          →      0.65                 Decimal range
```

### Cycle Normalization

```
Input Format         Output Format
────────────────────────────────
Annual        →      P1Y
Yearly        →      P1Y
1Y            →      P1Y
12M           →      P1Y
Semi-annual   →      P6M
6M            →      P6M
Quarterly     →      P3M
3M            →      P3M
Monthly       →      P1M
1M            →      P1M
P1Y           →      P1Y
P6M           →      P6M
```

## Examples

### Example 1: Full Workflow

**CSV Input:**
```csv
contractRole,currency,startDate,endDate,principal,rate,frequency
RPA,USD,01-01-25,01-01-28,1,000,000,6,Annual
```

**Mapping:**
```json
{
  "contractRole": "contractRole",
  "currency": "currency",
  "initialExchangeDate": "startDate",
  "maturityDate": "endDate",
  "notionalPrincipal": "principal",
  "nominalInterestRate": "rate",
  "cycleOfInterestPayment": "frequency",
  "dayCountConvention": "A_365"
}
```

**After Normalization:**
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

### Example 2: Multiple Date Formats

**CSV with different date formats:**
```csv
id,startDate,maturityDate
1,2025-01-01,2028-01-01
2,01/01/25,01/01/28
3,01-01-2025,01-01-2028
4,1/1/2025,1/1/2028
```

**All normalized to:**
```csv
id,initialExchangeDate,maturityDate
1,2025-01-01,2028-01-01
2,2025-01-01,2028-01-01
3,2025-01-01,2028-01-01
4,2025-01-01,2028-01-01
```

### Example 3: Interest Rate Variations

**CSV with different rate formats:**
```csv
id,rate
1,0.06
2,6
3,6%
4,0.06
5,6.00%
```

**All normalized to:**
```csv
id,nominalInterestRate
1,0.06
2,0.06
3,0.06
4,0.06
5,0.06
```

### Example 4: Different Currency Codes

**Valid examples:**
```csv
currency
USD
EUR
GBP
JPY
CHF
```

**All acceptable**, system validates they are ISO 4217 codes.

---

**Last Updated:** 2026-01-17  
**Version:** 1.0.0
