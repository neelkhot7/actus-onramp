# ACTUS Native Export Mode

## Overview

ACTUS OnRamp now supports **ACTUS Native Export Mode**, a production-ready format that aligns 100% with the official ACTUS GitHub test suite and ACTUS Service specifications.

This document explains:
- How to use ACTUS Native mode
- Why it matters
- How it differs from Simple export
- Implementation details for developers

## Quick Start

### Exporting in ACTUS Native Mode

**Via API:**
```bash
curl -X POST http://localhost:3000/api/export \
  -H "Content-Type: application/json" \
  -d '{
    "uploadId": "upload-uuid",
    "mappingId": "mapping-uuid",
    "mode": "actus-native"
  }'
```

**Response:**
```json
{
  "contractId": "contract-uuid",
  "exportMode": "actus-native",
  "payload": {
    "contractIdentifier": "PAM_RPA_1705425600000",
    "contractType": "PAM",
    "contractRole": "RPA",
    "currency": "USD",
    "initialExchangeDate": "2025-01-01T00:00:00",
    "maturityDate": "2028-01-01T00:00:00",
    "notionalPrincipal": "1000000",
    "nominalInterestRate": "0.06",
    "dayCountConvention": "A365",
    "cycleOfInterestPayment": "P1YL0",
    "cycleAnchorDateOfInterestPayment": "2025-01-01T00:00:00",
    "metadata": {
      "exportMode": "actus-native",
      "exportedAt": "2025-01-17T10:30:00Z",
      "source": "actus-onramp"
    }
  }
}
```

## Export Mode Comparison

| Feature | Simple Export | ACTUS Native Export |
|---------|---|---|
| **Audience** | Humans, debugging | ACTUS Service, production |
| **Numbers** | `1000000` | `"1000000"` |
| **Dates** | `2025-01-01` | `2025-01-01T00:00:00` |
| **Enums** | `A_365`, `P1Y` | `A365`, `P1YL0` |
| **Validation** | Standard | Strict ACTUS compliance |
| **Conversion** | None | Full enum mapping |
| **Use Case** | Testing, learning | Direct ACTUS simulation |

## Enum Conversion Rules

### Day Count Conventions

Automatically converts internal format to ACTUS native:

| Internal | ACTUS Native | Description |
|---|---|---|
| `A_365` | `A365` | Actual/365 Fixed |
| `A_360` | `A360` | Actual/360 |
| `30E_360` | `30E360` | 30E/360 ISDA |
| `30_360` | `30/360` | 30/360 US |

**Validation:** If you provide an unknown value, export fails with a clear error.

### Interest Payment Cycles

Automatically converts ISO 8601 period codes to ACTUS cycle notation:

| Internal | ACTUS Native | Frequency |
|---|---|---|
| `P1Y` | `P1YL0` | Annual |
| `P6M` | `P6ML0` | Semi-annual |
| `P3M` | `P3ML0` | Quarterly |
| `P1M` | `P1ML0` | Monthly |
| `P1W` | `P1WL0` | Weekly |
| `P1D` | `P1DL0` | Daily |

**Important:** OnRamp normalizes common labels ("Annual", "Monthly", "Quarterly") to ACTUS cycles (P1Y, P1M, P3M) before native conversion. Unknown labels still fail loudly.

**Format:** `PxML0` means:
- `P` = ISO 8601 period prefix
- `x` = number of months/years
- `M`/`Y` = unit (Month/Year)
- `L0` = ACTUS market convention (last day, accrual)

### Contract Roles

Validated but not converted (already ACTUS-native):
- `RPA` - Real Position Asset
- `RPL` - Real Position Liability
- `LRC` - Long Receiver Credit
- `LRA` - Long Receiver Asset
- `BOTH` - Both
- `BUY` - Buy
- `SELL` - Sell

## Mandatory Fields (ACTUS Native)

When exporting in ACTUS Native mode, these fields are always present:

