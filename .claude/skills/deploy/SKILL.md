---
name: deploy
description: Ship done tasks to staging (merge to develop) or production (release to main with a version tag), following the release checklist. Only when the user explicitly runs /deploy.
argument-hint: "staging | production"
disable-model-invocation: true
---

# /deploy — staging or production

Input: `$ARGUMENTS` = `staging` or `production`. Anything else → ask which.
Read `project.config.json` (`deploy`, `environments`) and `docs/guide/03-deploy.md` section for the deploy target only.

## staging
1. `node tools/task.mjs list done` → the tasks to ship. None → stop.
2. For each: `node tools/task.mjs check <ID>` must pass. Failing → list why and stop.
3. Walk `tests/checklists/release.md` section A; ask the user once to confirm the env/secret items.
4. Confirm with the user: "Merge <IDs> ke develop dan push (deploy staging)?" — wait for yes.
5. `git remote get-url origin` must work. No remote → stop, tell the user to create one (`docs/guide/03-deploy.md`).
   For each task branch: `git switch develop` → `git merge --no-ff <branch>` → resolve trivial conflicts only
   (non-trivial → stop and ask). `tasks/LOG.md` merges by union, `tasks/BOARD.md` keeps ours, so after merging run
   `node tools/task.mjs board` and commit if changed (`chore: regenerate board`). Then `git push origin develop`.
   - Docker+VPS: the `deploy-staging` GitHub Action deploys on push. PaaS: the platform deploys `develop`.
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
   - Docker+VPS: `deploy-production` Action runs on the tag. PaaS: platform deploys `main`.
7. Section D: give the smoke test steps with the production URL. After confirmation, for each task:
   §7 Ship `- production: <date> vX.Y.Z`, `node tools/task.mjs status <ID> shipped "vX.Y.Z"`, `node tools/task.mjs archive <ID>`.

## Rollback (if smoke test fails)
Do not improvise. Follow "Rollback" in `docs/guide/03-deploy.md`, then create a bug task with `/task-new`.

## Rules
- Every push/merge/tag needs the user's explicit yes in this session. Never force-push.
- Never read or print secret values; only check that keys exist by name.
