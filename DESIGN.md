# ExpenseFLOW — Design Specification (`DESIGN.md`)

> **Product:** ExpenseFLOW — Personal Expense Tracker for an Indian College Student  
> **Aesthetic:** Late-night, premium editorial fintech. Dark only. Never a template.  
> **Target Primary Viewport:** `1440×900` desktop, scaling gracefully to `1024px` tablet and `390px` mobile.

---

## 1. Visual Philosophy & Mood

ExpenseFLOW exists to answer one urgent question in under five seconds: **"Am I leaking money, and where?"**  
The interface feels like a quiet, late-night financial studio instrument: obsidian depth, warm bone editorial typography, razor-sharp tabular figures, and one unmistakable electric lime signal that turns amber or coral only when projected spend threatens the monthly budget.

**Hard Exclusions:**
- No light mode. Dark canvas only.
- No purple-blue gradients, SaaS template shadows, or generic white cards.
- No emojis anywhere in UI chrome, categories, empty states, or charts.
- No `Inter`, `Roboto`, `Arial`, or `Space Grotesk`.
- No symmetric 3-equal-card dashboard rows.
- No default Recharts styling (gridlines, generic legends, boxy tooltips, sharp-cornered bars).

---

## 2. Color System & Semantic Tokens

### 2.1 Base Canvas & Ink
| Token | Hex / Value | Usage |
|---|---|---|
| `--bg-canvas` | `#0B0B10` | Primary viewport background (deep ink) |
| `--bg-elevated` | `#12121A` | Dropdowns, popovers, quick-add sheet base |
| `--surface-glass` | `rgba(20, 20, 29, 0.72)` | Primary bento & analytics cards (`backdrop-filter: blur(20px)`) |
| `--surface-glass-hover` | `rgba(26, 26, 38, 0.84)` | Interactive card / row hover state |
| `--border-hairline` | `rgba(237, 232, 223, 0.08)` | 1px inner/outer card border |
| `--border-strong` | `rgba(237, 232, 223, 0.16)` | Active inputs, focused cards, segmented controls |
| `--text-primary` | `#EDE8DF` | Warm bone — headings, primary copy, active labels |
| `--text-secondary` | `#8E92A4` | Dim slate — metadata, axis ticks, helper labels |
| `--text-muted` | `#5B5F71` | Disabled labels, subtle gridlines, placeholders |

### 2.2 Accent & Budget Status Palette
| Token | Hex / Value | Meaning & Strict Usage |
|---|---|---|
| `--accent-lime` | `#C6FF3D` | Primary CTA (`+ Add`, Save), primary focus ring, on-track budget ring & hero figures |
| `--accent-lime-ink` | `#0B0B10` | Text/icon color inside solid `--accent-lime` buttons (contrast > 13:1) |
| `--status-amber` | `#FFB020` | Warning state (`projected > 100%` and `<= 110%` of monthly budget) |
| `--status-coral` | `#FF5A5F` | Over-budget / critical leak (`projected > 110%` of monthly budget) |

### 2.3 Group Color System (Consistent Across Dashboard, Analytics & Manage)
Each spending group owns a distinct, harmonious hue calibrated against `#0B0B10` for WCAG AA legibility:
| Group | Token | Hex | Visual Role |
|---|---|---|---|
| **Food** | `--group-food` | `#C6FF3D` | Electric Lime (Java, Zomato, Hostel Vending) |
| **Transport** | `--group-transport` | `#38BDF8` | Cool Cyan (Bus, Auto) |
| **Outings** | `--group-outings` | `#FB923C` | Warm Tangerine (Outing) |
| **Academic** | `--group-academic` | `#A78BFA` | Soft Violet (Exam Fees — lumpy) |
| **Other** | `--group-other` | `#94A3B8` | Neutral Slate (Misc & fallback) |

User-created custom groups pick from a curated 8-swatch dark-mode palette (no clashing neon pairs).

---

## 3. Atmospheric Background Architecture

