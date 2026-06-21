# API Documentation

Base URL (local dev): `http://localhost:4000/api`
Base URL (docker / via nginx): `http://localhost:8080/api`

## Authentication

Sign in via `POST /api/auth/login` to obtain a JWT. Every resource request
**must** include:

```http
Authorization: Bearer <token>
```

The token `sub` claim scopes all data to that user. Untrusted client-supplied
user ids are not accepted. Missing or invalid tokens receive `401 UNAUTHORIZED`.

### `POST /api/auth/login`

No auth required.

Request:

```json
{ "userId": "demo-user-1", "password": "demo" }
```

Response:

```json
{
  "token": "eyJ...",
  "userId": "demo-user-1",
  "expiresAt": "2026-06-21T20:00:00.000Z"
}
```

Demo password defaults to `demo` (`AUTH_DEMO_PASSWORD` env var).

## Error Envelope

All errors share this shape:

```json
{
  "error": {
    "message": "Human readable message",
    "code": "MACHINE_CODE",
    "details": {}
  }
}
```

Common codes: `UNAUTHORIZED` (401), `NOT_FOUND` (404), `VALIDATION_ERROR`
(422), `UPSTREAM_ERROR` (502), `INTERNAL_ERROR` (500).

---

## Health

### `GET /api/health`

No auth required.

```json
{ "status": "ok", "llmConfigured": false, "timestamp": "2026-06-21T00:00:00.000Z" }
```

---

## Applicants

### `POST /api/applicants`

Create an applicant.

Request body:

```json
{
  "fullName": "Aisha Khan",
  "incomeType": "FREELANCE",
  "monthlyIncome": 5200,
  "monthlyExpenses": 2100,
  "billPaymentRate": 96,
  "loanEnquiries": 0,
  "avgBalance": 8200,
  "existingMonthlyDebt": 300,
  "transactions": [
    { "month": "2026-04", "inflow": 5100, "outflow": 2050 },
    { "month": "2026-05", "inflow": 5300, "outflow": 2150 },
    { "month": "2026-06", "inflow": 5200, "outflow": 2100 }
  ]
}
```

`incomeType` ∈ `SALARIED | FREELANCE | GIG | SELF_EMPLOYED | MERCHANT`.
`billPaymentRate` is an integer 0–100. `existingMonthlyDebt` is optional and
defaults to `0`. `transactions` is optional (max 24 months); supply **≥ 2
months** to unlock the cash-flow stability and spending volatility features —
fewer rows are ignored.

Response `201`:

```json
{
  "id": 1,
  "userId": "demo-user-1",
  "fullName": "Aisha Khan",
  "incomeType": "FREELANCE",
  "monthlyIncome": 5200,
  "monthlyExpenses": 2100,
  "billPaymentRate": 96,
  "loanEnquiries": 0,
  "avgBalance": 8200,
  "existingMonthlyDebt": 300,
  "transactions": [
    { "month": "2026-04", "inflow": 5100, "outflow": 2050 }
  ],
  "createdAt": "2026-06-21T00:00:00.000Z"
}
```

### `GET /api/applicants`

Returns an array of the current user's applicants (newest first).

### `GET /api/applicants/:id`

Returns a single applicant or `404`.

---

## Assessments

### `POST /api/assessments/:applicantId`

Run the full scoring + AI explanation pipeline for an applicant and persist it.

Response `201` (`AssessmentDetail`):

```json
{
  "id": 1,
  "applicantId": 1,
  "creditScore": 86,
  "riskGrade": "LOW_RISK",
  "recommendation": "APPROVE",
  "explanation": "Aisha Khan received a credit score of 86/100 ...",
  "createdAt": "2026-06-21T00:00:00.000Z",
  "applicant": { "...": "..." },
  "features": {
    "incomeStability": 73,
    "expenseRatio": 60,
    "paymentDiscipline": 96,
    "avgBalanceHealth": 100,
    "loanInquiryRisk": 100,
    "debtBurden": 88,
    "cashFlowStability": 97,
    "spendingVolatility": 95
  },
  "contributions": [
    {
      "feature": "paymentDiscipline",
      "label": "Payment Discipline",
      "rawValue": 96,
      "normalizedScore": 96,
      "weight": 0.22,
      "weightedScore": 21.12,
      "insight": "Strong track record of paying bills on time."
    }
  ],
  "improvementSuggestions": ["..."]
}
```

`cashFlowStability` and `spendingVolatility` appear in `features` and
`contributions` **only** when the applicant has ≥ 2 months of transaction data.
When they are absent, the engine renormalizes the remaining feature weights so
`creditScore` is still 0–100, and each contribution's `weight` reflects the
renormalized value.

### `GET /api/assessments`

Returns all assessments belonging to the user's applicants (newest first).

### `GET /api/assessments/fairness`

Bias/fairness report across income-type segments, using the latest outcome per
applicant and the four-fifths (80%) rule. Segments with fewer than 3 applicants
are excluded from the comparison.

Response:

```json
{
  "groupBy": "incomeType",
  "sampleSize": 9,
  "segments": [
    {
      "segment": "Salaried",
      "total": 2,
      "approvals": 2,
      "referrals": 0,
      "rejections": 0,
      "approvalRate": 1,
      "avgCreditScore": 88
    },
    {
      "segment": "Gig",
      "total": 3,
      "approvals": 0,
      "referrals": 1,
      "rejections": 2,
      "approvalRate": 0,
      "avgCreditScore": 41
    }
  ],
  "referenceSegment": "Freelance",
  "maxApprovalRate": 0.667,
  "fourFifthsThreshold": 0.534,
  "flaggedSegments": ["Gig"],
  "disparateImpact": true,
  "notes": ["..."]
}
```

### `GET /api/assessments/:id`

Returns a single `AssessmentDetail` (with re-derived feature breakdown) or `404`.

### `POST /api/assessments/:id/ask`

Ask a follow-up question grounded in the applicant's data. Optionally attach a
PDF or image for the LLM gateway (`POST /llm/query` contract).

Request:

```json
{
  "question": "Why was this customer marked medium risk?",
  "pdfBase64": "<optional raw base64, no data-URI prefix>",
  "imageBase64": "<optional raw base64>",
  "imageMediaType": "image/png"
}
```

Provide either `pdfBase64` or `imageBase64`, not both. Attachments require a
configured `LLM_URL`.

Response:

```json
{
  "question": "Why was this customer marked medium risk?",
  "answer": "...",
  "source": "llm"
}
```

`source` is `llm` when the gateway answered, or `fallback` when the
deterministic local narrative was used.

### `POST /api/assessments/:applicantId/simulate`

What-If simulation. Recomputes the score from supplied overrides without
persisting anything. Static attributes (income type, loan enquiries) are taken
from the stored applicant.

Request:

```json
{
  "monthlyIncome": 6000,
  "monthlyExpenses": 1800,
  "avgBalance": 9000,
  "billPaymentRate": 99,
  "existingMonthlyDebt": 500
}
```

`existingMonthlyDebt` is optional and defaults to `0`. Static attributes
(income type, loan enquiries, and any stored transaction history) are taken
from the persisted applicant.

Response:

```json
{
  "creditScore": 91,
  "riskGrade": "LOW_RISK",
  "recommendation": "APPROVE",
  "features": { "...": "..." }
}
```

### `GET /api/assessments/:id/report`

Returns a `application/pdf` underwriter report attachment containing applicant
details, score, risk grade, recommendation, explanation, and improvement
suggestions.
