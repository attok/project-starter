# Vibe Coding Starter

Framework starter untuk membangun aplikasi dengan **vibe coding** bersama Claude Code.
Setiap pekerjaan lewat alur task yang sama: **direncanakan → disetujui → dikerjakan → diuji → direview → diterima → di-deploy**.
Setiap langkah tercatat dan terdokumentasi.

```
ide → /task-new → /task-detail → /task-plan → /task-implement → /task-test → /task-accept → /deploy staging → /deploy production
```

## Fitur utama
- **Task management**: setiap task punya satu file berisi request, detail, plan, log implementasi, hasil test, acceptance, dan ship. Board, log progres, dan roadmap diperbarui otomatis.
- **Progress per tahapan**: goal utama → fase (MVP, Beta, …) → fitur → task. Persentase progress project, fase, dan fitur dihitung otomatis dari status task, lengkap dengan timeline & riwayat (`/progress`, `tasks/ROADMAP.md`).
- **Gate yang jelas**: tidak ada coding sebelum plan disetujui. Tidak ada `done` sebelum Definition of Done lulus. Tidak ada deploy sebelum `done`.
- **Dokumentasi built-in**: dokumen fitur & proses bisnis (diagram mermaid), dokumen test case, laporan test, CHANGELOG.
- **Pilih stack saat init**: Next.js fullstack, React (Vite) + Express, atau Laravel. Database: none / PostgreSQL / Supabase / MySQL / MariaDB.
- **Deploy**: Docker + VPS (GitHub Actions + GHCR), VPS Ubuntu via SSH tanpa Docker (GitHub Actions + PM2/php-fpm), atau PaaS (Vercel / Railway / Render), dengan environment staging & production.
- **Siap tim**: assignee per task, mode merge lewat Pull Request + review, aturan branch/commit/PR di [CONTRIBUTING.md](CONTRIBUTING.md).
- **Git wajib**: branch per task, hook menolak commit ke `main`, file `.env`/secret, dan format commit yang salah. Setiap perubahan status task otomatis di-commit.
- **Secret aman**: semua credential hanya di `.env`. Agent diblokir membaca `.env`, hook dan CI (gitleaks) memindai secret.
- **Agent memberi saran**: bug/risiko/ide di luar scope dicatat sebagai temuan (`tasks/FINDINGS.md`), kamu pilih lewat `/findings` mana yang jadi task.
- **Hemat token**: aturan agent ringkas, bookkeeping dikerjakan script (`tools/task.mjs`), satu task per sesi.

## Mulai
1. Copy folder ini sebagai project baru, lalu buka di Claude Code.
2. Setujui install **plugin** dan (setelah init) **MCP server** yang ditawarkan. Daftarnya ada di bawah.
3. Ketik `/init-project` (atau `npm run init` di terminal). Pilih stack, database, deploy, lalu isi brief produk.
4. Isi nilai asli di file `.env` yang dibuat init.
5. Mulai fitur pertama: `/status` lalu ikuti sarannya.

Detail: [docs/guide/01-quick-start.md](docs/guide/01-quick-start.md)

## Prosedur kerja
| # | Perintah | Yang dilakukan agent | Yang kamu lakukan |
|---|---|---|---|
| 1 | `/task-new "..."` | Buat file task (draft), tanpa kode | Cek ringkasan |
| 2 | `/task-detail T-001` | Tanya maks 3 hal, tulis aturan bisnis & acceptance criteria, dokumen fitur | Jawab, cek AC |
| 3 | `/task-plan T-001` | Tulis rencana implementasi + rencana test | Review / minta revisi |
| 4 | `/task-implement T-001` | **= kamu setuju plan.** Coding (TDD) + update doc & CHANGELOG + commit | Tunggu |
| 5 | `/task-test T-001` | Lint, test, build, e2e, **code review**, tulis dokumen & laporan test | Baca laporan |
| 6 | `/task-accept T-001` | Susun checklist acceptance, pre-check UI via browser | Cek manual di aplikasi |
| 7 | `/deploy staging` | Checklist rilis, merge ke `develop`, deploy staging | Smoke test staging |
| 8 | `/deploy production` | Versi + CHANGELOG, merge ke `main`, tag, deploy production | Konfirmasi & smoke test |

`/status` kapan saja untuk melihat board dan langkah berikutnya. Ketik `/clear` setelah satu task selesai.
Lengkap: [docs/guide/02-workflow.md](docs/guide/02-workflow.md)

## Plugin & MCP
**Plugin** (otomatis ditawarkan dari `.claude/settings.json`):
| Plugin | Fungsi |
|---|---|
| `superpowers` | Teknik kerja: brainstorming, plan kecil-kecil, TDD, debugging sistematis, verifikasi |
| `andrej-karpathy-skills` | Pedoman anti-kesalahan LLM: pikir dulu, sederhana, perubahan seperlunya |
| `frontend-design` | Arah desain UI yang jelas, bukan template generik |
| `modern-web-guidance` | Best practice web modern (HTML/CSS/JS, performa, aksesibilitas) |
| `code-review` | Review otomatis perubahan kode di setiap task |

