---
name: findings
description: Review the findings inbox (bugs, security risks, tech debt, ideas the agent discovered outside task scope) with the user, and promote chosen ones to tasks or dismiss them. Use when the user asks about findings, suggestions, or discovered bugs, or when /status shows open findings.
argument-hint: "[F-id ...]"
---

# /findings — review discoveries with the user

## Steps
1. `node tools/task.mjs findings` (open only, sorted by severity). None → say so in one line and stop.
   If `$ARGUMENTS` lists IDs, handle only those.
2. Present them as ONE compact table: `ID | severity | type | ringkasan | lokasi | dari task`.
   For each, add a one-line recommendation (promote now / later / dismiss) with the reason, in Indonesian.
   `high` first, marked ⚠.
3. Ask the user once (AskUserQuestion, multiSelect when available):
   which to **promote to task**, which to **dismiss** (ask for a short reason), the rest stay open.
4. Apply:
   - promote → `node tools/task.mjs promote <F-id> [--size S|M|L]` (creates a draft task, auto-commits)
   - dismiss → `node tools/task.mjs dismiss <F-id> "<reason>"`
5. To verify a finding before recommending, you may read the referenced `where` location only (≤ 1 file per finding).
   Do not fix anything here.

## Output (≤ 6 lines)
Promoted `F-x → T-y`, dismissed count, still open count → next: `/task-detail T-y` for the most urgent promoted task.
