# 06 — Contoh Sesi End-to-End

Satu fitur dari ide sampai production, untuk project contoh **kasir UMKM** (stack Laravel, PostgreSQL, deploy VPS SSH).

- Blok `$ ...` adalah **output asli** `tools/task.mjs`, hasil menjalankan alur ini di salinan starter.
- Dialog agent adalah **contoh** yang diringkas. Isinya akan menyesuaikan project-mu.

| # | Langkah | Status task | Progress PH-1 |
|---|---|---|---|
| 0 | `/init-project` + goal & tahapan | — | 0% |
| 1 | `/task-new` | draft | 0% |
| 2 | `/task-detail` | detailed | 2% |
| 3 | `/task-plan` | planned | 4% |
| 4 | `/task-implement` | in-progress → testing | 12% |
| 5 | `/task-test` | review | 15% |
| 6 | `/task-accept` | done | 18% |
| 7 | `/deploy staging` | staging | 19% |
| 8 | `/deploy production` | shipped | 20% |

PH-1 punya 3 fitur. Hanya `auth` yang dikerjakan di contoh ini, jadi PH-1 baru 20% walau task-nya sudah shipped.
Dua fitur lain masih dihitung 0% sampai dibuatkan task dan selesai.

---

## 0. Setup project — `/init-project`

**Kamu:** `/init-project`

**Agent** menanyakan stack, database, deploy, nama, remote git, `--fresh-git`, dan `--cleanup`, lalu menjalankan:
```
node tools/init.mjs --yes --name kasir-umkm --stack laravel --db postgres --deploy vps-ssh --remote git@github.com:acme/kasir-umkm.git --fresh-git --cleanup
```
Setelah itu agent menjalankan setup `/progress`: menanyakan goal, fitur, dan tenggat, lalu mengusulkan fase.

```
| Fase       | Tujuan                                       | Target     | Fitur                                   |
| PH-1 MVP   | Kasir bisa login, transaksi, dan cetak struk | 2026-12-31 | auth, sales, receipt                    |
| PH-2 Beta  | Stok & laporan harian                        | 2027-02-28 | stock, report                           |
```

**Kamu:** "Setuju."

```
$ node tools/task.mjs goal "Aplikasi kasir UMKM yang mencatat penjualan dan stok secara realtime"
✔ goal disimpan
  ↳ committed: chore(roadmap): set project goal
$ node tools/task.mjs phase add "MVP" --goal "Kasir bisa login, transaksi, dan cetak struk" --target 2026-12-31 --features "auth:Login kasir, sales:Transaksi penjualan, receipt:Cetak struk"
✔ PH-1 — MVP
  ↳ committed: chore(roadmap): add phase PH-1
```

**Hasil:** kode Laravel di `src/`, `project.config.json`, `.mcp.json` (context7, playwright, laravel-boost), CI + deploy workflow,
`deploy/deploy.sh`, branch `main` + `develop`, `tasks/roadmap.json` → `tasks/ROADMAP.md`.

Lalu: isi nilai asli di `src/.env` dan `/clear`.

---

## 1. Buat task — `/task-new`

**Kamu:** `/task-new "Kasir login pakai email & password sebelum bisa transaksi"`

**Agent** menentukan judul, tipe, fitur, prioritas, ukuran, dan fase sendiri (karena fitur `auth` ada di PH-1):
```
$ node tools/task.mjs new "Login kasir dengan email" --type feature --feature auth --priority P1 --size S --phase PH-1 --request "Kasir login pakai email & password sebelum bisa transaksi"
✔ T-001 dibuat → tasks/T-001-login-kasir-dengan-email.md
  ↳ committed: chore(T-001): create task: Login kasir dengan email
```
> ✔ T-001 Login kasir dengan email (feature / P1 / S, auth, PH-1) → next: `/task-detail T-001`

Tidak ada kode yang ditulis di langkah ini.

---

## 2. Detail requirement — `/task-detail T-001`

**Agent** bertanya (maks 3, sekaligus):
> 1. Setelah 5x salah password, akun dikunci? (a) kunci 15 menit (b) tidak dikunci
> 2. Ada fitur "ingat saya"? (a) ya, 30 hari (b) tidak
> 3. Siapa yang membuat akun kasir? (a) owner lewat halaman admin (b) seeder saja dulu

**Kamu:** "1a, 2b, 3b."

