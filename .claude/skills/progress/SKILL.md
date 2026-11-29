---
name: progress
description: Manage project goal, development phases (tahapan), and their features; link tasks to phases; report progress percentages, timeline, and history per phase. Use when the user asks about project progress, roadmap, phases, milestones, or wants to set the system's main goal and features.
argument-hint: "[setup | report | link <T-id> <PH-n> | phase <add|edit> ...]"
---

# /progress — goal, phases, progress %

Source of truth: `tasks/roadmap.json` (goal + phases + features), task frontmatter `phase:`, and `tasks/LOG.md`.
`tasks/ROADMAP.md` is GENERATED on every task change. Never edit either file by hand; use the CLI below.

## Decide the mode
- No argument: run `node tools/task.mjs progress`. If the goal is empty or there are no phases → **setup**, otherwise **report**.
- `setup`, `report`, `link ...`, `phase ...` → that mode.

## setup (interview once, then the CLI does the bookkeeping)
1. Read `docs/product/overview.md` (may already hold the vision). Ask in ONE message (Indonesian, free text):
   1) **Goal utama** sistem ini: hasil akhir apa yang ingin dicapai, untuk siapa, dan ukuran suksesnya?
   2) **Fitur** yang akan dibuat: daftar semua yang terpikir, boleh kasar.
   3) Ada **tenggat** atau urutan prioritas?
2. Propose a plan in ONE compact table: phases (2–5), each with goal, target date, and features as `slug — name`
   (kebab-case slugs, reuse ones in `docs/features/`). Typical: PH-1 MVP (core features) → PH-2 Beta → PH-3 Launch.
   Ask the user to confirm or adjust (AskUserQuestion: "Setuju" / "Ubah"). Iterate until confirmed.
3. Apply:
   - `node tools/task.mjs goal "<goal>"`
   - per phase: `node tools/task.mjs phase add "<name>" --goal "<goal>" --target <YYYY-MM-DD> --features "slug:Nama, ..."`
   - sync the goal + features into `docs/product/overview.md` (Visi, Fitur inti).
4. Ask once: "Buat task draft untuk setiap fitur di <fase pertama> sekarang?" On yes, per feature:
   `node tools/task.mjs new "<feature name>" --type feature --feature <slug> --phase <PH-n> --size M`
5. Existing tasks without a phase (`progress` output "Belum masuk fase"): propose a phase for each and, after the
   user confirms, run `node tools/task.mjs link <T-id> <PH-n>`.

## report
1. `node tools/task.mjs progress` (or `progress <PH-n>`). Do not read task files.
2. Reply in ≤ 12 lines (Indonesian):
   - project % and per-phase % with status (berjalan / terlambat / selesai)
   - the active phase: features with no task yet, blocked or late items
   - tasks not linked to any phase
   - **one** recommendation (e.g. "buat task untuk fitur `invoice`", "link T-007 ke PH-2", "PH-1 terlambat: geser target?")
3. Point to `tasks/ROADMAP.md` for the full timeline & history.

## link / phase changes
- `link <T-id> <PH-n>` → `node tools/task.mjs link <T-id> <PH-n>` (use `none` to unlink).
- New phase / change target / add or remove features → `node tools/task.mjs phase add|edit ...`. Confirm changes to
  targets with the user first; moving a deadline is the user's decision.

## Rules
- Progress comes only from the CLI calculation (status-weighted, size-weighted). Never estimate % yourself.
- A feature with no task counts as one M-sized task at 0%, so a phase only reaches 100% when every feature is done.
  Recommend creating tasks for empty features.
- Roadmap edits are bookkeeping: run them on `develop` (they auto-commit as `chore(roadmap): ...`).
