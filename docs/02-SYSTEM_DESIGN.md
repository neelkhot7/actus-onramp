# ACTUS OnRamp - System Design

Technical architecture and design documentation for ACTUS OnRamp.

---

## ACTUS OnRamp

> **Developed by [Neel Khot](https://github.com/neelkhot7) and [Rahel Pereira](https://github.com/rahelpereira)**
> for the **ACTUS Algorithmic Financial Contracts Use Case Competition**
>
> *Shaping the Future of Finance with Machine-executable, Single-source-of-truth Algorithmic Financial Contracts.*

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Technology Stack](#technology-stack)
4. [Core Components](#core-components)
5. [Data Flow](#data-flow)
6. [Database Schema](#database-schema)
7. [API Design](#api-design)
8. [Security Considerations](#security-considerations)
9. [Performance](#performance)
10. [Scalability](#scalability)

## Overview

### Purpose

ACTUS OnRamp transforms financial contract data from CSV/XLSX/JSON sources into ACTUS-compliant portfolio JSON with auditable lineage.

### Key Principles

- Usability: Guided portfolio-first workflow for non-technical users
- Compliance: ACTUS-aware validation and export modes
- Flexibility: Multi-format input with deterministic normalization
- Reliability: Explicit validation and row-level error reporting
- Traceability: Contract-level data lineage (field → source column → source value)
- Maintainability: Typed architecture with modular route handlers and libraries

### Design Goals

1. Make ACTUS onboarding portfolio-aware and practical
2. Minimize data entry errors through mapping + validation
3. Support both simple and ACTUS-native export outputs
4. Preserve deterministic, reproducible transformations
5. Provide regulator-friendly auditability via lineage

## Architecture

### High-Level Architecture

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                           Client (Web Browser)                             │
│                                                                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │
│  │    Upload    │  │   Mapping    │  │  Validation  │  │    Export    │    │
│  │    Page      │  │    Page      │  │    Page      │  │    Page      │    │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘    │
│         │                 │                 │                 │            │
└─────────┼─────────────────┼─────────────────┼─────────────────┼────────────┘
          │                 │                 │                 │
          v                 v                 v                 v
┌────────────────────────────────────────────────────────────────────────────┐
│                              Next.js Server                                │
│                                                                            │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                             API Routes                               │  │
│  │  /api/csv   /api/mapping   /api/validation   /api/export             │  │
│  │  /api/portfolio   /api/docs                                          │  │
│  └──────────────────────────────────┬───────────────────────────────────┘  │
│                                     │                                      │
│  ┌──────────────────────────────────v───────────────────────────────────┐  │
│  │                        Business Logic Layer                          │  │
│  │                                                                      │  │
│  │  ┌────────────────────────────────────────────────────────────────┐  │  │
│  │  │ ACTUS Contract Processing                                      │  │  │
│  │  │ - Attribute mapping and normalization                          │  │  │
│  │  │ - PAM validation and ACTUS-native validation                   │  │  │
│  │  │ - Contract export (simple and actus-native)                    │  │  │
│  │  │ - Portfolio cashflow summary + lineage generation              │  │  │
│  │  └────────────────────────────────────────────────────────────────┘  │  │
│  │                                                                      │  │
│  │  ┌────────────────────────────────────────────────────────────────┐  │  │
│  │  │ File Ingestion + Parsing                                       │  │  │
│  │  │ - CSV/XLSX/JSON parsing                                        │  │  │
│  │  │ - Column extraction and row sampling                           │  │  │
│  │  │ - Upload metadata persistence                                  │  │  │
│  │  └────────────────────────────────────────────────────────────────┘  │  │
│  └──────────────────────────────────┬───────────────────────────────────┘  │
│                                     │                                      │
└─────────────────────────────────────┼──────────────────────────────────────┘
                                      │
                           ┌──────────┴──────────┐
                           │                     │
                           v                     v
                    ┌──────────────┐      ┌──────────────────┐
                    │ PostgreSQL   │      │ Prisma ORM Layer │
                    │ (Data Store) │<---->│ (Persistence API)│
                    └──────────────┘      └──────────────────┘
```

```text
Browser UI (Next.js App Router pages)
  -> API Routes (/api/csv, /api/mapping, /api/validation, /api/export, /api/portfolio)
  -> Domain Logic (mapping, normalization, validation, export, cashflow summary, lineage)
  -> Persistence Layer (Prisma)
  -> PostgreSQL
```

### Component Layers

1. Presentation Layer (React/Next client pages)
2. API Layer (Next route handlers)
3. Business Logic Layer (ACTUS normalization/validation/export)
4. Persistence Layer (Prisma-backed repository helpers)

## Technology Stack

### Frontend

- Framework: React + Next.js App Router
- Language: TypeScript
- Styling: Custom CSS

### Backend

- Runtime: Node.js via Next.js route handlers
- API: REST-style endpoints
- Validation/Transform: Custom ACTUS-focused modules

### Database

- Engine: PostgreSQL
- ORM: Prisma
- Provider: `postgresql` datasource configured via `DATABASE_URL`

### Deployment

- Containerized runtime on Ubuntu
- Server-side API execution in Next.js

## Core Components

### 1. Upload Module (`src/app/upload/page.tsx` + `src/app/api/csv/route.ts`)

Responsibility: Accept file uploads and persist parsed source rows.

Features:
- Input formats: CSV, XLSX, JSON
- Individual or portfolio-attached upload modes
- Parsed columns and sample rows persisted for downstream mapping
- File metadata (`fileType`, `filename`, `portfolioId`) captured

### 2. Portfolio Module (`src/app/portfolio/*` + `src/app/api/portfolio/*`)

Responsibility: Portfolio lifecycle and dashboard metrics.

Features:
- Create/list portfolios
- Portfolio detail with upload summaries
- Currency mix and principal totals
- Upload readiness insight (mapping presence, contract count)

### 3. Mapping Module (`src/app/mapping/*` + `src/app/api/mapping/route.ts`)

Responsibility: Map source columns to ACTUS attributes.

Features:
- Auto-suggestions via keyword heuristics
- Manual override mappings
- Optional attribute mappings support
- Versioned mappings per upload (latest mapping retrieval)

#### Mapping Field Detection Algorithm

The system automatically suggests field mappings using intelligent keyword matching on column headers. **No hardcoding of actual mappings—only keyword hints and scoring rules.**

**How it works:**

1. **Column Name Normalization**
   - Convert to lowercase
   - Remove special characters and whitespace
   - Example: "Contract_Role" → "contractrole"

2. **Keyword Matching**
   - Each ACTUS field has a predefined list of keyword hints
   - Column names are checked against these hints
   - Example: Column "role" matches hints for `contractRole` field

3. **Scoring Logic**
   - Exact match: score = 10
   - Substring match: score = 7
   - Partial fuzzy match: score = 5+
   - Highest-scoring column is auto-assigned

4. **Smart Matching for Complex Fields**
   
   **notionalPrincipal** (lines 331-365 in `src/lib/actus/pam.ts`):
   - Scored matching: "notional" (+6), "principal" (+6), "loan" (+4), "amount" (+3)
   - Excludes weak patterns: "id", "code", "number", "status", "type", "date", "name"
   - Picks highest-scoring column to avoid greedy matching
   
   **cycleOfInterestPayment** (lines 299-330 in `src/lib/actus/pam.ts`):
   - Prefers ACTUS-style names: "cycleofinterestpayment", "intpmtcyccd"
   - Then semantic pairing: ("cycle" OR "frequency") + ("interest" OR "payment")
   - Avoids rate-reset columns: excludes "periodcap", "periodfloor", "rate", "spread"

5. **Optional Fields**
   - Same logic for ~40 optional PAM attributes
   - Each optional attribute has its own keyword hints list
   - Examples: fees, calendar, rate reset, settlement fields

**Key Implementation Details:**

- **suggestPamMapping()** (`src/lib/actus/pam.ts:245`): Suggests required field mappings
- **suggestPamOptionalMappings()** (`src/lib/actus/optionalAttributes.ts:203`): Suggests optional field mappings
- **findBestOptionalColumn()** (`src/lib/actus/optionalAttributes.ts:316`): Scoring algorithm for optional fields
- Keyword hints stored in code: `keywordHints` (required), `OPTIONAL_ATTRIBUTE_HINTS` (optional)

**User Control:**

- Users see auto-suggestions but can override any mapping in the UI
- Manual column selection available for all fields
- Validation enforces required field coverage before export

### 4. Validation Module (`src/lib/validation.ts` + `src/app/api/validation/route.ts`)

Responsibility: Validate normalized attributes before export.

Features:
- Required PAM field checks
- Date/rate/currency/enum checks
- Optional field warnings
- Returns normalized attribute view for UI transparency

### 5. Export Module (`src/app/api/export/route.ts` + `src/app/export/page.tsx`)

Responsibility: Build export payloads and traceability output.

Features:
- Export modes: `simple` and `actus-native`
- Supports single-upload or full-portfolio export
- Row-level skip reporting for invalid rows
- Portfolio cashflow summary generation
- Contract-level lineage records returned by API

### 6. ACTUS Domain Modules (`src/lib/actus/*`)

Responsibility: Normalize and format PAM contracts.

Key capabilities:
- Date normalization
- Rate normalization
- Interest cycle normalization (e.g., `Annual`, `Y`, `12M` -> `P1Y`)
- ACTUS-native enum/date/number conversions for production mode

## Data Flow

### Complete User Journey

```text
1. Portfolio + Upload
   - Create/select portfolio (optional)
   - Upload CSV/XLSX/JSON
   - Persist Upload with parsed columns and rows

2. Contract Type Selection
   - Select PAM (current fully supported type)

3. Mapping
   - Save attributeMappings + optionalMappings

4. Validation
   - Validate normalized sample row attributes

5. Export
   - Export single upload or entire portfolio
   - Skip invalid rows, return validation errors
   - Return contracts + cashflow summary + contract lineage

6. Review
   - Download/copy JSON
   - Expand/collapse lineage, cashflows, native verification sections in UI
```

### Data Transformation Pipeline

```text
Source row
  -> mapRowToPamAttributes(mapping)
  -> normalizePamAttributes()
  -> validatePam() / validatePamForActusNative()
  -> exportPamContract(mode)
  -> contract payload + lineage record
```

## Database Schema

### Tables

#### Portfolio

```prisma
model Portfolio {
  id          String   @id
  name        String
  description String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  uploads     Upload[]
}
```

#### Upload

```prisma
model Upload {
  id          String   @id
  filename    String
  fileType    String   @default("csv")
  portfolioId String?
  columns     String[]
  sampleRows  Json
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  mappings    MappingConfig[]
  contracts   ActusContract[]
  portfolio   Portfolio? @relation(fields: [portfolioId], references: [id])
}
```

#### MappingConfig

```prisma
model MappingConfig {
  id                String   @id
  uploadId          String
  contractType      String
  attributeMappings Json
  optionalMappings  Json @default("{}")
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
  upload            Upload @relation(fields: [uploadId], references: [id])
  contracts         ActusContract[]
}
```

#### ActusContract

```prisma
model ActusContract {
  id           String   @id
  uploadId     String
  mappingId    String
  contractType String
  payload      Json
  createdAt    DateTime @default(now())
  upload       Upload @relation(fields: [uploadId], references: [id])
  mapping      MappingConfig @relation(fields: [mappingId], references: [id])
}
```

### Relationships

```text
Portfolio (1) -> (Many) Upload
Upload (1) -> (Many) MappingConfig
Upload (1) -> (Many) ActusContract
MappingConfig (1) -> (Many) ActusContract
```

## API Design

### REST Endpoints

- `POST /api/csv` (multipart upload)
- `GET /api/csv` (upload metadata)
- `POST /api/mapping`
- `GET /api/mapping`
- `POST /api/validation`
- `GET /api/portfolio`
- `POST /api/portfolio`
- `GET /api/portfolio/[portfolioId]`
- `POST /api/export`

### Export Response Characteristics

- Portfolio metadata (`portfolioIdentifier`, `generatedAt`, `sourceUploads`)
- `contracts[]` payload
- `validationErrors[]` for skipped rows
- `portfolioCashflowSummary[]`
- `contractLineage[]` audit records

## Security Considerations

### Input Validation

- Strict file presence/type handling on upload
- Defensive parsing with explicit error returns
- Contract-level and field-level validation before export

### Data Protection

- Server-side processing in Next.js route handlers
- PostgreSQL persistence via Prisma
- Structured error responses (no stack traces exposed to clients)

### Injection Prevention

- Prisma ORM for parameterized DB access
- Controlled JSON serialization boundaries

## Performance

### Optimizations

1. Parse once, reuse persisted upload rows
2. Mapping reuse via latest mapping retrieval
3. Deterministic per-row export pipeline
4. Aggregated cashflow summary generation in-memory per export response

### Practical Notes

- Current validation endpoint checks representative row (sample-based preflight)
- Export endpoint performs full-row pass and skips invalid rows instead of failing entire portfolio

## Scalability

### Current Capabilities

- PostgreSQL-backed persistence
- Portfolio grouping model for batch processing
- API-driven workflow suitable for automation

### Scaling Strategies

1. Add background jobs for very large exports
2. Introduce authentication/authorization
3. Add rate limiting and request quotas
4. Introduce async export artifacts for long-running jobs

### Future Enhancements

- Additional ACTUS contract types
- Portfolio-level validation status snapshots
- Export artifact storage and signed download links
- Lineage export package (CSV/JSON) for audit handoff

---

**Last Updated:** 2026-03-14  
**Version:** 1.1.0
