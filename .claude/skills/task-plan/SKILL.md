---
name: task-plan
description: Write the technical implementation plan and test plan for a detailed task, for the user to approve. Never writes code. Use after /task-detail.
argument-hint: "<task ID>"
---

# /task-plan — implementation plan + test plan

Input: task ID `$ARGUMENTS`.

## Steps
1. `node tools/task.mjs show $ARGUMENTS`; read the task file. Status must be `detailed` or `planned`
   (re-plan allowed). If `draft`, do the /task-detail flow first.
2. Read `project.config.json` and `docs/tech/architecture.md`. Explore code **narrowly**: Glob/Grep for the
   files the AC touch, read at most ~10 files. Reuse existing components/utilities and name them in the plan.
   Unsure about a library/framework API? Query the `context7` MCP (or `laravel-boost` / `next-devtools` docs) instead of guessing.
3. Fill §3 Plan (replace `_pending_`):
   - **Approach** ≤ 5 lines
   - **Files**: each path to create/modify + one-line reason
   - **Steps**: ordered checkboxes `- [ ] 1. ...`, each small and verifiable. Include migrations,
     new env keys (→ `.env.example` placeholder) and doc updates as steps.
   - **Test Plan** table `TC | AC | Type (unit/e2e/manual) | Ringkas` — every AC has ≥ 1 TC.
     TC IDs: `TC-<feature>-<n>`; check `tests/cases/<feature>.md` for the next free number.
   - **Dependencies**: new packages only if necessary, with reason
   - **AI features**: use the SDK from `project.config.json` → `ai` (CLAUDE.md §11); every AI TC is a unit test with the SDK fake
   - **Risks** + rollback note when data/migrations are involved
   - **Approval**: keep `Approved by user: (diisi /task-implement)`
4. Significant technical decision (new library, schema pattern)? Add one row to `docs/tech/decisions.md`.
5. `node tools/task.mjs status $ARGUMENTS planned "<n> steps, <n> TC"`

## Rules
- Task has UI → apply `frontend-design` (if installed): add a short "UI direction" line to §3 Approach (layout, type, color, states), consistent with earlier decisions in `docs/tech/decisions.md`.
  For HTML/CSS/client JS steps, check `modern-web-guidance` (if installed) and name the platform API to use in the step.
- Use the `superpowers:writing-plans` technique (if installed) for step granularity, but write the plan into §3. Never into `docs/plans/`.
- Do NOT write or modify application code. Do NOT create the branch.
- Keep it scannable: no prose paragraphs, no code block longer than 10 lines.
- More than ~8 steps or 3 areas → propose splitting the task instead.

## Output (≤ 5 lines)
Approach summary + step count + TC count, then exactly:
"Review plan di `tasks/<file>`. Jika setuju jalankan `/task-implement $ARGUMENTS`, atau tulis revisi yang diinginkan."
