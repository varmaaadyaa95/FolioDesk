# Multi-Asset Portfolio & SIP Tracker

A full-stack FinTech portfolio tracking, analytics, and advisory reporting platform designed for financial advisors to manage client investments, monitor Systematic Investment Plans (SIPs), compute XIRR/CAGR/allocation metrics, and generate downloadable PDF client statements.

> **Disclaimer:** This platform is strictly a portfolio tracking, valuation, and reporting system. It does **not** execute live financial transactions or automated bank/mutual fund debits.

---

## Main Features

- **Advisor Authentication & Multi-Tenant Isolation:** Registration, login, logout, `bcrypt` password hashing, and JWT-protected APIs ensuring advisors only access their own clients and portfolio records.
- **Client Management:** Searchable client directory (search by name, email, or phone), onboarding/editing modals, delete confirmation, and a detailed client portfolio overview page.
- **Financial Advisory Dashboard:** Live PostgreSQL-backed KPI cards, portfolio value trend line chart, Equity vs Debt donut chart, investment distribution chart, recent transactions table, upcoming SIP reminders, and recently added clients.
- **Investment & Immutable Transaction Management:** Create/update Equity and Debt holdings, record immutable `PURCHASE`, `SIP`, and `REDEMPTION` transactions inside database transactions, enforce available-unit checks on redemptions, and search/filter/sort holdings and transaction history.
- **SIP Management & Scheduled Reminders:** Create Weekly/Monthly/Quarterly SIP plans, pause/resume schedules, view upcoming installment dates and SIP contribution totals, and run daily `node-cron` reminder checks persisted in PostgreSQL with duplicate prevention.
- **Financial Calculation Engine:** Backend computation of Net Invested Capital (Average Cost Basis), Current Portfolio Value, Absolute Returns, CAGR (strictly for single lump-sum holdings), and XIRR (safeguarded Newton-Raphson with bracketed bisection fallback).
- **Asset Allocation Module:** Firm-wide and client-specific Equity vs Debt valuation, percentage splits, investment-type breakdown, Recharts donut chart, and individual holding contribution table.
- **Portfolio Analytics:** Interactive Recharts visualizations for portfolio value over time (actual recorded snapshots only), cumulative contributions, Equity vs Debt performance, monthly investment history, and Current Value vs Net Invested comparisons with `1M`, `3M`, `6M`, `1Y`, and `ALL` timeframe filters.
- **PDF Report Generation:** Server-side PDFKit generator producing formatted INR statements with client info, return metrics, Equity vs Debt split, holdings, period-filtered transactions, data limitations, and page numbers.

---

## Tech Stack

- **Frontend:** React.js (Vite), Tailwind CSS v4, React Router, Axios, Recharts, Lucide React
- **Backend:** Node.js, Express.js, `node-cron`, PDFKit
- **Database & ORM:** PostgreSQL 17, Prisma ORM (`@prisma/client`, `@prisma/adapter-pg`, `pg`)
- **Authentication & Security:** JSON Web Tokens (`jsonwebtoken`), `bcrypt`, CORS origin allowlist, HTTP security headers, environment-based secrets

---

## Architecture

```text
multi-asset-portfolio/
├── client/                     # React + Vite frontend (Vercel-ready)
│   ├── src/
│   │   ├── components/         # Reusable UI, charts, modals, layout (Sidebar/Topbar)
│   │   ├── context/            # AuthContext & useAuth hook
│   │   ├── pages/              # Dashboard, Clients, Investments, SIP, Allocation, Performance, Reports, Settings
│   │   ├── services/           # Axios API client & domain service modules
│   │   └── utils/              # INR currency & UTC date formatters
│   ├── vercel.json             # SPA routing rewrite config
│   └── vite.config.js          # Vite + Tailwind + chunk splitting
├── server/                     # Node.js + Express backend (Render-ready)
│   ├── prisma/
│   │   ├── migrations/         # SQL migrations
│   │   ├── schema.prisma       # PostgreSQL schema & relationships
│   │   └── seed.js             # Idempotent development seed script
│   ├── src/
│   │   ├── config/             # Environment validation & PrismaPg DB pool
│   │   ├── controllers/        # Express request/response handlers
│   │   ├── jobs/               # Daily node-cron SIP reminder scheduler
│   │   ├── middleware/         # JWT auth, 404, and safe error handler
│   │   ├── routes/             # Modular REST API routers
│   │   ├── services/           # Business logic, financial engine, PDFKit reports
│   │   └── utils/              # Validators, AppError, portfolio math, SIP schedules
│   └── tests/                  # Node.js integration & unit test suites
└── render.yaml                 # Render Blueprint (API + Managed PostgreSQL)
```

---

## Database Schema Overview

Defined in [schema.prisma](server/prisma/schema.prisma) using PostgreSQL `DECIMAL` types (`(18,2)` for currency, `(18,6)` for units, `(18,4)` for NAV/prices):

| Model | Table | Key Relationships & Notes |
| --- | --- | --- |
| `User` | `users` | Financial advisor account (`email` unique, `passwordHash` bcrypt) |
| `Client` | `clients` | Belongs to `User` (`advisorId`), unique `(advisorId, email)` |
| `Asset` | `assets` | Master asset metadata (`EQUITY` \| `DEBT`, `assetType`) |
| `Investment` | `investments` | Belongs to `Client` and `Asset`, optional `folioNumber` |
| `Transaction` | `transactions` | Immutable append-only `PURCHASE` / `SIP` / `REDEMPTION` ledger |
| `SIPPlan` | `sip_plans` | Belongs to `Client` & `Investment` (`WEEKLY` / `MONTHLY` / `QUARTERLY`) |
| `AssetPrice` | `asset_prices` | Historical/latest NAV per `Asset` (`unique(assetId, priceDate)`) |
| `PortfolioSnapshot` | `portfolio_snapshots` | Historical portfolio valuations per `Client` (`unique(clientId, snapshotDate)`) |
| `SIPReminder` | `sip_reminders` | Scheduled advisor reminders (`unique(sipPlanId, dueDate)`) |

