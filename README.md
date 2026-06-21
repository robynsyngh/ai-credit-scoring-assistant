![AI Credit Scoring Assistant — hero banner](docs/hero-banner.png)

# AI Credit Scoring Assistant

> **Production-style fintech monorepo** that helps lenders assess **thin-file customers** (freelancers, gig workers, merchants, new-to-credit users) using alternative financial signals — with a deterministic scoring engine, grounded AI explanations, fairness monitoring, and strict per-user data isolation.

![Node](https://img.shields.io/badge/node-%3E%3D18-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.4-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Turborepo](https://img.shields.io/badge/Turborepo-2-EF4444?logo=turborepo&logoColor=white)

**Interactive diagrams & full walkthrough:** open [`docs/workflow.html`](docs/workflow.html) in a browser.

---

## Quick start (Docker)

**No Node.js or MySQL install needed** — `docker-compose.yml` builds and wires everything for you.

```bash
cp .env.example .env
docker compose up --build
```

| | |
| --- | --- |
| **App** | http://localhost:8080 |
| **Login** | User ID `demo-user-1` · Password `demo` |
| **Health check** | http://localhost:4000/api/health |

On first start the backend automatically runs **migrations → seed demo data → API server**.  
Stop with `Ctrl+C`, or run detached: `docker compose up --build -d`.

Full Docker guide: [How to run this project → Docker](#option-a--docker-recommended--easiest)

---

## Table of contents

- [Quick start (Docker)](#quick-start-docker)
- [What is this project?](#what-is-this-project)
- [How it works](#how-it-works)
- [Data flow diagrams (DFD)](#data-flow-diagrams-dfd)
- [Scoring pipeline](#scoring-pipeline)
- [System architecture](#system-architecture)
- [Application functionality](#application-functionality)
  - [UI & interaction design](#ui--interaction-design)
- [How to run this project](#how-to-run-this-project)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Credit scoring engine](#credit-scoring-engine)
- [Security & data isolation](#security--data-isolation)
- [API reference](#api-reference)
- [Documentation](#documentation)
- [License](#license)

---

## What is this project?

Traditional credit bureaus have little or no history on **thin-file** applicants — freelancers, gig workers, small merchants, and people new to formal credit. Lenders still need a **defensible, explainable** decision.

This project is a full-stack **AI credit scoring assistant** that:

1. **Collects alternative signals** — monthly income/expenses, bill payment rate, existing debt, average balance, loan enquiries, and optional bank transaction summaries (monthly inflow/outflow).
2. **Scores deterministically** — a pure TypeScript engine normalizes up to eight features, applies expert weights (with renormalization when data is missing), and outputs a 0–100 score, risk grade, and lending recommendation.
3. **Explains the decision** — an LLM narrates the result using only supplied data (GitHub Models, a custom gateway, or a deterministic fallback when no provider is configured). The model never decides the score.
4. **Supports analyst workflows** — What-If simulation, follow-up Q&A (with optional PDF/image attachments via the gateway), PDF underwriter reports, and a fairness dashboard (four-fifths rule).
5. **Isolates tenant data** — every database query is scoped by JWT `sub`; two demo users prove the boundary.

Built as a **Turborepo monorepo** (React SPA + Express API + shared packages + MySQL) with Docker one-command startup.

---

## How it works

End-to-end journey from sign-in to a credit decision:

```mermaid
flowchart LR
  A["1. Sign in<br/>user id + password"] --> B["2. Create / select<br/>applicant"]
  B --> C["3. Run assessment<br/>POST /assessments/:id"]
  C --> D["4. Engine scores<br/>8 weighted features"]
  D --> E["5. AI explains<br/>LLM or fallback"]
  E --> F["6. Review result<br/>gauge · bars · grade"]
  F --> G["7. Optional actions<br/>Q&A · What-If · PDF · fairness"]
```

| Step | What happens | Where |
| --- | --- | --- |
| **1. Sign in** | Analyst enters user id + password; backend issues a signed JWT (`sub` = tenant). Quick-pick demo accounts on the login screen. | `pages/Login.tsx` → `POST /api/auth/login` |
| **2. Applicant data** | Profile + optional bank transaction summary (≥ 2 months unlocks cash-flow features) stored per user. | `pages/ApplicantForm.tsx` → `POST /api/applicants` |
| **3. Assessment** | Backend loads applicant, runs scoring engine, generates explanation (LLM or fallback), persists result. | `services/assessment.service.ts` |
| **4. Review** | Dashboard and detail views show score gauge, feature bars, risk badge, recommendation, and explanation source badge. | `pages/Dashboard.tsx`, `pages/AssessmentDetails.tsx` |
| **5. Follow-up** | Grounded Q&A with optional PDF/image attachment (requires configured LLM). | `pages/AssessmentDetails.tsx` → `POST .../ask` |
| **6. Simulate** | Adjust income/expenses/debt — score recomputes live (debounced) without persisting. | `pages/WhatIfSimulator.tsx` |
| **7. Audit** | Fairness report compares approval rates by income type; PDF export for underwriters. | `pages/FairnessDashboard.tsx`, PDFKit |

---

## Data flow diagrams (DFD)

Notation follows **Yourdon / Gane–Sarson**: rectangles = external entities, circles = processes, open-ended rectangles = data stores, labeled arrows = data flows. Full SVG versions live in [`docs/workflow.html`](docs/workflow.html).

### Level 0 — Context DFD

The system as a single process with two external actors and two data stores.

```mermaid
flowchart TB
  Analyst["Credit Analyst / RM<br/>(external entity)"]
  LLM["LLM providers<br/>(external, optional)"]

  Sys(("0<br/>AI Credit Scoring<br/>System"))

  D1[("D1 Applicants")]
  D2[("D2 Assessments")]

  Analyst -->|"profile, transactions, questions"| Sys
  Sys -->|"score, grade, explanation, PDF"| Analyst
  Sys -->|"grounded prompt"| LLM
  LLM -->|"explanation text"| Sys
  Sys <-->|"applicant records"| D1
  Sys <-->|"assessment records"| D2
```

### Level 1 — Assessment creation pipeline

Core write path: authenticate → manage applicants → score → explain → persist.

```mermaid
flowchart LR
  Analyst["Credit Analyst"]
  LLM["LLM providers"]

  P1(("1.0<br/>Authenticate"))
  P2(("2.0<br/>Manage<br/>applicants"))
  P3(("3.0<br/>Score &<br/>classify"))
  P4(("4.0<br/>AI<br/>explanation"))

  D1[("D1 Applicants")]
  D2[("D2 Assessments")]

  Analyst -->|"credentials"| P1
  P1 -->|"scoped userId"| P2
  Analyst -->|"applicant DTO"| P2
  P2 <-->|"insert / read"| D1
  P2 -->|"applicant signals"| P3
  P3 -->|"score, grade, recommendation"| P4
  P4 <-->|"prompt / text"| LLM
  P4 -->|"store assessment"| D2
  P4 -->|"response"| Analyst
```

### Level 1 — Read & analysis services

On-demand processes built on the same stores (no new persistence for simulation).

```mermaid
flowchart TB
  Analyst["Credit Analyst"]
  LLM["LLM providers"]

  P5(("5.0 Follow-up Q&A"))
  P6(("6.0 What-If simulation"))
  P7(("7.0 Fairness analysis"))
  P8(("8.0 PDF report"))

  D1[("D1 Applicants")]
  D2[("D2 Assessments")]

  Analyst <-->|"question / answer"| P5
  P5 <-->|"grounded prompt"| LLM
  D1 & D2 --> P5

  Analyst <-->|"overrides / sim score"| P6
  D1 --> P6

  Analyst <-->|"request / report"| P7
  D1 & D2 --> P7

  Analyst <-->|"request / PDF bytes"| P8
  D1 & D2 --> P8
```

---

## Scoring pipeline

Internal logic inside process **3.0 Score & classify** (`packages/scoring-rules`):

```mermaid
flowchart TD
  IN["Applicant profile<br/>income · expenses · debt · balance · bills · enquiries"] --> TXN{Transaction summary<br/>≥ 2 months?}
  TXN -->|Yes| F8["Engineer 8 features<br/>+ cash-flow & spending volatility"]
  TXN -->|No| F6["Engineer 6 features<br/>renormalize txn weights"]
  F8 --> NORM["Normalize each feature 0–100"]
  F6 --> NORM
  NORM --> AVG["Weighted average → credit score"]
  AVG --> GRADE{Risk grade}
  GRADE -->|"80–100"| LR["LOW_RISK → APPROVE"]
  GRADE -->|"60–79"| MR["MEDIUM_RISK → APPROVE"]
  GRADE -->|"40–59"| MV["MANUAL_REVIEW → REFER"]
  GRADE -->|"0–39"| HR["HIGH_RISK → REJECT"]
```

---

## System architecture

Deployment topology and component relationships:

```mermaid
flowchart TB
  subgraph Browser["Browser"]
    FE["React + Vite SPA<br/>Dashboard · Assessment · Simulator · Fairness"]
  end

  subgraph Docker["docker compose (optional)"]
    NGINX["frontend :8080<br/>nginx · static + /api proxy"]
    subgraph Apps["Monorepo apps"]
      BE["backend :4000<br/>Express · Controller → Service → Repository"]
      SR["@credit-scoring/scoring-rules"]
      ST["@credit-scoring/shared-types"]
    end
    DB[(MySQL 8 :3306)]
  end

  LLM_GW["Custom LLM gateway<br/>(optional)"]
  LLM_GH["GitHub Models<br/>(optional)"]

  FE -->|"HTTP /api + Bearer JWT"| NGINX
  NGINX -->|"/api proxy"| BE
  BE --> SR & ST
  FE --> ST
  BE --> DB
  BE -.->|"MODEL_USE=GATEWAY"| LLM_GW
  BE -.->|"MODEL_USE=GITHUB"| LLM_GH
```

### LLM provider selection

Resolved at backend boot from `MODEL_USE` (or inferred from env). The scoring engine always runs locally — the LLM only narrates.

```mermaid
flowchart LR
  AS["assessment.service"] --> LS["llm.service"]
  LS -->|"MODEL_USE=GATEWAY"| GW["Custom gateway<br/>POST /llm/query"]
  LS -->|"MODEL_USE=GITHUB"| GH["GitHub Models<br/>/chat/completions"]
  LS -->|"MODEL_USE=NONE"| FB["Deterministic fallback"]
  ENG["scoring-rules engine"] -.->|"always"| AS
```

| Provider | Text explain / Q&A | PDF attach | Image attach |
| --- | --- | --- | --- |
| `NONE` | Fallback narrative | — | — |
| `GITHUB` | LLM | — | ✓ |
| `GATEWAY` | LLM | ✓ | ✓ |

---

## Application functionality

| Feature | Description | UI route | API |
| --- | --- | --- | --- |
| **Sign in** | User id + password → JWT session; quick-pick demo accounts; cache cleared on user switch | `/login` | `POST /api/auth/login` |
| **Dashboard** | Applicants table with latest score, risk, recommendation; re-run assessment or open simulator | `/` | `GET /api/applicants`, `GET /api/assessments`, `POST /api/assessments/:applicantId` |
| **New applicant** | Validated form with safe number inputs; optional ≥ 2 months of bank transactions; auto-run assessment on save | `/applicants/new` | `POST /api/applicants`, `POST /api/assessments/:id` |
| **Assessment detail** | Score gauge, feature bars, AI explanation with source badge (`llm` \| `fallback`), improvement suggestions, follow-up Q&A with optional PDF/image attachment | `/assessments/:id` | `GET /api/assessments/:id`, `POST .../ask` |
| **What-If simulator** | Debounced live score recompute as sliders change (no DB write) | `/applicants/:id/simulate` | `POST /api/assessments/:applicantId/simulate` |
| **Fairness monitor** | Approval rates by income type; four-fifths rule flags; empty state when sample too small | `/fairness` | `GET /api/assessments/fairness` |
| **PDF report** | Downloadable underwriter report with data provenance | Assessment detail | `GET /api/assessments/:id/report` |

**Design principles:** deterministic decisions · LLM as narrator only · weight renormalization · tenant isolation · fairness as a human-review aid.

### UI & interaction design

The analyst UI is optimized for **fast scanning and low friction** under time pressure:

- **One focal point per view** — dashboard table, assessment gauge + explanation, or simulator sliders; secondary actions stay in the header/toolbar.
- **Explicit states everywhere** — loading spinners, empty states (no applicants / no fairness data), inline validation on blur, error banners with recovery copy, and disabled buttons while mutations run (`Saving & scoring…`, `Signing in…`).
- **Source transparency** — explanations and Q&A answers show whether text came from the **LLM** or the **deterministic fallback**, so analysts know when to trust AI narrative vs. engine output.
- **Safe numeric entry** — applicant and simulator forms block invalid keys (`e`, `+`, `-`) and scroll-wheel changes on number fields; Zod validates ranges on submit.
- **Tenant-safe sessions** — signing in or switching demo users clears React Query cache; logout wipes cached data before redirect.
- **Accessible patterns** — visible focus rings, password show/hide with `aria` labels, keyboard submit on Q&A (Enter), contrast-friendly risk/recommendation badges.

See [`docs/workflow.html`](docs/workflow.html) for screen-by-screen flows and deployment diagrams.

---

## How to run this project

### Option A — Docker (recommended — easiest)

**Prerequisite:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine + Compose v2).

Everything is pre-wired in [`docker-compose.yml`](docker-compose.yml). One command starts:

| Container | What it runs |
| --- | --- |
| **`db`** | MySQL 8 with a persistent volume (`db_data`) |
| **`backend`** | Express API — **migrate → seed → serve** on port 4000 |
| **`frontend`** | nginx serves the production build and proxies `/api` → backend on port 8080 |

#### 1. Clone and configure (defaults work out of the box)

```bash
git clone <your-repo-url> credit-scoring-ai && cd credit-scoring-ai
cp .env.example .env
```

You do **not** need to edit `.env` for a first run — Docker reads the compose section at the bottom of `.env.example` (`MYSQL_ROOT_PASSWORD`, `FRONTEND_PORT`, etc.).

#### 2. Start the stack

```bash
# Foreground — see logs (good for first run)
docker compose up --build

# Detached — runs in background
docker compose up --build -d
```

Wait until backend logs show the server listening (or hit the health URL below).

#### 3. Open the app

| Service | URL |
| --- | --- |
| **Frontend (start here)** | http://localhost:8080 |
| Backend health | http://localhost:4000/api/health |
| MySQL (optional external access) | `localhost:3306` — user `root`, password from `MYSQL_ROOT_PASSWORD` in `.env` |

**Sign in:** User ID **`demo-user-1`** · Password **`demo`**  
Try **`demo-user-2`** to see tenant isolation (separate applicant data).

#### Useful Docker commands

```bash
# View logs (all services, or one service)
docker compose logs -f
docker compose logs -f backend

# Stop containers (keep database volume / data)
docker compose down

# Stop and wipe database — fresh migrate + seed on next up
docker compose down -v

# Rebuild after code changes
docker compose up --build

# Check running containers
docker compose ps
```

#### Optional — AI explanations in Docker

Add to root `.env` before `docker compose up`. The backend container picks these up automatically.

```bash
# Pick provider explicitly (recommended when both are configured)
MODEL_USE=GITHUB   # or GATEWAY or NONE

# Option A — custom gateway (MODEL_USE=GATEWAY)
# Supports text, PDF, and image attachments in follow-up Q&A.
LLM_URL=https://your-llm-gateway.example.com
LLM_TOKEN=your-bearer-token

# Option B — GitHub Models (MODEL_USE=GITHUB — see .env.example)
# Text explanations + image attachments; PDF attachments require the gateway.
GITHUB_MODELS_TOKEN=ghp_...
GITHUB_MODELS_ENDPOINT=https://models.inference.ai.azure.com
GITHUB_MODELS_NAME=gpt-4o
```

| `MODEL_USE` | Explanations & Q&A | PDF attach | Image attach |
| --- | --- | --- | --- |
| `NONE` (default when unset) | Deterministic fallback | — | — |
| `GITHUB` | GitHub Models API | — | ✓ |
| `GATEWAY` | Custom `POST /llm/query` | ✓ | ✓ |

Without any LLM config, explanations and text-only Q&A use a **deterministic fallback** — the app is fully usable offline. Check `GET /api/health` → `llmConfigured` to confirm provider wiring.

#### Docker environment variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `MYSQL_ROOT_PASSWORD` | MySQL root password | `root` |
| `MYSQL_DATABASE` | Database name | `credit_scoring` |
| `FRONTEND_PORT` | Host port for the UI | `8080` |
| `BACKEND_PORT` | Host port for the API | `4000` |
| `JWT_SECRET` | Signs session tokens | see `.env.example` |
| `AUTH_DEMO_PASSWORD` | Demo login password | `demo` |
| `MODEL_USE` | Active LLM provider: `GITHUB`, `GATEWAY`, or `NONE` | unset (auto-detect) |
| `LLM_URL` / `LLM_TOKEN` | Custom LLM gateway credentials | empty |
| `GITHUB_MODELS_TOKEN` | GitHub PAT with `models:read` | empty |
| `GITHUB_MODELS_ENDPOINT` | Inference endpoint (Azure or GitHub API) | see `.env.example` |
| `GITHUB_MODELS_NAME` | Model id (`gpt-4o` on Azure; `openai/gpt-4o` on GitHub API) | `openai/gpt-4o` |
| `LLM_TIMEOUT_MS` | Upstream LLM request timeout | `20000` |
| `LLM_MAX_ATTACHMENT_BYTES` | Max decoded attachment size for Q&A | `5242880` |

---

### Option B — Local development (without Docker)

**Prerequisites:** Node.js ≥ 18 and MySQL 8 running on your machine.

```bash
# 1. Install dependencies (all workspaces)
npm install

# 2. Configure environment (single root .env for backend + frontend)
cp .env.example .env
# Edit .env — set DB_HOST, DB_USER, DB_PASSWORD, DB_NAME for your MySQL instance

# 3. Create schema and load demo data
npm run db:migrate
npm run db:seed

# 4. Start backend + frontend (Turborepo watch mode)
npm run dev
```

| Service | URL |
| --- | --- |
| **Frontend** | http://localhost:5173 (Vite dev server; proxies `/api` → backend) |
| Backend | http://localhost:4000 |

**Sign in:** same demo credentials as above.

### Verify it works

```bash
# Unit tests (scoring engine — 10 cases)
npm run test

# Type-check entire monorepo
npm run typecheck

# Production build
npm run build
```

**Suggested walkthrough after login:**

1. Try **quick demo accounts** on the login screen — `demo-user-1` (9 applicants) vs `demo-user-2` (tenant isolation).
2. Open the **Dashboard** — see seeded applicants (Aisha Khan, Marcus Lee, etc.).
3. Click an assessment → view **score gauge**, **feature bars**, **AI explanation** (note the source badge), and **improvement suggestions**.
4. Ask a follow-up question or attach a PDF/image (requires configured LLM gateway).
5. Open **What-If** for an applicant — move income/expense sliders and watch the score update.
6. Visit **Fairness** — review segment approval rates and flagged segments.
7. Download a **PDF report** from an assessment detail page.

### Local dev environment variables

When running with `npm run dev`, set `DB_HOST`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` in `.env`.  
For LLM options and the full variable list, see [`.env.example`](.env.example).

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Monorepo | Turborepo + npm workspaces |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, Axios, React Hook Form, Zod |
| Backend | Node.js, Express, TypeScript, MySQL (mysql2), Zod, PDFKit, Helmet, JWT |
| Shared | `@credit-scoring/shared-types`, `@credit-scoring/scoring-rules` |
| Infra | Docker, docker-compose, MySQL 8 |

---

## Repository layout

```text
credit-scoring-ai/
├── apps/
│   ├── frontend/          # React SPA — dashboard, assessment, simulator, fairness
│   └── backend/           # Express API — Controller → Service → Repository
├── packages/
│   ├── shared-types/      # Shared TypeScript domain types
│   └── scoring-rules/     # Pure, unit-tested scoring engine
├── database/
│   ├── migrations/        # SQL schema
│   └── seeds/             # Optional raw SQL seed
├── docs/
│   ├── workflow.html      # Interactive DFDs, flows, setup guide
│   ├── hero-banner.png    # Project banner
│   ├── api.md             # Full API contract
│   └── postman_collection.json
├── docker-compose.yml
└── package.json
```

---

## Credit scoring engine

| Feature | Weight | Basis |
| --- | --- | --- |
| Payment discipline | 22% | Bill payment rate |
| Expense ratio | 16% | `monthly_expenses / monthly_income` |
| Debt burden | 16% | `existing_monthly_debt / monthly_income` |
| Income stability | 14% | Income type + size (+ inflow CV if txn data) |
| Average balance health | 10% | Balance vs expense runway |
| Cash-flow stability | 10% | CV of monthly inflows *(requires ≥ 2 mo txn)* |
| Spending volatility | 7% | CV of monthly outflows *(requires ≥ 2 mo txn)* |
| Loan inquiry risk | 5% | Recent loan enquiries |

**Grades:** 80–100 LOW · 60–79 MEDIUM · 40–59 MANUAL_REVIEW · 0–39 HIGH  
**Recommendations:** LOW/MEDIUM → APPROVE · MANUAL_REVIEW → REFER · HIGH → REJECT

Engine source: [`packages/scoring-rules`](packages/scoring-rules) · 10 unit tests in `engine.test.ts`.

---

## Security & data isolation

- **JWT auth** — `POST /api/auth/login` validates user id + password and issues a signed token; `auth.middleware.ts` verifies `Authorization: Bearer` and sets `req.userId` from `sub`. Client-supplied user ids on API calls are never trusted.
- **Repository scoping** — every query uses `WHERE user_id = ?`; React Query keys include `userId`.
- **Validation** — Zod on all inputs; parameterized SQL; attachment size caps on Q&A uploads.
- **Audit** — assessments store `explanationSource` (`llm` \| `fallback`) so analysts know how each narrative was produced.
- **No PII in logs** — applicant data and raw prompts are not logged.

See [`docs/workflow.html#security`](docs/workflow.html#security) for the production hardening checklist.

---

## API reference

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | Liveness + `llmConfigured` flag |
| POST | `/api/auth/login` | Issue JWT |
| POST | `/api/applicants` | Create applicant |
| GET | `/api/applicants` | List applicants |
| POST | `/api/assessments/:applicantId` | Run assessment |
| GET | `/api/assessments/:id` | Assessment detail |
| POST | `/api/assessments/:id/ask` | Follow-up Q&A |
| POST | `/api/assessments/:applicantId/simulate` | What-If simulation |
| GET | `/api/assessments/fairness` | Fairness report |
| GET | `/api/assessments/:id/report` | PDF download |

Full shapes: [`docs/api.md`](docs/api.md) · Postman: [`docs/postman_collection.json`](docs/postman_collection.json)

---

## Documentation

| Resource | Description |
| --- | --- |
| [`docs/workflow.html`](docs/workflow.html) | **Interactive docs** — DFDs, flow walkthroughs, setup, functionality |
| [`docs/api.md`](docs/api.md) | Full API contract |
| [`docs/prompt-templates.md`](docs/prompt-templates.md) | LLM prompt structure |
| [`docs/postman_collection.json`](docs/postman_collection.json) | Import-ready Postman collection |

---

## License

MIT — sample/reference project.
