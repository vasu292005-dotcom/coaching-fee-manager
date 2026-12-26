<div align="center">

  <img src="frontend/public/logo.jpg" alt="Coaching Fee Manager Logo" width="88" height="88" />

  <h1>Coaching Fee Manager</h1>

  <p>
    <strong>Multi-teacher fee ledger, batch manager, and AI-assisted WhatsApp UPI receipt verification workspace for coaching institutes.</strong>
  </p>

  <p>
    A full-stack SaaS-style application built with <strong>React 19</strong>, <strong>Vite 8</strong>, <strong>Tailwind CSS v4</strong>, <strong>FastAPI</strong>, <strong>Supabase PostgreSQL</strong>, and the <strong>Google Gemini API</strong> — engineered with strict per-teacher data isolation, atomic multi-month fee allocation, and duplicate screenshot detection.
  </p>

  <p>
    <a href="https://coaching-fee-manager.vercel.app/">
      <img src="https://img.shields.io/badge/Live_App-coaching--fee--manager.vercel.app-059669?style=flat-square&logo=vercel&logoColor=white" alt="Live Website" />
    </a>
    <a href="https://github.com/vasu292005-dotcom/coaching-fee-manager/actions/workflows/staging.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/vasu292005-dotcom/coaching-fee-manager/staging.yml?branch=staging&style=flat-square&label=Staging%20CI&cacheSeconds=300" alt="Staging CI Status" />
    </a>
    <a href="https://github.com/vasu292005-dotcom/coaching-fee-manager/stargazers">
      <img src="https://img.shields.io/github/stars/vasu292005-dotcom/coaching-fee-manager?style=flat-square&color=2563EB&cacheSeconds=300" alt="GitHub Stars" />
    </a>
    <a href="https://github.com/vasu292005-dotcom/coaching-fee-manager/forks">
      <img src="https://img.shields.io/github/forks/vasu292005-dotcom/coaching-fee-manager?style=flat-square&color=4F46E5&cacheSeconds=300" alt="GitHub Forks" />
    </a>
    <a href="https://github.com/vasu292005-dotcom/coaching-fee-manager/commits/main">
      <img src="https://img.shields.io/github/last-commit/vasu292005-dotcom/coaching-fee-manager?style=flat-square&color=059669&cacheSeconds=300" alt="Last Commit" />
    </a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-2563EB?style=flat-square&logo=react&logoColor=white" alt="React 19" />
    <img src="https://img.shields.io/badge/Vite-8-4F46E5?style=flat-square&logo=vite&logoColor=white" alt="Vite 8" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-0284C7?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
    <img src="https://img.shields.io/badge/FastAPI-Python_3.12+-059669?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
    <img src="https://img.shields.io/badge/Supabase-PostgreSQL_%26_RLS-10B981?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
    <img src="https://img.shields.io/badge/Gemini_API-google--genai-6366F1?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini API" />
    <img src="https://img.shields.io/badge/Vercel-Multi--Service-111214?style=flat-square&logo=vercel&logoColor=white" alt="Vercel" />
  </p>

  <p>
    <a href="https://coaching-fee-manager.vercel.app/"><strong>Live Website</strong></a> ·
    <a href="#application-screenshots">Screenshots</a> ·
    <a href="#system-architecture">Architecture</a> ·
    <a href="#installation-and-local-setup">Local Setup</a> ·
    <a href="#api-documentation">API Reference</a> ·
    <a href="#deployment-guide">Deployment</a> ·
    <a href="#troubleshooting">Troubleshooting</a>
  </p>

</div>

---

## Product Preview

<div align="center">
  <img src="docs/screenshots/dashboard.png" alt="Coaching Fee Manager Dashboard" width="100%" />
  <br />
  <sub><em>Main Teacher Dashboard — live calculated KPIs, collection progress, monthly revenue trends, batch distribution, and activity timeline.</em></sub>
</div>

---

## Table of Contents

