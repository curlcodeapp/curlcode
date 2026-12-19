# curlcode

A responsive web app that recommends hair care products and routines based on user-provided hair information (curl pattern, porosity, goals, current routine, etc.). Recommendations use the reviewed catalog and show which product roles and functional requirements support each pick.

## Current status

The MVP is being built as a scoped-down slice of a much larger spec (see `docs/product/`). It targets one seeded hairstyle, a curated product catalog, and a subset of the recommendation rule set — not the full ingestion/enrichment pipeline described in the SDS. Milestones (see `docs/plans/` and `.claude/plans/` for the full breakdown):

- **M0/M1 (done):** static walkthrough of all five primary screens (Today, Products, Routines, Recommendations, Profile) against mock data.
- **M2 (done):** real Supabase Auth (email/password) and per-user persistence for the hair profile and an activated routine.
- **M3 (done):** the deterministic evaluation engine (SDS §14/§15/§17) scores each assigned product against its step's required functional requirements and renders a fit rating + explanation (SDS §18) on the Routines screen.
- **M4 (done):** recommendations are now derived live from the evaluation engine (missing required steps, poor/weak-fit products) instead of static mock cards, and users can keep a poorly-rated product, dismiss a recommendation, or undo either — all persisted (SDS §19 overrides). The "request alternatives" sub-flow from SDS §22 (browsing preference-based substitutes) isn't built yet — it needs preference tags on products this MVP doesn't model.
- **M5 (current):** the FR01–FR29 table is now real, not a placeholder (see `docs/decisions/0001-ground-evaluation-engine-in-real-fr-data.md`) — sourced from a much richer workbook the product owner supplied (`docs/product/CurlCode_Recommendation_Engine_Tables.xlsx`) that also specifies a full style-weighted, personalized, conflict-resolved scoring model beyond what this MVP's simple engine implements; that full model is a deferred future milestone. The mock catalog's `frCoverage` was remapped to the real FR IDs. `docs/decisions/0002-routine-execution-extension-points.md` confirms today's schema is compatible with the still-deferred scheduling/execution-history module (SDS §47) without needing changes now. The hairstyle and baseline routine template use demo data.

The app now requires Supabase to run at all (every route goes through `src/proxy.ts`, which needs a Supabase session) — see Getting started.

## Tech stack