**Agent** menulis §2 di file task:
```markdown
### Business Rules
- BR-1: Hanya kasir aktif yang bisa login.
- BR-2: 5x gagal berturut-turut → akun terkunci 15 menit.
### Acceptance Criteria
- AC-1: Given email & password benar, When kasir login, Then masuk ke halaman transaksi.
- AC-2: Given password salah, When login, Then muncul pesan "Email atau password salah" tanpa menyebut mana yang salah.
- AC-3: Given 5x gagal, When login lagi dalam 15 menit, Then ditolak dengan pesan akun terkunci.
### Assumptions
- Akun kasir dibuat lewat seeder (halaman admin di task terpisah).
```
Agent juga membuat `docs/features/auth.md` (proses bisnis + diagram mermaid).
```
$ node tools/task.mjs status T-001 detailed "3 AC, 2 BR"
✔ T-001: draft → detailed. Next: /task-plan
  ↳ committed: chore(T-001): status draft -> detailed
```

---

## 3. Rencana — `/task-plan T-001`

**Agent** membaca konfigurasi & kode secukupnya (memakai Laravel Boost MCP untuk skema DB), lalu menulis §3:
```markdown
### Approach
Pakai auth bawaan Laravel (session) + RateLimiter untuk BR-2. Tanpa package baru.
### Steps
- [ ] 1. Migrasi: kolom `is_active` di users + seeder kasir
- [ ] 2. LoginController + form request validasi
- [ ] 3. RateLimiter 5x / 15 menit per email+IP
- [ ] 4. Halaman login (Blade) + redirect ke /transaksi
- [ ] 5. Update docs/features/auth.md (UI/API, data model)
### Test Plan
| TC | AC | Type | Ringkas |
| TC-auth-1 | AC-1 | unit (feature test) | login sukses → redirect |
| TC-auth-2 | AC-2 | unit | pesan error generik |
| TC-auth-3 | AC-3 | unit | terkunci setelah 5x |
| TC-auth-4 | AC-1 | e2e | alur login di browser |
```
```
$ node tools/task.mjs status T-001 planned "5 steps, 4 TC"
✔ T-001: detailed → planned. Next: /task-implement (= approve plan)
```
> Review plan di `tasks/T-001-login-kasir-dengan-email.md`. Jika setuju jalankan `/task-implement T-001`, atau tulis revisi.

**Kamu** membaca plan. Kalau ada yang kurang, tulis saja: _"langkah 3: kunci per email saja, bukan per IP"_.

---

## 4. Implementasi — `/task-implement T-001`

**Kamu:** `/task-implement T-001` ← **ini persetujuan plan**.

**Agent:**
```
$ node tools/task.mjs assign T-001
$ node tools/task.mjs status T-001 in-progress "plan approved"
✔ T-001: planned → in-progress. Next: /task-implement (lanjutkan)
$ git switch -c feat/T-001-login-kasir-dengan-email
```
Agent mengerjakan langkah 1–5 satu per satu dengan TDD (test dulu, lalu kode), mencentang §3, dan mencatat §4 Implementation Log.
Setelah itu agent memperbarui `docs/features/auth.md` dan `CHANGELOG.md` (`- Login kasir dengan email (T-001)`), lalu commit:
```
feat(T-001): add email login for cashier
```
Kalau di tengah jalan agent menemukan masalah di luar scope:
```
$ node tools/task.mjs finding "Route /laporan bisa diakses tanpa login" --type security --severity high --from T-001 --where src/routes/web.php:21
✔ F-1dg9a9 dicatat (security/high) — HIGH: laporkan ke user sekarang
```
> ⚠ Temuan baru F-1dg9a9 (security/high): route /laporan bisa diakses tanpa login. Hentikan task ini dulu, atau lanjut lalu tangani lewat `/findings`?

```
$ node tools/task.mjs status T-001 testing "5/5 steps"
✔ T-001: in-progress → testing. Next: /task-test
```

---

## 5. Test — `/task-test T-001`

**Agent** menjalankan perintah dari `project.config.json` dan code review, lalu menulis `tests/cases/auth.md` dan
`tests/reports/2026-11-29-T-001.md`:
> lint ✅ · test ✅ 6/6 · build ✅ · e2e ✅ 2/2 · review ✅ 0 important (1 nit → finding) · manual TC: 0
```
$ node tools/task.mjs status T-001 review "lint ✅ test 6/6 build ✅ e2e 2/2 review ✅"
✔ T-001: testing → review. Next: /task-accept
```

---

## 6. Acceptance — `/task-accept T-001`

**Agent** menyusun §6 dan melakukan pre-check UI dengan Playwright MCP:
```markdown
- [ ] AC-1: login benar → halaman transaksi — cek: buka http://localhost:8000/login, login kasir@contoh.test   (pre-check OK)
- [ ] AC-2: password salah → pesan generik — cek: login dengan password asal                                    (pre-check OK)
- [ ] AC-3: 5x gagal → terkunci 15 menit — cek: salah 5x lalu coba lagi                                         (pre-check OK)
- [x] Laporan test lulus (lint, test, build, e2e)
- [x] Tidak ada secret / credential di kode, doc, atau commit
- [ ] Tampilan OK di layar mobile & desktop
...
```
**Kamu** mencoba di aplikasi, lalu memilih item yang OK. Kalau ada yang tidak sesuai, task kembali ke `/task-implement`.

