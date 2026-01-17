# ACTUS OnRamp - API Reference

Complete API documentation for ACTUS OnRamp endpoints.

## Overview

ACTUS OnRamp provides a REST API for programmatic contract processing. All endpoints are accessible from your application at `http://localhost:3000/api/`.

## Authentication

Currently, no authentication is required. In production, API key authentication should be implemented.

## Request/Response Format

- **Content-Type**: `application/json`
- **Method**: POST for all endpoints (stateful operations)
- **Errors**: Standard HTTP status codes + error messages

## Base URL

```
http://localhost:3000/api/
```

## Endpoints

### 1. POST /api/csv

Upload and parse a CSV file.

#### Request

```http
POST /api/csv
Content-Type: application/json

{
  "filename": "contracts.csv",
  "content": "contractRole,currency,initialExchangeDate,maturityDate,notionalPrincipal,nominalInterestRate,dayCountConvention,cycleOfInterestPayment\nRPA,USD,2025-01-01,2028-01-01,1000000,0.06,A_365,P1Y"
}
```

#### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| filename | string | ✓ | Original CSV filename |
| content | string | ✓ | CSV file content as string |

#### Response - Success (200 OK)

```json
{
  "uploadId": "b76860c2-ae4f-4e87-834e-ce05965ce0d0",
  "filename": "contracts.csv",
  "columns": [
    "contractRole",
    "currency",
    "initialExchangeDate",
    "maturityDate",
    "notionalPrincipal",
    "nominalInterestRate",
    "dayCountConvention",
    "cycleOfInterestPayment"
  ],
  "sampleRows": [
    {
      "contractRole": "RPA",
      "currency": "USD",
      "initialExchangeDate": "2025-01-01",
      "maturityDate": "2028-01-01",
      "notionalPrincipal": "1000000",
      "nominalInterestRate": "0.06",
      "dayCountConvention": "A_365",
      "cycleOfInterestPayment": "P1Y"
    }
  ]
}
```

#### Response - Error (400 Bad Request)

```json
{
  "error": "Invalid CSV format"
}
```

#### Error Cases

| Status | Error | Cause |
|--------|-------|-------|
| 400 | "Invalid CSV format" | File is not valid CSV |
| 400 | "No headers found" | CSV has no header row |
| 400 | "No data rows found" | CSV has headers but no data |
| 400 | "File too large" | File exceeds 10MB |

#### Example Usage

```javascript
const formData = new FormData();
const csvFile = new File([csvContent], 'contracts.csv', { type: 'text/csv' });
formData.append('file', csvFile);

const response = await fetch('/api/csv', {
  method: 'POST',
  body: formData
});

const data = await response.json();
console.log(data.uploadId); // Use in next steps
```

---

### 2. POST /api/mapping

Create a field mapping configuration.

#### Request

```http
POST /api/mapping
Content-Type: application/json

{
  "uploadId": "b76860c2-ae4f-4e87-834e-ce05965ce0d0",
  "contractType": "PAM",
  "attributeMappings": {
    "contractRole": "contractRole",
    "currency": "currency",
    "initialExchangeDate": "initialExchangeDate",
    "maturityDate": "maturityDate",
    "notionalPrincipal": "notionalPrincipal",
    "nominalInterestRate": "nominalInterestRate",
    "dayCountConvention": "A_365",
    "cycleOfInterestPayment": "cycleOfInterestPayment"
  }
}
```

#### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| uploadId | string (UUID) | ✓ | Upload ID from CSV endpoint |
| contractType | string | ✓ | Contract type (currently: "PAM") |
| attributeMappings | object | ✓ | Field to column mappings |

#### Attribute Mappings

Map ACTUS attributes to CSV columns:

```json
{
  "contractRole": "column_name_or_value",
  "currency": "column_name_or_value",
  "initialExchangeDate": "column_name",
  "maturityDate": "column_name",
  "notionalPrincipal": "column_name",
  "nominalInterestRate": "column_name",
  "dayCountConvention": "A_365",
  "cycleOfInterestPayment": "column_name"
}
```

**Notes:**
- For columns: Use exact CSV header name
- For direct values: Use literal value (e.g., "A_365", "USD")
- Optional fields can be omitted

#### Response - Success (200 OK)

