# ExpenseFLOW

A local-first, late-night editorial personal expense tracker built for an Indian college student (`₹`, `en-IN` formatting). Designed to expose spending leaks in under 5 seconds and log new expenses in under 3 actions.

---

## Stack

- **Frontend:** Vite + React + TypeScript (strict)
- **Styling:** Tailwind CSS v4 + custom dark-editorial tokens ([DESIGN.md](./DESIGN.md))
- **Motion:** `motion` (`motion/react`) with `prefers-reduced-motion` support
- **Charts:** `recharts` (custom SVG gradients, rounded bars, minimal dashed grids, glass tooltips) + custom SVG Budget Ring & Calendar Heatmap
- **Persistence:** `dexie` + `dexie-react-hooks` (IndexedDB) behind a clean `ExpenseRepository` / `AuthService` boundary
- **Icons:** `lucide-react`
- **PWA:** `vite-plugin-pwa` (installable manifest, `192x192` & `512x512` PNG icons, Workbox offline precaching)
- **Tests:** `vitest`

---

## Getting Started

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env` if needed (`.env` is pre-configured with local defaults):

| Variable | Default | Purpose |
|---|---|---|
| `VITE_APP_NAME` | `ExpenseFLOW` | Application title |
| `VITE_DB_NAME` | `expenseflow_db` | IndexedDB database name |
| `VITE_CURRENCY` | `INR` | Currency code |
| `VITE_LOCALE` | `en-IN` | Indian numbering format (`₹1,25,000`) |
| `VITE_DEFAULT_BUDGET_PAISE` | `1200000` | Initial monthly budget (`₹12,000`) |
| `VITE_DEFAULT_USER_NAME` | `Aarav` | Initial local profile name |
| `VITE_DEFAULT_USER_EMAIL` | `aarav.srm@student.edu.in` | Initial local profile email |
| `VITE_DEMO_ENABLED` | `true` | Seeds ~3 months of realistic student data |

### Scripts

- `npm run dev` — Start local Vite dev server
- `npm run build` — TypeScript check + production PWA build
- `npm run preview` — Preview production PWA bundle
- `npm test` — Run Vitest calculation unit tests

---

## Keyboard Shortcuts

- `N` — Open **Quick Add** overlay
- `1` / `2` / `3` — Switch between **Dashboard**, **Analytics**, and **Manage**
- `/` — Focus search inside **Manage → Entries**
- `Esc` — Close overlays / dropdowns

---

## Architecture Highlights

- **Integer Paise & Local Dates:** All money is stored as integer paise (`1 INR = 100 paise`) and calendar dates as local `"YYYY-MM-DD"` strings to prevent floating-point or timezone drift.
- **Zero-Mutation Read-Only Views:** `Dashboard` and `Analytics` contain zero forms or edit/delete controls; `Manage` is the sole mutation surface.
- **Category-Only Entries:** `Entry` records store `categoryId` only (never `groupId`). Regrouping categories in `Manage → Categories & Groups` never alters historical entries, and categories with existing entries are archived instead of hard-deleted.
- **Calculations (`src/lib/calculations.ts`):**
  - `dailyAvg = (spent - lumpySpent) / daysElapsed`
  - `projected = dailyAvg * daysInMonth + lumpySpent`
  - `dailyLimit = (monthlyBudget - lumpySpent) / daysInMonth`
  - Status thresholds: `lime` (`<= 100%`), `amber` (`<= 110%`), `coral` (`> 110%`)
  - Weekday averages: `total per weekday / occurrences of that weekday in range`
