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
   - **Stack**: `laravel` (PHP) | `django` (Python, needs uv) | `nextjs` (React fullstack) | `nuxt` (Vue fullstack)
     | `sveltekit` (Svelte 5 fullstack) | `react-nestjs` (React + NestJS API) | `react-express` (React + Express API).
     AskUserQuestion allows 4 options: offer laravel, django, nextjs, nuxt (most agent-friendly first); list
     sveltekit, react-nestjs, react-express in the question text (via Other). README "Pilihan stack" has the comparison.
   - **Database**: `none` | `postgres` | `supabase` (managed Postgres + Auth/Storage) | `mysql` | `mariadb`
     (AskUserQuestion allows 4 options: offer postgres, supabase, mysql, mariadb; "none" via Other)
   - **Deploy**: `docker-vps` (Docker Compose + GHCR + VPS) | `vps-ssh` (Ubuntu VPS, SSH from GitHub Actions,
     PM2/php-fpm, no Docker) | `paas` (Vercel / Railway / Render)
   - **Project name** (kebab-case) — offer the current folder name as the first option
   Then ask once more (one AskUserQuestion call, 4 questions):
   - URL of an **empty** git remote repo for this project, or "nanti" (free text via Other)
   - only if a `.git` folder exists: **"Hapus history git starter dan mulai repo baru?"** (recommended yes when the
     folder was cloned from the starter; this deletes `.git` permanently: history, branches, remote) → `--fresh-git`
   - **"Hapus file khusus starter setelah init?"** (init wizard, this skill, starter notes in README) → `--cleanup`
   - **"Butuh fitur AI (chatbot, ringkasan, klasifikasi, RAG)?"** → `--ai` (Laravel: `laravel/ai`, Node stacks: Vercel AI SDK,
     Django: key placeholders only). Recommend "Tidak" unless the user already plans AI features; it can be added later
     as a dependency in a task plan.
3. Run (it can take a few minutes; run in background if your tool allows and wait for it):
   `node tools/init.mjs --yes --name <name> --stack <stack> --db <db> --deploy <deploy> [--remote <url>] [--fresh-git] [--cleanup] [--ai]`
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
