# FAQ & Troubleshooting

Frequently asked questions and solutions for common issues.

---

## ACTUS OnRamp

> **Developed by [Neel Khot](https://github.com/neelkhot7) and [Rahel Pereira](https://github.com/rahelpereira)**
> for the **ACTUS Algorithmic Financial Contracts Use Case Competition**
>
> *Shaping the Future of Finance with Machine-executable, Single-source-of-truth Algorithmic Financial Contracts.*

---

## Table of Contents

1. [General Questions](#general-questions)
2. [Upload Issues](#upload-issues)
3. [Mapping Issues](#mapping-issues)
4. [Validation Errors](#validation-errors)
5. [Export Issues](#export-issues)
6. [ACTUS-Specific Questions](#actus-specific-questions)
7. [Performance Questions](#performance-questions)

## General Questions

### Q: What is ACTUS?
**A:** ACTUS (Algorithmic Contract Types Unified Standard) is an international standard for representing standardized financial contracts in a machine-readable format. It enables automated processing of contracts across different systems.

### Q: What contracts can ACTUS OnRamp process?
**A:** Currently, ACTUS OnRamp supports **PAM (Principal At Maturity)** contracts, which include:
- Fixed-rate bonds
- Traditional bank loans
- Corporate notes
- Government bonds with fixed coupons
- Any contract with fixed principal repaid at maturity and regular interest payments

Future versions will support SWAP, BOND, and other contract types.

### Q: Can I process multiple contracts at once?
**A:** Yes. You can upload CSV/XLSX/JSON files containing multiple rows. In portfolio mode, you can attach multiple uploads to one portfolio and export them together.

### Q: Is my data secure?
**A:** Data is stored in PostgreSQL via Prisma. No external third-party file storage is used by default. For production deployment, implement:
- HTTPS encryption
- Database backups
- Access controls

### Q: Can I edit data after export?
**A:** You can download the JSON and edit manually. For bulk edits, update your CSV and re-upload.

### Q: How do I undo an export?
**A:** Exports are permanent. To undo:
1. Don't use the exported JSON
2. Fix your data
3. Re-upload and re-export

---

## Upload Issues

### Q: "Could not parse uploaded file" error
**A:** Your source file could not be parsed. Check:
- ✓ File extension is `.csv`, `.xlsx`, or `.json`
- ✓ Delimiters and headers are valid (for CSV)
- ✓ Worksheet contains tabular data (for XLSX)
- ✓ JSON is an array of objects or a supported wrapped structure

**Example valid CSV:**
```csv
contractRole,currency,initialExchangeDate,maturityDate,notionalPrincipal,nominalInterestRate
RPA,USD,2025-01-01,2028-01-01,1000000,0.06
```

### Q: "No headers found" error
**A:** Your CSV doesn't have a header row. First row must contain column names, not data.

**Incorrect:**
```csv
RPA,USD,2025-01-01,2028-01-01,1000000,0.06
```

**Correct:**
```csv
contractRole,currency,initialExchangeDate,maturityDate,notionalPrincipal,nominalInterestRate
RPA,USD,2025-01-01,2028-01-01,1000000,0.06
```

### Q: "No data rows found" error
**A:** Your CSV has headers but no data. Add at least one data row.

### Q: "File too large" error
**A:** File exceeds 10MB limit. For larger files:
1. Split into multiple CSVs
2. Process each separately or attach them to a portfolio
3. Contact admin to increase limit

### Q: File uploads but nothing appears
**A:** Your browser might be blocking file operations. Try:
- Clear browser cache
- Try different browser
- Check browser console for errors (F12 → Console)

---

## Mapping Issues

### Q: Auto-suggestions are wrong
**A:** The system suggests based on column names. If suggestions are incorrect:
1. Manually select correct column in dropdown
2. Or update CSV headers to match keywords:
   - Use "currency" instead of "ccy"
   - Use "initialExchangeDate" instead of "date"
   - Use "notionalPrincipal" instead of "amount"

**Better column names for auto-suggestion:**
```csv
contractRole,currency,initialExchangeDate,maturityDate,notionalPrincipal,nominalInterestRate
```

### Q: I don't have a column for every field
**A:** That's OK. Some fields are optional or can be set to defaults:
- `cycleOfInterestPayment` - Can leave empty
- Other fields - Can leave unmapped if not available

But **required fields** must have mappings:
- contractRole
- currency
- initialExchangeDate
- maturityDate
- notionalPrincipal
- nominalInterestRate
- dayCountConvention

**Note:** If your CSV uses labels like "Annual" for interest cycles, OnRamp normalizes them to ACTUS cycle codes (P1Y, P3M, P6M) before export.

### Q: Can I use the same column twice?
**A:** Yes, the system allows it (though not recommended). Each ACTUS field can map to the same CSV column if needed.

### Q: What does "dayCountConvention" do?
**A:** It's a required text input (not a column selection). It specifies how to count days for interest accrual:
- `A_365` - Actual/365 Fixed (default, most common)
- `A_360` - Actual/360 (US government)
- `30E_360` - 30E/360 ISDA (European)
- `30_360` - 30/360 US (US corporate)

---

## Validation Errors

### Q: "Invalid date format"
**A:** Date can't be parsed. Use one of these formats:
- `2025-01-01` (ISO-8601) ← **Recommended**
- `01-01-25` (DD-MM-YY)
- `01-01-2025` (DD-MM-YYYY)
- `01/01/2025` (MM/DD/YYYY)

**Common mistakes:**
- ✗ `01/01/25` (ambiguous - which is month/day?)
- ✗ `2025/01/01` (uses slashes instead of dashes)
- ✗ `January 1, 2025` (spelled out month)

### Q: "Invalid currency code"
**A:** Currency must be ISO 4217 3-letter code. Use:
- USD, EUR, GBP, JPY, CHF, CAD, AUD, NZD, SGD, HKD, etc.

**Common mistakes:**
- ✗ `$` (just symbol)
- ✗ `American Dollar` (spelled out)
- ✗ `US` (only 2 letters)
- ✗ `usd` (not uppercase)

### Q: "Invalid contractRole"
**A:** Contract role must be an ACTUS code. Use:
- RPA (Real Position Asset) - You own it
- RPL (Real Position Liability) - You owe it
- LRC, LRA, BOTH, BUY, SELL

**Common mistakes:**
- ✗ `Lender` (use RPA instead)
- ✗ `Borrower` (use RPL instead)
- ✗ `rpa` (not lowercase)

### Q: "Notional principal must be numeric"
**A:** Principal field contains non-numeric characters. Remove letters/symbols:

**Incorrect:**
- ✗ `$1,000,000`
- ✗ `1M` (1 million)
- ✗ `1 thousand`

**Correct:**
- ✓ `1000000`
- ✓ `1,000,000`
- ✓ `1000000.50`

### Q: "Interest rate invalid"
**A:** Rate must be numeric. Use:
- Decimal: `0.06` (0 to 1)
- Percentage: `6` or `6%` (will be converted)

**Incorrect:**
- ✗ `6% per annum` (has extra text)
- ✗ `Six percent` (spelled out)
- ✗ `150%` (unrealistic, might be rejected)

### Q: "Validation errors - dayCountConvention"
**A:** Day count code not recognized. Use exactly:
- `A_365`
- `A_360`
- `30E_360`
- `30_360`

**Common mistakes:**
- ✗ `Actual/365` (use `A_365`)
- ✗ `a_365` (not lowercase)
- ✗ `A365` (missing underscore)

### Q: "All validation passed" but can't export
**A:** There might be a different error in the export step. Check:
1. Re-validate to confirm
2. Review all required fields are present
3. Check for any error messages in export step

---

## Export Issues

### Q: "Validation errors during export"
**A:** This means data passed preview validation but failed full validation. This shouldn't happen - please report it.

In the meantime:
1. Go back to mapping
2. Double-check all values
3. Re-validate
4. Try exporting again

### Q: JSON looks wrong
**A:** Review the exported JSON against these requirements:

```json
{
  "contractIdentifier": "PAM_RPA_1705520400000",  // Should start with "PAM_"
  "contractType": "PAM",                         // Should always be "PAM"
  "contractRole": "RPA",                         // Should be RPA, RPL, etc.
  "currency": "USD",                             // Should be 3-letter code
  "initialExchangeDate": "2025-01-01",          // Should be YYYY-MM-DD
  "maturityDate": "2028-01-01",                 // Should be YYYY-MM-DD
  "notionalPrincipal": 1000000,                 // Should be number, not string
  "nominalInterestRate": 0.06,                  // Should be decimal 0-1
  "dayCountConvention": "A_365",                // Should be valid code
  "cycleOfInterestPayment": "P1Y"               // Should be P... format
}
```

### Q: Why were some rows skipped during export?
**A:** Portfolio export is fault-tolerant. Invalid rows are listed under **Skipped Rows** with field-specific reasons, while valid rows are still exported. Only the files uploaded in the current session are processed — rows from previous exports of the same portfolio are not counted again.

### Q: What is Data Lineage and where do I see it?
**A:** Data lineage is the audit trail shown below generated JSON in the export page. Expand the section to see:
- ACTUS field
- Source column
- Original source value

This helps explain exactly where each contract attribute came from. Data lineage is not available in portfolio lightweight mode.

### Q: Can't download JSON
**A:** Try:
1. Check if pop-ups are blocked (browser settings)
2. For portfolio exports, use the **Download as JSON** button (lightweight mode doesn't support clipboard copy)
3. Try "Copy to Clipboard" instead (single-file exports only)
4. Paste into text editor and save manually
5. Try different browser

### Q: "Copy to Clipboard" doesn't work
**A:** This is a browser security feature. For portfolio exports, clipboard copy is intentionally disabled — use **Download as JSON** instead. For single-file exports, try:
1. Save as file using "Download JSON"
2. Manually select and copy the displayed JSON
3. Check browser permissions for clipboard access

### Q: The export page shows "Lightweight mode enabled" — what does that mean?
**A:** For large portfolio exports the system writes the full JSON to a temporary server file and returns a summary immediately, avoiding a 3+ minute browser hang. The **Download as JSON** button fetches and saves the complete file. Inline JSON preview, clipboard copy, and inline simulation are not available in this mode — they are only available for single-file exports.

---

## ACTUS-Specific Questions

### Q: What is `contractIdentifier` vs `contractID`?
**A:** Both refer to the same logical contract identity. Key name depends on export mode:

- Simple export uses `contractIdentifier`
- ACTUS-native export uses `contractID`

Typical generated format: `PAM_<role>_<source>_<timestamp>_<row>`

Components:
- `PAM` - Contract type
- `<role>` - Contract role
- Remaining suffix - Source/time/row uniqueness

### Q: What's the difference between contractRole values?
**A:**
- **RPA** - You own/hold the contract (it's an asset to you)
- **RPL** - You owe/issued the contract (it's a liability to you)
- **LRC** - You have a legal receivable position
- **LRA** - You have a legal asset position

**Examples:**
- You own a bond → RPA
- You issued a loan → RPL
- You're the lender → RPA
- You're the borrower → RPL

### Q: What day count convention should I use?
**A:** Depends on contract type:
- **A_365** (default) - Most common, standard
- **A_360** - US government bonds
- **30E_360** - European instruments
- **30_360** - US corporate bonds

If unsure, use **A_365**.

### Q: What's cycleOfInterestPayment?
**A:** How often interest is paid/accrues:
- **P1Y** (Annual) - Once per year
- **P6M** (Semi-annual) - Twice per year
- **P3M** (Quarterly) - Four times per year
- **P1M** (Monthly) - Twelve times per year

System converts: `Annual` → `P1Y`, `Quarterly` → `P3M`, etc.

### Q: Can I have multiple payment frequencies in one file?
**A:** Yes, each contract can have its own cycle. Specify in CSV column or use same for all.

### Q: Are there any limitations on contract values?
**A:** ACTUS requires:
- ✓ Positive principal
- ✓ Realistic interest rates (0-1 after normalization)
- ✓ Start date < maturity date
- ✓ Dates 1900-2200 range

Extremely large numbers (>10^15) might cause precision issues.

---

## Performance Questions

### Q: How fast is processing?
**A:** Typical times per step:

| Step | Typical Time |
|------|-------------|
| Upload CSV (50–1,200 rows) | < 200ms |
| Upload CSV (8,000 rows) | < 1s |
| Mapping (save) | < 50ms |
| Validation (per file) | < 100ms |
| Export — single file (50 rows) | < 100ms |
| Export — single file (1,200 rows) | < 500ms |
| Export — portfolio lightweight (9,250 rows across 3 files) | 2–5 seconds |
| Download token fetch (full JSON) | depends on file size |

**Total single-file workflow (50 rows):** ~500ms end-to-end.

### Q: Why does portfolio export take a few seconds even in lightweight mode?
**A:** The server must map, normalize, validate, and build an ACTUS contract object for every row across all uploaded files before writing the result. For 9,250 rows this is ~2–5 seconds. The lightweight path avoids sending the entire JSON over the wire in one response — instead it writes the file server-side and gives you a download token immediately, so the browser never hangs.

### Q: Can I process large files?
**A:** Maximum file size is 10MB per upload. For larger datasets:
1. Split into multiple CSVs (1,000–5,000 rows each recommended)
2. Attach each to the same portfolio in a single session
3. Export the portfolio using the lightweight path

### Q: Can I process thousands of contracts?
**A:** Yes. Portfolio mode is designed for this — upload multiple files (e.g. the included 50-row, 1,200-row, and 8,000-row demo sets) and export them together. The lightweight export processes all rows server-side and saves the result to a downloadable file without blocking the browser.

### Q: Does the system save my data?
**A:** Yes, all uploads, mappings, and contracts are saved to the local database and persist between sessions.

**To clear data:**
- Delete the local database: `rm prisma/dev.db`
- Or contact your admin for a full reset

> **Note:** Export download tokens (lightweight mode) are stored in the server's temp directory and are not persisted across server restarts. If the server restarts, regenerate the export to get a fresh download link.

---

## Getting More Help

### Resources

1. **Quick Start**: [Getting Started Guide](00-GETTING_STARTED.md)
2. **Detailed Steps**: [Usage Guide](01-USAGE_GUIDE.md)
3. **Data Formats**: [Data Format Guide](04-DATA_FORMAT_GUIDE.md)
4. **Technical Details**: [System Design](02-SYSTEM_DESIGN.md)
5. **API Docs**: [API Reference](03-API_REFERENCE.md)

### Reporting Issues

When reporting an issue, include:
1. What you tried to do
2. What error you got
3. Your CSV (redacted if sensitive)
4. Your browser/OS
5. Steps to reproduce

### Contact

- Check documentation first
- Review this FAQ
- Create detailed problem report

---

**Last Updated:** 2026-03-15  
**Version:** 1.1.0
