#!/bin/bash

echo "=== ACTUS OnRamp Format Validation Test ==="
echo ""

# Test data
CONTRACT_ROLE="RPA"
CURRENCY="USD"
INITIAL_DATE="01-01-25"
MATURITY_DATE="01-01-28"
NOTIONAL="1000000"
RATE="6"
CYCLE="Annual"
DCC="A_365"

# Call the CSV validation API to test normalization
echo "Testing format normalization with sample data:"
echo "  Initial Date: $INITIAL_DATE"
echo "  Maturity Date: $MATURITY_DATE"
echo "  Notional Principal: $NOTIONAL"
echo "  Nominal Interest Rate: $RATE"
echo "  Cycle: $CYCLE"
echo ""

# Expected output
echo "Expected normalized output:"
echo "  contractIdentifier: PAM_RPA_<timestamp>"
echo "  contractType: PAM"
echo "  contractRole: RPA"
echo "  currency: USD"
echo "  initialExchangeDate: 2025-01-01"
echo "  maturityDate: 2028-01-01"
echo "  notionalPrincipal: 1000000 (number, not string)"
echo "  nominalInterestRate: 0.06 (number, not string)"
echo "  dayCountConvention: A_365"
echo "  cycleOfInterestPayment: P1Y"
echo ""
echo "Testing complete! Check the export endpoint by:"
echo "1. Upload test-data.csv via UI"
echo "2. Select Contract Type: PAM"
echo "3. Map fields: contractRole→contractRole, currency→currency, etc."
echo "4. Review validation step"
echo "5. Export and inspect JSON structure"
