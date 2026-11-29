---
name: status
description: Show the project status — task board counts, active/blocked tasks, recent progress — and recommend the single next command. Use when the user asks what's going on or what to do next.
---

# /status — where are we?

## Steps
1. `node tools/task.mjs list` (compact list of active tasks) and `node tools/task.mjs phase list` (phase progress).
2. Read the last 10 lines of `tasks/LOG.md` (`tail -n 10 tasks/LOG.md`) and run `node tools/task.mjs findings`.
   Do not read task files.
3. Reply in ≤ 10 lines (Indonesian):
   - project progress % + active phase % (from `phase list`; skip if no phases, suggest `/progress`)
   - counts per status (only non-zero)
   - blocked tasks first, with their reason from the log
   - last 3 events
   - open findings: count + any `high` ones by ID and summary (suggest `/findings` if any are open)
   - **one** recommended next command, priority: blocked → high finding (`/findings`) → review (`/task-accept`) → testing (`/task-test`)
     → in-progress (`/task-implement`) → planned (wait for user approval) → detailed → draft → done (`/deploy staging`).
