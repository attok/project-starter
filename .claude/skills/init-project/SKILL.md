---
name: init-project
description: Initialize a new project from this starter — choose stack, database, deploy target, scaffold src/, write project.config.json, and capture the product brief into docs and an initial roadmap/backlog. Run once per project.
disable-model-invocation: true
---

# /init-project — set up a new project (once)

## Steps
1. Read `project.config.json`. If `"initialized": true` → tell the user it is already initialized and stop.
2. Git is mandatory. Check `git --version`, `git config user.name`, `git config user.email`. Missing → tell the user
   the exact command to fix it and stop.
   Ask in ONE AskUserQuestion call (4 questions):
   - **Stack**: `nextjs` (Next.js fullstack, React) | `nuxt` (Nuxt fullstack, Vue) | `sveltekit` (SvelteKit fullstack, Svelte 5)
     | `laravel` (Laravel, PHP) | `react-express` (React Vite + Express API, separate apps).
     AskUserQuestion allows 4 options: offer nextjs, nuxt, sveltekit, laravel; mention react-express in the question text (via Other).
   - **Database**: `none` | `postgres` | `supabase` (managed Postgres + Auth/Storage) | `mysql` | `mariadb`
     (AskUserQuestion allows 4 options: offer postgres, supabase, mysql, mariadb; "none" via Other)
   - **Deploy**: `docker-vps` (Docker Compose + GHCR + VPS) | `vps-ssh` (Ubuntu VPS, SSH from GitHub Actions,
     PM2/php-fpm, no Docker) | `paas` (Vercel / Railway / Render)
   - **Project name** (kebab-case) — offer the current folder name as the first option
   Then ask once (free text): the URL of an **empty** git remote repo for this project, or "nanti".
3. Run (it can take a few minutes; run in background if your tool allows and wait for it):
   `node tools/init.mjs --yes --name <name> --stack <stack> --db <db> --deploy <deploy> [--remote <url>]`
   It commits on `main`, enables the git hooks, creates `develop`, and pushes both branches when `--remote` is given.
   On failure: show the last error lines only; prerequisites missing → tell the user what to install, stop.
4. Product brief + roadmap: follow the **setup** mode of the `/progress` skill (`.claude/skills/progress/SKILL.md`),
   adding one question: "Siapa penggunanya (role)?". It sets the goal, the phases with features, and draft tasks per
   feature of the first phase (`--phase PH-1`, P1 for core features).
5. Fill `docs/product/overview.md` (Visi = goal, Masalah, Roles, Fitur inti with slugs, Di luar scope).
   Add the roles and a top-level flow to `docs/product/business-process.md`.
6. `node tools/task.mjs progress` to confirm the roadmap is generated (`tasks/ROADMAP.md`).
7. You are on `develop`. Commit the brief docs: `git add -A` + `git commit -m "docs: product brief and roadmap"`
   (task files were already auto-committed by `task.mjs new`). Push only if a remote was given.

## Output (≤ 8 lines)
Stack summary, how to run dev (`commands.dev` from config), number of draft tasks, then:
next `/task-detail T-001`. Remind: isi nilai asli di `.env` (lihat `docs/guide/04-env-secrets.md`).