- **App:** Next.js (App Router) + TypeScript + Tailwind CSS
- **Backend:** [Supabase](https://supabase.com) (Postgres, Auth, Row Level Security)
- **Testing:** Vitest + React Testing Library (unit/component), Playwright (end-to-end, runs against a real local Supabase instance)
- **Lint/format:** ESLint + Prettier
- **CI:** GitHub Actions

## Prerequisites

- Node.js (LTS)
- npm
- [Supabase CLI](https://supabase.com/docs/guides/cli) + Docker, for local backend development

## Getting started

```bash
git clone https://github.com/curlcodeapp/curlcode.git
cd curlcode
npm install
npx supabase start   # starts local Postgres/Auth in Docker, applies supabase/migrations
```

`supabase start` prints a local `API_URL` and `ANON_KEY`. Copy `.env.example` to `.env.local` and fill those in, then:

```bash
npm run dev
```

Open http://localhost:3000 — it redirects to `/login`. Sign up with any email/password (local dev auto-confirms, no real email is sent).

## Catalog setup

The Products page reads approved catalog records from Supabase. To populate a local beta database, obtain the private curated seed, run the migration with `supabase migration up`, then import the seed with `psql "$CURLCODE_LOCAL_DB_URL" -v ON_ERROR_STOP=1 -f /path/to/curlcode_beta_catalog_seed.sql`. Use the local DB URL from `supabase status`. Generate a fresh seed with `python3 scripts/prepare_catalog_import.py --help`.

From **Recommendations**, build a routine from a saved hair profile, review the product picks, and activate them. The beta covers an air-dry wash routine. OpenAI ranking is optional in local development. With no key, or if the provider response fails validation, catalog rules rank the same eligible products.

See [Catalog persistence](docs/decisions/0005-reviewed-beta-catalog-persistence.md) for the release gate and source versioning.

## Environment variables

Copy `.env.example` to `.env.local`:

| Variable                        | Description                                                                                                |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Your Supabase project URL (`npx supabase status` for local)                                                |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous/public key (safe for the client; access is enforced via Row Level Security)             |
| `OPENAI_API_KEY`                | Optional OpenAI project key. Store it privately in the server environment.                                 |
| `OPENAI_RECOMMENDATION_MODEL`   | Optional override for the default gpt-4o-mini ranking model. Use a model that supports Structured Outputs. |

Never commit `.env.local` or put the Supabase **service role** key in any `NEXT_PUBLIC_*` variable — it must only be used server-side.

## Mock vs. real data

- **Real (Supabase-backed):** auth, the user's hair profile (`hair_profiles`), an activated routine with its steps (`routines`, `routine_steps`, `routine_step_products`), recommendation overrides (`overrides` — keep/dismiss/undo), and the reviewed product catalog (`catalog_products`).
- **Real (computed, not mock):** the evaluation engine (`src/features/evaluation/`) and the recommendations it derives (`src/features/recommendations/`) — both are real, deterministic logic. What's "mock" is their _inputs_ (see below), not the logic itself.
- **Real, versioned config, not mock (`src/config/`):** the FR01–FR29 table (`fr-definitions.ts`), sourced from the product owner's real workbook. `applicableStepTypes` per FR is our own derivation (see ADR-0001) — not in the source data.
- **Still mock (`src/lib/mock-data/`):** the demo product IDs in existing routines and the one seeded hairstyle. New routines save approved catalog picks. Earlier saved routines continue to resolve their original demo assignments.

## Project structure

```
src/
  app/
    (auth)/login/         Real email/password signup & login (Supabase Auth)
    (app)/                 Persistent bottom-nav shell + the five primary screens
      today/ products/ routines/ recommendations/ profile/
  components/              Shared UI (BottomNav, Card, ...)
  features/
    auth/                  Server actions: signUp, signIn, signOut
    assessment/             HairProfile: data.ts (read), actions.ts (save), ProfileForm.tsx
    routines/                Routine: data.ts (read active routine), actions.ts (activate template)
    evaluation/              scoring.ts: product/routine evaluation engine (SDS §14/§15/§17/§18)
    recommendations/          derive.ts (pure), data.ts (compose + fetch overrides), actions.ts (record/undo override)
  lib/
    supabase/                Browser/server Supabase clients + env helper
    mock-data/                Seed catalog, hairstyle, routine template (still invented/mock)
  config/                     fr-definitions.ts: the real FR01-29 table (versioned config, not mock)
  types/                      Domain types mirroring the SDS's core domain model
  proxy.ts                    Session refresh + auth redirect (Next.js 16's proxy, formerly "middleware")
supabase/
  migrations/                 hair_profiles, routines, routine_steps, routine_step_products, overrides + RLS
e2e/                          Playwright end-to-end flows (signup → profile → activate routine)
docs/                         Product spec, architecture, decision records, wireframes
```

## Scripts

```bash
npm run dev           # start the Next.js dev server
npm run build          # production build
npm run lint            # ESLint
npm run typecheck       # tsc --noEmit
npm run test              # Vitest (unit/component)
npm run test:e2e          # Playwright (end-to-end) — needs `npx supabase start` running first
npm run format             # Prettier --write
npm run format:check        # Prettier --check
```

## Testing

Run `npm run typecheck`, `npm run lint`, and `npm run test` before opening a PR — all run in CI, along with `supabase test db` and `npm run test:e2e` against a fresh local Supabase instance started in the CI job itself. Every screen has at least one render test (Vitest mocks the Supabase-backed data calls). The Playwright suite exercises signup, profile, catalog recommendations and activation against Supabase. For a local test run, load the synthetic fixture into your test database with `psql "$CURLCODE_LOCAL_DB_URL" -v ON_ERROR_STOP=1 -f e2e/catalog-fixture.sql`. Run the test with `OPENAI_API_KEY` unset to use catalog ranking.

For a live integration check, set `OPENAI_API_KEY` in the test server's private environment and run `CURLCODE_REQUIRE_AI_RANKING=1 npm run test:e2e -- --retries=0` against the same synthetic fixture. The test requires an AI-ranked preview and verifies that the same picks and explanations survive saving and reloading.

## Contributing

- Branch from `main`, open a PR, keep PRs scoped to one change.
- CI (typecheck, lint, format, test, e2e) must pass before merge.
- Document non-obvious architecture or product decisions in `docs/decisions/` as an ADR.

## Documentation

See `docs/` for the product spec (`docs/product/`), architecture notes (`docs/architecture/`), decision records (`docs/decisions/`), wireframes (`docs/wireframes/`), and in-progress plans (`docs/plans/`).
