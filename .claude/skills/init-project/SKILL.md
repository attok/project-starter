---
name: init-project
description: Initialize a new project from this starter — choose stack, database, deploy target, scaffold src/, write project.config.json, and capture the product brief into docs and an initial roadmap/backlog. Run once per project.
disable-model-invocation: true
---

# /init-project — set up a new project (once)

## Steps
1. Read `project.config.json`. If `"initialized": true` → tell the user it is already initialized and stop.
2. Ask in ONE AskUserQuestion call (4 questions):
   - **Stack**: `nextjs` (Next.js fullstack + TS + Tailwind) | `react-express` (React Vite + Express API, TS) | `laravel` (Laravel)
   - **Database**: `none` | `postgres` | `mysql`
   - **Deploy**: `docker-vps` (Docker Compose + GitHub Actions + VPS) | `paas` (Vercel / Railway / Render)
   - **Project name** (kebab-case) — offer the current folder name as the first option
3. Run (it can take a few minutes; run in background if your tool allows and wait for it):
   `node tools/init.mjs --yes --name <name> --stack <stack> --db <db> --deploy <deploy>`
   On failure: show the last error lines only; prerequisites missing → tell the user what to install, stop.
4. Product brief — ask in ONE message (free text is fine):
   1) Aplikasi ini untuk apa / masalah apa yang diselesaikan?
   2) Siapa penggunanya (role)?
   3) 3–7 fitur inti untuk versi pertama (MVP)?
5. Fill `docs/product/overview.md` (Visi, Masalah, Roles, Fitur inti with slugs, Di luar scope).
   Add the roles and a top-level flow to `docs/product/business-process.md`.
6. Roadmap: in `tasks/ROADMAP.md` set milestone `v0.1 MVP`. For each core feature run
   `node tools/task.mjs new "<feature title>" --type feature --feature <slug> --priority <P1 for core, P2 otherwise> --size M`
   and list the IDs in the milestone row.
7. `node tools/task.mjs log "project initialized: <stack>/<db>/<deploy>"`. Commit:
   `git add -A` + `git commit -m "chore: initialize project (<stack>)"` (init.mjs already ran git init).

## Output (≤ 8 lines)
Stack summary, how to run dev (`commands.dev` from config), number of draft tasks, then:
next `/task-detail T-001`. Remind: isi nilai asli di `.env` (lihat `docs/guide/04-env-secrets.md`).