**MCP server** (dibuat init di `.mcp.json` sesuai stack):
| MCP | Stack | Fungsi |
|---|---|---|
| `context7` | semua | Dokumentasi library terbaru, agent tidak menebak API |
| `playwright` | semua | Agent bisa membuka browser untuk cek UI & skenario AC |
| `next-devtools` | Next.js | Error build/runtime, route, docs Next.js |
| `laravel-boost` | Laravel | Artisan, skema DB, log, docs Laravel sesuai versi |
| `supabase` | DB Supabase | Skema, log, docs Supabase (default read-only) |

Plugin & MCP adalah **teknik di dalam alur**: alur, gate, dan lokasi file tetap mengikuti framework ini ([CLAUDE.md](CLAUDE.md) bagian 9–10).

## Skill (slash command)
| Skill | Fungsi |
|---|---|
| `/init-project` | Setup project sekali: stack, DB, deploy, brief produk, roadmap & task awal |
| `/task-new` | Buat task baru (feature / bug / chore) |
| `/task-detail` | Requirement, aturan bisnis, acceptance criteria, proses bisnis |
| `/task-plan` | Rencana implementasi + rencana test |
| `/task-implement` | Implementasi plan yang disetujui |
| `/task-test` | Test lengkap + code review + dokumen & laporan test |
| `/task-accept` | Acceptance test bersama user |
| `/deploy` | Deploy ke staging / production |
| `/progress` | Goal utama, tahapan & fitur, sambungkan task ke fase, progress %, timeline & riwayat |
| `/status` | Ringkasan project & saran langkah berikutnya |
| `/findings` | Tinjau temuan agent (bug, security, tech debt, ide): jadikan task atau tutup |

## Struktur
```
CLAUDE.md            aturan agent          project.config.json  stack & perintah (dibuat init)
.claude/             skill, settings       .mcp.json            MCP server (dibuat init)
src/                 kode aplikasi
docs/guide/          panduan user          docs/features/       dokumen fitur & proses bisnis
docs/product/        visi & proses bisnis  docs/tech/           arsitektur & keputusan teknis
tasks/               task, BOARD, ROADMAP (progress), roadmap.json, LOG, FINDINGS
tests/               test case, laporan, checklist, e2e (Playwright)
tools/               init.mjs (wizard), task.mjs (task CLI)
.githooks/           pre-commit, commit-msg (aktif via npm run git:setup)
```

## Perintah terminal (tanpa agent, gratis)
```
node tools/task.mjs list              daftar task aktif
node tools/task.mjs show T-001        status & bagian task yang sudah terisi
node tools/task.mjs check T-001       cek Definition of Done
node tools/task.mjs progress          progress project per fase & fitur
node tools/task.mjs findings          temuan terbuka dari agent
node tools/task.mjs help              semua perintah
```

## Git (wajib)
| Branch | Fungsi |
|---|---|
| `main` | production, hanya menerima merge dari `develop` saat `/deploy production` |
| `develop` | staging + tempat task dibuat/direncanakan |
| `feat/T-xxx-...`, `fix/...`, `chore/...` | satu branch per task, tempat semua kode ditulis |

- Format commit: `feat(T-001): add login form` (dipaksa hook `commit-msg`).
- Hook `pre-commit` menolak commit langsung ke `main`, file `.env`, dan pola secret.
- Anggota tim yang baru clone: jalankan `npm run git:setup` sekali untuk mengaktifkan hooks.
- Aturan lengkap membuat branch & fitur, commit, pull/PR & merge, review, hotfix: **[CONTRIBUTING.md](CONTRIBUTING.md)**
- Ringkasan alur git: [docs/guide/02-workflow.md](docs/guide/02-workflow.md#git-wajib)

## Aturan penting
- Credential/secret **hanya di `.env`**, tidak pernah di-commit: [docs/guide/04-env-secrets.md](docs/guide/04-env-secrets.md)
- Tidak ada coding sebelum plan disetujui. Satu task per sesi chat.
- Deploy staging & production: [docs/guide/03-deploy.md](docs/guide/03-deploy.md)
- Tips efektif & hemat token: [docs/guide/05-tips-hemat-token.md](docs/guide/05-tips-hemat-token.md)

## Prasyarat
Node.js ≥ 22, npm, **Git (wajib, dengan `user.name` & `user.email`)**, Claude Code. Laravel: PHP ≥ 8.3 + Composer. Docker + VPS: server dengan Docker. VPS SSH: server Ubuntu. Supabase: akun Supabase.
