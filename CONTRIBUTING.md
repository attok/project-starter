# Panduan Kontribusi Tim

Aturan ini berlaku untuk semua anggota tim, manusia maupun agent. Sebagian besar ditegakkan otomatis oleh
git hooks, `tools/task.mjs`, dan CI, jadi pelanggaran langsung ditolak, bukan sekadar diingatkan.

Daftar isi: [1. Onboarding](#1-onboarding-anggota-baru) · [2. Peran](#2-peran) · [3. Task & kepemilikan](#3-task--kepemilikan) ·
[4. Branch & fitur](#4-aturan-branch--fitur) · [5. Commit](#5-aturan-commit) · [6. Pull, PR & merge](#6-aturan-pull-pull-request--merge) ·
[7. Review](#7-panduan-review) · [8. Secret](#8-berbagi-secret) · [9. Konflik](#9-menangani-konflik) · [10. Rutinitas harian](#10-rutinitas-harian)

---

## 1. Onboarding anggota baru
1. Minta akses repo, lalu clone: `git clone <url> && cd <repo>`
2. Pastikan identitas git benar (dipakai sebagai `assignee` task):
   `git config --global user.name "Nama Kamu"` dan `git config --global user.email "kamu@contoh.com"`
3. Aktifkan hooks (wajib, sekali per clone): `npm run git:setup`
4. Install dependency app: lihat tabel Apps di `docs/tech/architecture.md` (perintah `install` per app).
5. Buat `.env` dari `.env.example` di setiap folder app. Minta nilai asli lewat password manager tim (lihat §8).
6. Buka di Claude Code, setujui plugin & MCP server yang ditawarkan.
7. Baca: `README.md` → `docs/guide/02-workflow.md` → dokumen ini. Cek `/status`.

## 2. Peran
| Peran | Tanggung jawab |
|---|---|
| **Product owner** | Menulis/menyetujui task (`/task-new`, `/task-detail`), menyetujui AC, melakukan `/task-accept` |
| **Developer** | Mengambil task, `/task-plan` → `/task-implement` → `/task-test`, membuka PR |
| **Reviewer** | Mereview PR sesuai §7, minimal 1 approval sebelum merge |
| **Release manager** | Menjalankan `/deploy staging` & `/deploy production`, memegang akses secret production |

Satu orang boleh memegang beberapa peran, tapi **author PR tidak boleh meng-approve PR-nya sendiri**.

## 3. Task & kepemilikan
- Semua pekerjaan berawal dari task di `tasks/`. Tidak ada kode tanpa task, termasuk perbaikan kecil.
- **Ambil task sebelum mengerjakan**: `node tools/task.mjs assign T-012`. Default memakai `git user.name`.
  Task yang sudah diambil orang lain ditolak, jadi koordinasikan dulu. `--force` hanya dengan persetujuan pemilik lama.
- Satu orang mengerjakan maksimal **2 task in-progress** sekaligus. Satu task dikerjakan **satu orang**.
- Persetujuan plan (menjalankan `/task-implement`) dilakukan oleh developer **setelah** product owner/reviewer setuju plan,
  khusus task size M/L. Size S boleh langsung.
- Status berubah hanya lewat `tools/task.mjs` (otomatis commit). Jangan edit `status`, `BOARD.md`, atau `LOG.md` manual.

## 4. Aturan branch & fitur

### Branch tetap
| Branch | Fungsi | Siapa yang menulis |
|---|---|---|
| `main` | production, selalu = versi rilis terakhir | hanya merge dari `develop` (rilis) atau `hotfix/*` |
| `develop` | staging, integrasi semua task | merge dari branch task; bookkeeping task (draft/detail/plan) |

Commit langsung ke `main` **ditolak** oleh hook. Di GitHub, aktifkan juga branch protection (§6).

### Branch task
- **Satu task = satu branch**. Nama diambil dari frontmatter `branch` di file task, jangan buat nama sendiri:
  | Jenis | Format | Dibuat dari | Merge ke |
  |---|---|---|---|
  | Fitur | `feat/T-012-login-email` | `develop` | `develop` |
  | Bug | `fix/T-013-total-salah` | `develop` | `develop` |
  | Chore / refactor / docs | `chore/T-014-upgrade-next` | `develop` | `develop` |
  | **Hotfix** production | `hotfix/T-015-checkout-500` | `main` | `main` **dan** `develop` |
- Slug: huruf kecil, angka, `-`, ≤ 40 karakter, dibuat otomatis dari judul task.
- Umur branch pendek, idealnya ≤ 3 hari. Task yang lebih lama berarti terlalu besar, jadi pecah.
- Sebelum membuat branch: `git switch develop && git pull --ff-only`.
- Branch dihapus setelah di-merge (otomatis di GitHub, atau `git branch -d <branch>`).

### Fitur
- Fitur = area fungsional dengan slug stabil (`auth`, `invoice`, `user-profile`). Slug yang sama dipakai di:
  `feature:` pada task, `docs/features/<slug>.md`, `tests/cases/<slug>.md`, dan file e2e `tests/e2e/<slug>.spec.ts`.
- **Cek dulu** `docs/features/` sebelum membuat slug baru. Perluasan fitur lama memakai slug lama.
- Fitur baru dimulai dengan `/task-new` lalu `/task-detail`, yang membuat dokumen fitur + proses bisnis.
- Fitur besar dipecah menjadi beberapa task (size S/M) dengan slug fitur yang sama, dan disambungkan ke fase lewat `--phase` / `node tools/task.mjs link` (lihat `/progress`).
- Fitur yang belum siap rilis tapi harus di-merge: sembunyikan dengan feature flag via env
  (`FEATURE_<SLUG>=false` di `.env.example`), jangan menahan branch berminggu-minggu.

### Hotfix (perbaikan darurat production)
1. `node tools/task.mjs new "<masalah>" --hotfix` (otomatis type bug, P1, branch `hotfix/...`). Detail & plan singkat tetap wajib.
2. `git switch main && git pull --ff-only && git switch -c <branch hotfix>` → perbaiki + test.
3. PR ke `main` (review cepat, 1 approval) → merge → tag patch `vX.Y.Z+1` → production ter-deploy.
4. **Wajib** merge `main` kembali ke `develop` agar perbaikan tidak hilang di rilis berikutnya.

## 5. Aturan commit

### Format (ditegakkan hook `commit-msg`)
```
<type>(<scope>): <subject>

<body: kenapa, bukan apa — opsional>

<footer: BREAKING CHANGE: ..., Co-authored-by: ... — opsional>
```
| type | Untuk |
|---|---|
| `feat` | fitur / perilaku baru |
| `fix` | perbaikan bug |
| `test` | menambah/memperbaiki test |
| `docs` | dokumentasi saja |
| `refactor` | ubah struktur tanpa ubah perilaku |
| `perf` | peningkatan performa |
| `style` | format, tanpa ubah logika |
| `chore` | tooling, dependency, bookkeeping task |
| `ci` / `build` | pipeline / build system |

### Aturan
- **Scope = ID task** di branch task (`feat(T-012): add login form`). Hook menolak commit tanpa ID task di branch task.
  Scope lain hanya untuk commit di luar task: `chore(release): v0.3.0`, `chore(deps): ...`.
- Subject: bahasa Inggris, kalimat perintah (`add`, `fix`, bukan `added`/`fixes`), huruf kecil di awal, tanpa titik,
  **maks 72 karakter** (ditegakkan hook).
- **Satu commit = satu perubahan logis** yang lolos test. Jangan campur refactor dengan fitur.
- Commit kecil & sering di branch sendiri. Push branch minimal sekali sehari agar progres terlihat tim.
- Perubahan yang merusak kompatibilitas: tambahkan `!` (`feat(T-020)!: ...`) dan footer `BREAKING CHANGE: ...`.
- Pair programming: footer `Co-authored-by: Nama <email>`.
- **Dilarang di-commit** (sebagian ditolak hook): `.env*` selain `.env.example`, secret/token/private key, `node_modules`,
  `vendor`, hasil build, file besar biner tanpa alasan.
- Dilarang `--no-verify`. Kalau hook menolak, perbaiki penyebabnya.
- Commit bookkeeping `chore(T-xxx): status ...` dibuat otomatis oleh `tools/task.mjs`. Jangan dibuat manual.

Contoh:
```
feat(T-012): add email login form
fix(T-013): round invoice total to 2 decimals
test(T-012): cover invalid password case
docs(T-012): acceptance
chore(release): v0.3.0
```

## 6. Aturan pull, pull request & merge

### Pull (sinkronisasi)
- `main` & `develop`: **selalu** `git pull --ff-only`. Kalau gagal, ada commit lokal yang salah tempat, jadi tanya tim.
- Branch task sendiri: update dari develop dengan **merge**, bukan rebase, karena branch sudah di-push dan force-push dilarang:
  `git fetch origin && git merge origin/develop`
- Lakukan update ini sebelum membuka PR dan setiap kali PR konflik.

### Mode merge (`project.config.json` → `git.mergeVia`)
| Mode | Untuk | Cara merge |
|---|---|---|
| `local` (default) | solo developer | `/deploy staging` merge branch ke `develop` di lokal |
| `pr` | **tim** | semua merge lewat Pull Request yang direview di GitHub |

Tim wajib memakai `"mergeVia": "pr"` dan mengisi `"reviewers": ["github-user", ...]`.

### Kapan membuka PR
- Setelah task berstatus **done** (lulus `/task-test`, `/task-accept`, dan `node tools/task.mjs check`).
- `/deploy staging` dalam mode `pr` otomatis push branch dan membuka PR ke `develop`. Bisa juga manual:
  `gh pr create --base develop --fill`.
- PR draft boleh dibuka lebih awal untuk minta masukan: `gh pr create --draft`.

### Isi PR (template otomatis: `.github/pull_request_template.md`)
- Judul: sama dengan format commit, `feat(T-012): login dengan email`.
- Satu PR = satu task. Target ukuran ≤ 400 baris perubahan (di luar lockfile/generated). Lebih besar → pecah task.
- Isi: link task, ringkasan AC, link laporan test, checklist DoD, screenshot untuk perubahan UI.

### Syarat merge
- [ ] CI hijau (lint, test, build, gitleaks)
- [ ] Minimal **1 approval** dari reviewer selain author
- [ ] Semua komentar review diselesaikan (resolved)
- [ ] Branch up to date dengan base (`develop`, atau `main` untuk hotfix)
- [ ] `node tools/task.mjs check <ID>` lulus

### Cara merge
| PR | Metode di GitHub | Yang merge |
|---|---|---|
| task → `develop` | **Create a merge commit** (bukan squash, agar commit per-task & bookkeeping tetap terlacak) | author, setelah approval |
| `develop` → `main` (rilis) | **Create a merge commit** | release manager, lewat `/deploy production` |
| `hotfix/*` → `main` | **Create a merge commit**, lalu merge `main` → `develop` | release manager |

Setelah merge: hapus branch, lalu jalankan `/deploy staging` lagi untuk smoke test & update status task.

### Branch protection GitHub (Settings → Branches), wajib untuk tim
| Rule | `main` | `develop` |
|---|---|---|
| Require a pull request before merging | ✅ (1 approval) | ✅ (1 approval) |
| Require status checks to pass (job CI) | ✅ | ✅ |
| Require branches to be up to date | ✅ | ✅ |
| Do not allow bypassing / block force pushes / restrict deletions | ✅ | ✅ |
| Environment `production` → Required reviewers | release manager | — |

## 7. Panduan review
Reviewer memeriksa, berurutan:
1. **Sesuai task**: perubahan memenuhi AC di §2 task dan tidak melebar keluar scope.
2. **Benar**: logika, edge case, error handling, validasi input.
3. **Aman**: tidak ada secret, query aman, otorisasi benar, data sensitif tidak bocor ke log/browser.
4. **Teruji**: setiap AC punya test, test bermakna (bukan sekadar lulus).
5. **Terdokumentasi**: dokumen fitur, test case, laporan test, CHANGELOG diperbarui.
6. **Sederhana**: tidak ada abstraksi spekulatif atau refactor yang tidak diminta.

Komentar: beri label `[wajib]` (harus diperbaiki) atau `[saran]` (opsional). Review dalam **1 hari kerja**.
Author menjawab setiap komentar. Temuan di luar scope dicatat dengan `node tools/task.mjs finding ...`, lalu ditinjau lewat `/findings`. Jangan diperbaiki di PR yang sama.

## 8. Berbagi secret
- Secret dibagikan **hanya** lewat password manager tim (1Password, Bitwarden, dll), **tidak pernah** lewat chat, email, issue, atau PR.
- Setiap environment (local, staging, production) memakai secret berbeda. Akses production hanya untuk release manager.
- Anggota keluar tim → rotasi semua secret yang pernah dia akses.
- Secret bocor ke git → **segera rotasi**, baru bersihkan history. Menghapus commit saja tidak cukup.

## 9. Menangani konflik
| File | Cara |
|---|---|
| `tasks/LOG.md` | otomatis digabung (merge `union` via `.gitattributes`) |
| `tasks/BOARD.md` | otomatis pakai versi lokal, lalu regenerasi: `node tools/task.mjs board` dan commit |
| `CHANGELOG.md` | pertahankan semua baris dari kedua sisi di `[Unreleased]` |
| Lockfile (`package-lock.json`, `composer.lock`) | ambil versi base, lalu jalankan ulang `npm install` / `composer install` |
| Kode | selesaikan di branch task (`git merge origin/develop`), jalankan test, commit `fix(T-xxx): resolve merge conflict` |

## 10. Rutinitas harian
```
git switch develop && git pull --ff-only       # mulai hari
node tools/task.mjs list                       # lihat task & siapa mengerjakan apa
git switch <branch-task> && git merge origin/develop   # sinkronkan task yang sedang dikerjakan
... kerja via /task-implement, /task-test ...
git push                                       # akhir hari: progres terlihat tim
```
