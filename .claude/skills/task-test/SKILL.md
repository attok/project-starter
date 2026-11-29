---
name: task-test
description: Run the full test suite for an implemented task, write the feature's test case document and a test report, and record the result in the task. Use after /task-implement.
argument-hint: "<task ID>"
---

# /task-test — verify & document tests

Input: task ID `$ARGUMENTS`.

## Steps
1. `node tools/task.mjs show $ARGUMENTS`; read the task file (§2 AC and §3 Test Plan). Status must be `testing`
   (or `review` for a re-run).
2. Make sure you are on the task branch. Read `project.config.json`.
3. Write missing automated tests from the Test Plan:
   - unit → inside the app (stack convention)
   - e2e → `tests/e2e/<feature>.spec.ts`, each test titled with its TC ID (`test('TC-auth-2: ...')`)
4. Run, for each app in config: `lint`, `test`, `build`; then `e2e.command` if the task has e2e TC
   (start the dev server first if needed, stop it after). Capture pass/fail counts only — never paste full logs.
4b. **Code review** of the task diff vs `develop` (use the `code-review` plugin / `/code-review` skill if available,
   otherwise review the diff yourself for correctness, security, secrets, and scope creep):
   - important (bug, security, secret, AC mismatch) → fix if inside the plan's scope and re-run step 4; otherwise treat as a failure (step 8)
   - nits / out-of-scope → `node tools/task.mjs finding ... --from <ID>` each (not fixed in this task)
   - add a "Code review" row to the report: findings count + what was fixed
5. Test case doc `tests/cases/<feature>.md` (create from `tests/cases/_template.md` if missing):
   add/update one row per TC of this task with `Last result`. Manual TC → `⏳ menunggu user`.
6. Report `tests/reports/<YYYY-MM-DD>-$ARGUMENTS.md` from `tests/reports/_template.md`:
   commands + results, AC coverage table, failures with short cause.
7. §5 Test Result in the task: 3–6 lines summary + link to the report.
8. Result:
   - All automated green → commit `test(<ID>): ...`, then `node tools/task.mjs status $ARGUMENTS review "<n> passed"`
   - Failures caused by the implementation → fix if trivial (≤ 2 attempts) and re-run; otherwise
     `node tools/task.mjs status $ARGUMENTS in-progress "<n> failing: <short>"` and list them in §4.

## Rules
- Superpowers (if installed): `verification-before-completion` (evidence = real command output counts), `systematic-debugging` for failures.
- Every AC must map to at least one TC; missing coverage = failure, not a pass.
- Never weaken or skip a test to make it pass. Never use real credentials in tests.

## Output (≤ 5 lines)
`lint ✅ test ✅ 12/12 build ✅ e2e ✅ 3/3 review ✅ 0 important` + manual TC count + new findings → next: `/task-accept $ARGUMENTS`
