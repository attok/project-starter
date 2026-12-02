# 01 — Quick Start

## Prasyarat
| Untuk | Perlu |
|---|---|
| Semua stack | Node.js ≥ 22, npm, **Git (wajib, dengan identitas: `git config --global user.name` & `user.email`)**, Claude Code |
| Disarankan | Repo kosong di GitHub/GitLab untuk project ini (remote `origin`) |
| Laravel | PHP ≥ 8.3, Composer |
| Django | uv: Windows `powershell -c "irm https://astral.sh/uv/install.ps1 | iex"`, macOS/Linux `curl -LsSf https://astral.sh/uv/install.sh | sh` |
| Deploy Docker + VPS | Docker (lokal opsional), akun GitHub, server VPS dengan Docker |
| Deploy VPS SSH | akun GitHub, server Ubuntu (Node/PM2 atau PHP-FPM, Nginx) |
| Database Supabase | akun Supabase, 1 project per environment |
| Deploy PaaS | Akun Vercel / Railway / Render |

## Langkah
1. **Copy starter** ke folder project baru. Cara terbaik: "Use this template" di GitHub (repo baru, history bersih).
   Kalau clone langsung, ganti remote ke repo project-mu: `git remote set-url origin <url>`.
2. **Buka di Claude Code** di folder itu. Saat diminta *trust folder*, setujui.
   Claude Code akan menawarkan install 5 plugin dari `.claude/settings.json`. Pilih install semua:
   | Plugin | Fungsi |
   |---|---|
   | `superpowers` | Teknik kerja: brainstorming, plan kecil-kecil, TDD, debugging sistematis, verifikasi |
   | `andrej-karpathy-skills` | Pedoman anti-kesalahan LLM: pikir dulu, sederhana, perubahan seperlunya, berorientasi tujuan |
   | `frontend-design` | Desain UI yang jelas arahnya, bukan tampilan template generik |
   | `modern-web-guidance` | Best practice web modern dari tim Chrome (HTML/CSS/JS, performa, aksesibilitas) |
   | `code-review` | Review otomatis perubahan kode setiap task (bug, security, secret) |

   Kalau tawaran tidak muncul, install manual:
   ```
   /plugin marketplace add obra/superpowers-marketplace
   /plugin install superpowers@superpowers-marketplace
   /plugin marketplace add forrestchang/andrej-karpathy-skills
   /plugin install andrej-karpathy-skills@karpathy-skills
   /plugin install frontend-design@claude-plugins-official
   /plugin install modern-web-guidance@claude-plugins-official
   /plugin install code-review@claude-plugins-official
   /reload-plugins
   ```
3. **Init project**: ketik `/init-project`. Jawab 4 pertanyaan (stack, database, deploy, nama),
   URL remote git (boleh "nanti"), lalu brief produk (untuk apa, siapa user, fitur inti).
   Tiga pilihan tambahan:
   - **Hapus history git starter & buat repo baru** (`--fresh-git`): disarankan bila folder hasil clone starter.
     Folder `.git` lama dihapus permanen, lalu `git init` ulang untuk project-mu.
   - **Tambah AI SDK** (`--ai`): hanya bila app butuh fitur AI. Laravel memakai `laravel/ai`, stack Node memakai Vercel AI SDK.
     Isi key provider yang dipakai di `.env` (lihat [04-env-secrets.md](04-env-secrets.md)).
   - **Hapus file khusus starter** (`--cleanup`): wizard init, skill `/init-project`, dan catatan pengembangan starter di README.
   Alternatif tanpa agent: `npm run init` di terminal.
   Init juga membuat `.mcp.json` berisi MCP server untuk stack yang dipilih:
   | MCP | Stack | Fungsi |
   |---|---|---|
   | context7 | semua | dokumentasi library terbaru, agent tidak menebak API |
   | playwright | semua | agent bisa membuka browser untuk cek UI & skenario AC |
   | next-devtools | Next.js | error build/runtime, route, docs Next.js |
   | nuxt | Nuxt | dokumentasi resmi Nuxt |
   | svelte | SvelteKit | dokumentasi Svelte/SvelteKit + autofixer |
   | laravel-boost | Laravel | artisan, skema DB, log, docs Laravel sesuai versi |
   | supabase | DB Supabase | skema, log, docs Supabase (read-only, login OAuth saat pertama dipakai) |

   Saat Claude Code dibuka ulang, setujui server MCP project yang ditawarkan (cek dengan `/mcp`).
4. **Isi secret** di file `.env` yang dibuat init (lihat [04-env-secrets.md](04-env-secrets.md)).
5. **Jalankan aplikasi**: lihat tabel Apps di `docs/tech/architecture.md`, contoh `cd src` lalu `npm run dev`.
6. **E2E sekali saja**: `npx playwright install chromium`.
7. **Mulai kerja**: `/status` → ikuti saran, atau `/task-detail T-001` untuk fitur pertama dari roadmap. Cek progress kapan saja dengan `/progress`.

## Hasil init
- `src/`: kode aplikasi sesuai stack, plus contoh health check & test-nya
- `project.config.json`: stack + perintah dev/lint/test/build (dibaca semua skill)
- `.github/workflows/`: CI (lint, test, build, scan secret) + deploy staging/production (Docker+VPS atau VPS SSH);
  untuk VPS SSH juga `deploy/deploy.sh`, `deploy/ecosystem.config.cjs`, `deploy/nginx.conf.example`
- `docs/product/overview.md`, goal + tahapan + fitur (`tasks/roadmap.json` → `tasks/ROADMAP.md`), task draft untuk fitur fase pertama
- Git repo dengan branch `main` dan `develop` (kamu bekerja dari `develop`), git hooks aktif,
  dan kedua branch sudah di-push bila remote diisi

## Anggota tim yang clone project
Ikuti [CONTRIBUTING.md §1](../../CONTRIBUTING.md#1-onboarding-anggota-baru). Intinya:
Hooks git tidak ikut ter-clone otomatis. Setelah clone, jalankan sekali:
```
npm run git:setup
```

Lanjut: [02-workflow.md](02-workflow.md)
