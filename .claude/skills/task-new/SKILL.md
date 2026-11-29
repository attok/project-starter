---
name: task-new
description: Create a new task (feature, bug, or chore) as a draft file in tasks/. Use when the user describes new work, a bug, or an idea. Never writes code.
argument-hint: "<description of the work>"
---

# /task-new — create a draft task

Input: `$ARGUMENTS` (free text from the user).

## Steps
1. If `project.config.json` has `"initialized": false`, tell the user to run `/init-project` first and stop
   (exception: `chore` tasks about the framework itself).
2. Infer from the request (do NOT ask unless truly ambiguous):
   - `title`: short, ≤ 8 words, Indonesian
   - `type`: feature | bug | chore
   - `feature`: kebab-case slug of the feature area (e.g. `auth`, `invoice`). Run `ls docs/features/` and reuse an existing slug when it fits.
   - `priority`: P1 (blocking/urgent) | P2 (default) | P3 (nice to have)
   - `size`: S (one small area, < 1h) | M (default) | L (multi-area → propose a split)
3. Run:
   `node tools/task.mjs new "<title>" --type <type> --feature <slug> --priority <P> --size <S> --request "<user request, 1–3 sentences>"`
4. Size L: propose 2–4 smaller tasks (titles only) and ask whether to create them instead.
5. Phase: run `node tools/task.mjs phase list`. If a phase lists this feature slug, add `--phase <PH-n>` in step 3.
   Unsure, or no phase fits → ask once (offer the phases + "tanpa fase"). Linking keeps project progress accurate.

## Rules
- Preferably run on `develop`; `task.mjs new` auto-commits the new task file. On `main` the commit is blocked:
  switch to `develop` first.
- Do not read source code. Do not plan. Do not write code.
- Bugs: the request must contain steps to reproduce + expected vs actual. Ask once if missing.

## Output (≤ 5 lines)
`✔ T-xxx <title> (type / priority / size, feature, phase)` → next: `/task-detail T-xxx`
