# SkillSwap — Peer Skill Exchange & Time-Credit Platform

A client-side React + TypeScript + Tailwind CSS web application where students teach what they know, learn what they need, and trade time credits instead of money. No sign-in or backend is required; all state persists in `localStorage`.

> **Submitted By**: Bhavishy Yadav · **Roll Number**: `2601030009` (configured in `src/config.ts` and displayed on the landing page and footer).

---

## Architecture Overview

### Data Model (`src/logic/store.ts`)
- **`members`**: 4 fictional students (`Aarav Sharma`, `Meera Nair`, `Rohan Kulkarni`, `Sana Siddiqui`), each starting with `10` initial credits.
- **`offers`**: 14 seeded skill offers across 5 categories (`Programming`, `Design`, `Music`, `Languages`, `Academics`), 3 levels (`Beginner`, `Intermediate`, `Advanced`), durations (`30` or `60` min), and credit costs (`1–5`). Every member owns at least 3 offers.
- **`slots`**: Time slots generated dynamically relative to `Date.now()` over the next 7 days (1 learner per slot), including intentional overlapping windows (tomorrow 10:00 AM / 10:30 AM) and one fully booked offer (`Figma Auto-Layout Clinic`).
- **`bookings`**: Learner session records with unique `BK-XXXXXX` IDs and strict status transitions (`Booked -> Completed` or `Booked -> Cancelled`).
- **`ledger`**: Append-only transaction history (`Booking`, `Refund`, `Earning`). Every member's balance is strictly derived as `10 + sum(member ledger amounts)` so wallet and ledger can never disagree.
- **`ratings`**: One-time 1–5 star ratings linked to completed `bookingId`s; Marketplace average ratings recompute live from `ratings`.

### Centralised Logic Module (`src/logic/store.ts`)
All credit mutations and rule enforcement live exclusively in `src/logic/store.ts`:
- `bookSession()` — Enforces all 5 booking blocks (own offer, slot taken/past, insufficient credits, max 3 active bookings, time overlap using duration) and deducts credits immediately.
- `cancelBooking()` — Enforces `Booked`-only cancellation, applies real-time `Date.now()` refund rules (`>= 2h` full refund, `< 2h` 50% rounded down), frees the slot, and records a `Refund` ledger entry.
- `completeBooking()` — Enforces mentor ownership, blocks cancelled/already-completed sessions, requires `Date.now() >= startTime`, and awards an `Earning` ledger entry.
- `rateBooking()` — Allows one rating (1–5) per completed session and blocks duplicate ratings.
- `createOffer()` — Validates title, category, level, duration (`30`/`60`), cost (`1–5`), and at least one future time slot.
- `shiftBookingEarlierForDemo()` — Clearly labelled Demo Helper on Mentor Desk that shifts a future `Booked` session to 30 minutes ago so real-time completion can be tested without bypassing the `Date.now()` check.

---

