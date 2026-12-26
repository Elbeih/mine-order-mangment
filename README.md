# Mini Order Management System

A small order desk for a team: log in, add orders, follow their status and see who changed what. The interface works in English and Arabic (right to left).

- **Live demo:** mine-order-mangment.vercel.app
- **Demo account:** press "Use the demo account" on the login page

## Features

- Sign-up, login and logout
- Add, view, edit and delete orders
- Four statuses: Pending, Processing, Completed, Cancelled
- Status history with the person and time of each change
- Count and total value per status, which also work as filters
- Search by customer, phone, product or order number, with pagination
- Validation in the app and in the database, with clear error messages

## Technologies

| Part | Used |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Database and login | Supabase (PostgreSQL and Auth) |
| Validation | Zod |
| Styling | Tailwind CSS 4 |
| Tests | Vitest |

## Try it without a Supabase account

You only need Node.js 22 or newer:

```bash
npm install
npm run dev:local
```

Open http://localhost:3000 and press "Use the demo account". This loads the real migration into [PGlite](https://pglite.dev), a PostgreSQL that runs inside Node.js, with a small stand-in for the Supabase API (`scripts/dev-local.mjs`). Data is reset on every start.

## Run it with Supabase

You need Node.js 22 or newer and a free Supabase project.

1. Install the packages:

   ```bash
   npm install
   ```

2. In the Supabase SQL Editor, run `supabase/migrations/20261225000000_init.sql`. To add sample orders, run `supabase/seed.sql` after it.

3. Copy the environment file and fill it in from **Project Settings > API Keys**:

   ```bash
   cp .env.example .env.local
   ```

   | Variable | Value |
   | --- | --- |
   | `SUPABASE_URL` | Project URL |
   | `SUPABASE_PUBLISHABLE_KEY` | Publishable key (never the secret key) |
   | `DEMO_EMAIL`, `DEMO_PASSWORD` | Optional. Shows the demo button. Create this user first in **Authentication > Users** |

4. Start the app and open http://localhost:3000:

   ```bash
   npm run dev
   ```

Other commands: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

## Deploy to Vercel

1. Import the GitHub repository in Vercel.
2. Add the same environment variables.
3. In Supabase, open **Authentication > URL Configuration**. Set the Site URL to the deployed address and add `https://your-app.vercel.app/auth/callback` to the redirect URLs, so confirmation emails return to the app.

## Technical decisions

1. **The database enforces the rules.** Row Level Security blocks anyone who is not logged in. Check constraints reject bad data, and column permissions stop the app from setting the author or total. Even a direct API call cannot skip these.
2. **Supabase is only called from the server.** Pages read data in Server Components and change it in Server Actions. The browser never needs a Supabase key, and there is no separate API to maintain.
3. **A database trigger writes the status history.** Every change is recorded, whichever screen or tool made it, and users cannot edit the history.
4. **PostgreSQL calculates the total.** It is a generated column (`quantity * unit_price`), and prices use `numeric` instead of floating point, so amounts stay exact.
5. **One validation schema returns message keys.** The same Zod rules serve both languages. Arabic digits such as ٠١٢ are accepted and stored as 012.
6. **Filters live in the URL.** A filtered list can be refreshed, shared or opened in a new tab.
7. **All users share one order book.** The task asks to "view all orders", so every logged-in user can see and manage them.
8. **Any status can change to any other.** This lets staff correct mistakes, and the history shows what happened.

## Known limits

- Sign-up is open so reviewers can try the app. A real business would use invitations and roles, because orders contain customer phone numbers.
- If two people edit the same order at once, the last save wins.
- Each order holds one product. Several products would need an `order_items` table.

## Project structure

```
src/
  actions/       Server Actions: login and order changes
  app/           Pages: (auth) for login, (app) for orders
  components/    Forms, status control, delete dialog
  lib/           Validation, translations, Supabase client, formatting
  proxy.ts       Refreshes the session and redirects logged-out visitors
scripts/         Local mode without Supabase
supabase/        Database migration and sample data
tests/           Validation tests
```
