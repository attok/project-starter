---
name: task-implement
description: Implement an approved task plan (code, unit tests, docs, changelog, commit). The user invoking this command is the plan approval.
argument-hint: "<task ID>"
disable-model-invocation: true
---

# /task-implement — build it (user invoked = plan approved)

Input: task ID `$ARGUMENTS`.

## Steps
1. `node tools/task.mjs show $ARGUMENTS`; read the task file. Allowed status: `planned`, `in-progress` (resume),
   or `testing` / `review` sent back with failures. §3 Plan pending → stop, suggest `/task-plan`.
2. Ownership: if frontmatter `assignee` is someone other than `git config user.name`, stop and ask
   (team members must not work on the same task). Otherwise claim it: `node tools/task.mjs assign $ARGUMENTS`.
   Status `planned`: write `Approved by user: <YYYY-MM-DD>` in §3, then
   `node tools/task.mjs status $ARGUMENTS in-progress "plan approved"`.
   Team (`git.mergeVia: "pr"`): `git pull --ff-only` on `develop` before branching, then push the task branch
   after each commit (`git push -u origin <branch>`) so the team sees progress.
3. Git: `git status --porcelain` must be empty (otherwise ask the user what to do with the changes).
   From `develop` (`hotfix/*` branches: from `main`): `git switch -c <branch from frontmatter>`, or `git switch <branch>`
   if it exists. Branch, commit and merge rules: `CONTRIBUTING.md` §4–6.
4. Read `project.config.json` for app paths and commands. Execute §3 Steps in order. After each step:
   - tick it `- [x]` in §3
   - add one line to §4 Implementation Log: `- <step>: <what changed> (<files>)`
   - write/adjust the unit tests for unit-type TC as you go
5. Run the app's `lint` and `test` commands from config. Fix failures
   (anti-loop: same failure twice with the same approach → `blocked`, ask the user).
6. Docs (mandatory):
   - `docs/features/<feature>.md`: UI/API, Data Model, Config/Env, History row (date, ID, change); status `active`
   - new env keys → `.env.example` placeholder + key table in `docs/guide/04-env-secrets.md`
   - `CHANGELOG.md` `[Unreleased]` under Added / Changed / Fixed: `- <summary> (<ID>)`
7. Commit: `git add -A` then `git commit -m "<feat|fix|chore>(<ID>): <summary>"`. Do not push.
   Larger tasks: one commit per logical step is fine. Every commit message carries the task ID (hook-enforced).
8. `node tools/task.mjs status $ARGUMENTS testing "<done>/<total> steps"`

## Rules
- Karpathy guidelines: surgical changes only, no speculative abstractions, no drive-by refactors.
- UI work → follow `frontend-design` and the "UI direction" in §3 (include empty/loading/error states).
  Search `modern-web-guidance` before writing HTML/CSS/client JS.
- Superpowers (if installed): `test-driven-development` for unit TC (failing test first), `systematic-debugging` on any failure,
  `verification-before-completion` before step 8, optional `requesting-code-review` on the final diff.
  Never `finishing-a-development-branch`: merging happens only in `/deploy`.
- Stay inside the plan. To deviate, update §3 first and tell the user in one line.
- Out-of-scope issue (bug, risk, tech debt, idea) → do not fix. Record it:
  `node tools/task.mjs finding "<summary>" --type <t> --severity <s> --from $ARGUMENTS --where <path:line>`
  and list it under "Findings" in the task. `high` severity → tell the user right away, in the same message.
- Never write real values into `.env` files; never hardcode secrets.
- No e2e runs here (that is /task-test) unless a step needs one.

## Output (≤ 5 lines)
Files changed, test status, deviations (if any), new findings (`Temuan baru: F-xxx ...`) → next: `/task-test $ARGUMENTS`
