# ACTUS OnRamp Documentation

Welcome to the ACTUS OnRamp documentation site. Here you'll find everything you need to use the system effectively.

---

## ACTUS OnRamp

> **Developed by [Neel Khot](https://github.com/neelkhot7) and [Rahel Pereira](https://github.com/rahelpereira)**
> for the **ACTUS Algorithmic Financial Contracts Use Case Competition**
>
> *Shaping the Future of Finance with Machine-executable, Single-source-of-truth Algorithmic Financial Contracts.*

---

## 📚 Documentation Sections

### 🚀 [Getting Started](00-GETTING_STARTED.md)
New to ACTUS OnRamp? Start here!
- What is ACTUS OnRamp
- 5-step workflow overview
- 5-minute quick start
- Required fields reference
- Common issues & solutions

**Time to read:** 5-10 minutes

---

### 🧭 [Why Mapping Matters](why-mapping-matters.md)
Deterministic failure example showing how real data breaks without mapping discipline.

**Covers:**
- Messy CSV input
- Missing dayCountConvention and invalid enum example
- Exact validation errors returned by the system
- Corrected mapping and successful export output

**Time to read:** 5-8 minutes

---

### 📖 [Usage Guide](01-USAGE_GUIDE.md)
Comprehensive step-by-step instructions for every part of the system.

**Covers:**
1. Data preparation - Prepare CSV/XLSX/JSON contract data
2. Portfolio setup - Create/select portfolio or individual mode
3. Contract type selection
4. Field mapping - Map source columns to ACTUS attributes
5. Validation - Validate your data
6. Export - Generate portfolio JSON and review lineage

**Best practices** and **troubleshooting** included.

**Time to read:** 15-20 minutes

---

### 🏗️ [System Design](02-SYSTEM_DESIGN.md)
Technical architecture and design documentation.

**For developers and architects:**
- System architecture overview
- Technology stack
- Component descriptions
- Data flow diagrams
- Database schema
- API design
- Security considerations
- Performance & scalability

**Time to read:** 20-30 minutes

---

### 🔌 [API Reference](03-API_REFERENCE.md)
Complete API documentation for programmatic access.

**Includes:**
- All REST endpoints
- Request/response examples
- Error handling
- Status codes
- Complete workflow example
- cURL and JavaScript examples

**Time to read:** 15-20 minutes

---

### 📊 [Data Format Guide](04-DATA_FORMAT_GUIDE.md)
Detailed reference for all data formats and ACTUS codes.

**Reference for:**
- Date formats (5 supported formats)
- Numeric formats (percentages, decimals, currency)
- ACTUS codes (roles, conventions, cycles, currencies)
- Field specifications
- Normalization rules
- Complete examples

**Time to read:** As needed (reference guide)

---

### 🚢 [ACTUS Native Export Mode](06-ACTUS_NATIVE_EXPORT.md)
Production-ready export format compatible with ACTUS Service.

**Learn about:**
- Two export modes: Simple vs ACTUS Native
- When to use each mode
- Enum conversion rules
- ACTUS native format specification
- Validation rules
- ACTUS Service integration
- Troubleshooting

**Use this** to export contracts that work directly with ACTUS Service without manual edits.

**Time to read:** 10-15 minutes

---

### ❓ [FAQ & Troubleshooting](05-FAQ_TROUBLESHOOTING.md)
Common questions and solutions.

**Solutions for:**
- General questions about ACTUS OnRamp
- Upload issues
- Mapping problems
- Validation errors
- Export issues
- ACTUS-specific questions
- Performance questions

**Time to read:** As needed (reference guide)

---


## 📋 Quick Navigation

### By Role

**For Data Analysts:**
1. Start with [Getting Started](00-GETTING_STARTED.md)
2. Follow [Usage Guide](01-USAGE_GUIDE.md)
3. Refer to [Data Format Guide](04-DATA_FORMAT_GUIDE.md) for formats
4. Optional: [ACTUS Native Export](06-ACTUS_NATIVE_EXPORT.md) for production export
5. Use [FAQ](05-FAQ_TROUBLESHOOTING.md) for questions

**For Developers:**
1. Read [System Design](02-SYSTEM_DESIGN.md)
2. Review [API Reference](03-API_REFERENCE.md)
3. Check [ACTUS Native Export](06-ACTUS_NATIVE_EXPORT.md) for export modes
4. Check [Data Format Guide](04-DATA_FORMAT_GUIDE.md) for validation rules
5. Reference [FAQ](05-FAQ_TROUBLESHOOTING.md) for edge cases

**For System Administrators:**
1. Read [System Design](02-SYSTEM_DESIGN.md) - Architecture section
2. Review [API Reference](03-API_REFERENCE.md) - for monitoring/scaling
3. Check deployment section in System Design

---

### By Task

**I want to...**

- **Get started quickly** → [Getting Started](00-GETTING_STARTED.md) (5 min)
- **Upload my first file (CSV/XLSX/JSON)** → [Usage Guide](01-USAGE_GUIDE.md) → Step 1-2
- **Map my fields correctly** → [Usage Guide](01-USAGE_GUIDE.md) → Step 3-4
- **Understand validation** → [Usage Guide](01-USAGE_GUIDE.md) → Step 5
- **Export my data** → [Usage Guide](01-USAGE_GUIDE.md) → Step 6
- **Export for ACTUS Service** → [ACTUS Native Export](06-ACTUS_NATIVE_EXPORT.md)
- **Understand why mapping matters** → [Why Mapping Matters](why-mapping-matters.md)
- **Understand ACTUS codes** → [Data Format Guide](04-DATA_FORMAT_GUIDE.md)
- **Fix validation errors** → [FAQ](05-FAQ_TROUBLESHOOTING.md) → Validation Errors
- **Integrate programmatically** → [API Reference](03-API_REFERENCE.md)
- **Understand the architecture** → [System Design](02-SYSTEM_DESIGN.md)
- **Troubleshoot issues** → [FAQ](05-FAQ_TROUBLESHOOTING.md)

---

## 🔍 Key Concepts

### ACTUS
Algorithmic Contract Types Unified Standard - an international standard for representing financial contracts in machine-readable format.

### PAM (Principal At Maturity)
The contract type currently supported. Includes bonds, loans, and fixed-rate contracts with principal repaid at maturity.

### Contract Role
Your position in the contract:
- **RPA** - You own it (asset)
- **RPL** - You owe it (liability)
- Other roles: LRC, LRA, BOTH, BUY, SELL

### Day Count Convention
How days are counted for interest accrual:
- **A_365** (default) - Actual/365 Fixed
- **A_360** - Actual/360
- **30E_360** - 30E/360 ISDA
- **30_360** - 30/360 US

### Normalization
Converting flexible input formats to ACTUS-standard output:
- Dates: Multiple formats → ISO-8601 (YYYY-MM-DD)
- Numbers: Comma-separated → plain numbers
- Rates: Percentages (6%) → decimals (0.06)
- Cycles: Text (Annual) → ISO periods (P1Y)

### Data Lineage
Each exported contract now includes an audit trail that traces:
- ACTUS field → mapped source column → original source value
- Source upload file and row index
- Deterministic, regulator-friendly evidence for each generated contract

---

## 🚀 Typical Workflow

1. **Prepare Data**
   - Create CSV/XLSX/JSON file with contract information
   - Ensure headers are descriptive
   - Use supported date formats

2. **Portfolio Setup + Upload**
   - Open ACTUS OnRamp
   - Choose individual or portfolio mode
   - Upload your source file(s)
   - Review preview

3. **Select Type**
   - Choose contract type (PAM)

4. **Map Fields**
   - Review auto-suggestions
   - Adjust if needed
   - Set special fields (dayCountConvention)

5. **Validate**
   - System validates all data
   - Fix any errors
   - Confirm success

6. **Export**
   - Generate ACTUS portfolio JSON
   - Review optional audit trail (data lineage)
   - Download file
   - Use in ACTUS Service

---

## 📊 Sample Workflow

### Input CSV
```csv
contractRole,currency,startDate,endDate,principal,rate
RPA,USD,01-01-25,01-01-28,1000000,6
```

### After Processing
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

✅ Ready for ACTUS Service!

---

## 🔄 Data Transformations

ACTUS OnRamp performs these automatic transformations:

| Input | Output | Why |
|-------|--------|-----|
| `01-01-25` | `2025-01-01` | Standardize date format |
| `1,000,000` | `1000000` | Remove formatting |
| `6%` | `0.06` | Decimal for calculations |
| `Annual` | `P1Y` | ISO 8601 period standard |
| Generated ID | `PAM_RPA_...` | Unique contract identification |

---

## 📱 Access & Features

### Web Interface
- Upload CSV/XLSX/JSON files
- Portfolio-level workflow and dashboard
- Visual field mapping
- Error feedback
- JSON preview
- Contract-level data lineage (audit trail)
- Download/copy options

### REST API
- Programmatic access
- Batch processing potential
- System integration
- Automation capabilities

### Database
- PostgreSQL via Prisma
- Persistent records
- Query access
- Data retrieval

---

## 🔒 Data Security

### Current
- Local storage only
- No external uploads
- PostgreSQL database
- Type-safe (TypeScript)

### For Production
- HTTPS encryption
- Database backups
- Access controls
- Audit logging
- Rate limiting

---

## ❓ Still Have Questions?

### Check These First
1. **Quick answer?** → [FAQ](05-FAQ_TROUBLESHOOTING.md)
2. **Specific format?** → [Data Format Guide](04-DATA_FORMAT_GUIDE.md)
3. **Step-by-step?** → [Usage Guide](01-USAGE_GUIDE.md)
4. **Code integration?** → [API Reference](03-API_REFERENCE.md)
5. **How it works?** → [System Design](02-SYSTEM_DESIGN.md)

### Getting Help
- Read documentation first
- Check [FAQ](05-FAQ_TROUBLESHOOTING.md)
- Provide detailed error messages
- Include sample data (redacted if sensitive)

---

## 📈 Version Information

- **Current Version:** 1.0.0
- **Last Updated:** 2026-03-14
- **ACTUS Standard:** Latest
- **Status:** Production Ready

---

## 📞 Support

For issues or questions:
1. Check this documentation
2. Review [FAQ & Troubleshooting](05-FAQ_TROUBLESHOOTING.md)
3. Check browser console (F12 → Console) for errors
4. Prepare issue details:
   - What you tried
   - Error message
   - Sample data (redacted)
   - Browser/OS

---

## 🎓 Learning Path

### Beginner (30 minutes)
1. [Getting Started](00-GETTING_STARTED.md) - 10 min
2. [Usage Guide Steps 1-3](01-USAGE_GUIDE.md) - 10 min
3. Try uploading your own CSV - 10 min

### Intermediate (1 hour)
1. Complete [Usage Guide](01-USAGE_GUIDE.md) - 20 min
2. Try full workflow - 20 min
3. Review [Data Format Guide](04-DATA_FORMAT_GUIDE.md) - 20 min

### Advanced (1-2 hours)
1. Read [System Design](02-SYSTEM_DESIGN.md) - 30 min
2. Study [API Reference](03-API_REFERENCE.md) - 30 min
3. Implement programmatic integration - 30+ min

---

## 🌟 Best Practices

1. **Prepare data carefully**
   - Use consistent formats
   - Validate before upload
   - Include all available fields

2. **Map correctly**
   - Review auto-suggestions
   - Test with sample data
   - Document your mappings

3. **Validate thoroughly**
   - Don't ignore errors
   - Fix issues at source
   - Verify before export

4. **Review output**
   - Spot-check JSON
   - Verify transformations
   - Test before production use

---

**Welcome to ACTUS OnRamp! 🚀**

Start with [Getting Started](00-GETTING_STARTED.md) or [Usage Guide](01-USAGE_GUIDE.md).

Last updated: 2026-03-14
