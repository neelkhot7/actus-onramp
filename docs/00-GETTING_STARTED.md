# Getting Started with ACTUS OnRamp

Welcome to ACTUS OnRamp! This guide will help you quickly understand and use the system.

---

## ACTUS OnRamp

> **Developed by [Neel Khot](https://github.com/neelkhot7) and [Rahel Pereira](https://github.com/rahelpereira)**
> for the **ACTUS Algorithmic Financial Contracts Use Case Competition**
>
> *Shaping the Future of Finance with Machine-executable, Single-source-of-truth Algorithmic Financial Contracts.*

---

## What is ACTUS OnRamp?

ACTUS OnRamp is a web-based tool for transforming financial contract data from CSV/XLSX/JSON sources into ACTUS-compliant portfolio JSON. ACTUS (Algorithmic Contract Types Unified Standard) is an international standard for representing standardized financial contracts.

**Key Features:**
- 📤 Upload CSV, XLSX, or JSON files with contract data
- 🏦 Organize uploads into portfolios for grouped processing
- 🎯 Select contract type (currently supports PAM - Principal At Maturity)
- 🔀 Map CSV columns to ACTUS attributes
- ✓ Validate your data before export
- 📥 Export ACTUS-compliant JSON for further processing
- 🔎 Review data lineage (audit trail) for every generated contract

## 5-Step Workflow

ACTUS OnRamp guides you through a structured workflow:

### Step 1: Portfolio + Upload
- Choose individual mode or portfolio mode
- Upload your source file containing contract data (CSV/XLSX/JSON)
- Preview the first row to verify format
- System automatically detects columns

### Step 2: Contract Type
- Select the contract type (currently: **PAM** - Principal At Maturity)
- Future versions will support SWAP, BOND, CREDIT_LINE, etc.

### Step 3: Mapping
- Map CSV columns to ACTUS contract attributes
- Auto-suggestions based on column names
- Manually override suggestions if needed

### Step 4: Validation
- Review your mapped data
- System validates:
  - ✓ Required fields present
  - ✓ Correct data types and formats
  - ✓ Values within ACTUS-defined ranges
  - ✓ ACTUS code validity

### Step 5: Export
- Download ACTUS-compliant JSON
- Copy to clipboard for direct use
- Share with ACTUS Service or other systems

## Quick Start (5 Minutes)

### 1. Prepare Your Source File

Your CSV should have headers and data rows:

```csv
contractRole,currency,initialExchangeDate,maturityDate,notionalPrincipal,nominalInterestRate,cycleOfInterestPayment,dayCountConvention
RPA,USD,2025-01-01,2028-01-01,1000000,0.06,P1Y,A_365
```

**Note:** ACTUS OnRamp accepts flexible date formats:
- ✓ `2025-01-01` (ISO-8601)
- ✓ `01-01-25` (DD-MM-YY)
- ✓ `01-01-2025` (DD-MM-YYYY)
- ✓ `01/01/2025` (MM/DD/YYYY)

### 2. Visit the Application

Open your browser to: **http://localhost:3000**

### 3. Set Up Portfolio and Upload

1. Click "Get Started"
2. Choose individual or portfolio mode
3. Select your source file
3. Review the preview

### 4. Select Contract Type

Choose **PAM** (Principal At Maturity)

### 5. Map Fields

- Review auto-suggested mappings
- Adjust if necessary
- Some fields are direct inputs (e.g., dayCountConvention)

### 6. Validate

Review validation report. If there are errors:
- Correct values in your CSV
- Re-upload and re-map

### 7. Export

- Click "Export"
- Download JSON file
- Optionally expand Data Lineage to inspect field-level traceability
- Use the exported JSON with ACTUS Service

## Required Fields for PAM Contracts

| Field | Description | Example | Format |
|-------|-------------|---------|--------|
| contractRole | Your role in the contract | RPA, RPL | ACTUS code |
| currency | Currency code | USD, EUR | ISO 4217 (3 letters) |
| initialExchangeDate | Contract start date | 2025-01-01 | Flexible date formats |
| maturityDate | Contract end date | 2028-01-01 | Flexible date formats |
| notionalPrincipal | Principal amount | 1000000 | Number (can include commas) |
| nominalInterestRate | Interest rate | 6% or 0.06 | Percentage or decimal |
| dayCountConvention | Day counting method | A_365, A_360 | ACTUS code |

### Optional Fields

- **cycleOfInterestPayment** - Payment frequency (Annual, P1Y, P6M)

## Data Format Normalization

ACTUS OnRamp automatically normalizes your data:

| Input | Normalized Output |
|-------|-------------------|
| `01-01-25` | `2025-01-01` |
| `1,000,000` | `1000000` (as number) |
| `6` or `6%` | `0.06` (as decimal) |
| `Annual` | `P1Y` (ISO 8601 period) |

## Common Issues & Solutions

### Issue: "Invalid date format"
**Solution:** Use one of the supported date formats:
- `2025-01-01`, `01-01-25`, `01-01-2025`, `01/01/2025`

### Issue: "Validation errors - dayCountConvention"
**Solution:** Use one of: `A_365`, `A_360`, `30E_360`, `30_360`

### Issue: "Numeric field invalid"
**Solution:** Ensure no letters in numeric fields (commas and % are OK)
- ✓ `1,000,000` or `1000000`
- ✗ `1M` or `1 million`

### Issue: "Currency code invalid"
**Solution:** Use ISO 4217 3-letter codes (USD, EUR, GBP, JPY, etc.)

## Supported ACTUS Codes

### Contract Roles
- `RPA` - Real Position Asset
- `RPL` - Real Position Liability
- `LRC` - Legal Position Receivable
- `LRA` - Legal Position Asset
- `BOTH` - Both sides
- `BUY` - Buyer
- `SELL` - Seller

### Day Count Conventions
- `A_365` - Actual/365 Fixed
- `A_360` - Actual/360
- `30E_360` - 30E/360 (ISDA)
- `30_360` - 30/360 (US)

### Interest Cycle Formats
- `P1Y` - Annual (yearly)
- `P6M` - Semi-annual (6 months)
- `P3M` - Quarterly (3 months)
- `P1M` - Monthly
- `P1W` - Weekly
- `P1D` - Daily

Or use text formats: "Annual", "Semi-annual", "Quarterly", etc.

## Export Output

After export, you'll receive JSON like:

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

This JSON is ACTUS-compliant and ready for:
- ACTUS Service processing
- Integration with ACTUS engines
- Validation with ACTUS validators
- Data interchange with other ACTUS-compliant systems

## Next Steps

- **[Usage Guide](01-USAGE_GUIDE.md)** - Detailed step-by-step instructions
- **[System Design](02-SYSTEM_DESIGN.md)** - Technical architecture
- **[API Reference](03-API_REFERENCE.md)** - API endpoints documentation
- **[Data Format Guide](04-DATA_FORMAT_GUIDE.md)** - Detailed format specifications
- **[FAQ & Troubleshooting](05-FAQ_TROUBLESHOOTING.md)** - Common questions

## Support

For help or questions:
1. Check the [FAQ & Troubleshooting](05-FAQ_TROUBLESHOOTING.md) page
2. Review the [Usage Guide](01-USAGE_GUIDE.md) for detailed examples
3. Consult the [Data Format Guide](04-DATA_FORMAT_GUIDE.md) for format details

---

**Last Updated:** 2026-03-14  
**Version:** 1.0.0
