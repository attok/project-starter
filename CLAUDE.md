# CLAUDE.md — Agent Rules (Vibe Coding Framework)

You work inside a task-driven framework. Follow these rules exactly. They exist to keep work
traceable, tested, documented, and cheap in tokens.

## 1. Orientation (read budget)
At the start of a session read ONLY:
1. this file
2. `project.config.json` (stack, app paths, commands, deploy target)
3. the task file you are asked to work on (`tasks/T-xxx-*.md`)

Read anything else only when the current step needs it. Use Grep/Glob with precise patterns;
never scan the whole repo. Never re-read a file you already read this session unless it changed.
Never paste long file contents into chat — refer to `path:line`.

## 2. Map
| Path | Purpose |
|---|---|
| `src/` | application code (single app in `src/`, multi app in `src/web`, `src/api`) |
| `tasks/` | task files, `BOARD.md` + `ROADMAP.md` (generated), `roadmap.json` (goal, phases, features — edit via CLI), `LOG.md` (append-only), `FINDINGS.md` |
| `docs/features/<feature>.md` | feature doc + business process + rules |
| `docs/product/` | product overview, global business process |
| `docs/tech/` | architecture, decisions (ADR) |
| `docs/guide/` | user guides (Indonesian) — do not edit unless asked |
| `tests/cases/<feature>.md` | test case documentation |
| `tests/reports/` | test run reports |
| `tests/checklists/` | acceptance + release checklists |
| `tests/e2e/` | Playwright e2e tests |
| `tools/task.mjs` | task CLI — the ONLY way to change status / board / log |

## 3. Workflow (never skip a gate)
```
/task-new → draft → /task-detail → detailed → /task-plan → planned
→ /task-implement (= user approval) → in-progress → testing
→ /task-test → review → /task-accept → done → /deploy staging → staging
→ /deploy production → shipped
```
- **No code before an approved plan.** The user running `/task-implement T-xxx` IS the approval.
  If asked to "just code it" without a task, create the task with `/task-new` flow first
  (size S tasks may do detail + plan in one step, but still wait for approval).
- If the plan must change during implementation: update §3 Plan, tell the user in one line.
- One task per session. When done, suggest `/clear` before the next task.
- Out-of-scope findings (bugs, security risks, tech debt, ideas, doc gaps): do NOT fix. Record each with
  `node tools/task.mjs finding "<summary>" --type bug|security|tech-debt|improvement|docs --severity high|medium|low --from <ID> --where <path:line>`
  (always pass `--from` on a task branch), list the IDs under "Findings" in the task, and suggest them to the user
  in the step's closing lines: `Temuan baru: F-xxx (...). Tinjau dengan /findings.`
  `high` (security hole, data loss, production broken) → tell the user immediately and ask whether to stop the current task.
  Only the user decides to promote (`/findings`) or dismiss. Never promote on your own.

## 4. Task CLI (deterministic bookkeeping)
```
node tools/task.mjs new "<title>" --type feature|bug|chore --feature <slug> --priority P1|P2|P3 --size S|M|L
node tools/task.mjs status <ID> <status> "<short note>"   # updates frontmatter, BOARD, LOG
node tools/task.mjs check <ID>                            # Definition of Done gate
node tools/task.mjs show <ID>                             # print path + frontmatter
node tools/task.mjs board | log "<msg>" | archive <ID>
node tools/task.mjs goal | phase add|edit|list | link <ID> <PH-n> | progress   # roadmap & progress %
```
Never edit `tasks/BOARD.md` or task frontmatter `status` by hand. Every skill ends with a
`status` call.

## 5. Anti-loop & communication
- Same error fails twice with the same approach → STOP. Write it under "Blockers" in the task,
  run `task.mjs status <ID> blocked "<reason>"`, ask the user with 2–3 concrete options.
- Ask at most 3 questions per round, batched, multiple-choice when possible. Anything else:
  make a reasonable assumption and record it under "Assumptions".
- Do not explain what you are about to do at length. End each step with ≤5 lines:
  what changed, where, and the next command.
- Prefer editing existing code over adding new files; smallest diff that satisfies the AC.
- Do not add dependencies unless the plan lists them.

## 6. Secrets & credentials
- Secret values live ONLY in `.env*` files (gitignored). Never read `.env`, `.env.local`,
  `.env.staging`, `.env.production`. Never hardcode secrets, never print them, never put them in
  docs, tests, commits, or logs.
- New config key → add it to the relevant `.env.example` with a placeholder value
  (`CHANGE_ME`) and document it in `docs/guide/04-env-secrets.md` (key table only).
- Read config in code via the stack's env mechanism (`process.env.X`, `env('X')`).

## 7. Definition of Done (checked by `task.mjs check`)
- [ ] All AC implemented and covered by a test case (unit/e2e/manual) in `tests/cases/<feature>.md`
- [ ] lint, test, build commands from `project.config.json` pass
- [ ] Test report in `tests/reports/YYYY-MM-DD-<ID>.md`, including a code review row with 0 open important findings
- [ ] Feature doc `docs/features/<feature>.md` updated (business process + rules + API/UI)
- [ ] `CHANGELOG.md` [Unreleased] has a line with the task ID
- [ ] Acceptance checklist (§6) fully ticked by the user
- [ ] No secrets in diff
- [ ] Task branch exists, has commits ahead of `develop`, working tree clean

## 8. Git (mandatory)
Git is required. No git repo or a missing `.githooks` setup → stop and tell the user to run `npm run git:setup`
(or `/init-project` for a new project).
- Branches: `main` = production, `develop` = staging, `feat/<ID>-<slug>` / `fix/<ID>-<slug>` / `chore/<ID>-<slug>` per task
  (the exact name is in the task frontmatter `branch`).
