---
name: task-detail
description: Detail a draft task into clear requirements (goal, user story, business rules, scope, acceptance criteria) and draft the feature's business process doc. Use after /task-new.
argument-hint: "<task ID, e.g. T-001>"
---

# /task-detail — requirements & acceptance criteria

Input: task ID `$ARGUMENTS`.

## Steps
1. `node tools/task.mjs show $ARGUMENTS`, then read the task file. Status must be `draft` or `detailed`
   (re-detailing allowed). Otherwise report the current status and stop.
2. Read `docs/product/overview.md` and `docs/features/<feature>.md` if it exists. Nothing else.
3. Find the gaps. Ask **at most 3 questions in one message**, multiple-choice where possible
   (use AskUserQuestion when available). Anything with a sensible default → record as an Assumption instead of asking.
4. Fill §2 Detail in the task file (replace `_pending_`, use the headings from the template comment):
   - Goal (1–2 sentences: why)
   - User Story
   - Business Rules `BR-n` (numbered, testable)
   - Scope In / Out
   - Acceptance Criteria `AC-n` as Given / When / Then — each must be verifiable by a test
   - Assumptions; Open Questions (must be empty before moving on)
5. Feature doc: if `docs/features/<feature>.md` does not exist, create it from `docs/features/_template.md`
   with Summary, Roles, Business Process (mermaid flowchart) and Business Rules filled, status `draft`.
   If it exists, update Business Process / Rules only where this task changes them.
6. Cross-feature flow affected? Add one row to `docs/product/business-process.md`.
7. `node tools/task.mjs status $ARGUMENTS detailed "<n> AC, <n> BR"`

## Rules
- Vague or open-ended idea → use the `superpowers:brainstorming` technique (if installed), within the 3-question budget per round. Output goes into §2 only.
- No technical design here (that is /task-plan). Read code only to answer "does X already exist?".
- Size S: you may continue straight into the /task-plan steps in the same turn if the user agrees.

## Output (≤ 5 lines)
AC titles + number of assumptions → next: `/task-plan $ARGUMENTS`
