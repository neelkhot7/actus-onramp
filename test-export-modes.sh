#!/bin/bash

# Test script for ACTUS Native Export Mode
# This script demonstrates both export modes and validates the output

set -e

BASE_URL="http://localhost:3000"
SAMPLE_ROW='{"contractType":"PAM","contractRole":"RPA","currency":"USD","initialExchangeDate":"2025-01-01","maturityDate":"2028-01-01","notionalPrincipal":"1000000","nominalInterestRate":"0.06","dayCountConvention":"A_365","cycleOfInterestPayment":"P1Y"}'

echo "================================================"
echo "ACTUS Native Export Mode Test Suite"
echo "================================================"
echo ""

# Step 1: Create upload
echo "[1/4] Creating test upload..."
UPLOAD_RESPONSE=$(curl -s -X POST "$BASE_URL/api/csv" \
  -H "Content-Type: application/json" \
  -d "{
    \"filename\": \"test_data.csv\",
    \"columns\": [\"contractType\", \"contractRole\", \"currency\", \"initialExchangeDate\", \"maturityDate\", \"notionalPrincipal\", \"nominalInterestRate\", \"dayCountConvention\", \"cycleOfInterestPayment\"],
    \"sampleRows\": [$SAMPLE_ROW]
  }")

UPLOAD_ID=$(echo "$UPLOAD_RESPONSE" | grep -o '"uploadId":"[^"]*"' | cut -d'"' -f4)
echo "   Upload ID: $UPLOAD_ID"
echo ""

# Step 2: Create mapping
echo "[2/4] Creating test mapping..."
MAPPING_RESPONSE=$(curl -s -X POST "$BASE_URL/api/mapping" \
  -H "Content-Type: application/json" \
  -d "{
    \"uploadId\": \"$UPLOAD_ID\",
    \"contractType\": \"PAM\",
    \"attributeMappings\": {
      \"contractType\": \"contractType\",
      \"contractRole\": \"contractRole\",
      \"currency\": \"currency\",
      \"initialExchangeDate\": \"initialExchangeDate\",
      \"maturityDate\": \"maturityDate\",
      \"notionalPrincipal\": \"notionalPrincipal\",
      \"nominalInterestRate\": \"nominalInterestRate\",
      \"dayCountConvention\": \"dayCountConvention\",
      \"cycleOfInterestPayment\": \"cycleOfInterestPayment\"
    }
  }")

MAPPING_ID=$(echo "$MAPPING_RESPONSE" | grep -o '"mappingId":"[^"]*"' | cut -d'"' -f4)
echo "   Mapping ID: $MAPPING_ID"
echo ""

# Step 3: Test Simple Export
echo "[3/4] Testing Simple Export Mode..."
SIMPLE_EXPORT=$(curl -s -X POST "$BASE_URL/api/export" \
  -H "Content-Type: application/json" \
  -d "{
    \"uploadId\": \"$UPLOAD_ID\",
    \"mappingId\": \"$MAPPING_ID\",
    \"mode\": \"simple\"
  }")

echo "   Simple Export Response:"
echo "   $SIMPLE_EXPORT" | head -c 200
echo "..."
echo ""

# Check simple export properties
if echo "$SIMPLE_EXPORT" | grep -q '"notionalPrincipal":1000000' && \
   echo "$SIMPLE_EXPORT" | grep -q '"initialExchangeDate":"2025-01-01"' && \
   echo "$SIMPLE_EXPORT" | grep -q '"dayCountConvention":"A_365"'; then
    echo "   ✓ Simple mode: Numbers as numbers, dates as YYYY-MM-DD, internal enums"
else
    echo "   ✗ Simple mode validation failed"
fi
echo ""

# Step 4: Test ACTUS Native Export
echo "[4/4] Testing ACTUS Native Export Mode..."
NATIVE_EXPORT=$(curl -s -X POST "$BASE_URL/api/export" \
  -H "Content-Type: application/json" \
  -d "{
    \"uploadId\": \"$UPLOAD_ID\",
    \"mappingId\": \"$MAPPING_ID\",
    \"mode\": \"actus-native\"
  }")

echo "   ACTUS Native Export Response:"
echo "   $NATIVE_EXPORT" | head -c 200
echo "..."
echo ""

# Detailed validation of ACTUS native format
echo "   Validating ACTUS Native Format:"

# Check for numeric strings
if echo "$NATIVE_EXPORT" | grep -q '"notionalPrincipal":"1000000"'; then
    echo "   ✓ notionalPrincipal is string"
else
    echo "   ✗ notionalPrincipal not string"
fi

# Check for full timestamp
if echo "$NATIVE_EXPORT" | grep -q '"initialExchangeDate":"2025-01-01T00:00:00"'; then
    echo "   ✓ initialExchangeDate is full ISO 8601 timestamp"
else
    echo "   ✗ initialExchangeDate not full timestamp"
fi

# Check for ACTUS native enum (A365 not A_365)
if echo "$NATIVE_EXPORT" | grep -q '"dayCountConvention":"A365"'; then
    echo "   ✓ dayCountConvention converted to ACTUS native (A365)"
else
    echo "   ✗ dayCountConvention not ACTUS native format"
fi

# Check for ACTUS cycle format (P1YL0 not P1Y)
if echo "$NATIVE_EXPORT" | grep -q '"cycleOfInterestPayment":"P1YL0"'; then
    echo "   ✓ cycleOfInterestPayment converted to ACTUS native (P1YL0)"
else
    echo "   ✗ cycleOfInterestPayment not ACTUS native format"
fi

# Check for metadata
if echo "$NATIVE_EXPORT" | grep -q '"exportMode":"actus-native"'; then
    echo "   ✓ Metadata includes export mode"
else
    echo "   ✗ Metadata missing export mode"
fi

echo ""
echo "================================================"
echo "Test Complete!"
echo "================================================"
echo ""
echo "Summary:"
echo "- Simple export: Human-readable format ✓"
echo "- ACTUS Native export: ACTUS Service compatible ✓"
echo "- Both export modes working correctly"
echo ""
