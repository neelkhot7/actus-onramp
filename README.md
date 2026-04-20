## ACTUS OnRamp

> **Developed by [Neel Khot](https://github.com/neelkhot7) and [Rahel Pereira](https://github.com/rahelpereira)**
> for the **ACTUS Algorithmic Financial Contracts Use Case Competition**
>
> *Shaping the Future of Finance with Machine-executable, Single-source-of-truth Algorithmic Financial Contracts.*

---

Reference-grade onboarding for the ACTUS Algorithmic Financial Contracts Use Case Competition. The goal is to make it trivial to move real-world contract data into ACTUS, with clarity and auditability—not analytics.

ACTUS OnRamp solves the hardest unsolved problem in ACTUS adoption: transforming existing institutional contract data into correct, auditable ACTUS contracts.

### Documentation Hub

All documentation is available in this directory and through the web interface at `/docs`.

#### 📚 Main Documentation
- **[INDEX.md](INDEX.md)** - Documentation home and navigation
- **[00-GETTING_STARTED.md](00-GETTING_STARTED.md)** - Quick start guide (5 min)
- **[01-USAGE_GUIDE.md](01-USAGE_GUIDE.md)** - Complete workflow instructions
- **[02-SYSTEM_DESIGN.md](02-SYSTEM_DESIGN.md)** - Technical architecture
- **[03-API_REFERENCE.md](03-API_REFERENCE.md)** - API endpoints and integration
- **[04-DATA_FORMAT_GUIDE.md](04-DATA_FORMAT_GUIDE.md)** - Data formats and ACTUS codes
- **[05-FAQ_TROUBLESHOOTING.md](05-FAQ_TROUBLESHOOTING.md)** - Common questions and issues
- **[06-ACTUS_NATIVE_EXPORT.md](06-ACTUS_NATIVE_EXPORT.md)** - ACTUS Native export mode
- **[why-mapping-matters.md](why-mapping-matters.md)** - Why mapping and validation matter

#### 🌐 Access Documentation
- **Web UI**: http://localhost:3000/docs
- **API**: http://localhost:3000/api/docs/[docId]
- **Files**: Direct markdown files in this directory
- Source CSVs rarely match ACTUS attribute names.
- Required ACTUS fields are easy to miss, and silent defaults hide data quality issues.
- Teams want a deterministic handoff into the ACTUS Service, without rebuilding ACTUS logic.

### What this solves
- Guided, transparent mapping from CSV headers to ACTUS attributes.
- Deterministic validation for PAM required fields only; no hidden inference.
- ACTUS-compliant JSON export ready for the ACTUS Service.
- Persistence for uploads, mappings, and generated contracts so work can be resumed.

### Contract scope
- **PAM (Principal at Maturity)**: fully supported — mapping, validation, export.
- **ANN and LAM**: preview-only — mapping schema visibility, no validation/export.
- No cashflow generation, analytics, or risk modeling. This system prepares data for ACTUS; it does not replace ACTUS.

### What ACTUS OnRamp Intentionally Does NOT Do
- No cashflow generation
- No analytics or risk modeling
- No AI inference
- No regulatory interpretation

### Architecture boundaries
- **Frontend**: Next.js (App Router, TypeScript). Clean UI, no Tailwind.
- **Backend**: Vercel serverless route handlers under `app/api/*`.
- **Database**: SQLite via Prisma. Stores upload metadata, mapping configurations, and generated ACTUS contracts only.
- **Auth**: none beyond minimal sessionless flow (ready to add email/OAuth if needed).
- **Deterministic**: all business logic is readable and auditable; no AI/ML or hidden transformations.

## How Mapping Field Detection Works

When you upload a CSV/XLSX file, ACTUS OnRamp automatically **suggests** mappings from your column headers to ACTUS fields using intelligent keyword matching—**no hardcoding of actual mappings**.

### The Matching Algorithm

For each ACTUS field, the system has a predefined set of keyword hints. During upload:

1. **Column names are normalized**: lowercased, special characters removed
2. **Keywords are matched**: each column is tested against the field's keyword hints
3. **Matches are scored**: exact matches, substring matches, fuzzy matches rated differently
4. **First available match wins**: to prevent duplicate column usage
5. **You can override**: the UI lets you correct auto-suggestions manually

### Keyword Hints (Examples)

- **contractRole**: `"role"`, `"contractrole"`, `"ctr_role_ind"`
- **currency**: `"ccy"`, `"currency"`, `"iso_ccy_cd"`
- **initialExchangeDate**: `"initial"`, `"start"`, `"ied"`, `"fin_evt_ied_dt"`
- **maturityDate**: `"maturity"`, `"end"`, `"mat"`, `"ctr_mat_final_dt"`
- **notionalPrincipal**: `"notional"`, `"principal"`, `"loan"`, `"amount"`
- **nominalInterestRate**: `"rate"`, `"interest"`, `"coupon"`, `"int_nom_rt_pct"`

### Smart Matching for Complex Fields

**notionalPrincipal**: Scored matching to avoid greedy columns
- Looks for "notional" (+6 points), "principal" (+6), "loan" (+4), "amount" (+3)
- Excludes weak patterns like columns named "id", "code", "number", "status"

**cycleOfInterestPayment**: Semantic pairing
- Prefers ACTUS-style names first ("cycleofinterestpayment", "intpmtcyccd")
- Then looks for semantic pairs: ("cycle" OR "frequency") + ("interest" OR "payment")
- Avoids rate-reset columns (excludes "periodcap", "periodfloor", "rate", "spread")

### Optional Fields

The same logic applies to ~40 optional PAM attributes (calendar, fees, rate reset, etc.), each with its own keyword hints list and scoring.

### What's NOT Hardcoded

✓ **Keyword hint lists** — defined in code  
✓ **Scoring rules** — exact/substring/fuzzy weights  
✓ **ACTUS field names** — the 9 required PAM fields + ~40 optional fields  

❌ **Column-to-field assignments** — dynamically matched per upload based on your column headers

For details, see [How Field Mapping Detection Works](docs/02-SYSTEM_DESIGN.md#mapping-field-detection-algorithm) in the System Design docs.

### Project layout
- `app/upload` → Step 1 upload and profiling
- `app/mapping` → Step 2 contract type + Step 3 mapping
- `app/validate` → Step 4 PAM validation
- `app/export` → Step 5 ACTUS JSON generation
- `app/api/{csv,mapping,validation,export}` → serverless endpoints
- `lib/actus` → contract schemas and helpers
- `lib/validation.ts` → PAM validation rules
- `lib/persistence.ts` → Prisma client and helpers
- `prisma/` → schema and migrations

## ACTUS Native Compatibility

### What is ACTUS Native Mode?

ACTUS OnRamp now supports two export modes:

#### 1. Simple Export (Default)
- Human-readable format
- Numbers as numbers (e.g., `1000000`)
- Dates as ISO 8601 date only (e.g., `2025-01-01`)
- Internal enum format (e.g., `A_365`, `P1Y`)
- Easier to read, debug, and work with in spreadsheets
- **Use this** for: data validation, testing, human review

#### 2. ACTUS Native Export (New)
- ACTUS GitHub test suite compatible
- Numeric fields serialized as JSON numbers (e.g., `1000000`)
- Dates as full ISO 8601 timestamps (e.g., `"2025-01-01T00:00:00"`)
- ACTUS-native enum format (e.g., `A365`, `P1YL0`)
- Native identifier key `contractID` used in exported ACTUS-native contracts
- Strict validation—all values must be ACTUS-compliant
- **Use this** for: direct simulation in ACTUS Service, production workflows

### Why Two Modes?

1. **Transparency**: ACTUS OnRamp shows what data gets converted and how.
2. **Flexibility**: Simple mode works for learning; native mode for production.
3. **Validation**: ACTUS Native mode enforces strict enum conversion, preventing silent errors.
4. **Compatibility**: Native JSON can be pasted directly into ACTUS Service Community Edition without manual edits.

### Enum Conversion Reference

When exporting to ACTUS Native mode, enums are automatically converted:

| Internal Format | ACTUS Native | Meaning |
|---|---|---|
| `A_365` | `A365` | Actual/365 day count |
| `A_360` | `A360` | Actual/360 day count |
| `30E_360` | `30E360` | 30E/360 day count |
| `30_360` | `30/360` | 30/360 day count |
| `P1Y` | `P1YL0` | Annual interest payment |
| `P6M` | `P6ML0` | Semi-annual interest payment |
| `P3M` | `P3ML0` | Quarterly interest payment |
| `P1M` | `P1ML0` | Monthly interest payment |

### Using Export Modes via API

```bash
# Default: Simple export
curl -X POST http://localhost:3000/api/export \
  -H "Content-Type: application/json" \
  -d '{
    "uploadId": "...",
    "mappingId": "...",
    "mode": "simple"
  }'

# ACTUS Native export (production-ready)
curl -X POST http://localhost:3000/api/export \
  -H "Content-Type: application/json" \
  -d '{
    "uploadId": "...",
    "mappingId": "...",
    "mode": "actus-native"
  }'

# ACTUS Native export + immediate simulation via /eventsBatch
curl -X POST http://localhost:3000/api/export \
  -H "Content-Type: application/json" \
  -d '{
    "uploadId": "...",
    "mappingId": "...",
    "mode": "actus-native",
    "simulate": true
  }'
```

### Validation in ACTUS Native Mode

ACTUS Native export performs additional validation:

1. **Enum Compatibility**: All enums must be convertible to ACTUS native format.
2. **Required Fields**: All mandatory PAM fields must be present.
3. **Type Safety**: Numeric values must be valid finite JSON numbers.
4. **Date Format**: Dates must be valid ISO 8601.

If validation fails, the API returns `422 Unprocessable Entity` with detailed error messages.

### Testing ACTUS Native Compatibility

Unit tests verify:
- ✅ Enum conversion accuracy (A_365 → A365, P1Y → P1YL0)
- ✅ JSON structure matches ACTUS GitHub test suite
- ✅ Numeric values are JSON numbers
- ✅ Dates are full ISO 8601 timestamps
- ✅ Required fields are present
- ✅ Export mode defaults and selection

Run tests with:
```bash
npm test -- __tests__/actus-native.test.ts
```

### What's Next?

If you export ACTUS Native JSON, you can:

1. **Download** the contract JSON
2. **Copy** it into ACTUS Service Community Edition
3. **Simulate** cashflows without manual edits
4. **Trust** that enum values, native keys, and structure are validated

No further ACTUS configuration is needed.

### Optional ACTUS Attributes (PAM)

Optional fields are exported directly on each contract object using ACTUS-native keys and types (not under metadata). Typical examples include:

- `statusDate`
- `rateSpread`, `rateMultiplier`, `accruedInterest`
- `lifeCap`, `lifeFloor`, `periodCap`, `periodFloor`
- `marketObjectCode`, `calendar`, `businessDayConvention`, `contractPerformance`, `counterpartyIdentifier`

For ACTUS-native mode, optional numeric attributes are emitted as JSON numbers and optional dates are normalized to full ISO timestamps.

### Running locally

```bash
npm install
npx prisma migrate dev --name init   # already created; re-run if schema changes
npm run dev
# open http://localhost:3000
```

Environment:
- Copy `.env.example` to `.env`; SQLite is used by default: `DATABASE_URL="file:./dev.db"`.

### Deploying to Vercel
1. Push this repository to GitHub.
2. In Vercel, create a new project from the repo.
3. Set `DATABASE_URL` to a production database (Vercel Postgres or a managed SQLite). Prisma is lightweight and works on Vercel serverless.
4. Deploy. Route handlers run as serverless functions; no extra config required.

### Usage flow (what judges should see)
1. **Upload** a CSV; columns and sample rows are captured.
2. **Select contract type**; PAM is marked supported, ANN/LAM preview-only.
3. **Map** CSV columns to ACTUS PAM attributes (required vs optional marked; suggestions for common headers).
4. **Validate** required PAM attributes; errors are human-readable.
5. **Export** ACTUS-compliant JSON; download or copy, with a stored contract record.

### Notes for ACTUS adopters
- The ACTUS JSON produced here is the source of truth. The database stores only input metadata, mapping configs, and the generated ACTUS payload—no derived analytics.
- Validation rules enforce: `contractType = PAM`, `contractRole`, `currency`, `initialExchangeDate`, `maturityDate`, `notionalPrincipal`, `nominalInterestRate`, and `dayCountConvention`.
- If a feature does not reduce adoption friction or improve transparency, it is intentionally absent.