```json
{
  "mappingId": "651a1168-efc8-4db0-b9d4-2c24225122eb",
  "uploadId": "b76860c2-ae4f-4e87-834e-ce05965ce0d0",
  "contractType": "PAM",
  "attributeMappings": {
    "contractRole": "contractRole",
    "currency": "currency",
    "initialExchangeDate": "initialExchangeDate",
    "maturityDate": "maturityDate",
    "notionalPrincipal": "notionalPrincipal",
    "nominalInterestRate": "nominalInterestRate",
    "dayCountConvention": "A_365",
    "cycleOfInterestPayment": "cycleOfInterestPayment"
  }
}
```

#### Response - Error (400 Bad Request)

```json
{
  "error": "Upload not found or invalid contract type"
}
```

#### Error Cases

| Status | Error | Cause |
|--------|-------|-------|
| 400 | "uploadId not provided" | Missing upload ID |
| 400 | "contractType not supported" | Invalid contract type |
| 404 | "Upload not found" | Upload ID doesn't exist |
| 400 | "attributeMappings must be object" | Invalid mapping format |

---

### 3. POST /api/validation

Validate mapped data before export.

#### Request

```http
POST /api/validation
Content-Type: application/json

{
  "uploadId": "b76860c2-ae4f-4e87-834e-ce05965ce0d0",
  "mappingId": "651a1168-efc8-4db0-b9d4-2c24225122eb"
}
```

#### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| uploadId | string (UUID) | ✓ | Upload ID from CSV endpoint |
| mappingId | string (UUID) | ✓ | Mapping ID from mapping endpoint |

#### Response - Success (200 OK)

```json
{
  "validation": {
    "ok": true,
    "errors": []
  }
}
```

#### Response - Validation Error (422 Unprocessable Entity)

```json
{
  "error": "Validation errors",
  "validation": {
    "ok": false,
    "errors": [
      {
        "field": "currency",
        "message": "currency must be a 3-letter ISO code."
      },
      {
        "field": "initialExchangeDate",
        "message": "initialExchangeDate must be a valid date (e.g., 2025-01-01 or 01-01-25)."
      }
    ]
  }
}
```

#### Validation Errors

Common validation errors:

| Field | Error | Solution |
|-------|-------|----------|
| contractRole | "not a recognized ACTUS role code" | Use: RPA, RPL, LRC, LRA, BOTH, BUY, SELL |
| currency | "must be a 3-letter ISO code" | Use: USD, EUR, GBP, JPY, CHF, etc. |
| initialExchangeDate | "must be a valid date" | Use supported date format |
| maturityDate | "must be a valid date" | Use supported date format |
| notionalPrincipal | "must be numeric" | Remove letters, commas OK |
| nominalInterestRate | "must be numeric" | Use 0-1 decimal or 0-100 percentage |
| dayCountConvention | "must be one of: A_365, A_360, 30E_360, 30_360" | Use valid ACTUS code |

#### Error Cases

| Status | Error | Cause |
|--------|-------|-------|
| 400 | "uploadId and mappingId are required" | Missing parameters |
| 404 | "Upload or mapping not found" | Upload/mapping doesn't exist |
| 422 | (see validation errors) | Data validation failed |

---

### 4. POST /api/export

Export contract as ACTUS-compliant JSON.

#### Request

```http
POST /api/export
Content-Type: application/json

{
  "uploadId": "b76860c2-ae4f-4e87-834e-ce05965ce0d0",
  "mappingId": "651a1168-efc8-4db0-b9d4-2c24225122eb",
  "contractType": "PAM"
}
```

#### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| uploadId | string (UUID) | ✓ | Upload ID from CSV endpoint |
| mappingId | string (UUID) | ✓ | Mapping ID from mapping endpoint |
| contractType | string | ✓ | Contract type (must be "PAM") |

#### Response - Success (200 OK)

```json
{
  "contractId": "550e8400-e29b-41d4-a716-446655440000",
  "payload": {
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
}
```

#### Response - Validation Error (422 Unprocessable Entity)

```json
{
  "error": "Validation errors",
  "validation": {
    "ok": false,
    "errors": [
      {
        "field": "currency",
        "message": "currency must be a 3-letter ISO code."
      }
    ]
  }
}
```

#### Payload Structure

The `payload` object contains the ACTUS-compliant contract:

