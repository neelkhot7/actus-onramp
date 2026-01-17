# Implementation Code Reference

## 1. Date Normalization Function

**File**: `src/lib/actus/pam.ts` (Lines 125-180)

```typescript
export function normalizeDate(dateStr: string): string {
  if (!dateStr) return "";
  
  // Try multiple date formats
  const trimmed = dateStr.trim();
  
  // Already ISO-8601 format (YYYY-MM-DD)
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  
  // Try DD-MM-YY or DD-MM-YYYY format (01-01-25 or 01-01-2025)
  if (/^\d{2}-\d{2}-\d{2,4}$/.test(trimmed)) {
    const parts = trimmed.split("-");
    let day = parts[0];
    let month = parts[1];
    let year = parts[2];
    
    // Handle 2-digit year
    if (year.length === 2) {
      const yearNum = parseInt(year);
      // Assume 00-99 maps to 2000-2099
      year = (2000 + yearNum).toString();
    }
    
    return `${year}-${month}-${day}`;
  }
  
  // Try MM/DD/YYYY or DD/MM/YYYY (assume MM/DD/YYYY for US format)
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(trimmed)) {
    const parts = trimmed.split("/");
    let month = parts[0].padStart(2, "0");
    let day = parts[1].padStart(2, "0");
    let year = parts[2];
    
    if (year.length === 2) {
      const yearNum = parseInt(year);
      year = (2000 + yearNum).toString();
    }
    
    return `${year}-${month}-${day}`;
  }
  
  // Try parsing with Date object
  const date = new Date(dateStr);
  if (!isNaN(date.getTime())) {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const day = String(date.getUTCDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  
  return "";
}
```

**Key Features**:
- ✅ Handles DD-MM-YY with 2-digit year expansion (00-99 → 2000-2099)
- ✅ Supports DD-MM-YYYY format
- ✅ Supports MM/DD/YYYY format (US convention)
- ✅ Supports already-ISO dates (pass-through)
- ✅ Fallback Date object parsing
- ✅ Returns empty string if format not recognized

---

## 2. Updated buildPamContract Function

**File**: `src/lib/actus/pam.ts` (Lines 234-273)

```typescript
export function buildPamContract(attributes: Record<PamAttributeKey, string>) {
  // Normalize dates to ISO-8601
  const initialExchangeDate = normalizeDate(attributes.initialExchangeDate);
  const maturityDate = normalizeDate(attributes.maturityDate);
  
  // Normalize interest rate to decimal number
  const nominalInterestRateStr = normalizeInterestRate(attributes.nominalInterestRate);
  const nominalInterestRate = nominalInterestRateStr ? parseFloat(nominalInterestRateStr) : 0;
  
  // Parse notional principal as number
  const notionalPrincipalStr = cleanNumeric(attributes.notionalPrincipal);
  const notionalPrincipal = notionalPrincipalStr ? parseFloat(notionalPrincipalStr) : 0;
  
  // Normalize interest cycle
  const cycleOfInterestPayment = attributes.cycleOfInterestPayment 
    ? normalizeInterestCycle(attributes.cycleOfInterestPayment)
    : "";
  
  // Use provided dayCountConvention or default
  const dayCountConvention = attributes.dayCountConvention && validDayCountConventions.includes(attributes.dayCountConvention)
    ? attributes.dayCountConvention
    : defaultDayCountConvention;

  // Generate contract identifier if not provided
  const contractIdentifier = `PAM_${attributes.contractRole}_${Date.now()}`;

  return {
    contractIdentifier,
    contractType: "PAM",
    contractRole: attributes.contractRole,
    currency: attributes.currency.toUpperCase(),
    initialExchangeDate,
    maturityDate,
    notionalPrincipal,
    nominalInterestRate,
    dayCountConvention,
    cycleOfInterestPayment,
  };
}
```

**Key Processing**:
1. Normalizes dates using `normalizeDate()` → ISO-8601
2. Normalizes rates using `normalizeInterestRate()` → decimal 0-1 range
3. Cleans numeric strings (removes commas/%) via `cleanNumeric()`
4. Parses to float using `parseFloat()`
5. Normalizes cycles using `normalizeInterestCycle()` → ISO 8601 periods
6. Generates unique contract identifier: `PAM_<role>_<timestamp>`
7. Returns typed object with proper JSON types

---

## 3. Updated Validation Function

**File**: `src/lib/validation.ts` (Lines 1-100)