The `#0B0B10` canvas is composed of **four layered depths** (all `pointer-events: none`, fixed behind content):
1. **Primary Status Radial Glow (Top-Left / Center-Left):** Soft `800px × 600px` elliptical radial gradient whose hue shifts smoothly (`transition: background 700ms ease`) with budget status:
   - On pace (`lime`): `rgba(198, 255, 61, 0.08)`
   - Warning (`amber`): `rgba(255, 176, 32, 0.09)`
   - Over budget (`coral`): `rgba(255, 90, 95, 0.10)`
2. **Secondary Counter-Glow (Bottom-Right):** Subtle `600px × 600px` deep cool slate-indigo ambient wash (`rgba(56, 189, 248, 0.04)`) to prevent flat dead corners.
3. **Faint Architectural Grid:** `48px × 48px` CSS linear-gradient hairline grid (`rgba(237, 232, 223, 0.025)`), masked radially so it fades cleanly toward the edges.
4. **Subtle Film Grain:** Inline SVG fractalNoise overlay at `2.5%` opacity (`mix-blend-mode: overlay`) for editorial print warmth.

---

## 4. Typography & Number Formatting

### 4.1 Font Families (Google Fonts + Fallback)
- **Display / Editorial Serif (`--font-serif`):** `Instrument Serif`, Georgia, serif.
  - Used for: Page hero greeting, oversized month spent numeral, card hero callouts (`₹1,25,000`), and key comparative headlines.
  - Always paired with tight tracking (`-0.02em`) and line-height `0.95–1.08`.
- **UI Sans (`--font-sans`):** `Manrope`, system-ui, sans-serif.
  - Used for: Navigation, labels, sentences, controls, buttons, dropdowns, forms.
  - Weights: `400`, `500`, `600`, `700`.
- **Monospace Numerals (`--font-mono`):** `JetBrains Mono`, ui-monospace, monospace.
  - Used for: All currency amounts in lists, tables, day totals, chart tooltips, keyboard shortcut badges (`N`, `1`, `2`, `3`, `/`), and progress fractions (`Day 3 of 31`).
  - Enforce `font-variant-numeric: tabular-nums` across all numeric displays.

### 4.2 Indian Numbering & Currency Rules
- Always format via `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })` (or 2 decimals only when paise are non-zero, if applicable; default student rupee entries display clean whole rupees `₹1,25,000`).
- Internal storage is strictly **integer paise** (`100` paise = `₹1`) to eliminate floating-point drift.

### 4.3 Type Scale
| Role | Font | Size (Desktop → Mobile) | Weight |
|---|---|---|---|
| Hero Month Spend | `Instrument Serif` | `clamp(3.25rem, 5vw, 4.75rem)` | `400` |
| Page Greeting / Title | `Instrument Serif` | `clamp(2rem, 3vw, 2.75rem)` | `400` |
| Bento Hero Stat | `Instrument Serif` | `clamp(2.25rem, 3.2vw, 3rem)` | `400` |
| Section Heading | `Manrope` | `1rem` (`16px`), tracking `0.02em` | `600` |
| Body / Status Copy | `Manrope` | `0.9375rem` (`15px`) | `400–500` |
| List Amount | `JetBrains Mono` | `0.9375rem` (`15px`) | `500` |
| Micro Label / Eyebrow | `Manrope` | `0.6875rem` (`11px`), uppercase, tracking `0.12em` | `600` |

---

## 5. Surfaces, Radii & Spacing

- **Glass Card Recipe:**
  - Background: `rgba(20, 20, 29, 0.72)`
  - Backdrop: `blur(20px) saturate(140%)`
  - Border: `1px solid rgba(237, 232, 223, 0.08)`
  - Inner specular highlight: `inset 0 1px 0 rgba(255, 255, 255, 0.05)`
  - Soft ambient shadow: `0 20px 50px -20px rgba(0, 0, 0, 0.75)`
- **Border Radii:**
  - Hero / Bento cards: `24px` (`rounded-3xl`)
  - Inner panels / chips / buttons: `14px` (`rounded-xl`) or `9999px` (`rounded-full`) for pills & segmented controls
  - Inputs: `14px`
- **Container & Rhythm:**
  - Max width: `1340px`, horizontal padding `32px` (desktop), `24px` (tablet), `16px` (mobile).
  - Bento grid gap: `20px` (desktop), `16px` (tablet/mobile).

---

