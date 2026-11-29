# 03 — Deploy: Staging & Production

## Konsep
| Branch | Environment | Kapan ter-deploy |
|---|---|---|
| `feat/*`, `fix/*` | lokal + CI | setiap push (CI saja: lint, test, build, scan secret) |
| `develop` | **staging** | setiap push/merge ke `develop` |
| `main` + tag `vX.Y.Z` | **production** | setiap tag versi baru |

Semua deploy dijalankan lewat `/deploy staging` dan `/deploy production`. Agent selalu minta konfirmasi sebelum merge, tag, atau push.
Checklist: [tests/checklists/release.md](../../tests/checklists/release.md).

---

## A. Docker + VPS (GitHub Actions)

### Cara kerja
1. Push ke `develop` → workflow `deploy-staging.yml`: CI → build image → push ke GHCR (`ghcr.io/<owner>/<app>-<service>:<sha>`)
   → copy `docker-compose.yml` ke server → `docker compose pull && up -d`.
2. Push tag `v*` → `deploy-production.yml` melakukan hal sama dengan tag versi, ke server production.

### Setup sekali per server (staging & production)
1. Siapkan VPS (Ubuntu) dan install Docker + plugin compose.
2. Buat user deploy dan SSH key khusus deploy:
   `ssh-keygen -t ed25519 -f deploy_key`. Taruh isi `deploy_key.pub` di `~/.ssh/authorized_keys` user tersebut.
3. Buat folder aplikasi, mis. `/opt/my-app`, lalu buat file `.env` di sana dari `.env.example` root
   **ditambah** variabel aplikasi dari `src/**/.env.example`. Isi dengan nilai asli environment itu.
   (Di server, satu file `.env` dipakai semua service lewat `env_file`.)
4. Login registry sekali: `docker login ghcr.io -u <github-user>` (password = GitHub PAT dengan scope `read:packages`).
5. Arahkan domain ke server dan pasang reverse proxy + HTTPS (mis. Caddy atau Nginx Proxy Manager) ke `WEB_PORT`.

### Setup sekali di GitHub
Repo → Settings → Environments → buat **staging** dan **production**. Di masing-masing isi **secrets**:
| Secret | Isi |
|---|---|
| `SSH_HOST` | IP/host server |
| `SSH_USER` | user deploy |
| `SSH_KEY` | isi private key `deploy_key` |
| `DEPLOY_PATH` | mis. `/opt/my-app` |

Tips: di environment **production** aktifkan *Required reviewers* agar deploy production butuh klik approve.

### Rollback
Di server production:
```
cd /opt/my-app
export IMAGE_PREFIX=ghcr.io/<owner> IMAGE_TAG=v0.1.0   # versi sebelumnya
docker compose pull && docker compose up -d
```
Atau jalankan ulang workflow `Deploy production` dari tag versi sebelumnya (Actions → Run workflow).
Jika ada migrasi database, pulihkan dari backup yang dibuat sebelum rilis.

---

## B. PaaS (Vercel / Railway / Render)

| Stack | Rekomendasi |
|---|---|
| Next.js | **Vercel**: Root Directory `src` |
| React + Express | **Vercel** untuk `src/web`, **Railway/Render** untuk `src/api` |
| Laravel | **Railway** / **Render** / Laravel Cloud, Root Directory `src` |

### Setup sekali
1. Hubungkan repo GitHub ke platform, set **Root Directory** sesuai tabel.
2. Buat 2 environment/service:
   - **staging**: branch `develop`
   - **production**: branch `main`
   (Vercel: Production Branch = `main`, dan `develop` sebagai Preview dengan domain staging tetap.)
3. Isi **Environment Variables** di dashboard platform untuk masing-masing environment, sesuai `.env.example`.
   Jangan pernah upload file `.env`.
4. Database: pakai add-on platform (Railway Postgres/MySQL, Render Postgres, Neon, dll) dan salin URL-nya ke env var.
5. Tulis URL staging & production di `project.config.json` → `environments.*.url`.

### Rollback
Gunakan fitur *Instant Rollback / Redeploy previous* di dashboard platform, lalu buat task bug.

---

## Smoke test
Setelah setiap deploy:
```
E2E_BASE_URL=https://staging.example.com npm run e2e
```
Lalu cek manual bagian B di `tests/checklists/release.md`.
