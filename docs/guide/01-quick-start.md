# 01 — Quick Start

## Prasyarat
| Untuk | Perlu |
|---|---|
| Semua stack | Node.js ≥ 22, npm, Git, Claude Code |
| Laravel | PHP ≥ 8.3, Composer |
| Deploy Docker + VPS | Docker (lokal opsional), akun GitHub, server VPS dengan Docker |
| Deploy PaaS | Akun Vercel / Railway / Render |

## Langkah
1. **Copy starter** ke folder project baru (atau "Use this template" di GitHub).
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
   lalu brief produk (untuk apa, siapa user, fitur inti).
   Alternatif tanpa agent: `npm run init` di terminal.
   Init juga membuat `.mcp.json` berisi MCP server untuk stack yang dipilih:
   | MCP | Stack | Fungsi |
   |---|---|---|
   | context7 | semua | dokumentasi library terbaru, agent tidak menebak API |
   | playwright | semua | agent bisa membuka browser untuk cek UI & skenario AC |
   | next-devtools | Next.js | error build/runtime, route, docs Next.js |
   | laravel-boost | Laravel | artisan, skema DB, log, docs Laravel sesuai versi |

   Saat Claude Code dibuka ulang, setujui server MCP project yang ditawarkan (cek dengan `/mcp`).
4. **Isi secret** di file `.env` yang dibuat init (lihat [04-env-secrets.md](04-env-secrets.md)).
5. **Jalankan aplikasi**: lihat tabel Apps di `docs/tech/architecture.md`, contoh `cd src` lalu `npm run dev`.
6. **E2E sekali saja**: `npx playwright install chromium`.
7. **Mulai kerja**: `/status` → ikuti saran, atau `/task-detail T-001` untuk fitur pertama dari roadmap.

## Hasil init
- `src/`: kode aplikasi sesuai stack, plus contoh health check & test-nya
- `project.config.json`: stack + perintah dev/lint/test/build (dibaca semua skill)
- `.github/workflows/`: CI (lint, test, build, scan secret) + deploy (jika Docker+VPS)
- `docs/product/overview.md`, `tasks/ROADMAP.md`, task draft untuk setiap fitur inti
- Git repo dengan branch `main` dan `develop` (kamu bekerja dari `develop`)

Lanjut: [02-workflow.md](02-workflow.md)