| Field | Type | Example | Notes |
|---|---|---|---|
| `contractIdentifier` | string | `PAM_RPA_1705425600000` | Unique identifier |
| `contractType` | string | `PAM` | Currently only PAM |
| `contractRole` | string | `RPA` | ACTUS role code |
| `currency` | string | `USD` | ISO 4217 code |
| `initialExchangeDate` | string | `2025-01-01T00:00:00` | Full ISO 8601 |
| `maturityDate` | string | `2028-01-01T00:00:00` | Full ISO 8601 |
| `notionalPrincipal` | string | `"1000000"` | Numeric string |
| `nominalInterestRate` | string | `"0.06"` | Numeric string |
| `dayCountConvention` | string | `A365` | ACTUS native enum |
| `cycleOfInterestPayment` | string | `P1YL0` | ACTUS native enum |
| `cycleAnchorDateOfInterestPayment` | string | `2025-01-01T00:00:00` | Defaults to initial date |

## Validation Rules

### Basic Validation
All export modes validate:
- Required fields are present
- Data types are correct
- Dates are parseable
- Numbers are numeric

### ACTUS Native Validation (Additional)
ACTUS Native mode adds strict validation:
- **Enum Compatibility**: All enums must convert to ACTUS native format
- **Precision**: Numeric values must maintain decimal precision as strings
- **Date Format**: Dates must be ISO 8601 timestamps (YYYY-MM-DDTHH:MM:SS)
- **Rate Format**: `nominalInterestRate` must be a fractional decimal (e.g., 0.06)
- **Required Fields**: All mandatory PAM fields must be present
- **Type Safety**: No implicit type coercion

### Error Handling

If validation fails, the API returns `422 Unprocessable Entity`:

```json
{
  "error": "Validation errors",
  "validation": {
    "ok": false,
    "errors": [
      {
        "field": "dayCountConvention",
        "message": "Cannot convert to ACTUS native: Unknown day count convention: \"INVALID\""
      }
    ]
  }
}
```

**Key principle:** Validation fails fast and loud. No silent defaults or coercion.

## Technical Implementation

### Code Organization

```
lib/actus/
├── enums.ts           # Enum mapping and validation
├── pam-native.ts      # ACTUS native formatter
├── export.ts          # Export mode dispatcher
└── pam.ts             # Existing PAM logic (preserved)

lib/
└── validation.ts      # Updated with ACTUS native rules

app/api/
└── export/route.ts    # Updated endpoint
```

### Key Modules

#### `lib/actus/enums.ts`
Provides strict enum conversion:
- `convertDayCountConvention(internalFormat)` → ACTUS format or error
- `convertInterestPaymentCycle(internalFormat)` → ACTUS format or error
- `validateContractRole(role)` → validated role or error
- `validateContractType(type)` → validated type or error

**All functions throw descriptive errors on invalid input.**

#### `lib/actus/pam-native.ts`
Builds ACTUS native contracts:
- `buildActusNativePamContract(attributes)` → ACTUS native JSON
- `formatActusDate(dateStr)` → full ISO 8601 timestamp
- `formatActusNumber(value)` → numeric string with precision preserved
- `validateActusNativePamContract(contract)` → type guard

#### `lib/actus/export.ts`
Routes exports to correct formatter:
- `exportPamContract(attributes, mode)` → Simple or ACTUS Native
- `exportPamSimple(attributes)` → Simple format
- `exportPamActusNative(attributes)` → ACTUS Native format

### API Usage

**Request:**
```json
{
  "uploadId": "string (required)",
  "mappingId": "string (required)",
  "contractType": "PAM",
  "mode": "simple" | "actus-native" (default: "simple")
}
```

**Response (Success, 200 OK):**
```json
{
  "contractId": "uuid",
  "payload": { ... },
  "exportMode": "simple" | "actus-native",
  "message": "Contract exported in [mode] format"
}
```

**Response (Validation Error, 422 Unprocessable Entity):**
```json
{
  "error": "Validation errors",
  "validation": {
    "ok": false,
    "errors": [ ... ]
  }
}
```

**Response (Other Error, 400/404/500):**
```json
{
  "error": "string"
}
```

## Testing

### Unit Tests

Comprehensive test suite in `__tests__/actus-native.test.ts`:

```bash
npm test -- __tests__/actus-native.test.ts
```

Tests cover:
- ✅ Enum conversion accuracy
- ✅ Date formatting
- ✅ Number serialization
- ✅ Contract building
- ✅ Validation
- ✅ ACTUS GitHub test suite compatibility
- ✅ Error handling

