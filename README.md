## ACTUS OnRamp

Reference-grade onboarding for the ACTUS Algorithmic Financial Contracts Use Case Competition. The goal: make it trivial to move real-world contract data into ACTUS, with clarity and auditability—not analytics.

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

### Architecture boundaries
- **Frontend**: Next.js (App Router, TypeScript). Clean UI, no Tailwind.
- **Backend**: Vercel serverless route handlers under `app/api/*`.
- **Database**: SQLite via Prisma. Stores upload metadata, mapping configurations, and generated ACTUS contracts only.
- **Auth**: none beyond minimal sessionless flow (ready to add email/OAuth if needed).
- **Deterministic**: all business logic is readable and auditable; no AI/ML or hidden transformations.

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
