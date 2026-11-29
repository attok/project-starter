---
name: deploy
description: Ship done tasks to staging (merge to develop) or production (release to main with a version tag), following the release checklist. Only when the user explicitly runs /deploy.
argument-hint: "staging | production | hotfix <ID>"
disable-model-invocation: true
---

# /deploy — staging or production

Input: `$ARGUMENTS` = `staging`, `production`, or `hotfix <ID>`. Anything else → ask which.
Read `project.config.json` (`deploy`, `environments`, `git.mergeVia`) and the `docs/guide/03-deploy.md` section for
the deploy target only. `git.mergeVia`: `local` (default, solo) = you merge locally; `pr` (team) = merges go through
reviewed pull requests on GitHub (`gh` CLI required, see "PR mode" below).

## staging
1. `node tools/task.mjs list done` → the tasks to ship. None → stop.
2. For each: `node tools/task.mjs check <ID>` must pass. Failing → list why and stop.
3. Walk `tests/checklists/release.md` section A; ask the user once to confirm the env/secret items.
4. Confirm with the user: "Merge <IDs> ke develop dan push (deploy staging)?" — wait for yes.
5. `git remote get-url origin` must work. No remote → stop, tell the user to create one (`docs/guide/03-deploy.md`).
   For each task branch: `git switch develop` → `git merge --no-ff <branch>` → resolve trivial conflicts only
   (non-trivial → stop and ask). `tasks/LOG.md` merges by union, `tasks/BOARD.md` keeps ours, so after merging run
   `node tools/task.mjs board` and commit if changed (`chore: regenerate board`). Then `git push origin develop`.
   - Docker+VPS / VPS SSH: the `deploy-staging` GitHub Action deploys on push. PaaS: the platform deploys `develop`.
6. Give the user section B (smoke test) with the staging URL from config (or `E2E_BASE_URL=<url> npm run e2e`).
7. After the user confirms smoke OK: §7 Ship in each task `- staging: <date> (develop @ <short sha>)`, then
   `node tools/task.mjs status <ID> staging "deployed to staging"`.

## production
1. `node tools/task.mjs list staging` → release candidates. None → stop.
2. Walk `tests/checklists/release.md` section C with the user (backup, secrets, rollback tag).
3. Propose a version (SemVer from CHANGELOG content: Added → minor, Fixed only → patch; first release `v0.1.0`). Ask to confirm.
4. In `develop`: move CHANGELOG `[Unreleased]` entries to `## [x.y.z] - YYYY-MM-DD`, leave an empty `[Unreleased]`;
   commit `chore(release): vX.Y.Z`.
5. Confirm with the user: "Merge develop → main, tag vX.Y.Z, dan push (deploy production)?" — wait for yes.
6. `git switch main` → `git merge --no-ff develop` → `git tag -a vX.Y.Z -m "Release vX.Y.Z"` →
   `git push origin main --follow-tags` → `git switch develop` → `git merge main` → `git push origin develop`.
   - Docker+VPS / VPS SSH: `deploy-production` Action runs on the tag. PaaS: platform deploys `main`.
7. Section D: give the smoke test steps with the production URL. After confirmation, for each task:
   §7 Ship `- production: <date> vX.Y.Z`, `node tools/task.mjs status <ID> shipped "vX.Y.Z"`, `node tools/task.mjs archive <ID>`.

## PR mode (`git.mergeVia: "pr"`) — replaces the merge steps above
**staging** (replaces steps 4–5):
1. Confirm with the user: "Push branch <IDs> dan buka PR ke develop?" Wait for yes.
2. Per task: `git push -u origin <branch>`. If `gh pr view <branch>` finds no PR:
   `gh pr create --base develop --head <branch> --title "<type>(<ID>): <title>" --body-file <tmp>`,
   adding `--reviewer <r>` for each entry in `git.reviewers`. Body = `.github/pull_request_template.md` filled in:
   task link, AC summary, test report link, ticked DoD.
3. Not all PRs merged (`gh pr view <branch> --json state`) → list PR URLs + state, tell the user the team must
   review & merge on GitHub, then run `/deploy staging` again. Stop here without changing any status.
4. All merged → `git switch develop` → `git pull --ff-only` → `node tools/task.mjs board` (commit + push if changed)
   → continue with step 6 above.

**production** (replaces steps 5–6):
1. Push the release commit: `git push origin develop`. Open the release PR:
   `gh pr create --base main --head develop --title "chore(release): vX.Y.Z" --body "<CHANGELOG section>"`.
2. Not merged yet → give the URL, tell the user it needs approval & merge on GitHub, stop.
3. Merged → `git switch main` → `git pull --ff-only` → `git tag -a vX.Y.Z -m "Release vX.Y.Z"` →
   `git push origin vX.Y.Z` → `git switch develop` → `git pull --ff-only` → `git merge --ff-only main` (or merge main)
   → `git push origin develop`. Continue with step 7 above.

## hotfix (`/deploy hotfix <ID>`)
For a done task whose branch is `hotfix/*` (urgent production fix, branched from `main`):
1. `task.mjs check <ID>` must pass. Propose a patch version (`vX.Y.Z+1`) and confirm with the user.
2. Add a CHANGELOG section `## [x.y.z] - date` with the fix (on the hotfix branch), commit `chore(release): vX.Y.Z`.
3. Local mode: confirm, then `git switch main` → `git merge --no-ff <branch>` → tag → `git push origin main --follow-tags`.
   PR mode: push branch, `gh pr create --base main`, stop until merged; then pull main, tag, push the tag.
4. Always bring the fix back: `git switch develop` → `git merge main` → `git push origin develop`.
5. Smoke test production (section D), then `task.mjs status <ID> shipped "vX.Y.Z hotfix"` and `archive`.

## Rollback (if smoke test fails)
Do not improvise. Follow "Rollback" in `docs/guide/03-deploy.md`, then create a bug task with `/task-new`.

## Rules
- Every push/merge/tag needs the user's explicit yes in this session. Never force-push.
- Never read or print secret values; only check that keys exist by name.