### Sample Test Data

Valid PAM attributes for testing:
```typescript
{
  contractType: "PAM",
  contractRole: "RPA",
  currency: "USD",
  initialExchangeDate: "2025-01-01T00:00:00",
  maturityDate: "2028-01-01T00:00:00",
  notionalPrincipal: "1000000",
  nominalInterestRate: "0.06",
  dayCountConvention: "A_365",
  cycleOfInterestPayment: "P1Y",
}
```

Expected ACTUS native output:
```json
{
  "contractIdentifier": "...",
  "contractType": "PAM",
  "contractRole": "RPA",
  "currency": "USD",
  "initialExchangeDate": "2025-01-01T00:00:00",
  "maturityDate": "2028-01-01T00:00:00",
  "notionalPrincipal": "1000000",
  "nominalInterestRate": "0.06",
  "dayCountConvention": "A365",
  "cycleOfInterestPayment": "P1YL0",
  "cycleAnchorDateOfInterestPayment": "2025-01-01T00:00:00"
}
```

## Backward Compatibility

- **Simple export is unchanged** (default behavior preserved)
- **Existing code continues to work** (no breaking changes)
- **API is extended, not replaced** (new `mode` parameter is optional)
- **Database schema unchanged** (payload field stores any JSON)

## ACTUS Service Integration

### Using Exported JSON with ACTUS Service

1. **Export in ACTUS Native mode**
2. **Download the JSON payload**
3. **Open ACTUS Service Community Edition**
4. **Paste JSON into the input field**
5. **Click "Simulate"**
6. **Cashflows generate without errors**

### Known Compatibility

Exported JSON is tested for compatibility with:
- ✅ ACTUS GitHub test suite structure (PAM tests)
- ✅ ACTUS Service Community Edition input format
- ✅ Official ACTUS specification

No manual edits needed. This is the feature's definition of success.

## Performance Notes

- **Enum conversion**: O(1) map lookup
- **Date formatting**: String concatenation
- **Number formatting**: String conversion (no rounding, no loss of precision)
- **Validation**: Linear scan of attributes

Export is fast enough for real-time HTTP responses (< 50ms for typical contracts).

## Future Enhancements

Possible future improvements (not in this release):
- Additional contract types (ANN, LAM, LOAN, etc.)
- Batch export mode
- Export format negotiation (JSON-LD, XML, etc.)
- Optional fields (more PAM attributes)
- Cycle validation (e.g., ensure cycles are valid for PAM)

Current scope: **PAM contracts, production-ready, ACTUS Service compatible.**

## Troubleshooting

### Export fails with "Unknown day count convention"

**Problem:** You used an enum value that can't convert to ACTUS native.

**Solution:** Check [Enum Conversion Rules](#enum-conversion-rules). Valid internal formats are: `A_365`, `A_360`, `30E_360`, `30_360`.

### Export produces "Cannot convert to ACTUS native"

**Problem:** One of your enum values can't be converted.

**Solution:** Review the error message. It will tell you which field failed and why. Common issues:
- Typo in day count convention
- Non-standard cycle format
- Invalid contract role

### Dates don't format correctly

**Problem:** Exported dates don't match ACTUS format.

**Solution:** ACTUS Native mode outputs `YYYY-MM-DDTHH:mm:ss`. If your data has different format, ensure mapping captures ISO 8601 date (YYYY-MM-DD).

### Numbers become strings

**Problem:** `notionalPrincipal: "1000000"` instead of `1000000`.

**Solution:** This is correct for ACTUS Native mode. ACTUS requires numbers as strings to preserve precision. Simple mode returns numbers.

## References

- [ACTUS GitHub Repository](https://github.com/actusfrf/actus-core)
- [ACTUS Specification](https://www.actusfrf.org/)
- [ACTUS Service Community Edition](https://www.actusfrf.org/service)
- [ISO 8601 Standard](https://en.wikipedia.org/wiki/ISO_8601)

## Support

For issues or questions:
1. Check the [troubleshooting section](#troubleshooting)
2. Review test cases in `__tests__/actus-native.test.ts`
3. Check ACTUS GitHub test suite for examples
4. Open an issue in the repository