- [About the Project](#about-the-project)
- [Key Features](#key-features)
- [Application Screenshots](#application-screenshots)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Application Workflow](#application-workflow)
- [Project Structure](#project-structure)
- [Installation and Local Setup](#installation-and-local-setup)
- [Environment Variables](#environment-variables)
- [Database Design](#database-design)
- [API Documentation](#api-documentation)
- [Security and Privacy](#security-and-privacy)
- [Deployment Guide](#deployment-guide)
- [Troubleshooting](#troubleshooting)
- [Future Improvements](#future-improvements)
- [Contributing](#contributing)
- [License](#license)
- [Contact and Acknowledgements](#contact-and-acknowledgements)

---

## About the Project

**Coaching Fee Manager** is a full-stack **coaching fee management software** and **student fee management system** built for independent coaching educators and tuition centres. As a lightweight **coaching institute management** and **student payment management** platform, it combines batch scheduling, recurring billing, and receipt verification inside one responsive workspace — live at **[coaching-fee-manager.vercel.app](https://coaching-fee-manager.vercel.app/)**.

### The Problem

Coaching centres frequently track student fees across spreadsheets, paper registers, and WhatsApp chats. When parents pay via UPI and forward payment screenshots:

- Reconciling which **student**, **batch**, and **billing month** a payment belongs to takes significant manual effort.
- Partial payments and multi-month lump-sum transfers quickly drift out of sync with flat spreadsheets.
- Duplicate UTR references or re-forwarded screenshots of earlier receipts risk accidental double-crediting.
- Sharing a single admin account across multiple teachers breaks privacy and operational accountability.

### The Solution

Coaching Fee Manager replaces ad-hoc tracking with a structured, multi-teacher ledger:

- Every verified teacher email receives an **isolated workspace** backed by PostgreSQL Row Level Security (`auth.uid()`).
- **Fee obligations are generated separately** from payments, and every rupee is tracked through explicit **payment allocations** supporting partial and multi-month settlements.
- **WhatsApp payment screenshots** are analyzed server-side using the Google Gemini API (or deterministic mock extraction in offline development), checked for duplicate images and UTRs, matched against only the logged-in teacher's roster, and never auto-confirmed without human review.

### Intended Users & Use Cases

- **Independent Tutors & Educators** managing multi-class tuition groups (custom classes/courses such as 8th–12th, JEE, NEET, or foundation batches).
- **Small Coaching Institutes** where each teacher independently manages students, batch timings, billing cycles, reminders, and reports.

---

## Key Features

### Authentication & Multi-Teacher Isolation
- **Passwordless Email OTP** — Registration and sign-in via Supabase Auth (`signInWithOtp` / `verifyOtp`, supporting 6–8 digit codes) with no passwords or invitation bottleneck.
- **Strict Per-Teacher Isolation** — Every teacher owns an isolated workspace across batches, students, schedules, dues, payments, screenshots, uploads, and reports enforced at the database (RLS), API, and Storage layers.

### Academics & Flexible Billing
- **Student Management** — Full CRUD directory with unique per-teacher student codes, free-text class/course input, batch assignments, guardian contact details (`tel:` quick-call links), minor/guardian consent verification, and individual payment history drawers.
- **Batch & Schedule Management** — Create/edit/delete empty batches with custom classes, weekly class-day strips, start/end timings, classroom labels, seat capacity indicators, and interactive student avatar fanouts.
- **Multiple Billing Cycles** — Supports `monthly`, `quarterly`, `half_yearly`, and `annual` fee patterns with cycle-aware obligation generation.

### Payments, AI Intake & Fraud Safeguards
- **WhatsApp Screenshot AI Extraction** — Upload JPG, JPEG, PNG, or WEBP screenshots (up to 5 MB) for server-side structured extraction via `google-genai` (`gemini-flash-latest` default on `v1beta`, with `10s` per-call timeout, up to 3 attempts, automatic `404`/`429`/`503` backup Flash failover, and `models.list()` discovery on `404`). Preserves original UTR strings and never invents unreadable fields.
- **Student Matching Engine** — Matches extracted details against only the authenticated teacher's active students using exact name, normalization, class, batch, and class-day scoring, surfacing mismatch warnings and ambiguous candidates for manual selection.
- **Multi-Month & Partial Fee Allocation** — Suggests a fee month from the payment date while displaying all older unpaid obligations; prevents overpayment allocations or mismatched totals atomically.
- **Exact + Perceptual Duplicate Screenshot Guard** — Combines server/client SHA-256 hashing with multi-crop 64-bit difference hashes (`dHash`) and normalized UTR checks to flag identical uploads *and* cropped/re-captured screenshots of previously submitted receipts (`409 Conflict`).
- **Honest Payment Statuses & Immutable Ledger** — Payments move through `recorded`, `needs_verification`, `reconciled`, and `reversed`. Uploading a screenshot never marks a payment as bank-settled; reversals require an audit reason and preserve history.

### Analytics, Compliance & Production UX
- **Pending Fees & WhatsApp Reminders** — Filterable due tracking with pre-filled WhatsApp reminder links (`wa.me`) and one-click copy.
- **7 Allocation-Driven Financial Reports** — Daily, weekly, monthly, batch-wise, class-wise, student-wise, and pending fee reports with Recharts visualizations and CSV export.
- **Responsive Phone & Laptop UI** — Code-split route pages, vendor chunking, collapsible sidebar, mobile bottom nav with drawer menu, card views for all data/report tables, swipe quick actions, dark-mode radial wipe toggle, stacked undo toasts, and global `Ctrl+K` command menu.
- **Privacy, SEO & Operations** — Public product landing page at `/`, `robots.txt`, `sitemap.xml`, `llms.txt`, dynamic canonical and `noindex` route metadata, built-in Privacy Policy, Terms of Service, Cookie Policy, Data Deletion page, cookie consent banner, third-party SDK audit, JSON workspace export, full workspace erasure endpoint, runtime feature flags, client/server error telemetry, and `/api/health` readiness probes with pooled `httpx` connections.

---

## Application Screenshots

All screenshots below are genuine captures from the running React + Vite frontend using the built-in isolated teacher sample dataset.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/login.png" alt="Passwordless Email OTP Login" />
      <br />
      <strong>Passwordless Email OTP Login</strong>
      <br />
      <sub>Email OTP flow with consent check, product preview deck, and dark-mode toggle.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/dashboard.png" alt="Teacher Overview Dashboard" />
      <br />
      <strong>Overview Dashboard</strong>
      <br />
      <sub>Allocation-backed KPIs, collection progress, monthly trends, and batch distribution.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/students.png" alt="Students Management Directory" />
      <br />
      <strong>Students Directory</strong>
      <br />
      <sub>Dynamic class filters, billing-cycle badges, guardian contact links, and paid/pending bars.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/batches.png" alt="Batches Management" />
      <br />
      <strong>Batches &amp; Class Schedules</strong>
      <br />
      <sub>Visual 7-day schedules, capacity bars, avatar fanouts, and safe empty-batch deletion.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/payments.png" alt="Payments Ledger" />
      <br />
      <strong>Payments Ledger</strong>
      <br />
      <sub>Status-filterable transactions with UTR search, screenshot viewer, and reversal tracking.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/pending-fees.png" alt="Pending Fees Tracking" />
      <br />
      <strong>Pending Fees</strong>
      <br />
      <sub>Unpaid and partially paid installments with WhatsApp reminders and CSV export.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/upload-payment.png" alt="Add Payment Screenshot Intake" />
      <br />
      <strong>Add Payment &amp; Screenshot Intake</strong>
      <br />
      <sub>5-step workflow with drag-and-drop upload, 3D sample receipt deck, and duplicate detection.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/reports.png" alt="Financial Reports" />
      <br />
      <strong>Financial Reports</strong>
      <br />
      <sub>7 allocation-derived analytical views with date-range filters, charts, and CSV export.</sub>
    </td>
  </tr>
</table>

<div align="center">
  <img src="docs/screenshots/mobile-dashboard.png" alt="Mobile Responsive Dashboard" width="290" />
  <br />
  <sub><strong>Mobile Responsive Layout (390×844)</strong> — Dedicated bottom quick navigation bar, menu drawer, and stacked cards.</sub>
</div>

---

## Technology Stack

| Category | Technologies |
| :--- | :--- |
| **Frontend** | [React 19](https://react.dev/), [Vite 8](https://vite.dev/), [Tailwind CSS v4](https://tailwindcss.com/), [React Router v7](https://reactrouter.com/), [Lucide React](https://lucide.dev/), [Recharts 3](https://recharts.org/) |
| **Backend** | [Python 3.12+](https://www.python.org/), [FastAPI](https://fastapi.tiangolo.com/), [Pydantic v2](https://docs.pydantic.dev/), [Uvicorn](https://www.uvicorn.org/), [PyJWT](https://pyjwt.readthedocs.io/), `python-dotenv`, `python-multipart`, pooled `httpx` |
| **Database** | [Supabase PostgreSQL](https://supabase.com/database) with Row Level Security (`ENABLE ROW LEVEL SECURITY`), explicit least-privilege `GRANT`s, triggers, views, and atomic PL/pgSQL RPCs |
| **Authentication** | [Supabase Auth](https://supabase.com/auth) passwordless Email OTP (`signInWithOtp` / `verifyOtp`) + backend JWT verification (`HS256` & `ES256`/Auth API fallback) |
| **File Storage** | [Supabase Storage](https://supabase.com/storage) private bucket (`payment-screenshots`) with short-lived signed URLs |
| **AI / Receipt Extraction** | [Google Gen AI SDK (`google-genai`)](https://ai.google.dev/gemini-api/docs) targeting `gemini-flash-latest` on `v1beta` (configurable via `GEMINI_MODEL`, with automatic backup model failover) |
| **Deployment & CI** | [Vercel](https://vercel.com/) multi-service deployment (`vercel.json`), [GitHub Actions](https://github.com/features/actions) staging CI, [Dependabot](https://github.com/dependabot) |
| **Linting & Testing** | [Oxlint](https://oxc.rs/docs/guide/usage/linter.html) (frontend), Python `unittest` + FastAPI `TestClient` (backend) |

---

## System Architecture

```mermaid
flowchart LR
    Teacher["Teacher (Desktop / Mobile)"] --> Frontend["React 19 + Vite SPA\n(Vercel CDN)"]
    Frontend -- "signInWithOtp / verifyOtp\n(JWT Session)" --> Auth["Supabase Auth"]
    Frontend -- "Bearer JWT\n/api/* requests" --> Backend["FastAPI Backend\n(Pooled httpx + Services)"]
    Backend -- "JWT Verify & Scoped Queries" --> Postgres["Supabase PostgreSQL\n(RLS + Atomic RPCs)"]
    Backend -- "Upload & Signed URLs\n(5 MB, MIME Validated)" --> Storage["Private Storage Bucket\npayment-screenshots"]
    Frontend -- "Direct Private Upload\n(when Supabase active)" --> Storage
    Backend -- "Server-side only\n(Structured JSON Schema)" --> Gemini["Google Gemini API\n(google-genai)"]
    Backend -. "Optional DSN" .-> Telemetry["Error Telemetry\nWebhook / Buffer"]
```

### Major Components

- **Frontend (`frontend/`)** — Modular SPA split by route with `React.lazy`, dedicated `services/` transport wrappers, `context/` state providers (`Auth`, `CoachingData`, `Theme`, `Toast`), reusable UI components, and client-side exact + perceptual image hashing.
- **Backend (`backend/app/`)** — Clean separation between thin FastAPI `routers/`, Pydantic `schemas.py` / `schemas_extraction.py`, and domain `services/` (`student_service`, `batch_service`, `fee_allocation_service`, `payment_service`, `screenshot_service`, `gemini_service`, `student_matching_service`, `report_service`, `error_tracking`).
- **Database Layer (`supabase/migrations/`)** — PostgreSQL schema with composite `(record_id, owner_id)` foreign keys, immutable payment/allocation triggers, `fee_dues_summary` security-invoker view, atomic `record_payment_with_allocations` RPC, and composite/partial indexes.
- **Connection Pooling** — Shared thread-safe `httpx.Client` keep-alive pool in `backend/app/database.py` with graceful FastAPI lifespan shutdown and optional Supavisor `DATABASE_POOL_URL` configuration.

---

## Application Workflow

```mermaid
flowchart TD
    A["1. Teacher opens app"] --> B["2. Email OTP sign-in / registration\n(Supabase Auth)"]
    B --> C["3. Isolated Teacher Profile\n& Workspace Ready"]
    C --> D["4. Manage Batches, Class Days,\nBilling Cycles & Students"]
    D --> E["5. Upload WhatsApp UPI\nPayment Screenshot"]
    E --> F["6. SHA-256 & Perceptual dHash\nDuplicate Check"]
    F -->|Duplicate detected| F1["Flag match & block confirmation"]
    F -->|Unique| G["7. Gemini AI Extraction\n(or local mock fallback)"]
    G --> H["8. Match Student & Suggest\nFee Month Allocation"]
    H --> I["9. Teacher Reviews, Edits\n& Clicks Confirm Payment"]
    I --> J["10. Atomic Record + Allocations\n(Status: needs_verification)"]
    J --> K["11. Dashboard, Pending Dues\n& 7 Reports Refresh"]
```

---

## Project Structure

```text
Coaching-Fee-Manager/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md
│   │   └── feature_request.md
│   ├── workflows/
│   │   └── staging.yml              # Frontend lint/build + backend test CI
│   ├── CONTRIBUTING.md
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── dependabot.yml               # Weekly npm/pip + monthly actions updates
├── backend/
│   ├── app/
│   │   ├── routers/                 # auth, batches, health, payments, reports, students
│   │   ├── services/                # Business logic, Gemini, matching, allocation, pooling
│   │   ├── auth.py                  # Bearer JWT verification & teacher profile provisioning
│   │   ├── config.py                # Env-driven Settings & feature flags
│   │   ├── database.py              # Pooled httpx + Supabase client factories
│   │   ├── exceptions.py            # Structured JSON error handlers & telemetry hook
│   │   ├── main.py                  # FastAPI app factory, CORS, request-ID middleware
│   │   ├── schemas.py               # Request/response Pydantic models
│   │   └── schemas_extraction.py    # Gemini structured JSON schema
│   ├── tests/                       # 9 unittest modules (39 test cases)
│   ├── .env.example
│   ├── .env.staging.example
│   └── requirements.txt
├── docs/
│   └── screenshots/                 # Real desktop & mobile application captures
├── frontend/
│   ├── public/
│   │   ├── llms.txt                 # LLM-friendly public documentation index
│   │   ├── logo.jpg                 # Compressed app icon & favicon
│   │   ├── robots.txt               # Crawler directives & sitemap reference
│   │   └── sitemap.xml              # XML sitemap for public routes
│   ├── src/
│   │   ├── components/              # Layout, common UI, charts, modals, drawers, compliance
│   │   ├── config/                  # env.js, featureFlags.js, navigation.js
│   │   ├── context/                 # Auth, CoachingData, Theme, Toast providers
│   │   ├── data/                    # Legal policy audit & local mock seed data
│   │   ├── hooks/                   # Auth, data, debounce, meta/canonical, flags, theme, toast
│   │   ├── lib/                     # supabaseClient.js, api.js
│   │   ├── pages/                   # 12 lazy-loaded route pages (incl. public LandingPage)
│   │   ├── routes/                  # AppRoutes.jsx & ProtectedRoute.jsx
│   │   ├── services/                # API client, domain services, errorTracker
│   │   ├── types/                   # apiTypes.js JSDoc mappers
│   │   └── utils/                   # classLevels, currency, date, CSV, feeCalculator, imageFingerprint
│   ├── .env.example
│   ├── .env.staging.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js               # Manual vendor chunking for CDN caching
├── supabase/
│   └── migrations/
│       ├── 001_initial_schema.sql
│       ├── 002_rbac_permissions.sql
│       ├── 003_storage_security.sql
│       ├── 004_fee_allocation_engine.sql
│       ├── 005_teacher_ownership_and_otp.sql
│       ├── 006_fee_patterns_billing_cycles.sql
│       ├── 006_flexible_class_levels.sql
│       ├── 007_indexes_pooling_rls_hardening.sql
│       ├── 008_fix_rls_grants_and_triggers.sql
│       └── 009_fix_storage_rls_policies.sql
├── .gitignore
├── README.md
└── vercel.json                      # Multi-service routing & CDN cache headers
```

---

## Installation and Local Setup

### Prerequisites

- **Node.js** 20+ (CI uses Node 22) and `npm`
- **Python** 3.12+
- *(Optional for live persistence)* A **Supabase** project with a private Storage bucket named `payment-screenshots`
- *(Optional for live AI extraction)* A **Google Gemini API key**

### 1. Clone the Repository

```bash
git clone https://github.com/vasu292005-dotcom/coaching-fee-manager.git
cd coaching-fee-manager
```

### 2. Configure Environment Files

Copy the provided templates and fill in your own credentials (leave Supabase/Gemini keys blank to explore in isolated local mock mode):

```bash
# macOS / Linux
cp frontend/.env.example frontend/.env.local
cp backend/.env.example backend/.env
```

```powershell
# Windows PowerShell
Copy-Item frontend\.env.example frontend\.env.local
Copy-Item backend\.env.example backend\.env
```

### 3. Apply Supabase Migrations *(Live Database Only)*

Review and execute the SQL migrations **in order** inside the Supabase SQL Editor (migrations are never auto-executed by the app):

1. `001_initial_schema.sql` through `004_fee_allocation_engine.sql`
2. `005_teacher_ownership_and_otp.sql` *(converts schema to multi-teacher `owner_id` isolation & OTP provisioning)*
3. `006_fee_patterns_billing_cycles.sql` *(adds `monthly` / `quarterly` / `half_yearly` / `annual` billing cycles)*
4. `006_flexible_class_levels.sql` *(relaxes class constraints to accept any non-empty label up to 40 chars)*
5. `007_indexes_pooling_rls_hardening.sql` *(adds composite/partial indexes and ensures RLS is enabled on all exposed tables)*
6. `008_fix_rls_grants_and_triggers.sql` *(keeps RLS enabled, disables `FORCE ROW LEVEL SECURITY` so `SECURITY DEFINER` triggers work, adds explicit least-privilege `GRANT`s for `authenticated`, and reloads PostgREST schema cache)*
7. `009_fix_storage_rls_policies.sql` *(fixes the private `payment-screenshots` `INSERT` policy while keeping per-teacher path isolation and bucket-level MIME/5 MB limits)*

Also verify in **Supabase Dashboard → Storage** that the bucket `payment-screenshots` exists and is set to **Private** (`public = false`).

### 4. Start the Backend (FastAPI)

```powershell
# Windows PowerShell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

```bash
# macOS / Linux
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend interactive docs: `http://127.0.0.1:8000/docs` · Health probe: `http://127.0.0.1:8000/api/health`

### 5. Start the Frontend (React + Vite)

In a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. In local mock mode (when Supabase env vars are unset), sign in with any valid email (e.g., `meera.iyer@apexscholars.in` for seeded sample data) and enter the dev mock OTP **`123456`**.

### Useful Verification Commands

```bash
# Frontend lint & production build
cd frontend
npm run lint
npm run build
npm run preview
```

```powershell
# Backend test suite (offline mock mode, PowerShell)
cd backend
$env:USE_MOCK_DATA="true"; $env:SUPABASE_URL=" "; $env:SUPABASE_ANON_KEY=" "; $env:SUPABASE_SERVICE_ROLE_KEY=" "; $env:GEMINI_API_KEY=" "
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

```bash
# Backend test suite (offline mock mode, bash)
cd backend
USE_MOCK_DATA=true SUPABASE_URL=" " SUPABASE_ANON_KEY=" " SUPABASE_SERVICE_ROLE_KEY=" " GEMINI_API_KEY=" " python -m unittest discover -s tests -v
```

---

## Environment Variables

> **Security Note:** Never commit `.env` or `.env.local` files, and never place secret or service-role keys inside `VITE_*` variables.

### Frontend (`frontend/.env.local`)

| Variable | Description | Required |
| :--- | :--- | :--- |
| `VITE_APP_ENV` | Runtime environment (`development`, `staging`, or `production`). | No (defaults by build mode) |
| `VITE_APP_NAME` | Application name shown in navigation and headers. | No (`Coaching Fee Manager`) |
| `VITE_CENTRE_NAME` | Default coaching centre title in workspace settings. | No |
| `VITE_ACADEMIC_SESSION` | Default academic session label (e.g., `2026-27`). | No (`2026-27`) |
| `VITE_USE_MOCK_DATA` | Enables local sample data in development (`false` forced in staging/prod). | No (`true` in dev) |
| `VITE_SUPABASE_URL` | Supabase project URL for browser Auth/Storage. | Live mode |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable/anon key (fallback alias: `VITE_SUPABASE_ANON_KEY`). | Live mode |
| `VITE_API_BASE_URL` | FastAPI origin (default `http://127.0.0.1:8000` in dev; empty on Vercel for `/api/*`). | No |
| `VITE_ERROR_TRACKING_DSN` | Optional external error telemetry ingest endpoint. | No |
| `VITE_FLAG_AI_EXTRACTION` | Default toggle for WhatsApp AI receipt extraction (`true`/`false`). | No (`true`) |
| `VITE_FLAG_DUPLICATE_GUARD` | Default toggle for perceptual duplicate screenshot guard (`true`/`false`). | No (`true`) |
| `VITE_FLAG_DARK_MODE_WIPE` | Default toggle for dark-mode wipe switcher (`true`/`false`). | No (`true`) |
| `VITE_FLAG_CSV_EXPORTS` | Default toggle for CSV report exports (`true`/`false`). | No (`true`) |
| `VITE_FLAG_ERROR_TELEMETRY` | Default toggle for client error telemetry panel (`true`/`false`). | No (`true`) |

### Backend (`backend/.env`)

| Variable | Description | Required |
| :--- | :--- | :--- |
| `APP_ENV` | Runtime environment (`development`, `staging`, or `production`). | No |
| `APP_NAME` | FastAPI service display name returned in `/api/health`. | No |
| `USE_MOCK_DATA` | Uses in-memory mock store in non-production (`false` forced in production). | No |
| `CORS_ORIGINS` | Comma-separated exact allowed origins (`*` wildcard is rejected). | Production / Staging |
| `SUPABASE_URL` | Supabase project URL. | Live mode |
| `SUPABASE_ANON_KEY` | Supabase anon key for user-JWT-scoped RLS queries. | Live mode |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side key for profile provisioning; never expose to frontend. | Live mode |
| `SUPABASE_JWT_SECRET` | Secret used to verify Supabase Bearer JWTs locally where configured. | Live mode / JWT tests |
| `DATABASE_POOL_URL` | Optional Supavisor transaction pooler URL metadata (port `6543`). | No |
| `DB_POOL_MAX_CONNECTIONS` | Max pooled HTTP/PostgREST connections (`httpx.Limits`). | No (`100`) |
| `DB_POOL_MAX_KEEPALIVE` | Max keep-alive connections retained in pool. | No (`20`) |
| `DB_POOL_TIMEOUT_SECONDS` | Pooled client request timeout in seconds. | No (`12`) |
| `GEMINI_API_KEY` | Google Gemini API key (server-side only). | Live AI extraction |
| `GEMINI_MODEL` | Gemini model ID used by `google-genai`. | No (`gemini-flash-latest`) |
| `ERROR_TRACKING_DSN` | Optional webhook/ingest URL for backend exception telemetry. | No |
| `FEATURE_AI_EXTRACTION` | Server flag toggling Gemini receipt extraction (`true`/`false`). | No (`true`) |
| `FEATURE_DUPLICATE_SCREENSHOT_GUARD` | Server flag toggling duplicate screenshot checks (`true`/`false`). | No (`true`) |
| `FEATURE_ERROR_TELEMETRY` | Server flag toggling exception telemetry logging/relay (`true`/`false`). | No (`true`) |

---

## Database Design

After running migrations `001`–`009`, every operational table is scoped by `owner_id` (referencing `public.profiles(id)` / `auth.users(id)`), with composite foreign keys guaranteeing child records can never reference another teacher's parent records.

```mermaid
erDiagram
    profiles ||--|| app_settings : owns
    profiles ||--o{ batches : owns
    profiles ||--o{ students : owns
    batches ||--o{ schedules : schedules
    batches ||--o{ students : enrolls
    students ||--o{ fee_dues : owes
    students ||--o{ payments : pays
    payments ||--o{ payment_allocations : allocates
    fee_dues ||--o{ payment_allocations : settled_by
    students ||--o{ uploads : matched_to
    profiles ||--o{ audit_logs : scoped_to

    profiles {
        uuid id PK
        text full_name
        text role "Fixed: teacher"
        boolean is_active
        timestamptz created_at
    }
    batches {
        uuid id PK
        uuid owner_id FK
        text batch_code
        text batch_name
        text class "1..40 chars"
        text fee_pattern "monthly|quarterly|half_yearly|annual"
        int monthly_fee
        text_array days
        time start_time
        time end_time
    }
    students {
        uuid id PK
        uuid owner_id FK
        uuid batch_id FK
        text student_code "Unique per owner"
        text student_name
        text class "1..40 chars"
        text parent_name
        text parent_phone
        int monthly_fee
        text fee_pattern
        date joining_date
        boolean is_active
    }
    fee_dues {
        uuid id PK
        uuid owner_id FK
        uuid student_id FK
        text fee_month "YYYY-MM"
        int amount_due
    }
    payments {
        uuid id PK
        uuid owner_id FK
        uuid student_id FK
        uuid recorded_by FK
        uuid corrected_by FK
        int amount
        text transaction_id "Unique active per owner"
        date payment_date
        text payment_method "UPI|Cash|Bank Transfer"
        text screenshot_path
        text reconciliation_status
    }
    payment_allocations {
        uuid id PK
        uuid owner_id FK
        uuid payment_id FK
        uuid fee_due_id FK
        int allocated_amount
    }
    uploads {
        uuid id PK
        uuid owner_id FK
        uuid matched_student_id FK
        text screenshot_path "teacher/upload/file.ext"
        jsonb extracted_data "Includes _fingerprint"
        text processing_status
    }
    audit_logs {
        uuid id PK
        uuid owner_id FK
        text table_name
        uuid record_id
        text action
        jsonb old_data
        jsonb new_data
    }
```

Key database guarantees:
- **Derived balances, never stale columns:** Outstanding dues are computed via the `public.fee_dues_summary` view (`security_invoker = true`) from `amount_due` minus non-reversed `payment_allocations`.
- **Atomic payments:** `public.record_payment_with_allocations(...)` locks target `fee_dues` rows (`FOR UPDATE`), checks teacher ownership, rejects duplicate active UTRs, verifies total allocations equal the payment amount, prevents over-allocation, and rolls back on any error.
- **Immutability:** Triggers block silent deletion or editing of historical payment amounts/transaction IDs; corrections happen via auditable reversals with a required `correction_reason`.

---

## API Documentation

All endpoints under `/api` (except health and feature-flag probes) require an `Authorization: Bearer <supabase_access_token>` header.

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Service status, config readiness flags, pool stats, and feature flags. |
| `GET` | `/api/health/live` | Public | Lightweight liveness probe for load balancers/hosting platforms. |
| `GET` | `/api/health/ready` | Public | Readiness probe checking DB latency, pool state, and error summary. |
| `GET` | `/api/feature-flags` | Public | Exposes non-secret runtime feature flags and environment mode. |
| `GET` | `/api/auth/me` | Bearer JWT | Returns the authenticated teacher's server-authoritative profile. |
| `PATCH` | `/api/auth/me` | Bearer JWT | Updates only the authenticated teacher's display name. |
| `DELETE` | `/api/auth/me/data` | Bearer JWT | Deletes the teacher's records and private Storage screenshots. |
| `GET` | `/api/batches` | Bearer JWT | Lists batches owned by the teacher (`class_level`, `search` filters). |
| `POST` | `/api/batches` | Bearer JWT | Creates a new coaching batch. |
| `PATCH` | `/api/batches/{batch_id}` | Bearer JWT | Updates an owned batch. |
| `DELETE` | `/api/batches/{batch_id}` | Bearer JWT | Deletes a batch only when no students are assigned. |
| `GET` | `/api/students` | Bearer JWT | Lists students (`class_level`, `batch_id`, `status`, `search`). |
| `POST` | `/api/students` | Bearer JWT | Enrolls a student with unique code per teacher and phone validation. |
| `PATCH` | `/api/students/{student_id}` | Bearer JWT | Updates student fields or reassigns batch. |
| `DELETE` | `/api/students/{student_id}` | Bearer JWT | Removes an owned student record. |
| `GET` | `/api/students/{student_id}/fee-obligations` | Bearer JWT | Returns billing obligations, settled amounts, and suggested fee month. |
| `GET` | `/api/payments` | Bearer JWT | Lists payments (`student_id`, `class_level`, `batch_id`, `fee_month`, `status`, `transaction_id`). |
| `POST` | `/api/payments/suggest-allocation` | Bearer JWT | Proposes single or multi-month allocation breakdown for a payment. |
| `POST` | `/api/analyze-screenshot` | Bearer JWT | Multipart upload (`file`, optional `image_fingerprint`) running duplicate checks, Gemini/mock extraction, and student matching. |
| `GET` | `/api/screenshots/signed-url` | Bearer JWT | Returns a short-lived signed URL (60–900s) for an owned screenshot path. |
| `DELETE` | `/api/screenshots` | Bearer JWT | Deletes an owned screenshot object from private Storage. |
| `POST` | `/api/payments/confirm` | Bearer JWT | Atomically records payment + allocations; rejects duplicate UTRs/screenshots (`409`). |
| `POST` | `/api/payments/{payment_id}/reverse` | Bearer JWT | Reverses a payment with mandatory audit reason and restores dues. |
| `GET` | `/api/reports/monthly` | Bearer JWT | Returns monthly expected, collected, pending, and collection-rate metrics. |
| `GET` | `/api/reports/pending` | Bearer JWT | Returns unpaid and partially paid installment rows. |

### Example: Confirm Allocated Payment (`POST /api/payments/confirm`)

```json
{
  "student_id": "stu-uuid-here",
  "allocations": [
    { "fee_month": "2026-11", "allocated_amount": 4500 },
    { "fee_month": "2026-12", "allocated_amount": 4500 }
  ],
  "amount": 9000,
  "transaction_id": "634955443322",
  "transaction_date": "2026-12-16",
  "sender_name": "Neha Verma",
  "payment_method": "UPI",
  "payment_status": "needs_verification",
  "screenshot_path": "<teacher_uuid>/<upload_uuid>/<file_uuid>.webp",
  "upload_id": "<upload_uuid>"
}
```

### Example: Health Probe Response (`GET /api/health`)

```json
{
  "status": "ok",
  "service": "Coaching Fee Manager API",
  "version": "0.2.0",
  "environment": "development",
  "mock_mode": true,
  "supabase_configured": false,
  "gemini_configured": false,
  "checks": {
    "api": "up",
    "database_config": "not_configured",
    "gemini_ai": "mock_fallback"
  },
  "pool": {
    "http_pool_active": false,
    "max_connections": 100,
    "max_keepalive_connections": 20,
    "timeout_seconds": 12.0,
    "pgbouncer_configured": false
  },
  "feature_flags": {
    "ai_extraction": true,
    "duplicate_screenshot_guard": true,
    "error_telemetry": true
  }
}
```

---

## Security and Privacy

- **Authentication & Authorization** — Every protected route requires a valid Supabase Bearer JWT (supporting legacy `HS256` local verification and `ES256`/asymmetric verification via Supabase Auth); roles are fixed server-side as `teacher` and client-supplied metadata is never trusted for ownership or privilege escalation.
- **Database Row Level Security** — Migrations `007`–`008` keep RLS enabled on all 10 exposed `public` tables, revoke `anon` privileges, grant explicit least-privilege access to `authenticated`, disable `FORCE ROW LEVEL SECURITY` only so `SECURITY DEFINER` audit/profile triggers run safely, and pair RLS policies with composite `(id, owner_id)` foreign keys.
- **Private Storage Security** — Migration `009` keeps `payment-screenshots` private (`public = false`) with path format `<teacher_uuid>/<upload_uuid>/<file_uuid>.<ext>` (zero PII in filenames), bucket-enforced MIME/extension validation (`jpg`, `jpeg`, `png`, `webp`) and 5 MB upload cap, strict teacher-prefix RLS policies, and short-lived signed URLs.
- **Secrets Isolation** — `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_JWT_SECRET` stay strictly on the backend. Frontend code consumes only public `VITE_*` values.
- **API & Input Safety** — Explicit CORS origin allowlists (wildcards rejected), Pydantic request validation, `X-Request-ID` tracing, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict `409 Conflict` checks on duplicate UTRs and duplicate screenshots.
- **Privacy & Minor Student Safeguards** — Collects only essential academic/guardian contact fields (no student personal phones, addresses, or government IDs), includes enrollment consent checks for minors under 18, zero advertising/tracking SDKs, cookie consent banner, JSON/CSV export, and full workspace data deletion.

### Responsible Disclosure

If you discover a security vulnerability, please **do not** open a public issue containing exploit steps, tokens, or personal data. Report it privately through GitHub Security Advisories or contact the repository owner via [GitHub](https://github.com/vasu292005-dotcom).

---

## Deployment Guide

This repository is configured for **Vercel Multi-Service Deployment** via [`vercel.json`](vercel.json) and deployed at **[coaching-fee-manager.vercel.app](https://coaching-fee-manager.vercel.app/)**:

- **`frontend`** (`root: "frontend"`, `framework: "vite"`) — Serves `/` and SPA routes over Vercel's edge CDN with immutable 1-year caching on `/assets/(.*)` and 1-day + stale-while-revalidate caching on `/logo.jpg`.
- **`backend`** (`root: "backend"`, `framework: "fastapi"`, `entrypoint: "app.main:app"`) — Serves `/api/(.*)` with `Cache-Control: no-store`.

### Deployment Steps

1. **Supabase Setup** — Create separate staging and production Supabase projects, run migrations `001`–`009` in order, enable Email OTP, and confirm `payment-screenshots` is a private bucket.
2. **Import into Vercel** — Connect the GitHub repository (`vasu292005-dotcom/coaching-fee-manager`). Vercel detects `vercel.json` and splits routes automatically.
3. **Set Environment Variables** — Configure production/staging keys in Vercel project settings using [`frontend/.env.example`](frontend/.env.example) / [`backend/.env.example`](backend/.env.example) (and `.env.staging.example` templates for the `staging` branch). Leave `VITE_API_BASE_URL` empty on Vercel so requests use same-origin `/api/*` rewrites. Set `CORS_ORIGINS` to your exact deployed HTTPS origin (no trailing slash) and redeploy.
4. **Configure Supabase Auth URLs** — In **Supabase → Authentication → URL Configuration**, set **Site URL** to your live HTTPS origin and add `https://<your-domain>/**` under **Redirect URLs**.
5. **Verify After Deploy** — Probe `GET /api/health` and `GET /api/health/ready`, test OTP sign-in with two separate teacher accounts, verify cross-teacher isolation, and confirm `/robots.txt`, `/sitemap.xml`, and `/llms.txt` return HTTP `200`.

> **CI / Staging Pipeline:** Pushing to the `staging` branch or opening a pull request triggers [`.github/workflows/staging.yml`](.github/workflows/staging.yml), which runs frontend lint, Vite production build, and the backend `unittest` suite.

---

## Troubleshooting

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| **Redirects back to `/login` after OTP verification** | Backend rejected a Supabase `ES256` JWT or mismatched secret. | Pull latest `backend/app/auth.py` (verifies `ES256` tokens via Supabase Auth), confirm `SUPABASE_URL` & `SUPABASE_ANON_KEY` are set on Vercel, and check Supabase Auth Redirect URLs. |
| **`42501` database security policy denied on Batches/Students** | `FORCE ROW LEVEL SECURITY` blocked `SECURITY DEFINER` triggers or `authenticated` lacked table `GRANT`s. | Run [`supabase/migrations/008_fix_rls_grants_and_triggers.sql`](supabase/migrations/008_fix_rls_grants_and_triggers.sql) in Supabase SQL Editor and sign in again. |
| **`403` new row violates row-level security policy on screenshot upload** | Earlier Storage `INSERT` policy checked `metadata` before Storage populated it. | Run [`supabase/migrations/009_fix_storage_rls_policies.sql`](supabase/migrations/009_fix_storage_rls_policies.sql) in Supabase SQL Editor. |
| **Gemini AI returns `404` or `503` high-demand spike** | Retired model alias (`gemini-2.5-flash`) or temporary Google traffic spike. | Set `GEMINI_MODEL=gemini-flash-latest` (or `gemini-3.5-flash-lite` for lighter latency) on the backend; the service automatically caps retries at 3 with a 10s timeout. |
| **`vite:command-lock` when running `npm run dev`** | Another Vite dev server is already running for this project on port `5173`. | Stop the existing PID shown in the error (or close the other terminal) before restarting `npm run dev`. |

---

## Future Improvements

The following items are **planned enhancements** (not yet implemented in the current codebase):

- [ ] **Automated Bank Statement Reconciliation** — CSV/OFX import to auto-match UPI UTR references against `needs_verification` payments.
- [ ] **PDF Fee Receipts** — One-click downloadable/printable GST-ready or institute-branded PDF receipts.
- [ ] **Scheduled WhatsApp Reminders** — Automated due-date reminders via WhatsApp Business API integration.
- [ ] **Multi-Branch / Institute Analytics** — Optional opt-in rollups for coaching networks operating across multiple centres.
- [ ] **Open Graph & PWA Metadata** — Add `og:*` / Twitter Card meta tags, `manifest.json`, and installable mobile PWA support.
- [ ] **Mobile Header Polish** — Tighten avatar/action spacing at narrow `<390px` viewports to eliminate subtle right-edge clipping.
- [ ] **License Selection** — Add an explicit open-source or proprietary `LICENSE` file.

---

## Contributing

Contributions are welcome! Please read [`.github/CONTRIBUTING.md`](.github/CONTRIBUTING.md) before opening a pull request.

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/amazing-feature`)
3. Commit your changes (`git commit -m "feat: add amazing feature"`)
4. Run frontend lint/build and backend tests
5. Push to your branch and open a Pull Request using the PR template

---

## License

This repository does **not** currently include a `LICENSE` file. All rights are reserved by the repository owner unless a license is explicitly added.

---

## Contact and Acknowledgements

- **Live Website:** [coaching-fee-manager.vercel.app](https://coaching-fee-manager.vercel.app/)
- **Author / Maintainer:** [vasu292005-dotcom](https://github.com/vasu292005-dotcom)
- **Repository:** [github.com/vasu292005-dotcom/coaching-fee-manager](https://github.com/vasu292005-dotcom/coaching-fee-manager)
- **Issues & Feature Requests:** [GitHub Issues](https://github.com/vasu292005-dotcom/coaching-fee-manager/issues)

Built with open-source tools including React, Vite, Tailwind CSS, FastAPI, Supabase, Recharts, Lucide, and the Google Gen AI SDK.
