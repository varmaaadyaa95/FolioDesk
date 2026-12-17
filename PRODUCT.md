# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary user:** Independent financial advisors and Mutual Fund Distributors (MFDs) managing 10–150 retail or HNI families.
- **Situation & job:** Advisors use a single multi-tenant workspace to onboard client households, maintain an immutable ledger of Equity and Debt holdings, track recurring Systematic Investment Plans (SIPs) and due-date reminders, review firm-wide and client-level performance (Net Invested, Current Value, CAGR, XIRR), and generate downloadable PDF client statements.

## Product Purpose

Give independent advisors an accurate, audit-grade portfolio tracking and client reporting system without the operational overhead of brokerage order-routing platforms. Success means an advisor can open the workspace, verify valuation and upcoming SIP obligations in seconds, review portfolios live with clients without exposing unnecessary PII, and export trustworthy INR statements.

## Positioning

Lightweight, audit-grade portfolio tracking with mathematically safeguarded XIRR/CAGR and PDF client statements, free of brokerage and order-execution bloat.

## Operating Context

- **Currency & calendar conventions:** Indian Rupee (`INR`, `en-IN` grouping with `K` / `L` / `Cr` scaling) and UTC-safe date handling across transactions, snapshots, and SIP schedules.
- **Usage environments:** Desktop for portfolio analysis, transaction entry, and PDF statement generation; tablet/mobile for quick checks between client meetings; live screen-sharing or side-by-side client review meetings where contact PII should remain minimal on overview surfaces.
- **Technical & operational boundary:** Strictly read-only analytics, valuation, and reporting — no live bank debits, payment rails, or mutual fund/stock order execution.

## Capabilities and Constraints

- **Confirmed capabilities (in repository):**
  - Advisor registration/login (`bcrypt` + JWT) with strict per-advisor multi-tenant data isolation (`advisorId`).
  - Client directory and profile pages with search by name, email, or phone.
  - Equity and Debt holding tracking with immutable append-only `PURCHASE`, `SIP`, and `REDEMPTION` ledger entries and available-unit validation on redemptions.
  - Weekly/Monthly/Quarterly SIP plans (pause/resume/complete) and daily `node-cron` persisted reminder checks with duplicate prevention.
  - Average Cost Basis, Absolute Return, CAGR (lump-sum holdings), and XIRR (Newton-Raphson with bracketed bisection fallback), plus snapshot-based trend charts (`1M`, `3M`, `6M`, `1Y`, `ALL`) and Equity vs Debt allocation views.
  - Server-side PDFKit statement generation with period-filtered transactions and explicit data-limitation notes.
- **Durable constraints:**
  - Never imply or execute live financial transactions or automated debits.
  - Keep overview/dashboard surfaces minimal on client contact PII (such as raw email addresses) for live meeting privacy.
  - Preserve full numeric precision (`DECIMAL(18,2)` currency, `(18,6)` units, `(18,4)` NAV/price) and explicit data-coverage caveats when NAV or snapshot history is sparse.
- **Undecided:**
  - Final commercial brand name (currently `"Multi-Asset Portfolio & SIP Tracker"` in repo copy; custom firm branding is undecided).
  - Whether a direct client-facing read-only portal will be added in a future phase.

## Brand Commitments

- **Product name:** `FolioDesk` (across [`client/index.html`](client/index.html), [`client/src/components/Topbar.jsx`](client/src/components/Topbar.jsx), [`client/src/pages/LoginPage.jsx`](client/src/pages/LoginPage.jsx), and [`client/src/pages/RegisterPage.jsx`](client/src/pages/RegisterPage.jsx)).
- **Mandatory disclaimer:** Explicit read-only analytics and advisory tracking notice (`"No live order execution"`).
- **Meeting privacy:** Overview screens avoid surfacing raw client contact PII unnecessarily during live client reviews.

## Evidence on Hand

- **Product & API documentation:** [`README.md`](README.md)
- **Database schema & precision rules:** [`server/prisma/schema.prisma`](server/prisma/schema.prisma)
- **Seeded realistic Indian advisory dataset:** [`server/prisma/seed.js`](server/prisma/seed.js) (includes sample advisors, clients, mutual funds, ETFs, debt instruments, transactions, SIP plans, and portfolio snapshots).
- **Frontend application:** [`client/src/`](client/src/) (Vite + React Router + Tailwind CSS v4 + Recharts + Lucide icons).
- **Backend services & tests:** [`server/src/`](server/src/) and [`server/tests/`](server/tests/).
- **Absences (do not fabricate):** No customer testimonials, live SEBI registration numbers, production AUM benchmarks, or captured screenshots (`docs/screenshots/*` referenced in `README.md` are not yet present).

## Product Principles

1. **Auditability over convenience:** Keep financial ledgers immutable, calculations transparent, and data-coverage gaps explicit.
2. **Triage before decoration:** Surface urgent SIP schedules, valuation totals, and drill-down actions ahead of passive charts.
3. **Zero brokerage bloat:** Stay laser-focused on tracking, valuation, XIRR/CAGR analytics, and client PDF statements.
4. **Meeting-ready privacy:** Show portfolio health without exposing sensitive client contact details on overview surfaces.

## Accessibility & Inclusion

- **Target standard:** WCAG AA contrast (`≥4.5:1` body/caption text, `≥3:1` large text/UI), semantic heading hierarchy, keyboard-only navigation (`Skip to main content`, `Escape` dismissal, visible focus rings), screen-reader table/label support on charts, and responsive desktop + mobile layouts (`≥44×44px` touch targets on mobile).
