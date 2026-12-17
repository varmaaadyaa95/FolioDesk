---
name: FolioDesk
description: Crisp daylight #F8FAFC workspace and unified rounded-xl white ledger cards for independent financial advisors.
colors:
  cobalt-blue: "#1D4ED8"
  cobalt-deep: "#1E40AF"
  cobalt-whisper: "#EFF4FF"
  workspace-slate: "#F8FAFC"
  surface-white: "#FFFFFF"
  border-slate: "#E2E8F0"
  divider-subtle: "#F1F5F9"
  ink-primary: "#0F172A"
  ink-muted: "#475569"
  return-green: "#15803D"
  due-amber: "#B45309"
  outflow-red: "#B91C1C"
  error-soft: "#FEF2F2"
typography:
  headline:
    fontFamily: "Barlow, ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  kpi-figure:
    fontFamily: "Barlow, ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  section-title:
    fontFamily: "Barlow, ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "Barlow, ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  table-header:
    fontFamily: "Barlow, ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.06em"
rounded:
  xs: "2px"
  sm: "4px"
  md: "8px"
  lg: "12px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  primary-card:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "20px"
  button-primary:
    backgroundColor: "{colors.cobalt-blue}"
    textColor: "{colors.surface-white}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  nav-link-active:
    backgroundColor: "{colors.cobalt-whisper}"
    textColor: "{colors.cobalt-blue}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
---

# Design System: FolioDesk

## Overview
**Creative North Star: "The Unified Clearinghouse Workspace"**

FolioDesk pairs a calm `#F8FAFC` daylight workspace with uniform `bg-white border border-slate-200 rounded-xl` cards (`12px` radius, zero heavy drop shadows) across every route. Internal metrics and breakdown rows use `1px` `divide-slate-200` hairlines or borderless `#F8FAFC` tinted strips instead of nested bordered boxes.

**Key Characteristics:**
- `#F8FAFC` workspace ground across all authenticated and auth routes.
- Uniform `bg-white border border-slate-200 rounded-xl` primary cards with zero heavy drop shadows.
- `Barlow` grotesque typography with `tabular-nums` and right-aligned numeric columns across every table and chart axis.
- Wrapped chart axis labels and short fund aliases so labels never truncate with `...`.

## Colors
- **Primary (`#1D4ED8` / `#1E40AF` / `#EFF4FF`):** Active nav links, Equity series, primary CTAs, and drill-down links.
- **Semantic:** `#15803D` (positive returns), `#B45309` (urgent due SIPs), `#B91C1C` (losses, redemptions, errors).
- **Neutral:** `#F8FAFC` (workspace ground & table headers), `#FFFFFF` (primary cards & nav rail), `#E2E8F0` (card borders & hairline dividers), `#0F172A` / `#475569` (ink hierarchy).

## Typography
**Font Family:** `Barlow` (`400`, `500`, `600`, `700`) with system sans fallback and `tabular-nums` on every currency, unit, percentage, and date figure.

## Layout & Navigation
- Sticky `56px` topbar (`bg-white border-b border-slate-200`) above a `224px` text-only sidebar rail (`bg-white border-r border-slate-200`).
- `AppLayout` attaches a `ref` to `<main>` and resets `mainRef.current.scrollTop = 0` plus `window.scrollTo(0, 0)` on `useLocation().pathname` changes.

## Elevation & Depth
Flat architectural borders (`border border-slate-200`, zero heavy drop shadows on stationary cards); subtle elevation reserved strictly for transient popovers and the mobile drawer.

## Shapes
- `12px` (`rounded-xl`) on primary cards and auth containers.
- `8px` (`rounded-lg`) on inputs, selects, buttons, and borderless `#F8FAFC` tinted summary strips.
- `4px` (`rounded`) on sidebar navigation links and chart toggles.

## Components
- **Primary Card:** `rounded-xl border border-slate-200 bg-white` with internal `divide-slate-200` hairlines for KPI strips and multi-field profiles.
- **Data Table:** `#F8FAFC` uppercase header row (`11px`), right-aligned `tabular-nums` numeric columns (`Invested`, `Units`, `Current Value`, `Gain/Loss`, `XIRR`, `SIP Amount`).

## Do's and Don'ts

### Do:
- **Do** wrap or alias long chart labels so no axis tick ends in `...`.
- **Do** apply `tabular-nums` and right-alignment to every numeric column and header.
- **Do** use `divide-x` / `divide-y divide-slate-200` hairlines or borderless `#F8FAFC` strips inside cards.

### Don't:
- **Don't** nest bordered sub-cards inside a primary `rounded-xl` card.
- **Don't** add boilerplate explanatory subtitles under obvious page headers or card titles.
- **Don't** add heavy drop shadows or decorative icon tiles to primary containers.
