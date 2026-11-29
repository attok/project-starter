# 03 — Deploy: Staging & Production

## Konsep
| Branch | Environment | Kapan ter-deploy |
|---|---|---|
| `feat/*`, `fix/*` | lokal + CI | setiap push (CI saja: lint, test, build, scan secret) |
| `develop` | **staging** | setiap push/merge ke `develop` |
| `main` + tag `vX.Y.Z` | **production** | setiap tag versi baru |

Semua deploy dijalankan lewat `/deploy staging` dan `/deploy production`. Agent selalu minta konfirmasi sebelum merge, tag, atau push.
Checklist: [tests/checklists/release.md](../../tests/checklists/release.md).

| Opsi (`project.config.json` → `deploy`) | Cocok untuk | Bagian |
|---|---|---|
| `docker-vps` | Server sendiri, environment identik, rollback per image | A |
| `vps-ssh` | VPS Ubuntu biasa tanpa Docker, paling sederhana & hemat resource | C |
| `paas` | Tanpa urus server | B |

Database `supabase` adalah layanan managed. Tidak ada container DB di server; buat 2 project Supabase (staging & production)
dan isi connection string + API key masing-masing di env environment tersebut.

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
| Nuxt | **Vercel** / Netlify / Cloudflare (preset otomatis), Root Directory `src` |
| SvelteKit | **Vercel** / Netlify / Cloudflare (`adapter-auto`), Root Directory `src` |
| React + Express | **Vercel** untuk `src/web`, **Railway/Render** untuk `src/api` |
| Laravel | **Railway** / **Render** / Laravel Cloud, Root Directory `src` |
| Django | **Railway** / **Render**, Root Directory `src`, start: `.venv/bin/gunicorn config.wsgi --bind 0.0.0.0:$PORT` (atau via `uv run`), release: `python manage.py migrate` |
| React + NestJS | **Vercel** untuk `src/web`, **Railway/Render** untuk `src/api` (start `node dist/main.js`) |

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

## C. VPS Ubuntu via SSH (GitHub Actions, tanpa Docker)

### Cara kerja
1. Push ke `develop` → `deploy-staging.yml`: CI → SSH ke server staging →
   `git fetch` → `git checkout -f <commit>` → `bash deploy/deploy.sh staging`.
2. Push tag `v*` → `deploy-production.yml`: hal yang sama ke server production.
3. `deploy/deploy.sh` (ada di repo, bisa diubah): install dependency, migrasi DB, build, restart proses, health check.
   | Stack | Proses |
   |---|---|
   | Next.js | PM2 (`deploy/ecosystem.config.cjs`) `next start` di port 3000, Nginx reverse proxy |
   | Nuxt | PM2 menjalankan `.output/server/index.mjs` (port 3000, `.env` dimuat Node), Nginx reverse proxy |
   | SvelteKit | PM2 menjalankan `build/index.js` (adapter-node, port 3000, `.env` dimuat Node), Nginx reverse proxy |
   | React + Express | PM2 untuk API port 4000; Nginx menyajikan `src/web/dist` + proxy `/api` |
   | Laravel | php-fpm + Nginx (`src/public`), `migrate --force`, `optimize`, reload php-fpm |
   | Django | `uv sync`, `migrate`, `collectstatic`, PM2 menjalankan Gunicorn di port 8000, Nginx reverse proxy (static via WhiteNoise) |
   | React + NestJS | sama seperti React + Express: PM2 untuk API (`dist/main.js`, port 4000), Nginx menyajikan `src/web/dist` |

### Setup sekali per server (Ubuntu 22.04/24.04)
1. Update & tools dasar: `sudo apt update && sudo apt install -y git nginx curl`
2. Runtime:
   - Node stack: Node 22 LTS (mis. via NodeSource), lalu `sudo npm i -g pm2` dan `pm2 startup` (ikuti perintah yang dicetak).
   - Laravel: `php8.4-fpm php8.4-{cli,mbstring,xml,curl,zip,pgsql,mysql,bcmath,intl}`, Composer, Node 22 (build asset).
   - Django: uv (`curl -LsSf https://astral.sh/uv/install.sh | sh`) + Node 22 & PM2 (supervisor Gunicorn).
     MySQL/MariaDB: `sudo apt install -y pkg-config default-libmysqlclient-dev build-essential`.
     Di `.env` server: `DEBUG=False`, `ALLOWED_HOSTS=<domain>,127.0.0.1`, `CSRF_TRUSTED_ORIGINS=https://<domain>`, `DJANGO_SECRET_KEY` acak.
3. User deploy (bukan root): `sudo adduser deploy`, tambah public key deploy ke `~deploy/.ssh/authorized_keys`.
   Laravel: izinkan reload php-fpm tanpa password, dengan `sudo visudo -f /etc/sudoers.d/deploy` berisi
   `deploy ALL=NOPASSWD: /bin/systemctl reload php8.4-fpm`.
4. Akses repo dari server: buat SSH key di server (`ssh-keygen -t ed25519`) dan daftarkan sebagai **Deploy key (read-only)**
   di GitHub repo → Settings → Deploy keys. Lalu clone:
   `sudo mkdir -p /var/www/<app> && sudo chown deploy /var/www/<app> && git clone git@github.com:<owner>/<repo>.git /var/www/<app>`
5. Buat file `.env` app di server (`src/.env` atau `src/api/.env` + `src/web/.env`) dari `.env.example`, isi nilai environment itu.
   Laravel: `php artisan key:generate` sekali. Pastikan `storage/` & `bootstrap/cache` writable oleh `www-data`.
6. Nginx: salin `deploy/nginx.conf.example` → `/etc/nginx/sites-available/<app>`, sesuaikan `server_name` & path,
   `ln -s` ke `sites-enabled`, `sudo nginx -t && sudo systemctl reload nginx`, lalu HTTPS: `sudo certbot --nginx -d <domain>`.
7. Deploy pertama manual: `cd /var/www/<app> && git checkout develop && bash deploy/deploy.sh staging`.

### Setup sekali di GitHub
Environments **staging** dan **production**, masing-masing secrets:
| Secret | Isi |
|---|---|
| `SSH_HOST` | IP/host server |
| `SSH_USER` | `deploy` |
| `SSH_KEY` | private key yang public key-nya ada di `authorized_keys` server |
| `SSH_PORT` | opsional, default 22 |
| `DEPLOY_PATH` | mis. `/var/www/<app>` |

### Rollback
```
cd /var/www/<app>
git fetch --all --tags && git checkout -f v0.1.0 && bash deploy/deploy.sh production
```
Migrasi database tidak otomatis mundur: pulihkan dari backup bila rilis mengubah skema.

---

## Smoke test
Setelah setiap deploy:
```
E2E_BASE_URL=https://staging.example.com npm run e2e
```
Lalu cek manual bagian B di `tests/checklists/release.md`.