## 6. Layout Architecture & Information Hierarchy

### 6.1 Global Shell
- **Top Bar (`72px` height, sticky glass):**
  - Left: **ExpenseFLOW** custom geometric mark + wordmark (`Instrument Serif` + electric lime pulse dot).
  - Center: Segmented glass pill nav (`Dashboard · Analytics · Manage`) with animated spring active pill (`layoutId`). Keyboard hint badges subtly shown on hover/focus (`1`, `2`, `3`).
  - Right: `+ Add` primary electric lime pill button (with `N` key hint) + **Profile Avatar** (`36px` circle showing initials or uploaded data-URL photo, opening the Profile dropdown).
- **Mobile (`< 700px`):**
  - Top bar keeps Logo (left) and Profile avatar (right).
  - Navigation tabs move to a fixed glass bottom bar (`Dashboard`, `Analytics`, `Manage`) with `44px+` touch targets and safe-area padding.
  - `+ Add` becomes a floating electric-lime action button (`56px × 56px`) anchored bottom-right above the bottom bar.

### 6.2 Dashboard (Read-Only Hero)
**Strict Rule:** Zero forms, zero edit/delete buttons anywhere on Dashboard.
- **Header Band:**
  - Left: Editorial greeting (`"Evening, Aarav"`) + month progress pill (`"Day 14 of 31"`) + single auto-written status sentence (e.g., `"You're ₹340 under pace. Zomato is your biggest leak."`).
  - Right: Compact `Categories | Groups` toggle + `Lumpy` exclusion pill toggle (`default: ON`).
- **Asymmetric Bento Grid (`12-column` desktop grid):**
  - **Row 1:**
    - **Hero Budget Ring & Month Total (`col-span-7`):** Custom radial SVG arc ring with glowing status stroke (`lime`/`amber`/`coral`), oversized `Instrument Serif` count-up total spent, remaining budget, daily limit (`₹X/day left`), and status pill.
    - **Pace Projection & Top Leak Stack (`col-span-5`):** Two stacked asymmetric cards:
      1. *Pace Projection*: Projected month-end total (`dailyAvg × daysInMonth + lumpySpent`) vs budget target, plus delta badge.
      2. *Top Leak*: Largest category (or group, respecting toggle) with share %, rupee total, and subtle group color accent bar.
  - **Row 2:**
    - **Zomato vs Java Head-to-Head (`col-span-5`):** Editorial split comparison bar + oversized duel numbers showing hostel street (`Java`) vs delivery (`Zomato`) spend & order count this month.
    - **This-Week Strip (`col-span-7`):** 7-day proportional column/capsule visualizer (`Mon–Sun`) with today highlighted, daily totals, and quick visual leak spike detection.

### 6.3 Analytics (Read-Only Deep Dive)
- **Filter Bar:** Date range selector (`This Month`, `Last Month`, `Last 30 Days`, `Last 90 Days`, `Custom`), `Categories | Groups` smooth morph toggle, `Lumpy` toggle.
- **Visualizations (Heavily Restyled Recharts + Custom SVG):**
  - **Trends Chart (`Day / Week / Month` switcher):** Area/Bar hybrid with linear vertical gradient fill fading to `0%` opacity, rounded top bar corners (`[8, 8, 0, 0]`), horizontal dashed faint hairlines only, direct peak callout, custom glass tooltip in `JetBrains Mono`.
  - **Month-over-Month Comparison:** Current period vs previous period delta cards + overlay comparison spark/bars.
  - **Calendar Heatmap:** GitHub-style dark matrix (`#14141D` → status lime/amber/coral intensity) showing daily spend intensity across the active range with hover details.
  - **Weekday Average Chart:** `total per weekday ÷ count of that weekday in range` — custom rounded vertical bars highlighting peak spending days (e.g., Sat/Sun outings).
  - **Ranked Spend List:** Animated `layoutId` list that smoothly morphs between individual **Categories** and aggregated **Groups**, showing rank, icon/swatch, share bar, percentage, and `JetBrains Mono` rupee total.