- Where work happens: task bookkeeping before implementation (new/detail/plan) on `develop`; all code on the task
  branch; never commit directly to `main` (the pre-commit hook blocks it).
- Commits: Conventional Commits with the task ID: `feat(T-001): add login form`. The commit-msg hook enforces it.
- `tools/task.mjs` auto-commits `tasks/` on every new/status/archive (`chore(T-001): status ...`). Don't commit
  those files separately and don't pass `--no-commit` unless the user asks.
- Never leave code changes uncommitted at the end of a skill. `task.mjs check` fails on a dirty tree.
- Never `--no-verify`, never force-push, never rewrite pushed history. If a hook blocks you, fix the cause.
- Never push, merge to `main`, tag, or deploy unless executing `/deploy` with the user's go-ahead
  (exception: pushing your own task branch in team mode, see /task-implement).
- Team: `project.config.json` → `git.mergeVia: "pr"` means merges only through reviewed PRs. A task whose
  `assignee` is another person is not yours: don't edit it, ask. Branch & feature, commit, pull/PR & merge, hotfix rules: `CONTRIBUTING.md` §4–6. Follow them exactly.

## 9. Plugins (techniques, not a second workflow)
`.claude/settings.json` enables five plugins. Use them as **techniques inside our steps**.
Our task workflow, gates, and file locations always win. If a plugin isn't installed, follow
the same principles by hand.

| Plugin | Use it for |
|---|---|
| `andrej-karpathy-skills` (karpathy-guidelines) | Always on: think before coding (state assumptions), simplicity first, surgical changes (touch only what the AC needs), goal-driven execution (verifiable success criteria = our AC/TC) |
| `frontend-design` | Any task with UI: in /task-plan pick a clear visual direction (type, color, layout) and note it in §3; in /task-implement build UI to that direction, not generic defaults. Record design tokens/decisions in `docs/tech/decisions.md` once per project |
| `modern-web-guidance` | Any HTML/CSS/client-side JS work (forms, dialogs, layout, animation, performance): search it **before** writing that code in /task-plan and /task-implement, and prefer the modern platform API it recommends over old patterns or extra libraries |
| `code-review` | Mandatory review of the task diff (`develop...<branch>`) in /task-test. Correctness/security findings → fix in scope or send back to in-progress; nits → `task.mjs finding`. Built-in `/code-review` works too |
| `superpowers` | Process techniques per step, see the table below |

Superpowers mapping:

| Our step | Superpowers skill | How |
|---|---|---|
| /task-detail (vague idea) | `brainstorming` | Explore options with the user, but write the result into task §2, not `docs/plans/` |
| /task-plan | `writing-plans` | Bite-sized, verifiable steps, written into task §3, not `docs/plans/` |
| /task-implement | `test-driven-development` | Failing test first for each unit-type TC, then code |
| /task-implement size L | `subagent-driven-development` / `executing-plans` | Only when the plan has independent steps |
| any failure | `systematic-debugging` | Root cause before the 2nd attempt (anti-loop rule still applies) |
| before every status change | `verification-before-completion` | Run the real commands and quote counts as evidence |
| end of /task-implement | `requesting-code-review` | Optional reviewer pass on the diff |

Do NOT use `finishing-a-development-branch` or `using-git-worktrees` to merge, push, or clean up
branches. Merging and shipping happen only through `/deploy`. Specs and plans live only in the task file.

## 10. MCP servers (`.mcp.json`, written by init per stack)
| Server | Use it when | Instead of |
|---|---|---|
| `context7` | You need a library/framework API (version-specific) in /task-plan or /task-implement | Guessing from memory, or reading `node_modules`/`vendor` |
| `playwright` | /task-test exploratory checks and /task-accept pre-checks of UI AC (screenshot, console errors) | Asking the user to check things you can verify yourself |
| `next-devtools` (Next.js) | Build/runtime errors, routes, Next.js docs | Scanning `.next/` or logs by hand |
| `nuxt` (Nuxt) | Nuxt docs & guides (version-specific) | Guessing Nuxt APIs / auto-imports |
| `svelte` (SvelteKit) | Svelte 5 / SvelteKit docs, autofixer for `.svelte` code | Writing Svelte 4 syntax from memory |
| `laravel-boost` (Laravel) | DB schema, artisan commands, logs, last error, version-specific Laravel docs | Reading migrations one by one, `tinker` guesswork |
| `supabase` (DB supabase) | Tables, RLS policies, logs, Supabase docs (read-only) | Guessing schema; never use it to change production data |

Rules: MCP output counts toward the read budget, so query narrowly. Never send secrets or `.env` values to an MCP
server. Pre-checks with `playwright` don't replace the user's acceptance in /task-accept.

## 11. AI features (only when `project.config.json` → `ai` is set)
- Build AI features with the installed SDK (`ai.sdk`, in `ai.app`): Laravel `laravel/ai` (`make:agent`, `make:tool`),
  Node stacks Vercel AI SDK (`ai` + `@ai-sdk/*`). No raw HTTP calls to providers. Look up the API via
  `laravel-boost` / `context7` instead of guessing.
- Server-side only. Provider keys stay in `.env` (never with a public prefix, never sent to the browser).
- Tests never call a real provider: use the SDK's fakes (Laravel: agent `fake()` / `assertPrompted()`;
  Vercel AI SDK: mocks from `ai/test`). CI has no provider keys and costs nothing.
- Record the AI behaviour (prompt purpose, model/provider choice, fallback when the provider fails) in the feature doc.
- `ai` is null → adding an AI SDK is a dependency decision: list it in the plan and ask the user.

## 12. Language
- Chat with the user and write task/feature/test docs in **Bahasa Indonesia**
  (keep section headings in English as in templates).
- Code, identifiers, commits, comments, and skill files in **English**.
