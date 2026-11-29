---
name: task-accept
description: Run user acceptance for a tested task — build the acceptance checklist from the AC and generic checklist, guide the user through manual checks, and gate on the Definition of Done. Use after /task-test.
argument-hint: "<task ID>"
disable-model-invocation: true
---

# /task-accept — user acceptance (UAT)

Input: task ID `$ARGUMENTS`.

## Steps
1. `node tools/task.mjs show $ARGUMENTS`; read the task file. Status must be `review`.
2. Build §6 Acceptance Checklist (replace `_pending_`):
   - one item per AC: `- [ ] AC-n: <short Then> — cara cek: <1 line: URL/page/action>`
   - one item per manual TC
   - all items of `tests/checklists/acceptance.md`
   Pre-tick (`[x]`) only items you verified with evidence (e.g. report shows tests green, grep found no secrets).
   With the `playwright` MCP available: start the dev server, walk each UI AC once, and note "pre-check OK / issue"
   next to the item. Leave AC items unticked anyway, because the user decides.
3. Tell the user how to run the app locally (the `dev` command from config + URL), then present the unticked
   items as ONE message (use AskUserQuestion with multiSelect "item yang sudah OK" when available).
4. Record answers:
   - OK → tick `[x]`; manual TC → update `Last result` in `tests/cases/<feature>.md` and the report's Manual table
   - Not OK → write the issue under §4 as `- UAT: <issue>`, run
     `node tools/task.mjs status $ARGUMENTS in-progress "UAT: <short>"` and stop (next: `/task-implement $ARGUMENTS`).
5. All ticked → commit the doc updates (test case doc, report): `git add -A` + `git commit -m "docs(<ID>): acceptance"`.
   Then `node tools/task.mjs check $ARGUMENTS`. Fix any missing doc item it reports (docs only, no code), commit, re-check.
6. `node tools/task.mjs status $ARGUMENTS done "accepted by user"` (auto-commits the task file).

## Rules
- Never tick an item on the user's behalf without evidence. The user is the judge of AC.
- Do not merge or deploy here.

## Output (≤ 5 lines)
`✔ T-xxx done` → next: `/deploy staging` (can bundle several done tasks)
