# Kharcha — know next month before it happens

A personal finance app that tracks every account, card and shared bill, and forecasts next month's spending with a model that shows its working.

Built with **Next.js (App Router) · TypeScript · Tailwind CSS v4 · Framer Motion · PostgreSQL (Neon) · Drizzle ORM · Auth.js**.

![Dashboard](docs/dashboard.png)

## Highlights

- **Spending forecast that explains itself.** Weighted moving average + damped linear trend + seasonality + known recurring bills, with an 80% confidence band from back-testing on your own history. Every forecast lists, in plain English, why it is that number. With little data it falls back to simple averages or your daily pace, and says so.
- **Safe to spend today.** Remaining budget minus bills still due, divided by the days left.
- **Early warnings.** "At this pace you'll cross your Food budget on the 23rd."
- **Everything is multi-entry.** Accounts (bank / UPI / cash), credit and debit cards with utilisation, categories and subcategories, budgets (overall / category / account), income sources, recurring bills, savings goals, tags, payees, friends and split groups.
- **No double counting.** Transfers move money between your accounts. Paying a credit card bill is a `card_payment`, not an expense, because the purchases were already counted.
- **Bill splitting.** Equal, by amount or by percentage, exact to the paisa. Fewest-payments settle-up.
- **Quick add in under 5 seconds.** Press `N`: amount first, smart category suggestions (`Alt+1…6`), date chips, account/card picker, payees and tags created on the fly.
- **Import / export.** CSV import with column mapping and preview (handles Indian DD/MM/YYYY dates and debit/credit columns). CSV export and full JSON backup/restore.
- **Feels like a product.** Shared motion tokens, count-up numbers, animated charts with crosshair tooltips, a clickable donut that filters the list, drag-to-reorder everywhere, a shared-element transaction detail, toasts with undo, skeletons, command palette (`Ctrl/Cmd+K`), shortcuts sheet (`?`), designed dark mode, mobile bottom nav with swipe actions. Respects `prefers-reduced-motion`.

## Run it locally (Windows)

You need **Node.js 20 or newer** ([nodejs.org](https://nodejs.org), LTS installer).

Open **Command Prompt** (or PowerShell) in the project folder and run:

```cmd
npm.cmd install
npm.cmd run dev
```

Open http://localhost:3000 and click **Try the demo**. The demo needs no keys or database: it loads 14 months of sample data that stays in your browser.

## Turn on accounts and the database

### 1. Create the Neon database

1. Sign up at [neon.tech](https://neon.tech) (free tier) and create a project.
2. Copy the connection string from **Connect** (it starts with `postgresql://`).

*On Vercel you can instead add Neon from **Storage → Marketplace → Neon**; it sets `DATABASE_URL` for you.*

### 2. Set environment variables

Copy `.env.example` to `.env.local` and fill in:

| Variable | Where it comes from |
|---|---|
| `DATABASE_URL` | Neon connection string |
| `AUTH_SECRET` | run `npx.cmd auth secret` |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Google Cloud Console → Credentials → OAuth client (redirect URI `http://localhost:3000/api/auth/callback/google`) |
| `AUTH_RESEND_KEY` (optional) | [resend.com](https://resend.com) API key, for email sign-in links |

### 3. Create the tables

```cmd
npm.cmd run db:migrate
```

(`db:generate` re-creates the SQL in `drizzle/` if you change `src/db/schema.ts`.)

### 4. (Optional) load demo data into your account

Sign in once, then:

```cmd
npm.cmd run db:seed -- you@example.com
```

## Deploy to Vercel

1. Push the project to GitHub.
2. In Vercel: **Add New → Project →** import the repo. Framework: Next.js (auto-detected).
3. Add the environment variables above in **Settings → Environment Variables** (or add Neon from the Marketplace).
4. In Google Cloud Console add `https://YOUR-APP.vercel.app/api/auth/callback/google` as a redirect URI.
5. Deploy. Run `npm run db:migrate` once from your machine against the same `DATABASE_URL`.

## Tests

```cmd
npm.cmd test
```

27 tests cover the forecast (each fallback level, trend, seasonality, recurring items, confidence band), safe-to-spend and pace warnings, balances (transfers, debit cards, no double counting of card payments), splits (rounding, percent/amount validation, settle-up), and the data-access layer, which runs against an in-memory PostgreSQL (PGlite) using the real migration to check per-user scoping.

## How it's put together

```
src/
  app/(app)/…            pages: dashboard, transactions, accounts, budgets, recurring, goals, splits, forecast, reports, settings
  app/signin/            sign-in + "Try the demo"
  auth.ts                Auth.js (Google + email), JWT sessions, Drizzle adapter
  middleware.ts          first-line route guard
  server/actions.ts      server actions: the only way the browser reaches the DB. User id always comes from the session
  db/schema.ts           Drizzle schema (composite primary key user_id + id on every table)
  db/repo-core.ts        data-access layer (every query filtered by user_id)
  lib/prediction/        forecast, safe-to-spend, warnings (pure TypeScript, runs on the server for signed-in users)
  lib/finance/           balances and split maths
  lib/store/             client store with optimistic updates + rollback; demo adapter and server adapter
  components/            design system (charts, sheets, toasts, motion tokens) and feature components
tests/                   Vitest unit + repository tests
drizzle/                 generated SQL migrations
```

**Data flow:** UI → Zustand store (optimistic update) → adapter → server action → `requireUser()` → repository → Postgres. If the server call fails, the change rolls back and a toast offers Retry.

## Status

**Done:** everything in the spec above, demo mode, signed-in mode wiring, migrations, seed script, tests.

**Needs keys to try:** Google sign-in (Google OAuth client), email sign-in (Resend key), database sync (Neon `DATABASE_URL`).

**Known limitations**
- Currency setting changes how amounts are displayed; it does not convert between currencies.
- The demo is stored in the browser only, so it resets if site data is cleared (Settings also has "Reset demo").
- Splits track who owes whom; they don't automatically create a matching expense in your transactions.
- CSV import puts all rows into one chosen account and guesses income vs expense from the sign or debit/credit columns.
- Seasonality needs 13+ months of history; before that the forecast uses average + trend only (and says so).
- Neon's free tier sleeps when idle, so the first load after a quiet spell takes a few seconds (the app shows a "waking up" banner).