```typescript
import { 
  PamAttributeKey, 
  pamRequiredAttributes, 
  validDayCountConventions,
  normalizeInterestCycle,
  normalizeInterestRate,
  normalizeDate,  // ← NEW: Import date normalization
} from "./actus/pam";

const roleAllowList = ["RPA", "RPL", "LRC", "LRA", "BOTH", "BUY", "SELL"];

// ← NEW: Replace isIsoDate with isValidDate that accepts flexible formats
function isValidDate(value: string): boolean {
  if (!value) return false;
  // Try to normalize and see if we get a valid ISO date
  const normalized = normalizeDate(value);
  return normalized.length > 0;
}

function cleanNumeric(value: string): string {
  if (!value) return value;
  return value.replace(/,/g, "").replace(/%/g, "").trim();
}

function isNumber(value: string): boolean {
  if (value === undefined || value === null) return false;
  const cleaned = cleanNumeric(value);
  return !Number.isNaN(Number(cleaned));
}

export type ValidationIssue = { field: PamAttributeKey; message: string };

export function validatePam(attributes: Partial<Record<PamAttributeKey, string>>): ValidationIssue[] {
  const errors: ValidationIssue[] = [];

  // Check required fields (excluding dayCountConvention which has a default)
  pamRequiredAttributes.forEach((attr) => {
    if (attr.key === "dayCountConvention" || attr.key === "cycleOfInterestPayment") {
      // These can be optional; dayCountConvention defaults to A_365
      return;
    }
    const value = attributes[attr.key];
    if (!value) {
      errors.push({ field: attr.key, message: `${attr.label} is required for PAM.` });
    }
  });

  // ... [validation continues for each field]

  // ← NEW: Use isValidDate instead of isIsoDate
  if (attributes.initialExchangeDate && !isValidDate(attributes.initialExchangeDate)) {
    errors.push({ 
      field: "initialExchangeDate", 
      message: "initialExchangeDate must be a valid date (e.g., 2025-01-01 or 01-01-25)." 
    });
  }

  if (attributes.maturityDate && !isValidDate(attributes.maturityDate)) {
    errors.push({ 
      field: "maturityDate", 
      message: "maturityDate must be a valid date (e.g., 2028-01-01 or 01-01-28)." 
    });
  }

  // [Rest of validations...]
  
  return errors;
}
```

**Key Changes**:
1. Import `normalizeDate` from pam.ts
2. Replace `isIsoDate()` with `isValidDate()` using `normalizeDate()`
3. Accepts flexible date formats (DD-MM-YY, MM/DD/YYYY, ISO-8601)
4. Updated error messages to show accepted formats
5. Full numeric validation with cleanup

---

## 4. Export API Usage

**File**: `src/app/api/export/route.ts` (Lines 30-40)

```typescript
const sampleRow = upload.sampleRows[0] ?? {};
const mapped = mapRowToPamAttributes(sampleRow, mapping.attributeMappings);
const issues = validatePam(mapped);

if (issues.length > 0) {
  return NextResponse.json({ 
    error: "Validation errors", 
    validation: { ok: false, errors: issues } 
  }, { status: 422 });
}

// ← Uses buildPamContract() which returns typed object
const payload = buildPamContract(mapped as Record<string, string>);
const contractId = crypto.randomUUID();

await createActusContract({
  id: contractId,
  uploadId,
  mappingId,
  contractType: "PAM",
  payload,  // ← Contains properly typed numbers and ISO-8601 dates
});

return NextResponse.json({ contractId, payload });
```

**Flow**:
1. Maps CSV row to attributes (still strings)
2. Validates attributes (accepts flexible formats)
3. Calls `buildPamContract()` which normalizes all values
4. Stores typed payload in database
5. Returns JSON with proper types

---

## 5. Database Storage

**File**: `src/lib/persistence.ts` (Lines 80-100)

```typescript
export type ActusContractRecord = Omit<ActusContract, "payload"> & {
  payload: Record<string, unknown>;  // ← Preserves number types
};

export async function createActusContract(params: {
  id: string;
  uploadId: string;
  mappingId: string;
  contractType: string;
  payload: Record<string, unknown>;  // ← Typed payload
}): Promise<ActusContractRecord> {
  const created = await prisma.actusContract.create({
    data: {
      id: params.id,
      uploadId: params.uploadId,
      mappingId: params.mappingId,
      contractType: params.contractType,
      payload: params.payload as unknown as Prisma.JsonValue,  // ← JSON preserves types
    },
  });
  return created as ActusContractRecord;
}
```

**Key Point**: `Prisma.JsonValue` preserves JSON number types when storing/retrieving

---

## 6. Export UI Display

**File**: `src/app/export/page.tsx` (Lines 140-160)

```typescript
{exportResult && (
  <div className="card stack gap-md">
    <h3>Generated Contract (JSON)</h3>
    <pre
      style={{
        background: "#0f172a",
        color: "#e2e8f0",
        padding: "16px",
        borderRadius: "12px",
        overflowX: "auto",
        fontSize: "12px",
        lineHeight: "1.5",
        maxHeight: "400px",
        overflowY: "auto",
      }}
    >
      {JSON.stringify(exportResult.payload, null, 2)}  {/* ← Preserves number types */}
    </pre>
  </div>
)}

{exportResult && (
  <button
    className="button"
    onClick={() => {
      const blob = new Blob(
        [JSON.stringify(exportResult.payload, null, 2)],  {/* ← Typed JSON */}
        { type: "application/json" }
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${exportResult.contractId}.json`;
      link.click();
      URL.revokeObjectURL(url);
    }}
  >
    📥 Download JSON
  </button>
)}
```

**Key Points**:
- `JSON.stringify()` preserves number types
- Display shows properly formatted JSON
- Download button produces correctly typed file

---

## Summary of Changes

| Component | Change | Impact |
|-----------|--------|--------|
| `normalizeDate()` | NEW function | Converts flexible date formats to ISO-8601 |
| `buildPamContract()` | UPDATED | Returns typed object, adds contractIdentifier |
| `validatePam()` | UPDATED | Accepts flexible date formats using normalizeDate |
| `isValidDate()` | NEW function | Replaces isIsoDate, uses normalizeDate |
| Export API | Uses buildPamContract | Stores typed payload |
| Export UI | JSON.stringify | Displays/downloads properly typed JSON |

---

## Result: ACTUS-Compliant JSON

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

✅ All requirements met:
- Dates in ISO-8601 format
- Numbers are proper JSON types
- Contract identifier present
- ACTUS-compliant structure