### 6.4 Manage (Only Place Data Mutates)
- **Desktop Layout:** Left sub-navigation rail (`220px`) + fluid workspace panel.
- **Mobile Layout:** Horizontal scrollable pill sub-nav above content.
- **Sub-sections:**
  1. **Entries:** Search bar (`/` shortcut), category/date filters, inline edit drawer/row, delete with 5-second **Undo toast**, entries grouped by day with daily rupee subtotals. Shows fine categories only.
  2. **Categories & Groups:** Add/rename/archive categories (categories with entries are archived, never hard-deleted), create/rename groups, drag-and-drop categories between groups (plus accessible keyboard/menu move button), lumpy toggle per category.
  3. **Budgets:** Monthly budget hero input + optional per-group budget targets with live visual allocation bar.
  4. **Data:** Export JSON backup, Import JSON (with validation summary), Export CSV, Demo Data switch (toggle on/off or clear demo entries without touching user-created entries).

### 6.5 Quick Add Overlay (≤ 3 Actions, < 5s)
- Desktop: Centered glass command-style overlay (`max-width: 480px`) with backdrop blur.
- Mobile (`< 700px`): Spring-animated bottom sheet.
- **Flow:**
  1. Auto-focused oversized `₹` amount input (`Instrument Serif`, auto-sizing).
  2. Category chips directly beneath (fine categories only, showing line icon + name).
  3. Smart contextual one-click chips: e.g., `"Java ₹80?"` (last amount for selected/frequent category) + `"Repeat yesterday"` shortcut.
  4. Date pills (`Today` default, `Yesterday`, calendar picker) + optional single-line note input.
  5. Press `Enter` (or tap Save) → spring checkmark micro-animation + instant reactive update across app.

### 6.6 Profile Dropdown
- Triggered by top-right avatar (`44px` hit target).
- Displays initials avatar (or uploaded photo stored as local data URL), editable display name & email, upload/remove photo action, and **Logout** button (invokes `AuthService.logout()` → shows toast `"Local mode: no account yet"`).

---

## 7. Iconography & Motion Rules

### 7.1 Icons
- **Single Library:** `lucide-react` (`strokeWidth={1.75}`), crisp line geometry.
- **Zero Emojis:** Never render Unicode emojis in category icons, headers, or toasts. Map every category to a named Lucide icon (`Coffee`, `UtensilsCrossed`, `Package`, `Bus`, `Navigation`, `Sparkles`, `GraduationCap`, `Tag`, etc.).

### 7.2 Motion Choreography (`motion/react`)
- **Spring Curve:** `type: 'spring', stiffness: 360, damping: 30` for pills, sheets, and button presses.
- **Entrance:** Staggered `45ms` card reveal (`opacity: 0 → 1`, `y: 12 → 0`).
- **Count-up Numerals:** Smooth `650ms` cubic-out interpolation on mount/month change.
- **Categories | Groups Morph:** Shared `layout` / `layoutId` transitions so ranked bars and totals glide smoothly between views.
- **Reduced Motion:** Wrap app in `<MotionConfig reducedMotion="user">` and respect `@media (prefers-reduced-motion: reduce)` for CSS/SVG ring transitions.

---

## 8. Accessibility, Responsive & Quality Gates

- **Contrast:** Minimum WCAG AA (`4.5:1` for body text, `3:1` for large numerals/graphics). `#EDE8DF` on `#0B0B10` = `16.4:1`; `#8E92A4` on `#12121A` = `5.8:1`.
- **Touch Targets:** Every interactive button, chip, nav item, and icon trigger is at least `44px × 44px` (or `min-h-[44px]`).
- **Responsive Breakpoints:**
  - `> 1100px`: Full asymmetric 12-col bento + left Manage sub-nav + top center nav.
  - `700px – 1100px`: 2-column balanced cards, compact top bar.
  - `< 700px`: Bottom tab bar, floating `+ Add` FAB, bottom-sheet Quick Add, zero horizontal scroll (`overflow-x: hidden`).
- **States:** Designed empty states (with subtle custom SVG + clear CTA), skeleton/loading shimmer, and error boundary fallback.
- **Verification Gate:** Every phase from B through E must be screenshot-verified in a real headless/live browser at `1440px`, `1024px`, and `390px` and critiqued strictly against this `DESIGN.md` before moving to the next phase.