---

## Installation Steps

### Prerequisites
- Node.js `v20+` (verified on `v24.13.1`)
- PostgreSQL `15+` (verified on `PostgreSQL 17.12`)

### 1. Clone & Install Dependencies

```bash
# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

### 2. Configure Environment Variables

Copy the example environment files and fill in your local PostgreSQL and JWT settings:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

**`server/.env.example`:**
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
DATABASE_URL="postgresql://<db_user>:<db_password>@localhost:5432/multi_asset_portfolio?schema=public"
JWT_SECRET=replace_with_a_long_random_secret_key
JWT_EXPIRES_IN=7d
```

**`client/.env.example`:**
```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### 3. Run Database Migrations & Seed Sample Data

```bash
cd server
npx prisma migrate dev
npx prisma generate
npx prisma db seed
```

---

## Running the Application

Open two terminals:

**Terminal 1 — Backend (`server/`):**
```bash
cd server
npm run dev
```
*(Starts Express API on `http://localhost:5000` and initializes the daily `node-cron` SIP reminder job.)*

**Terminal 2 — Frontend (`client/`):**
```bash
cd client
npm run dev
```
*(Starts Vite React dev server on `http://localhost:5173`.)*

### Running Tests & Checks

```bash
# Backend integration & calculation test suites
cd server
npm test

# Frontend lint & production build
cd client
npm run lint
npm run build
```

---

## API Overview

| Method & Path | Auth | Description |
| --- | --- | --- |
| `GET /api/health` | Public | API & PostgreSQL connectivity check |
| `POST /api/auth/register` | Public | Register new advisor account |
| `POST /api/auth/login` | Public | Authenticate advisor and issue JWT |
| `POST /api/auth/logout` | JWT | Advisor logout confirmation |
| `GET /api/auth/me` | JWT | Current advisor profile |
| `GET /api/dashboard` | JWT | Advisor dashboard KPIs, charts, reminders & recent activity |
| `GET /api/clients` | JWT | List/search advisor's clients (`?search=`) |
| `POST /api/clients` | JWT | Create client |
| `GET /api/clients/:id` | JWT | Client details, holdings & transaction history |
| `PUT /api/clients/:id` | JWT | Update client details |
| `DELETE /api/clients/:id` | JWT | Delete client |
| `GET /api/clients/:id/performance` | JWT | Net invested, value, absolute return, CAGR, XIRR & allocation |
| `GET /api/clients/:id/allocation` | JWT | Client-specific Equity vs Debt allocation |
| `GET /api/clients/:id/report` | JWT | Downloadable PDF performance report (`application/pdf`) |
| `GET /api/investments` | JWT | List/search/filter/sort advisor investments |
| `POST /api/investments` | JWT | Create investment holding |
| `GET /api/investments/:id` | JWT | Individual investment details & ledger |
| `PUT /api/investments/:id` | JWT | Update investment metadata (preserves transactions) |
| `GET /api/transactions` | JWT | List/search/filter/sort advisor transactions |
| `POST /api/transactions` | JWT | Record `PURCHASE`, `SIP`, or `REDEMPTION` |
| `GET /api/sips` | JWT | SIP dashboard, plans list, upcoming dates & reminders |
| `POST /api/sips` | JWT | Create SIP plan |
| `GET /api/sips/:id` | JWT | SIP plan details, schedule & SIP transaction history |
| `PUT /api/sips/:id` | JWT | Update SIP plan |
| `PATCH /api/sips/:id/status` | JWT | Pause, resume, or complete SIP plan |
| `GET /api/sips/reminders` | JWT | List advisor's persisted SIP reminders |
| `POST /api/sips/reminders/check` | JWT | Trigger deduplicated due-SIP reminder check |
| `PATCH /api/sips/reminders/:id/read` | JWT | Mark reminder as read |
| `GET /api/allocation` | JWT | Advisor or client-filtered asset allocation (`?clientId=`) |
| `GET /api/performance` | JWT | Timeframe-filtered (`1M`, `3M`, `6M`, `1Y`, `ALL`) analytics |

---

## Deployment Guide

### 1. Managed PostgreSQL & Backend on Render
- A [render.yaml](render.yaml) Blueprint is included for deploying `server/` as a Render Web Service with a managed Render PostgreSQL database (or connect an external Neon / Supabase PostgreSQL `DATABASE_URL`).
- Configure environment variables in Render (`DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN=7d`, `NODE_ENV=production`, `CLIENT_URL=https://<your-vercel-app>.vercel.app`).
- Build command: `npm install && npx prisma generate && npx prisma migrate deploy`
- Start command: `npm start`
- Health check path: `/api/health`

### 2. Frontend on Vercel
- Set the Vercel project **Root Directory** to `client`.
- [client/vercel.json](client/vercel.json) handles SPA client-side routing rewrites.
- Set `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api` in Vercel Environment Variables.
- Build command: `npm run build`, Output directory: `dist`.

---

## Screenshots

*Add captured UI screenshots here after starting the local or deployed application:*
- Dashboard Overview (`docs/screenshots/dashboard.png`)
- Clients Directory & Client Details (`docs/screenshots/clients.png`)
- Investments & Transaction Ledger (`docs/screenshots/investments.png`)
- SIP Management & Reminders (`docs/screenshots/sip-management.png`)
- Asset Allocation & Performance Analytics (`docs/screenshots/performance.png`)
- PDF Client Statement Preview & Download (`docs/screenshots/reports.png`)
