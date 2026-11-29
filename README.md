# Project Green Challenge (Pgc2)

A web app for a student climate-action program in the spirit of Project Green Challenge: daily research and action challenges for high school, college, and graduate students, covering climate action, environmental justice, and advocacy.

This repository is an independent Vite + TanStack Start + Supabase implementation. It includes authentication, daily challenges, a participant hub, leaderboard, campus reps, schools, partners, and program rules. It is not an official Turning Green or Project Green Challenge site.

A running copy is published at <https://projectgreenchallenge.lovable.app>. `netlify.toml` builds with Bun and publishes `dist`, but this repository does not record a Netlify site URL.

## Stack

- TypeScript, React, Vite, TanStack Router / Start
- Supabase (auth and data)
- Tailwind CSS

## Setup

1. Copy `.env.example` to `.env` and fill in your Supabase project URL and publishable (anon) key.
2. Install dependencies with `bun install`. The committed lockfile is `bun.lock`, and Netlify builds with `bun run build`. `npm install` also works from `package.json`; do not commit a second lockfile.
3. Run `bun dev` or `npm run dev`.

## Scripts

- `dev` — start the Vite dev server
- `build` / `preview` — production build and preview
- `lint` / `format` — ESLint and Prettier

## License

All rights reserved. No `LICENSE` file is included.