## Completed Features
- **No-Login Demo Member Switcher**: Instant switching between Aarav, Meera, Rohan, and Sana with consistent live balances across all views.
- **Module A — Skill Marketplace**: 14 seeded offers, combined live search (title/mentor) + category filter + level filter + cost/rating sorting, Fully Booked disabled state, own-offer protection, personalized recommendations, and top mentors leaderboard.
- **Module B — Credit Wallet**: Live balance reconciliation (`10 + sum(ledger)`), running balance column, empty state showing initial 10 credits (Aarav's initial state), and CSV export.
- **Module C — Session Booking**: Relative future slot generation, overlap detection, unique `BK-XXXXXX` confirmation modal, and all 5 blocking rules.
- **Module D — My Sessions**: Status filters, Upcoming Schedule view, real-time full vs 50%-floored refund cancellation with slot reopening, and one-time rating.
- **Module E — Mentor Desk**: Offer creation with inline validation, chronological booking list, real-time completion with mentor earnings, pre-seeded past-start booking (`BK-DEMO01` for Rohan), and a `Demo: Shift Earlier` helper.
- **Persistence & UX**: Full `localStorage` persistence, `Reset Demo` confirmation modal, responsive mobile bottom tab bar, and light/dark mode toggle.

---

## Deployment Instructions

### Option 1: Vercel
1. Push this repository to GitHub (after setting your roll number in `src/config.ts`).
2. Visit [vercel.com/new](https://vercel.com/new) and import the repository.
3. Keep the defaults: Framework Preset **Vite**, Build Command `npm run build`, Output Directory `dist`.
4. Click **Deploy**.

### Option 2: Netlify
1. Visit [app.netlify.com](https://app.netlify.com) and select **Add new site -> Import an existing project**.
2. Connect your GitHub repository.
3. Build command: `npm run build` · Publish directory: `dist`.
4. Click **Deploy site**.

### Option 3: GitHub Pages
1. In `vite.config.ts`, set `base: '/<your-repo-name>/'` if deploying to a project subpath.
2. Run `npm run build` and publish the `dist/` directory using GitHub Actions (`actions/deploy-pages`) or `gh-pages`.

> **Important**: After deploying, open your live public URL in an **incognito/private browser window** to confirm it loads with no sign-in required and persists changes across a page refresh.

---

## Demo & Self-Test Checklist
1. **Booking deduction (Aarav, 10 cr)**: Book a 3-credit session -> balance becomes `7`, Wallet shows `-3 cr` Booking entry.
2. **Insufficient credits (Meera, 4 cr)**: Attempt a 5-credit offer (`System Design & API Architecture` or `Home Studio Mixing & Mastering`) -> blocked with specific message.
3. **Own offer**: Attempt to book your own offer -> blocked with clear message.
4. **Taken slot**: Open `Conversational French for Travel` or `Python Data Structures & Algorithms`, select a `Taken` slot, confirm -> blocked (`Slot unavailable`).
5. **3-booking limit**: Switch to Meera (starts with 3 active bookings) and attempt a 2-credit offer (or book 3 sessions as Aarav and try a 4th) -> blocked (`Booking limit reached`).
6. **Time overlap**: Book tomorrow 10:00 AM on `Typography & Editorial Grids`, then try tomorrow 10:00 AM on `Acoustic Guitar Fingerpicking Basics` or tomorrow 10:30 AM on `Conversational French for Travel` -> blocked (`Time overlap detected`).
7. **Full refund (>= 2h)**: Switch to Sana -> My Sessions -> cancel `BK-DEMO03` (starts in 5h, cost 3) -> full refund of `+3 cr`, slot reopens.
8. **50% rounded-down refund (< 2h)**: Switch to Meera -> My Sessions -> cancel `BK-DEMO02` (starts in 70m, cost 3) -> refund of `+1 cr` (`Math.floor(3 * 0.5)`), slot reopens.
9. **Cancel completed session**: On any `Completed` session in My Sessions, click `Cancel` -> blocked.
10. **Early completion block**: Switch to Aarav -> Mentor Desk -> click `Mark Completed` on `BK-DEMO03` (starts in 5h) -> blocked.
11. **Valid completion + earnings**: Switch to Rohan -> Mentor Desk -> click `Mark Completed` on `BK-DEMO01` (started 45m ago, cost 3) -> Rohan's balance increases by `+3 cr` with an `Earning` ledger entry.
12. **One-time rating**: Switch to Meera -> My Sessions -> rate newly completed `BK-DEMO01` -> Marketplace average updates immediately; attempting to rate again is blocked.
13. **Offer validation**: On Mentor Desk, submit a new offer with blank title or no time slot -> rejected with inline field errors.
14. **Persistence**: Refresh the browser page -> balances, bookings, ratings, newly created offers, and active member remain intact.

---

## Known Issues & Notes
- All data lives in browser `localStorage`; clearing site data or switching browsers starts a fresh demo session.
- Seeded timestamps are generated relative to the moment the demo is initialized or reset; click **Reset Demo** at any time to regenerate fresh future/test-fixture timestamps.
- AI Tools Used: Built with AI-assisted frontend engineering in Google AI Studio.
