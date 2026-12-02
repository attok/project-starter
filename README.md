# Vibe Coding Starter

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Framework starter untuk membangun aplikasi dengan **vibe coding** bersama Claude Code, terstruktur, terdokumentasi, dan siap tim.
Setiap pekerjaan lewat alur yang sama: **direncanakan → disetujui → dikerjakan → diuji → direview → diterima → di-deploy**.
Setiap langkah tercatat di file task, board, roadmap, dan history git.

```mermaid
flowchart LR
  G([Goal & tahapan<br/>/progress]) --> N[/task-new/] --> D[/task-detail/] --> P[/task-plan/]
  P -->|kamu setuju| I[/task-implement/] --> T[/task-test/] --> A[/task-accept/]
  A --> S[/deploy staging/] --> R[/deploy production/]
  I -. temuan di luar scope .-> F[/findings/]
```

**Daftar isi:** [Fitur](#fitur-utama) · [Prasyarat](#prasyarat) · [Mulai](#mulai-cepat) · [Alur kerja](#alur-kerja-per-task) ·
[Progress](#progress-per-tahapan) · [Temuan](#temuan-dari-agent) · [Skill](#skill-slash-command) · [Pilihan stack](#pilihan-stack-database--deploy) ·
[Plugin & MCP](#plugin--mcp) · [Git & tim](#git--tim) · [Secret](#secret--credential) · [Struktur](#struktur-folder) ·
[Terminal](#perintah-terminal) · [Troubleshooting](#troubleshooting) · [Dokumentasi](#dokumentasi-lengkap) · [Lisensi](#lisensi)

---

## Fitur utama
| Area | Yang kamu dapat |
|---|---|
| **Task management** | Satu file per task berisi request, detail, plan, log implementasi, hasil test, acceptance, dan ship. Board & log diperbarui otomatis |
| **Gate yang jelas** | Tidak ada coding sebelum plan disetujui, tidak ada `done` sebelum Definition of Done lulus, tidak ada deploy sebelum `done` |
| **Progress per tahapan** | Goal utama → fase (MVP, Beta, …) → fitur → task, dengan persentase progress project/fase/fitur, timeline, dan riwayat |
| **Dokumentasi built-in** | Dokumen fitur & proses bisnis (mermaid), test case, laporan test, keputusan teknis, CHANGELOG |
| **Test & review** | Unit + e2e (Playwright) + code review otomatis di setiap task, checklist acceptance & rilis |
| **Pilih stack saat init** | Laravel · Django · Next.js · Nuxt · SvelteKit · React + NestJS · React + Express, dengan 5 pilihan database dan 3 pilihan deploy |
| **Deploy staging & production** | Docker + VPS, VPS Ubuntu via SSH, atau PaaS, otomatis lewat GitHub Actions |
| **Git wajib & siap tim** | Branch per task, hooks penjaga, assignee, mode PR + review, aturan lengkap di [CONTRIBUTING.md](CONTRIBUTING.md) |
| **Secret aman** | Credential hanya di `.env`. Agent diblokir membaca `.env`, hook & CI (gitleaks) memindai secret |
| **Fitur AI (opsional)** | `--ai` saat init memasang AI SDK resmi (Laravel AI SDK / Vercel AI SDK), dengan test yang tidak memanggil provider sungguhan |
| **Agent memberi saran** | Bug/risiko/ide di luar scope dicatat sebagai temuan, kamu yang memutuskan |
| **Hemat token** | Aturan agent ringkas, bookkeeping dikerjakan script, satu task per sesi |

## Prasyarat
| Untuk | Perlu |
|---|---|
| Semua | Node.js ≥ 22, npm, Claude Code, **Git (wajib)** dengan `git config --global user.name` & `user.email` |
| Disarankan | Repo kosong di GitHub untuk project ini |
| Laravel | PHP ≥ 8.3, Composer |
| Django | [uv](https://docs.astral.sh/uv/) (uv memasang Python sendiri) |
| Docker + VPS | Server dengan Docker |
| VPS SSH | Server Ubuntu + Nginx, plus runtime stack: Node & PM2 (stack Node), PHP-FPM (Laravel), atau uv & PM2 (Django) |
| Supabase | Akun Supabase, 1 project per environment |

## Mulai cepat
1. **Buat project** dari starter ini. Cara terbaik: tombol **Use this template** di GitHub (history bersih).
   Kalau clone langsung, ganti remote: `git remote set-url origin <url-project-mu>`.
2. **Buka folder di Claude Code**, setujui *trust folder* dan install **plugin** yang ditawarkan.
3. **Init**: ketik `/init-project` (atau `npm run init` di terminal). Agent menanyakan:
   stack, database, deploy, nama project, URL remote git, apakah **history git starter dihapus & repo baru dibuat** (`--fresh-git`),
   apakah **file khusus starter dihapus** (`--cleanup`), lalu **goal utama, fitur, dan tahapan**.
   Hasilnya: kode di `src/`, CI/CD, `.mcp.json`, branch `main` + `develop`, roadmap, dan task draft untuk fase pertama.
4. **Isi secret** di file `.env` yang dibuat init ([panduan](docs/guide/04-env-secrets.md)).
5. **Buka ulang Claude Code** dan setujui MCP server project (cek dengan `/mcp`). Sekali: `npx playwright install chromium`.
6. **Mulai kerja**: `/status` → ikuti sarannya, biasanya `/task-detail T-001`.

Detail: [docs/guide/01-quick-start.md](docs/guide/01-quick-start.md)

### Opsi init (terminal)
`/init-project` mengisi opsi ini lewat pertanyaan. Tanpa agent: `npm run init` (interaktif) atau langsung dengan flag:
```
node tools/init.mjs --yes --name my-app --stack laravel --db postgres --deploy vps-ssh --remote <url> --fresh-git --cleanup
```
| Flag | Fungsi |
|---|---|
| `--stack` · `--db` · `--deploy` | Pilihan stack, database, deploy ([lihat pilihan](#pilihan-stack-database--deploy)) |
| `--remote <url>` | Set `origin` lalu push `main` + `develop` |
| `--fresh-git` | Hapus `.git` milik starter (history & remote) dan buat repo baru. Disarankan bila folder hasil clone starter. **Permanen.** |
| `--ai` | Tambah AI SDK untuk fitur AI ([lihat di bawah](#fitur-ai-opsional---ai)) |
| `--cleanup` | Hapus file khusus starter setelah init: wizard `tools/init.mjs`, skill `/init-project`, script `npm run init`, dan bagian "Mengembangkan starter ini" di README |
| `--skip-install` | Tanpa install dependency (untuk uji cepat) |

## Alur kerja per task
| # | Perintah | Yang dilakukan agent | Yang kamu lakukan |
|---|---|---|---|
| 1 | `/task-new "..."` | Buat task draft (tanpa kode), pilih fase | Cek ringkasan |
| 2 | `/task-detail T-001` | Tanya maks 3 hal, tulis aturan bisnis & acceptance criteria (AC), dokumen fitur + proses bisnis | Jawab, cek AC |
| 3 | `/task-plan T-001` | Rencana implementasi + rencana test (setiap AC punya test case) | Review / minta revisi |
| 4 | `/task-implement T-001` | **= kamu setuju plan.** Branch task, coding (TDD), update dokumen & CHANGELOG, commit | Tunggu |
| 5 | `/task-test T-001` | Lint, test, build, e2e, **code review**, dokumen test case & laporan test | Baca laporan |
| 6 | `/task-accept T-001` | Checklist acceptance, pre-check UI lewat browser | Cek manual di aplikasi |
| 7 | `/deploy staging` | Checklist rilis, merge ke `develop` (atau buka PR), deploy staging | Smoke test staging |
| 8 | `/deploy production` | Versi + CHANGELOG, merge ke `main`, tag, deploy production | Konfirmasi & smoke test |

- **Contoh sesi lengkap** satu fitur ("Login kasir", dari `/task-new` sampai `v0.1.0` di production) dengan output asli:
  [docs/guide/06-contoh-sesi.md](docs/guide/06-contoh-sesi.md)
- Darurat di production: `node tools/task.mjs new "..." --hotfix` → `/deploy hotfix T-xxx`.
- Ketik `/clear` setelah satu task selesai. Semua konteks tersimpan di file task.
- Lengkap: [docs/guide/02-workflow.md](docs/guide/02-workflow.md)

## Progress per tahapan
`/progress` menanyakan **goal utama** sistem dan **fitur** yang akan dibuat, lalu mengusulkan tahapan, misalnya
PH-1 MVP → PH-2 Beta → PH-3 Launch, masing-masing dengan target tanggal. Setiap task disambungkan ke fase, lalu progress
dihitung otomatis dari status task (draft 0% … in-progress 40% … done 90% … shipped 100%), ditimbang ukuran task (S/M/L).
Fitur yang belum punya task dihitung sebagai satu task M bernilai 0%, jadi fase baru 100% bila **semua** fiturnya selesai.

```
$ node tools/task.mjs progress
Goal: Aplikasi kasir UMKM yang mencatat penjualan dan stok secara realtime
Project: ██░░░░░░░░░░░░░░░░░░ 11% · 1/1 shipped

PH-1 MVP — ██░░░░░░░░ 20% · berjalan · target 2026-12-31
  auth               ██████████ 100%  T-001:shipped
  sales              — belum ada task
  receipt            — belum ada task
```

`tasks/ROADMAP.md` diperbarui di setiap perubahan task. Isinya: goal, ringkasan fase, progress per fitur, fitur yang belum
punya task, timeline per task (dibuat, mulai, done, staging, shipped + versi), status fase, dan riwayat kejadian.

## Temuan dari agent
Saat bekerja, agent sering menemukan hal di luar task: bug lain, celah keamanan, tech debt, ide, atau dokumentasi yang kurang.
Agent **tidak memperbaikinya diam-diam**. Temuan dicatat di `tasks/FINDINGS.md` dan disebutkan di akhir langkah.
Temuan **high** langsung dilaporkan. Lewat `/findings` kamu memilih mana yang dijadikan task dan mana yang ditutup.

## Skill (slash command)
| Kelompok | Skill | Fungsi |
|---|---|---|
| Setup | `/init-project` | Sekali per project: stack, DB, deploy, goal, tahapan, task awal |
| Perencanaan | `/progress` | Goal, tahapan & fitur, sambungkan task ke fase, progress %, timeline & riwayat |
| | `/task-new` | Buat task (feature / bug / chore) |
| | `/task-detail` | Requirement, aturan bisnis, acceptance criteria, proses bisnis |
| | `/task-plan` | Rencana implementasi + rencana test |
| Eksekusi | `/task-implement` | Implementasi plan yang disetujui |
| | `/task-test` | Test lengkap + code review + dokumen & laporan test |
| | `/task-accept` | Acceptance test bersama user |
| Rilis | `/deploy` | `staging` · `production` · `hotfix <ID>` |
| Pantau | `/status` | Ringkasan project + 1 saran langkah berikutnya |
| | `/findings` | Tinjau temuan agent: jadikan task atau tutup |

## Pilihan stack, database & deploy
Dipilih sekali saat `/init-project`. Setiap stack mendapat health check + test, CI, ketiga opsi deploy, dan MCP yang sesuai.

### Stack
| Stack | Isi | Cocok untuk | Kemudahan bagi agent |
|---|---|---|---|
| `laravel` | Laravel (PHP), Pest/PHPUnit, Pint, Eloquent | Aplikasi bisnis/CRUD, admin, tim PHP | ★★★★★ konvensi paling kuat, fitur bawaan lengkap, Laravel Boost MCP |
| `django` | Django (Python), uv, pytest-django, Ruff, Gunicorn, admin bawaan | Back-office, data-heavy, dekat dengan data/AI | ★★★★★ API sangat stabil, fitur bawaan lengkap, admin otomatis |
| `nextjs` | Next.js fullstack (React, TS, Tailwind, Vitest) | Web app umum, SEO, ekosistem terbesar | ★★★★☆ contoh kode terbanyak; API sering berubah antar versi (dibantu next-devtools MCP) |
| `react-nestjs` | React (Vite) + NestJS API (TS, Vitest, oxlint) | Backend besar/tim besar, API terstruktur | ★★★★☆ pola module/controller/service seragam, kode agent konsisten |
| `nuxt` | Nuxt fullstack (Vue, TS, ESLint, Vitest) | Tim Vue, sering dipasangkan dengan Laravel | ★★★★☆ konvensi kuat; auto-import membuat kode kurang eksplisit (dibantu Nuxt MCP) |
| `sveltekit` | SvelteKit fullstack (Svelte 5, TS, ESLint, Vitest) | App ringan & cepat, kode paling ringkas | ★★★☆☆ Svelte 5 relatif baru (dibantu Svelte MCP + autofixer) |
| `react-express` | React (Vite) + Express API terpisah (TS, Vitest) | Frontend & API dipisah, API dipakai klien lain | ★★☆☆☆ paling bebas, jadi paling banyak keputusan dan rawan tidak konsisten |

**Rekomendasi:** pilih **Laravel** (PHP) atau **Django** (Python) untuk hasil paling konsisten dan paling sedikit putaran perbaikan.
Kalau harus JS/TS, pilih **Next.js**, atau **React + NestJS** bila backend-nya besar. Pilih Nuxt atau SvelteKit bila tim sudah terbiasa dengan Vue atau Svelte.

### Database
| Opsi | Keterangan |
|---|---|
| `none` | Tanpa database |
| `postgres` | PostgreSQL, container di Docker/server sendiri |
| `supabase` | PostgreSQL managed + Auth/Storage. Client `@supabase/supabase-js`, Supabase MCP read-only |
| `mysql` · `mariadb` | MySQL 8 / MariaDB 11 |

Stack Node memakai **Prisma 7**, Laravel memakai **Eloquent**, Django memakai **Django ORM** (`DATABASE_URL`).

### Deploy
| Opsi | Cara kerja | Cocok untuk |
|---|---|---|
| `docker-vps` | GitHub Actions build image → GHCR → SSH → `docker compose up` | Server sendiri, environment identik, rollback per image |
| `vps-ssh` | GitHub Actions SSH → `git checkout` → `deploy/deploy.sh` (PM2 / php-fpm + Nginx) | VPS Ubuntu biasa tanpa Docker, hemat resource |
| `paas` | Vercel / Netlify / Cloudflare / Railway / Render deploy dari branch | Tanpa urus server |

Semua opsi: `develop` → **staging**, tag `vX.Y.Z` di `main` → **production**. Panduan setup server, secret GitHub,
dan rollback: [docs/guide/03-deploy.md](docs/guide/03-deploy.md)

### Fitur AI (opsional, `--ai`)
Untuk app yang butuh chatbot, ringkasan, klasifikasi, atau RAG. Tidak dipasang default karena tidak semua app butuh AI.

| Stack | SDK | Lokasi |
|---|---|---|
| Laravel | [Laravel AI SDK](https://laravel.com/php/ai/sdk) (`laravel/ai`): agent, tool, structured output, embeddings, riwayat percakapan. Init juga publish `config/ai.php` + migrasi | `src/` |
| Next.js · Nuxt · SvelteKit | Vercel AI SDK (`ai`, `@ai-sdk/openai`, `@ai-sdk/anthropic`) | `src/` (server) |
| React + Express / NestJS | Vercel AI SDK | `src/api` saja, tidak pernah di web |
| Django | Belum ada SDK terpadu: hanya placeholder key, SDK provider dipilih per task | `src/` |

Aturan agent ([CLAUDE.md](CLAUDE.md) §11): fitur AI wajib lewat SDK (bukan HTTP langsung), hanya di server, key hanya di `.env`,
dan **test memakai fake/mock SDK** sehingga CI tidak memanggil provider dan tidak ada biaya.

## Plugin & MCP
**Plugin** (ditawarkan otomatis dari `.claude/settings.json`):
| Plugin | Fungsi |
|---|---|
| `superpowers` | Teknik kerja: brainstorming, plan kecil-kecil, TDD, debugging sistematis, verifikasi |
| `andrej-karpathy-skills` | Pedoman anti-kesalahan LLM: pikir dulu, sederhana, perubahan seperlunya |
| `frontend-design` | Arah desain UI yang jelas, bukan template generik |
| `modern-web-guidance` | Best practice web modern (HTML/CSS/JS, performa, aksesibilitas) |
| `code-review` | Review otomatis perubahan kode di setiap task |

**MCP server** (`.mcp.json`, dibuat init sesuai pilihan):
| MCP | Untuk | Fungsi |
|---|---|---|
| `context7` | semua | Dokumentasi library terbaru, agent tidak menebak API |
| `playwright` | semua | Agent membuka browser untuk cek UI & skenario AC |
| `next-devtools` | Next.js | Error build/runtime, route, docs Next.js |
| `nuxt` | Nuxt | Dokumentasi & panduan resmi Nuxt |
| `svelte` | SvelteKit | Dokumentasi Svelte/SvelteKit + autofixer kode Svelte |
| `laravel-boost` | Laravel | Artisan, skema DB, log, docs sesuai versi |
| `supabase` | DB Supabase | Skema, log, docs (default read-only) |

Django dan React + NestJS/Express mengandalkan `context7` untuk dokumentasi framework-nya.

Plugin & MCP adalah teknik **di dalam** alur. Gate dan lokasi file tetap mengikuti framework ([CLAUDE.md](CLAUDE.md) §9–10).

## Git & tim
| Branch | Fungsi |
|---|---|
| `main` | production, hanya menerima merge dari `develop` (rilis) atau `hotfix/*` |
| `develop` | staging, tempat task dibuat & direncanakan |
| `feat/T-xxx-…` · `fix/…` · `chore/…` · `hotfix/…` | satu branch per task, tempat semua kode ditulis |

| Ditegakkan oleh | Aturan |
|---|---|
| hook `pre-commit` | tolak commit langsung ke `main`, file `.env`, dan pola secret |
| hook `commit-msg` | format `feat(T-001): add login form`, subject ≤ 72 karakter, ID task wajib di branch task |
| `tools/task.mjs` | setiap perubahan status otomatis di-commit; `check` mewajibkan branch ada & tree bersih |
| `.gitattributes` | merge banyak task tanpa konflik di `LOG.md`, `FINDINGS.md`, `BOARD.md`, `ROADMAP.md` |

**Bekerja dalam tim:** set `git.mergeVia: "pr"` di `project.config.json` agar merge lewat Pull Request + review,
ambil task dengan `node tools/task.mjs assign T-xxx`, dan anggota baru menjalankan `npm run git:setup` sekali setelah clone.
Aturan lengkap (onboarding, peran, branch & fitur, commit, pull/PR & merge, review, hotfix, konflik):
**[CONTRIBUTING.md](CONTRIBUTING.md)**

## Secret & credential
- Semua credential **hanya di file `.env`**. File ini tidak di-commit, dan setiap key tercatat di `.env.example` dengan placeholder.
- Agent tidak bisa membaca `.env` (diblokir di `.claude/settings.json`).
- Variabel publik (`NEXT_PUBLIC_*`, `NUXT_PUBLIC_*`, `PUBLIC_*` di SvelteKit, `VITE_*`) terlihat di browser, jadi bukan tempat secret.
- Django: `DJANGO_SECRET_KEY` lokal dibuat acak otomatis saat init. Staging/production wajib memakai nilai acak sendiri.
- Staging & production memakai secret berbeda, disimpan di GitHub Environments / server / dashboard PaaS.
- Detail & daftar key: [docs/guide/04-env-secrets.md](docs/guide/04-env-secrets.md)

## Struktur folder
```
README.md                 dokumen ini
CLAUDE.md                 aturan agent (dibaca setiap sesi)
AGENTS.md                 penunjuk ke CLAUDE.md untuk agent lain (Cursor, Codex, …)
CONTRIBUTING.md           aturan kontribusi tim
CHANGELOG.md              riwayat perubahan per versi (setiap baris menyebut ID task)
LICENSE                   lisensi MIT
package.json              script root: init, task, board, e2e, git:setup (+ Playwright)
.env.example              variabel root untuk docker compose / deploy (placeholder, salin ke .env)
.gitattributes            line ending LF + aturan merge file bookkeeping task
project.config.json       stack, perintah dev/lint/test/build, deploy, mode merge (dibuat init)
.mcp.json                 MCP server sesuai stack (dibuat init)
.claude/                  skills (slash command) & settings (plugin, izin)
.githooks/                pre-commit, commit-msg
src/                      kode aplikasi (single app di src/, multi app di src/web + src/api)
docs/guide/               panduan user (quick start, workflow, deploy, secret, tips)
docs/product/             goal/visi & proses bisnis global
docs/features/            1 dokumen per fitur: proses bisnis, aturan, UI/API, data
docs/tech/                arsitektur & keputusan teknis
tasks/                    task T-xxx, BOARD, ROADMAP (progress), roadmap.json, LOG, FINDINGS, archive/
tests/                    test case, laporan test, checklist acceptance & rilis, e2e (Playwright)
tools/                    task.mjs (task CLI), init.mjs + stacks/ (wizard & template, dihapus setelah init)
deploy/                   deploy.sh, PM2, contoh nginx (khusus deploy vps-ssh, dibuat init)
.github/                  workflows CI/CD (dibuat init), template PR
```

## Perintah terminal
Gratis, tanpa agent: `node tools/task.mjs <perintah>` (atau `npm run task -- <perintah>`). Setiap perubahan otomatis di-commit.

| Kelompok | Perintah | Fungsi |
|---|---|---|
| Lihat | `list [status]` · `show T-001` | Daftar task aktif + assignee · status & bagian task yang sudah terisi |
| | `check T-001` | Cek Definition of Done (exit 1 bila belum lulus) |
| Task | `new "<judul>" --feature <slug> --phase PH-1` | Buat task (opsi: `--type`, `--priority`, `--size`, `--hotfix`) |
| | `status T-001 <status> "catatan"` | Ubah status (dengan gate: plan wajib ada, DoD wajib lulus) |
| | `assign T-001 ["nama"]` · `archive T-001` | Ambil task · pindahkan task shipped ke `tasks/archive/` |
| Roadmap | `goal "<goal>"` · `phase add "<nama>" --target YYYY-MM-DD --features "slug:Nama"` | Set goal · tambah fase |
| | `phase list` · `phase edit PH-1 ...` · `link T-001 PH-1` · `progress` | Progress fase · ubah fase · sambungkan task · laporan progress |
| Temuan | `findings` · `promote F-xxx` · `dismiss F-xxx "alasan"` | Temuan terbuka · jadikan task · tutup |
| Lain | `board` · `log "<catatan>"` · `help` | Regenerasi board · catatan bebas · semua perintah |

### Definition of Done
Task baru bisa `done` bila `check` lulus: detail/plan/log/hasil test terisi, checklist acceptance semua ✔, dokumen fitur &
test case ada, laporan test ada, CHANGELOG berisi ID task, dan branch task ada dengan semua perubahan sudah di-commit.

## Troubleshooting
| Gejala | Penyebab & solusi |
|---|---|
| Init berhenti: `Prasyarat belum terpasang` | Install yang disebut. Django butuh **uv**: Windows `powershell -c "irm https://astral.sh/uv/install.ps1 \| iex"`, macOS/Linux `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| Init berhenti: `Git wajib: set identitas dulu` | `git config --global user.name "Nama"` dan `git config --global user.email "email"` |
| Init berhenti: `Folder src/ tidak kosong` | Init hanya untuk project baru. Pakai salinan starter yang bersih |
| Commit ditolak hook | Baca pesannya: branch salah (`main`), format commit, file `.env`, atau pola secret. Perbaiki penyebabnya, jangan `--no-verify` |
| Hooks tidak jalan setelah clone | Jalankan `npm run git:setup` sekali per clone |
| Auto-commit task gagal di branch task | Sertakan ID task (`--from T-xxx` untuk temuan), atau kerjakan bookkeeping roadmap di `develop` |
| Plugin / MCP tidak muncul | Buka ulang Claude Code dan setujui yang ditawarkan, cek dengan `/mcp`. Install plugin manual: [01-quick-start](docs/guide/01-quick-start.md) |
| E2E gagal: browser tidak ditemukan | `npx playwright install chromium` (sekali) |
| SvelteKit: `$app/tsconfig not found` | `npx svelte-kit sync` di folder app (script `lint` sudah menjalankannya) |
| Status task tidak bisa ke `done` | Jalankan `node tools/task.mjs check T-xxx` dan lengkapi item yang ❌ |

## Dokumentasi lengkap
| Dokumen | Isi |
|---|---|
| [01 Quick start](docs/guide/01-quick-start.md) | Instalasi, plugin, MCP, hasil init |
| [02 Workflow](docs/guide/02-workflow.md) | Alur task → production, progress, temuan, git |
| [03 Deploy](docs/guide/03-deploy.md) | Docker + VPS, VPS SSH, PaaS, rollback, smoke test |
| [04 Env & secrets](docs/guide/04-env-secrets.md) | Aturan credential & daftar key |
| [05 Tips hemat token](docs/guide/05-tips-hemat-token.md) | Cara efektif berinteraksi dengan agent |
| [06 Contoh sesi](docs/guide/06-contoh-sesi.md) | Satu fitur end-to-end, dari ide sampai production, dengan output asli |
| [CONTRIBUTING](CONTRIBUTING.md) | Aturan tim: branch, commit, PR, review, hotfix |
| [CLAUDE.md](CLAUDE.md) | Aturan agent |

## Mengembangkan starter ini
- Template per stack ada di `tools/stacks/<stack>/` (`nextjs`, `nuxt`, `sveltekit`, `react-express`, `react-nestjs`, `django`, `laravel`):
  `base/` selalu disalin, `docker/` hanya untuk deploy `docker-vps`. Scaffold memakai CLI resmi tiap framework,
  kecuali Django yang sepenuhnya dari template (cukup uv, tanpa `django-admin`). Web React di `react-nestjs` memakai ulang template `react-express`.
  Folder ini dihapus dari project hasil init.
- Hooks git sengaja **tidak aktif** di repo starter ini, agar kamu bisa commit langsung ke `main` saat mengembangkannya.
  Hooks baru aktif di project hasil init.
- Uji perubahan dengan init di salinan folder, contoh:
  `node tools/init.mjs --yes --name demo --stack nextjs --db none --deploy paas --skip-install`
- Opsi init `--cleanup` menghapus bagian ini dari README project hasil init.

## Lisensi
[MIT](LICENSE): **bebas untuk semua orang**. Boleh dipakai, diubah, dibagikan, dan dijual, termasuk untuk proyek komersial
atau tertutup, tanpa biaya dan tanpa izin. Syaratnya hanya satu: sertakan teks lisensi dan nama pemilik hak cipta bila
menyebarkan ulang starter ini. Starter ini diberikan apa adanya, tanpa jaminan.

Project yang kamu bangun dari starter ini adalah milikmu. Kamu bebas memilih lisensi lain untuk project tersebut:
ganti isi `LICENSE`, cukup cantumkan atribusi MIT untuk bagian yang berasal dari starter.
