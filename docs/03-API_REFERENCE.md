# ACTUS OnRamp - API Reference

Complete API documentation for ACTUS OnRamp endpoints.

---

## ACTUS OnRamp

> **Developed by [Neel Khot](https://github.com/neelkhot7) and [Rahel Pereira](https://github.com/rahelpereira)**
> for the **ACTUS Algorithmic Financial Contracts Use Case Competition**
>
> *Shaping the Future of Finance with Machine-executable, Single-source-of-truth Algorithmic Financial Contracts.*

---

## Overview

ACTUS OnRamp provides a REST API for programmatic contract onboarding, validation, and portfolio export.

## Authentication

Currently, no authentication is required. In production, API key or OAuth-based authentication should be implemented.

## Request/Response Format

- Content-Type:
  - `multipart/form-data` for file upload endpoint
  - `application/json` for all other endpoints
- Errors: Standard HTTP status codes + JSON error messages

## Base URL

```text
http://localhost:3000/api/
```

## Endpoints

### 1. POST /api/csv

Upload and parse a source file (CSV/XLSX/JSON).

#### Request

`multipart/form-data`

| Field | Type | Required | Description |
|---|---|---|---|
| file | File | Yes | `.csv`, `.xlsx`, or `.json` input file |
| portfolioId | string | No | Existing portfolio ID to attach this upload |

#### Response - Success (200 OK)

```json
{
  "uploadId": "0d4c9d98-3d65-4dc0-a229-2e8df0ef7a4c",
  "portfolioId": "a91c4c7a-65aa-48f2-8f9d-2ef0de30a7d2",
  "fileType": "csv",
  "columns": ["Loan ID", "Rate %", "CCY"],
  "sampleRows": [
    {
      "Loan ID": "LN-2024-001",
      "Rate %": "6",
      "CCY": "USD"
    }
  ],
  "totalRows": 50
}
```

#### Response - Error

```json
{ "error": "Could not parse uploaded file" }
```

#### Error Cases

| Status | Cause |
|---|---|
| 400 | File missing or unsupported format |
| 400 | File parsing failed |
| 404 | Provided portfolioId does not exist |

---

### 2. GET /api/csv

Fetch stored upload metadata.

#### Query Parameters

| Parameter | Required | Description |
|---|---|---|
| uploadId | Yes | Upload ID |

#### Response - Success (200 OK)

```json
{
  "uploadId": "0d4c9d98-3d65-4dc0-a229-2e8df0ef7a4c",
  "portfolioId": null,
  "fileType": "csv",
  "filename": "demo1.csv",
  "columns": ["Loan ID", "Rate %", "CCY"],
  "sampleRows": [{ "Loan ID": "LN-2024-001", "Rate %": "6", "CCY": "USD" }],
  "totalRows": 50
}
```

---

### 3. POST /api/mapping

Create a field mapping configuration.

#### Request

```json
{
  "uploadId": "0d4c9d98-3d65-4dc0-a229-2e8df0ef7a4c",
  "contractType": "PAM",
  "attributeMappings": {
    "contractRole": "Contract Role",
    "currency": "CCY",
    "initialExchangeDate": "Start Dt",
    "maturityDate": "Maturity Dt",
    "notionalPrincipal": "Loan Amt ($)",
    "nominalInterestRate": "Rate %",
    "dayCountConvention": "A_365",
    "cycleOfInterestPayment": "Interest Cycle"
  },
  "optionalMappings": {}
}
```

#### Response - Success (200 OK)

```json
{
  "mappingId": "651a1168-efc8-4db0-b9d4-2c24225122eb",
  "attributeMappings": { "currency": "CCY" },
  "optionalMappings": {}
}
```

---

### 4. GET /api/mapping

Fetch mapping by `mappingId` or latest mapping by `uploadId`.

#### Query Parameters

| Parameter | Required | Description |
|---|---|---|
| mappingId | No* | Mapping ID |
| uploadId | No* | Upload ID (returns latest mapping) |

`*` Provide at least one.

---

### 5. POST /api/validation

Validate mapped data (sample row) before export.

#### Request

```json
{
  "uploadId": "0d4c9d98-3d65-4dc0-a229-2e8df0ef7a4c",
  "mappingId": "651a1168-efc8-4db0-b9d4-2c24225122eb",
  "contractType": "PAM"
}
```

#### Response - Success (200 OK)

```json
{
  "ok": true,
  "errors": [],
  "warnings": [],
  "mappedAttributes": {
    "contractType": "PAM",
    "currency": "USD"
  }
}
```

---

### 6. GET /api/portfolio

List portfolios.

#### Response - Success (200 OK)

```json
{
  "portfolios": [
    {
      "id": "a91c4c7a-65aa-48f2-8f9d-2ef0de30a7d2",
      "name": "Commercial Loan Book",
      "description": "Q1 import",
      "createdAt": "2026-03-14T12:00:00.000Z"
    }
  ]
}
```

---

### 7. POST /api/portfolio

Create a portfolio.

#### Request

```json
{
  "name": "Commercial Loan Book",
  "description": "Q1 import"
}
```

#### Response - Success (200 OK)

```json
{
  "id": "a91c4c7a-65aa-48f2-8f9d-2ef0de30a7d2",
  "name": "Commercial Loan Book",
  "description": "Q1 import",
  "createdAt": "2026-03-14T12:00:00.000Z"
}
```

---

### 8. GET /api/portfolio/[portfolioId]

Fetch portfolio dashboard data.

#### Response - Success (200 OK)

```json
{
  "id": "a91c4c7a-65aa-48f2-8f9d-2ef0de30a7d2",
  "portfolioIdentifier": "PORT_COMMERCIAL_LOAN_BOOK",
  "name": "Commercial Loan Book",
  "description": "Q1 import",
  "createdAt": "2026-03-14T12:00:00.000Z",
  "totalUploads": 2,
  "totalContracts": 100,
  "totalPrincipal": 24500000,
  "currencyMix": [
    { "currency": "USD", "contractCount": 80, "principal": 20000000, "share": 80 }
  ],
  "uploads": [
    {
      "id": "0d4c9d98-3d65-4dc0-a229-2e8df0ef7a4c",
      "filename": "demo1.csv",
      "fileType": "csv",
      "rowCount": 50,
      "createdAt": "2026-03-14T12:01:00.000Z",
      "hasMapping": true,
      "latestMappingId": "651a1168-efc8-4db0-b9d4-2c24225122eb",
      "contractCount": 42
    }
  ]
}
```

---

### 9. POST /api/export

Export contracts in simple or ACTUS native mode.

#### Request Variants

Single upload export:

```json
{
  "uploadId": "0d4c9d98-3d65-4dc0-a229-2e8df0ef7a4c",
  "mappingId": "651a1168-efc8-4db0-b9d4-2c24225122eb",
  "mode": "simple"
}
```

Portfolio export (all uploads ever attached to the portfolio):

```json
{
  "portfolioId": "a91c4c7a-65aa-48f2-8f9d-2ef0de30a7d2",
  "mode": "actus-native"
}
```

Portfolio export scoped to a specific set of upload IDs (e.g. current session only):

```json
{
  "portfolioId": "a91c4c7a-65aa-48f2-8f9d-2ef0de30a7d2",
  "uploadIds": ["0d4c9d98-3d65-4dc0-a229-2e8df0ef7a4c", "b1e2f3a4-..."],
  "mode": "actus-native"
}
```

When `uploadIds` is provided, only those uploads are processed; the portfolio name and description are still read from the database to build `portfolioIdentifier`. If omitted, all uploads ever attached to the portfolio are included.

ACTUS-native export with immediate simulation:

```json
{
  "portfolioId": "a91c4c7a-65aa-48f2-8f9d-2ef0de30a7d2",
  "mode": "actus-native",
  "simulate": true
}
```

Lightweight portfolio export (returns download token instead of inline JSON):

```json
{
  "portfolioId": "a91c4c7a-65aa-48f2-8f9d-2ef0de30a7d2",
  "uploadIds": ["0d4c9d98-..."],
  "mode": "actus-native",
  "lightweight": true
}
```

#### Response - Success (200 OK) — Standard

```json
{
  "portfolioId": "a91c4c7a-65aa-48f2-8f9d-2ef0de30a7d2",
  "portfolioIdentifier": "PORT_COMMERCIAL_LOAN_BOOK",
  "generatedBy": "actus-onramp",
  "generatedAt": "2026-03-14T12:10:00.000Z",
  "sourceUploads": 2,
  "contractsGenerated": 96,
  "validationErrors": [],
  "contracts": [ /* full contract objects */ ],
  "contractLineage": [
    {
      "contractIdentifier": "PAM_RPA_ab12cd34_1773490789382_1",
      "rowIndex": 1,
      "uploadId": "0d4c9d98-3d65-4dc0-a229-2e8df0ef7a4c",
      "filename": "demo1.csv",
      "fields": [
        {
          "actusField": "notionalPrincipal",
          "csvColumn": "Loan Amt ($)",
          "sourceValue": "1,000,000"
        }
      ]
    }
  ],
  "portfolioCashflowSummary": [
    {
      "year": 2026,
      "currency": "USD",
      "interest": 12345.67,
      "principal": 1000000,
      "total": 1012345.67,
      "contractCount": 10
    }
  ],
  "exportMode": "simple",
  "message": "Portfolio exported in simple human-readable format"
}
```

#### Response - Success (200 OK) — Lightweight (`lightweight: true`)

When `lightweight: true` is set (default for portfolio exports from the UI), the full contract array is written to a temporary server file and a download token is returned instead. `contracts` and `contractLineage` are empty arrays in this response.

```json
{
  "portfolioId": "a91c4c7a-65aa-48f2-8f9d-2ef0de30a7d2",
  "portfolioIdentifier": "PORT_COMMERCIAL_LOAN_BOOK",
  "generatedBy": "actus-onramp",
  "generatedAt": "2026-03-14T12:10:00.000Z",
  "sourceUploads": 2,
  "contractsGenerated": 96,
  "validationErrors": [],
  "contracts": [],
  "contractLineage": [],
  "portfolioCashflowSummary": [ /* ... */ ],
  "exportMode": "actus-native",
  "lightweight": true,
  "downloadUrl": "/api/export/download/550e8400-e29b-41d4-a716-446655440000",
  "message": "Portfolio exported in lightweight mode. Download full JSON via download endpoint."
}
```

To retrieve the full JSON, `GET /api/export/download/{token}` — see endpoint 11 below.

#### Error Cases

| Status | Cause |
|---|---|
| 400 | Missing required identifiers |
| 400 | Unsupported contract type or export mode |
| 404 | Upload/mapping/portfolio not found |

---

### 10. POST /api/actus/simulate

Run ACTUS batch simulation against an already generated ACTUS-native contracts array.

#### Request

```json
{
  "contracts": [
    {
      "contractID": "PAM_RPA_ab12cd34_1773490789382_1",
      "contractType": "PAM",
      "contractRole": "RPA",
      "currency": "USD",
      "initialExchangeDate": "2025-01-01T00:00:00",
      "maturityDate": "2028-01-01T00:00:00",
      "notionalPrincipal": 1000000,
      "nominalInterestRate": 0.06,
      "dayCountConvention": "A365",
      "cycleOfInterestPayment": "P1YL0",
      "statusDate": "2025-01-01T00:00:00"
    }
  ]
}
```

#### Response (200/502)

```json
{
  "requested": true,
  "endpoint": "https://actus-onramp-server-rf20-production.up.railway.app/eventsBatch",
  "ok": true,
  "succeeded": 1,
  "failed": 0,
  "results": []
}
```

Notes:
- Request body must be an object containing `contracts`.
- The server forwards to ACTUS RF20 as `{ contracts, riskFactors: [] }`.

---

### 11. GET /api/export/download/[token]

Download the full portfolio JSON produced by a lightweight export. The token is the UUID returned in `downloadUrl` from a `POST /api/export` response with `lightweight: true`.

#### Request

```
GET /api/export/download/550e8400-e29b-41d4-a716-446655440000
```

No body or headers required.

#### Response - Success (200 OK)

Returns the full portfolio JSON as a file download.

```
Content-Type: application/json
Content-Disposition: attachment; filename="portfolio-export-550e8400-e29b-41d4-a716-446655440000.json"
```

The response body contains the standard portfolio export object:

```json
{
  "portfolioIdentifier": "PORT_COMMERCIAL_LOAN_BOOK",
  "generatedBy": "actus-onramp",
  "generatedAt": "2026-03-14T12:10:00.000Z",
  "exportMode": "actus-native",
  "contracts": [ /* full contract array */ ]
}
```

#### Error Cases

| Status | Cause |
|---|---|
| 404 | Token not found or file has been cleaned up |
| 400 | Token contains invalid characters |

> **Note:** Download tokens are stored in the server's temp directory and are not persisted across server restarts. Regenerate the export if the download link stops working.

---

## Complete Workflow Example

### Step 1: Create Portfolio

```bash
curl -X POST http://localhost:3000/api/portfolio \
  -H "Content-Type: application/json" \
  -d '{"name":"Commercial Loan Book","description":"Q1 import"}'
```

### Step 2: Upload File

```bash
curl -X POST http://localhost:3000/api/csv \
  -F "file=@demo1.csv" \
  -F "portfolioId=<portfolio-id>"
```

### Step 3: Save Mapping

```bash
curl -X POST http://localhost:3000/api/mapping \
  -H "Content-Type: application/json" \
  -d '{
    "uploadId":"<upload-id>",
    "contractType":"PAM",
    "attributeMappings":{
      "contractRole":"Contract Role",
      "currency":"CCY",
      "initialExchangeDate":"Start Dt",
      "maturityDate":"Maturity Dt",
      "notionalPrincipal":"Loan Amt ($)",
      "nominalInterestRate":"Rate %",
      "dayCountConvention":"A_365",
      "cycleOfInterestPayment":"Interest Cycle"
    }
  }'
```

### Step 4: Validate

```bash
curl -X POST http://localhost:3000/api/validation \
  -H "Content-Type: application/json" \
  -d '{"uploadId":"<upload-id>","mappingId":"<mapping-id>","contractType":"PAM"}'
```

### Step 5: Export Portfolio (Lightweight)

```bash
curl -X POST http://localhost:3000/api/export \
  -H "Content-Type: application/json" \
  -d '{"portfolioId":"<portfolio-id>","uploadIds":["<upload-id-1>","<upload-id-2>"],"mode":"simple","lightweight":true}'
```

### Step 6: Download Full Export JSON

```bash
curl -O -J http://localhost:3000/api/export/download/<token-from-step-5>
```

---

## Versioning

Current version: v1

---

**Last Updated:** 2026-03-15  
**Version:** 1.2.0
