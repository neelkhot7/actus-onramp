# ACTUS OnRamp - Usage Guide

Complete step-by-step guide for using ACTUS OnRamp.

---

## ACTUS OnRamp

> **Developed by [Neel Khot](https://github.com/neelkhot7) and [Rahel Pereira](https://github.com/rahelpereira)**
> for the **ACTUS Algorithmic Financial Contracts Use Case Competition**
>
> *Shaping the Future of Finance with Machine-executable, Single-source-of-truth Algorithmic Financial Contracts.*

---

## Table of Contents

1. [Before You Start](#before-you-start)
2. [Step 1: Prepare Your Data](#step-1-prepare-your-data)
3. [Step 2: Portfolio Setup & Upload](#step-2-portfolio-setup--upload)
4. [Step 3: Select Contract Type](#step-3-select-contract-type)
5. [Step 4: Map Fields](#step-4-map-fields)
6. [Step 5: Validate Data](#step-5-validate-data)
7. [Step 6: Export JSON](#step-6-export-json)
8. [Best Practices](#best-practices)
9. [Troubleshooting](#troubleshooting)

## Before You Start

### Requirements

- Web browser (Chrome, Firefox, Safari, Edge)
- CSV, XLSX, or JSON file with contract data
- Understanding of ACTUS contract attributes
- Valid ISO 4217 currency codes
- ACTUS role codes

### What You'll Need

- **Source File**: Contract data in CSV/XLSX/JSON format
- **Contract Details**: Role, currency, dates, amounts, rates
- **ACTUS Knowledge**: Basic understanding of contract structure (see [Data Format Guide](04-DATA_FORMAT_GUIDE.md))

## Step 1: Prepare Your Data

### CSV Structure

Your CSV must have:
1. **Header row**: Column names
2. **Data rows**: Contract information

**Minimal Example:**

```csv
contractRole,currency,initialExchangeDate,maturityDate,notionalPrincipal,nominalInterestRate,dayCountConvention
RPA,USD,2025-01-01,2028-01-01,1000000,0.06,A_365
```

### Column Names

Use descriptive names. ACTUS OnRamp will auto-suggest mappings based on keywords:

| ACTUS Field | Suggested Column Names |
|-------------|------------------------|
| contractRole | "contractRole", "role", "party", "position" |
| currency | "currency", "ccy", "iso_code" |
| initialExchangeDate | "startDate", "issueDate", "trade_date", "inception" |
| maturityDate | "endDate", "maturity", "expiration", "termination" |
| notionalPrincipal | "principal", "amount", "notional", "face_value" |
| nominalInterestRate | "rate", "interest_rate", "coupon", "annual_rate" |
| dayCountConvention | "dcc", "day_count", "accrual_method" |
| cycleOfInterestPayment | "payment_frequency", "coupon_frequency", "period" |

### Data Format

**Valid Date Formats:**
- `2025-01-01` (ISO-8601) ✓
- `01-01-25` (DD-MM-YY) ✓
- `01-01-2025` (DD-MM-YYYY) ✓
- `01/01/2025` (MM/DD/YYYY) ✓

**Valid Numeric Formats:**
- `1000000` ✓
- `1,000,000` ✓
- `6` (for rates) ✓
- `6%` (for rates) ✓

**Valid Rate Formats:**
- `0.06` (decimal) ✓
- `6` (percentage, auto-converted) ✓
- `6%` (percentage) ✓

### Example CSV

Complete working example:

```csv
contractRole,currency,initialExchangeDate,maturityDate,notionalPrincipal,nominalInterestRate,dayCountConvention,cycleOfInterestPayment
RPA,USD,01-01-25,01-01-28,1000000,6,A_365,Annual
RPL,EUR,2025-02-15,2028-02-15,500000,4.5%,A_360,P6M
RPA,GBP,15/02/2025,15/02/2028,750000,0.05,30_360,Quarterly
```

## Step 2: Portfolio Setup & Upload

### Uploading Your File

1. **Open ACTUS OnRamp**: http://localhost:3000
2. **Choose workflow mode**:
   - Individual upload
   - Portfolio upload (create new portfolio, or use existing portfolio for its name/description)
3. **Select your file** from your computer (`.csv`, `.xlsx`, `.json`)
4. **Wait for upload** - system will:
   - Read the file
   - Parse rows and detect columns
   - Extract first row
   - Display preview

> **Using an existing portfolio:** Selecting an existing portfolio reuses its name and description to build the portfolio identifier in the export. Only the files you upload in the current session are included in the export — previous uploads attached to that portfolio are not re-processed.

### Preview

After upload, you'll see:
- **File name**: Your uploaded CSV file
- **File type**: csv / xlsx / json
- **Columns detected**: List of column headers found
- **Sample data**: First row from your CSV
- **Next button**: Continue to contract type selection

### Validation

System automatically checks:
- ✓ File is valid CSV/XLSX/JSON format
- ✓ File has headers
- ✓ File has at least one data row
- ✓ Columns are not empty

### Errors During Upload

**"Could not parse uploaded file"**
- Ensure file is properly formatted CSV/XLSX/JSON
- Use comma as delimiter
- Ensure headers and data rows are present

**"File too large"**
- Current limit: 10MB
- Contact admin to increase limit

## Step 3: Select Contract Type

### Available Contract Types

Currently supported:
- **PAM** - Principal At Maturity (bonds, loans, fixed-rate contracts)

Future versions will support:
- SWAP - Interest rate swaps
- BOND - Bonds with various features
- CREDIT_LINE - Credit lines and revolvers
- And more...

### Selecting PAM

1. **Review contract type options**
2. **Click "PAM"** if it matches your contract
3. **Continue to mapping**

> **Portfolio mode:** Contract type is chosen once for the first file in a portfolio and automatically applied to every subsequent file. The selection screen is skipped for later files so you don't have to repeat the choice.

### Understanding PAM

**Principal At Maturity** contracts have:
- Fixed principal amount repaid at maturity
- Interest accrued and paid at regular intervals
- Fixed interest rate
- Specified day count convention
- Regular payment cycle

Examples:
- Fixed-rate bonds
- Traditional bank loans
- Corporate notes
- Government bonds with fixed coupons

## Step 4: Map Fields

### Understanding Field Mapping

Mapping tells ACTUS OnRamp which CSV column contains which contract attribute.

Example:
- CSV Column "startDate" → ACTUS Attribute "initialExchangeDate"
- CSV Column "principal" → ACTUS Attribute "notionalPrincipal"

### Auto-Suggestion

ACTUS OnRamp analyzes your column names and suggests mappings using intelligent keyword matching:

```
Column "contractRole" → Suggests: contractRole ✓
Column "startDate" → Suggests: initialExchangeDate ✓
Column "principal" → Suggests: notionalPrincipal ✓
```

**How auto-suggestion works:**

Each ACTUS field has a set of keyword hints. When you upload a file, the system:

1. Normalizes column names (lowercase, remove special characters)
2. Matches them against field keywords
3. Scores matches (exact = 10 points, substring = 7, fuzzy = 5+)
4. Selects the highest-scoring column for each field
5. Prevents duplicate column usage

**Examples of keyword hints:**

- **contractRole**: "role", "contractrole", "ctr_role_ind", "ctr_role_flag"
- **currency**: "ccy", "currency", "iso", "iso_ccy_cd"
- **initialExchangeDate**: "initial", "start", "issue", "ied", "fin_evt_ied_dt"
- **maturityDate**: "maturity", "end", "expiry", "mat", "ctr_mat_final_dt"
- **notionalPrincipal**: "notional", "principal", "loan", "amount", "amt"
- **nominalInterestRate**: "rate", "interest", "coupon", "%", "int_nom_rt"

**Smart matching for tricky fields:**

- **notionalPrincipal**: Uses scoring to pick the "most principal" looking column, avoiding greedy false matches
- **cycleOfInterestPayment**: Looks for semantic pairs like "payment frequency" or "interest cycle", avoiding unrelated rate columns

**What's NOT hardcoded:**

ACTUS OnRamp does **not** hardcode column-to-field mappings. Only the keyword hints and matching rules are predefined. Your column names determine the suggestions—use clear, semantic names for better auto-matching.

For technical details, see [Mapping Field Detection Algorithm](02-SYSTEM_DESIGN.md#mapping-field-detection-algorithm).

### Manual Mapping

If auto-suggestions are incorrect:

1. **Click dropdown** for each ACTUS attribute
2. **Select correct column** from list
3. **Or leave empty** if column not available (only cycleOfInterestPayment is optional)

### Required Fields for PAM

These fields must have mappings:

- ✓ **contractRole** - Your role in contract
- ✓ **currency** - Currency of contract
- ✓ **initialExchangeDate** - Contract start date
- ✓ **maturityDate** - Contract end date
- ✓ **notionalPrincipal** - Principal amount
- ✓ **nominalInterestRate** - Interest rate
- ✓ **dayCountConvention** - Day count method

Optional fields:

- ◯ **cycleOfInterestPayment** - Payment frequency (optional, can infer)

### Special Fields

**dayCountConvention** (Text Input)

Some ACTUS attributes don't come from CSV. Instead, enter directly:
- Enter one of: `A_365`, `A_360`, `30E_360`, `30_360`
- Use `A_365` if no policy-specific value is available

**cycleOfInterestPayment** (Column Selection)

Choose from CSV or leave empty for system defaults.
OnRamp normalizes common labels in this column ("Annual" -> P1Y, "Quarterly" -> P3M). ACTUS Native export then converts P1Y -> P1YL0.

### Example Mapping

| ACTUS Attribute | CSV Column | Value/Type |
|-----------------|-----------|-----------|
| contractRole | contractRole | Text (RPA, RPL, etc.) |
| currency | currency | Text (USD, EUR, etc.) |
| initialExchangeDate | startDate | Date (flexible format) |
| maturityDate | endDate | Date (flexible format) |
| notionalPrincipal | principal | Number (1000000) |
| nominalInterestRate | rate | Number (0.06 or 6) |
| dayCountConvention | (Text Input) | A_365, A_360, etc. |
| cycleOfInterestPayment | frequency | Text (Annual, P1Y, etc.) |

## Step 5: Validate Data

### Validation Process

System checks:

1. **Required fields present**
   - All mandatory fields have values
   - No empty required fields

2. **Data types correct**
   - Dates are valid
   - Numbers are numeric
   - Codes are ACTUS-compliant

3. **Value ranges valid**
   - Dates make sense (start < end)
   - Numbers are positive
   - Rates in reasonable range (0-1)

4. **Codes recognized**
   - contractRole is valid ACTUS code
   - currency is valid ISO 4217 code
   - dayCountConvention is valid ACTUS code

### Review Validation Results

**Success:**
- ✓ All validations passed
- ✓ Green checkmark displayed
- ✓ "Export" button enabled

**Errors:**
- ✗ List of validation errors shown
- ✗ Each error identifies field and issue
- ✗ "Export" button disabled

### Correcting Errors

If validation fails:

1. **Note error field** and reason
2. **Go back to mapping**
3. **Check CSV data** for issues:
   - Wrong column selected?
   - Data format incorrect?
   - Value out of range?
4. **Re-upload** or adjust mappings
5. **Re-validate**

### Common Validation Issues

| Error | Cause | Solution |
|-------|-------|----------|
| "Invalid date format" | Date can't be parsed | Use supported format (see Step 1) |
| "Invalid currency code" | Not ISO 4217 | Use 3-letter code (USD, EUR, GBP) |
| "Invalid role code" | Not ACTUS role | Use valid code (RPA, RPL, LRC, LRA, BOTH, BUY, SELL) |
| "Notional principal must be numeric" | Contains letters | Remove commas/$ but keep only numbers |
| "Interest rate invalid" | Out of reasonable range | Use 0-1 decimal or 0-100 percentage |

## Step 6: Export JSON

### Export Process

1. **Click "Export" button**
2. **System processes your data:**
   - Normalizes dates to ISO-8601
   - Converts numbers to proper types
   - Generates contract identity key (`contractIdentifier` in simple mode, `contractID` in ACTUS-native mode)
   - Creates ACTUS JSON
3. **View generated portfolio JSON**
4. **Download or copy**

> **Portfolio lightweight mode:** When exporting a portfolio, the full JSON is written to a temporary server-side file and a download token is returned immediately. The UI shows a summary (contracts generated, rows skipped) and a **Download as JSON** button that fetches the full file. Inline JSON preview and clipboard copy are not available in this mode.

### Generated JSON

Your export includes portfolio metadata plus generated contracts:

```json
{
   "portfolioIdentifier": "PORT_EXAMPLE_BOOK",
   "generatedBy": "actus-onramp",
   "generatedAt": "2026-03-14T12:00:00.000Z",
   "exportMode": "simple",
   "contracts": [
      {
         "contractIdentifier": "PAM_RPA_ab12cd34_1773490789382_1",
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
   ]
}
```

### Understanding the Export

| Field | Description | Format |
|-------|-------------|--------|
| portfolioIdentifier | Portfolio identifier | PORT_* |
| generatedBy | Generator metadata | actus-onramp |
| generatedAt | Generation timestamp | ISO 8601 datetime |
| exportMode | Export formatter | simple or actus-native |
| contracts[] | Contract list | ACTUS-compatible objects |

### Download Options

**1. Download JSON File**
- Button: "📥 Download JSON"
- Action: Browser downloads file to your computer
- Filename: editable in the UI before download
- For portfolio exports in lightweight mode, the file is fetched from the server download endpoint before saving

**2. Copy to Clipboard**
- Button: "📋 Copy to Clipboard"
- Action: JSON copied, ready to paste
- Use: Paste directly into applications
- Not available in portfolio lightweight mode (use Download instead)

### Data Lineage (Audit Trail)

The export page includes an **ACTUS Contract Audit Trail (Data Lineage)** container under the generated JSON.

- Collapsed by default (expand when needed)
- Shows ACTUS Field → CSV Column → Source Value
- Includes source filename and row index per contract
- Uses a two-column card layout for easier scanning

This provides deterministic traceability for audit and regulatory review.

### Using Exported JSON

After export, use JSON for:

1. **ACTUS Service Integration**
   - Upload to ACTUS engine
   - Validate against ACTUS rules
   - Calculate contract metrics

2. **Data Interchange**
   - Share with partners
   - Integrate with other systems
   - Store in JSON database

3. **Further Processing**
   - Feed into risk models
   - Use for reporting
   - Integrate with trading systems

## Best Practices

### Data Preparation

1. **Validate CSV before upload**
   - Check headers are correct
   - Verify data makes sense
   - Ensure no encoding issues

2. **Use consistent formats**
   - Pick one date format (e.g., DD-MM-YY)
   - Use consistent decimal separator
   - Use consistent currency codes

3. **Include optional fields**
   - cycleOfInterestPayment helps validation
   - More fields = better mapping suggestions
   - Complete data = better error messages

### Mapping

1. **Review auto-suggestions**
   - Usually accurate if column names descriptive
   - Verify each mapping
   - Ask if unsure about a mapping

2. **Correct mapping errors early**
   - Wrong mapping creates wrong JSON
   - Validation catches many errors
   - But better to map correctly from start

3. **Document your mapping**
   - Note which columns map where
   - Useful if doing bulk imports
   - Can be standardized for your organization

### Validation

1. **Fix all validation errors**
   - Don't ignore warnings
   - All errors must be resolved
   - Can't export without passing validation

2. **Test with sample data**
   - Try small CSV with few rows
   - Verify output is correct
   - Then process full dataset

3. **Review output before use**
   - Spot-check exported JSON
   - Verify dates, amounts, rates
   - Ensure contract identity key looks reasonable (`contractIdentifier` for simple, `contractID` for ACTUS-native)

## Troubleshooting

See [FAQ & Troubleshooting](05-FAQ_TROUBLESHOOTING.md) for detailed troubleshooting guide.

---

**Last Updated:** 2026-03-15  
**Version:** 1.1.0
