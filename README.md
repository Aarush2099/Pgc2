# Project Green Challenge (Pgc2)

A web app for a student climate-action program in the spirit of Project Green Challenge: daily research and action challenges for high school, college, and graduate students, covering climate action, environmental justice, and advocacy.

This repository is an independent Vite + TanStack Start + Supabase implementation. It includes authentication, daily challenges, a participant hub, a leaderboard, campus reps, schools, partners, and program rules. It is not an official Turning Green or Project Green Challenge site.

A running copy is published at <https://projectgreenchallenge.lovable.app>.

![Homepage of the published Pgc2 app](docs/screenshots/homepage.png)

The screenshot above was taken from the live site on 30 November 2026 (Asia/Calcutta). The program figures on the homepage are front-end copy about the wider Project Green Challenge, not usage metrics for this repository. Winner portraits were not loaded at capture time.

## Problem

A climate-action program like this needs a place for students to sign in, see the day's challenge, submit work, and compare progress — not only a static brochure. I wanted a working web app that covers that loop, with room for schools, campus representatives, and partners.

## What I built

A TypeScript single-page app with:

- Public pages for the program (home, about, rules, FAQ, instructions, contact)
- Authentication via Supabase
- Signed-in areas for daily challenges and a participant hub
- Leaderboard, campus representatives, schools, partners, and climate-action projects

The UI is React with TanStack Router / Start, styled with Tailwind CSS. Data and auth live in Supabase. The published copy is hosted on Lovable's domain.

## How it works

Routes live under `src/routes/`. Public routes render program information. Authenticated routes under `src/routes/_authenticated` are for people who have signed in. Supabase holds accounts and application data; environment variables in `.env` (see `.env.example`) supply the project URL and the publishable (anon) key.

The homepage describes the program and links into challenges and the hub. It is a front-end for this implementation, not a claim that this copy is the official Project Green Challenge platform.

## How I tested it

- `bun run lint` (ESLint) and `bun run format` (Prettier) on the TypeScript sources
- `bun run build` to confirm the production bundle compiles
- Manual checks of the published app at the Lovable URL above

There is no automated end-to-end or unit-test script in this repository yet.

## What's next

- Add automated tests for challenge submission, scoring, and the leaderboard
- Review and tighten Supabase row-level policies as the data model changes
- Keep program copy current without implying an official affiliation

## Stack

- TypeScript, React, Vite, TanStack Router / Start
- Supabase (auth and data)
- Tailwind CSS

## Setup

1. Copy `.env.example` to `.env` and fill in your Supabase project URL and publishable (anon) key. Server-side features (admin and AI) additionally require `SUPABASE_SERVICE_ROLE_KEY` and `LOVABLE_API_KEY`.
2. Apply the SQL migrations in `supabase/migrations/` to your Supabase project (for example, with the Supabase CLI) so the tables the app uses exist.
3. Install dependencies with `bun install`. The committed lockfile is `bun.lock`. `npm install` also works from `package.json`; do not commit a second lockfile.
4. Run `bun dev` or `npm run dev`.

## Scripts

- `dev` — start the Vite dev server
- `build` / `preview` — production build and preview
- `lint` / `format` — ESLint and Prettier

## License

All rights reserved. No `LICENSE` file is included.
