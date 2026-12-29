# RocketBoard Feedback

An anonymous research questionnaire about engineering onboarding. Respondents pick a **Fast Track** (~8–10 minutes, 9 chapters) or a **Deep Dive** (~18–22 minutes, 10 chapters), answer chapter by chapter, and get an instant **Insight Report** with a friction score, top bottlenecks, knowledge concentration map, and must-have integrations.

Responses are stored in Supabase. Progress is kept in the browser's `localStorage`, so a refresh does not lose answers. The survey collects no account or login.

## Stack

- React 18, TypeScript 5 (strict), Vite 5
- Tailwind CSS 3 with shadcn-style tokens
- Supabase (`@supabase/supabase-js`) for storage
- Vitest + Testing Library for tests, ESLint 9 for lint

## Local setup

Requires Node.js 22 or newer and npm.

```sh
cp .env.example .env   # fill in your Supabase URL and publishable key
npm install
npm run dev            # http://localhost:8080
```

Environment variables (browser-visible, do not put secrets here):

| Name | Purpose |
|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable (anon) key |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | `tsc --noEmit` for app and node configs |
| `npm run lint` | ESLint over the repo |
| `npm test` | Run Vitest once |
| `npm run test:watch` | Run Vitest in watch mode |

CI (`.github/workflows/ci.yml`) runs `npm ci`, typecheck, lint, tests and build on Node 24 for pushes and pull requests to `main`.

## Database and access model

Migrations live in `supabase/migrations/`:

1. `20260311125937_*.sql` creates `feedback_sessions`, `feedback_answers` and `feedback_summary` (with the original open RLS policies).
2. `20261229000000_harden_feedback_access.sql` removes the open policies, revokes direct table access from `anon` and `authenticated`, and exposes three `SECURITY DEFINER` RPCs instead:
   - `create_feedback_session(p_mode)` returns a session id and a one-time session token (only its SHA-256 hash is stored).
   - `save_feedback_answer(p_session_id, p_token, p_chapter, p_question_key, p_answer)` validates the token, chapter, question key and payload size.
   - `complete_feedback_session(...)` validates the token and scores, writes the summary and marks the session complete.

Clients never read rows directly. Aggregate analysis uses the `service_role` key (server-side only). Apply migrations with the Supabase CLI or the SQL editor, then confirm that `anon` has no table privileges on the three `feedback_*` tables. The SQL migration has not been executed against a local database in this repo's checks.

Note: the profile columns on `feedback_sessions` (`role`, `company_size_total`, `company_size_eng`, `hiring_volume`, `work_mode`, `persona_focus`) are reserved and not populated by the client; those answers are stored in `feedback_answers` (chapter 1).

## Privacy

- Responses can be read only by the research team through the `service_role` (server-side). Findings are reported in aggregate.
- Free-text answers can contain identifying details. The UI asks respondents not to include names of people or customers.
- Optional name and email for follow-up are stored with the response only when the respondent opts in, and are cleared if consent is switched off.
- No retention period or deletion contact is defined yet; the owner must set these before running a wide survey.

## Known follow-ups

- Major framework upgrades (React 19, Vite 8, TypeScript 7, ESLint 10, Vitest 5, Tailwind 4, zod 4, React Router 7) are not done in this pass.
- No rate limiting on the RPCs yet; configure it at the Supabase project or edge layer if the survey is public.
- The earlier production-readiness review and remediation plan exist on the remote branch `docs/production-readiness-review-20261103` under `docs/production-readiness/2026-11-03/` and are not merged into `main`.

## License

No `LICENSE` file is included. All rights are reserved by the repository owner unless a license is added.