| Field | Type | Description |
|-------|------|-------------|
| contractIdentifier | string | Unique contract ID (PAM_\<role>_\<timestamp>) |
| contractType | string | Always "PAM" |
| contractRole | string | ACTUS role code |
| currency | string | ISO 4217 currency code |
| initialExchangeDate | string | ISO-8601 date (YYYY-MM-DD) |
| maturityDate | string | ISO-8601 date (YYYY-MM-DD) |
| notionalPrincipal | number | Principal amount (not string) |
| nominalInterestRate | number | Decimal 0-1 (not percentage) |
| dayCountConvention | string | ACTUS day count code |
| cycleOfInterestPayment | string | ISO 8601 period (P1Y, P6M, etc.) |

#### Error Cases

| Status | Error | Cause |
|--------|-------|-------|
| 400 | "uploadId and mappingId are required" | Missing parameters |
| 400 | "Only PAM export is supported" | Contract type not PAM |
| 404 | "Upload or mapping not found" | Upload/mapping doesn't exist |
| 422 | (validation errors) | Data validation failed |

#### Example Usage

```javascript
const response = await fetch('/api/export', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    uploadId: 'b76860c2-ae4f-4e87-834e-ce05965ce0d0',
    mappingId: '651a1168-efc8-4db0-b9d4-2c24225122eb',
    contractType: 'PAM'
  })
});

const data = await response.json();

if (response.ok) {
  console.log('Contract generated:', data.contractId);
  console.log('JSON:', JSON.stringify(data.payload, null, 2));
  
  // Download
  const blob = new Blob([JSON.stringify(data.payload)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${data.contractId}.json`;
  a.click();
} else {
  console.error('Export failed:', data.error);
}
```

---

## Complete Workflow Example

### Step 1: Upload CSV

```bash
curl -X POST http://localhost:3000/api/csv \
  -H "Content-Type: application/json" \
  -d '{
    "filename": "contracts.csv",
    "content": "contractRole,currency,initialExchangeDate,maturityDate,notionalPrincipal,nominalInterestRate,dayCountConvention\nRPA,USD,2025-01-01,2028-01-01,1000000,0.06,A_365"
  }'
```

Response:
```json
{
  "uploadId": "upload123",
  "columns": ["contractRole", "currency", ...],
  "sampleRows": [...]
}
```

### Step 2: Create Mapping

```bash
curl -X POST http://localhost:3000/api/mapping \
  -H "Content-Type: application/json" \
  -d '{
    "uploadId": "upload123",
    "contractType": "PAM",
    "attributeMappings": {
      "contractRole": "contractRole",
      "currency": "currency",
      "initialExchangeDate": "initialExchangeDate",
      "maturityDate": "maturityDate",
      "notionalPrincipal": "notionalPrincipal",
      "nominalInterestRate": "nominalInterestRate",
      "dayCountConvention": "A_365"
    }
  }'
```

Response:
```json
{
  "mappingId": "mapping456"
}
```

### Step 3: Validate

```bash
curl -X POST http://localhost:3000/api/validation \
  -H "Content-Type: application/json" \
  -d '{
    "uploadId": "upload123",
    "mappingId": "mapping456"
  }'
```

Response:
```json
{
  "validation": {
    "ok": true,
    "errors": []
  }
}
```

### Step 4: Export

```bash
curl -X POST http://localhost:3000/api/export \
  -H "Content-Type: application/json" \
  -d '{
    "uploadId": "upload123",
    "mappingId": "mapping456",
    "contractType": "PAM"
  }'
```

Response:
```json
{
  "contractId": "contract789",
  "payload": {
    "contractIdentifier": "PAM_RPA_...",
    "contractType": "PAM",
    "contractRole": "RPA",
    ...
  }
}
```

---

## Rate Limiting

Currently not implemented. In production, implement:
- 100 requests per minute per IP
- 1000 requests per hour per API key
- 10MB max file size

## CORS

Currently not restricted (same-origin only). Add CORS headers in production:
```
Access-Control-Allow-Origin: https://yourdomain.com
Access-Control-Allow-Methods: POST
Access-Control-Allow-Headers: Content-Type
```

## Versioning

Current version: **v1**

Future: Support multiple API versions:
- `/api/v1/csv`
- `/api/v2/csv` (if breaking changes)

## Deprecation Policy

Breaking changes will:
1. Be announced 90 days in advance
2. Provide migration guide
3. Support old version for 6 months

---

**Last Updated:** 2026-01-17  
**Version:** 1.0.0