```
$ node tools/task.mjs check T-001
  ...
  ✅ branch task ada: feat/T-001-login-kasir-dengan-email
  ✅ branch punya commit di atas develop (4)
  ✅ semua perubahan sudah di-commit (di luar tasks/)
✔ LULUS
$ node tools/task.mjs status T-001 done "accepted by user"
✔ T-001: review → done. Next: /deploy staging
```

---

## 7. Staging — `/deploy staging`

> Merge T-001 ke develop dan push (deploy staging)?

**Kamu:** "Ya."

Agent merge `feat/T-001-…` → `develop` dan push. GitHub Actions `deploy-staging.yml` lalu SSH ke server staging dan menjalankan
`deploy/deploy.sh staging`. Mode tim (`git.mergeVia: "pr"`): agent membuka PR dan menunggu review dulu.

> Smoke test: buka https://staging.kasir-umkm.example, login kasir, cek `/up` = 200. Sudah OK?

**Kamu:** "OK."
```
$ node tools/task.mjs status T-001 staging "deployed to staging"
✔ T-001: done → staging. Next: /deploy production
```

---

## 8. Production — `/deploy production`

Agent menjalani checklist rilis (backup DB, secret production, rencana rollback) dan mengusulkan versi **v0.1.0**.
Agent memindahkan isi CHANGELOG `[Unreleased]` ke `## [0.1.0]`, lalu:
> Merge develop → main, tag v0.1.0, dan push (deploy production)?

**Kamu:** "Ya." → tag `v0.1.0` memicu `deploy-production.yml`. Setelah smoke test production OK:
```
$ node tools/task.mjs status T-001 shipped "v0.1.0"
✔ T-001: staging → shipped. Next: -
$ node tools/task.mjs archive T-001
```

---

## 9. Lihat progress — `/progress` atau `/status`

```
$ node tools/task.mjs progress
Goal: Aplikasi kasir UMKM yang mencatat penjualan dan stok secara realtime
Project: ██░░░░░░░░░░░░░░░░░░ 11% · 1/1 shipped

PH-1 MVP — ██░░░░░░░░ 20% · berjalan · target 2026-12-31
  auth               ██████████ 100%  T-001:shipped
  sales              — belum ada task
  receipt            — belum ada task

PH-2 Beta — ░░░░░░░░░░ 0% · belum ada task · target 2027-02-28
  stock              — belum ada task
  report             — belum ada task
```
Baris timeline di `tasks/ROADMAP.md`:
```
| T-001 Login kasir dengan email | auth | S | shipped | 2026-11-29 | 2026-11-29 | 2026-11-29 | 2026-11-29 | 2026-11-29 (v0.1.0) |
          (dibuat · mulai · done · staging · shipped + versi)
```
> Saran: buat task untuk fitur `sales` (PH-1). Jalankan `/task-new "Transaksi penjualan"`.

## Jejak di git
Setiap langkah tercatat sebagai commit. Ini `git log` asli dari simulasi di atas (terbaru di atas).
Di project nyata, `feat(...)`/`test(...)` berisi beberapa commit per langkah plan.
```
chore(T-001): archive task
chore(T-001): status staging -> shipped
chore(T-001): status done -> staging
Merge branch 'feat/T-001-login-kasir-dengan-email' into develop
chore(T-001): status review -> done
chore(T-001): status testing -> review
docs(T-001): acceptance
chore(T-001): status in-progress -> testing
feat(T-001): add email login for cashier
chore(T-001): status planned -> in-progress
chore(T-001): status detailed -> planned
chore(T-001): status draft -> detailed
chore(T-001): create task: Login kasir dengan email
chore(roadmap): add phase PH-2
chore(roadmap): add phase PH-1
chore(roadmap): set project goal
chore: initialize project
```

## File yang terbentuk untuk satu fitur
| File | Isi |
|---|---|
| `tasks/T-001-login-kasir-dengan-email.md` → `tasks/archive/` | request, detail, plan, log, hasil test, acceptance, ship |
| `docs/features/auth.md` | proses bisnis (mermaid), aturan, UI/API, data model, riwayat |
| `tests/cases/auth.md` | TC-auth-1..4 dengan mapping AC & hasil terakhir |
| `tests/reports/2026-11-29-T-001.md` | perintah, hasil, coverage AC, code review |
| `CHANGELOG.md` | `## [0.1.0]` → `- Login kasir dengan email (T-001)` |
| `tasks/ROADMAP.md`, `BOARD.md`, `LOG.md` | progress, board, riwayat (otomatis) |
