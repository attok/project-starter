# 02 — Workflow: dari Task sampai Production

Semua pekerjaan (fitur, bug, perbaikan kecil) **wajib** lewat alur ini. Tidak ada coding sebelum plan disetujui.

```mermaid
flowchart LR
  A[/task-new/] -->|draft| B[/task-detail/]
  B -->|detailed| C[/task-plan/]
  C -->|planned| D{Kamu setuju?}
  D -- revisi --> C
  D -- ya --> E[/task-implement/]
  E -->|testing| F[/task-test/]
  F -- gagal --> E
  F -->|review| G[/task-accept/]
  G -- tidak OK --> E
  G -->|done| H[/deploy staging/]
  H -->|staging| I[/deploy production/]
  I -->|shipped| J((selesai))
```

## Langkah demi langkah

### 1. Buat task — `/task-new "deskripsi"`
- Tulis kebutuhan dengan bahasa biasa. Contoh: `/task-new "User bisa reset password lewat email"`.
- Bug: sertakan langkah reproduksi, hasil yang diharapkan, dan hasil sebenarnya.
- Agent membuat `tasks/T-xxx-*.md` (status **draft**). Belum ada kode.
- **Kamu:** cek judul, prioritas (P1/P2/P3), ukuran (S/M/L). Task ukuran L sebaiknya dipecah.

### 2. Detailkan — `/task-detail T-xxx`
- Agent bertanya maks 3 hal sekaligus, lalu menulis: tujuan, user story, aturan bisnis (BR),
  scope, **Acceptance Criteria (AC)** format Given/When/Then.
- Agent juga membuat/memperbarui dokumen fitur `docs/features/<fitur>.md` (proses bisnis + diagram).
- **Kamu:** pastikan AC benar. AC adalah "kontrak". Yang tidak ada di AC tidak akan dikerjakan.

### 3. Rencana implementasi — `/task-plan T-xxx`
- Agent menulis: pendekatan, file yang diubah, langkah-langkah, rencana test (TC → AC), risiko.
- **Kamu:** review. Kalau ada yang kurang, tulis saja revisinya ("pakai tabel X, jangan buat baru").
  Agent memperbarui plan. Ulangi sampai cocok.

### 4. Implementasi — `/task-implement T-xxx`
- **Menjalankan perintah ini berarti kamu menyetujui plan.**
- Agent membuat branch `feat/T-xxx-...`, mengerjakan langkah satu per satu, menulis unit test,
  memperbarui dokumen fitur dan CHANGELOG, lalu commit.
- **Kamu:** tunggu. Kalau agent berhenti dengan status **blocked**, jawab pertanyaannya.

### 5. Test — `/task-test T-xxx`
- Agent menjalankan lint, unit test, build, e2e, dan **code review** perubahan, lalu menulis
  dokumen test case `tests/cases/<fitur>.md` dan laporan `tests/reports/<tanggal>-T-xxx.md`.
- Kalau gagal, task kembali ke implementasi. Jalankan `/task-implement T-xxx` lagi.

### 6. Acceptance — `/task-accept T-xxx`
- Agent menyusun checklist: satu item per AC ditambah checklist umum, dengan cara mengeceknya.
- **Kamu:** jalankan aplikasi, coba setiap item, lalu jawab mana yang OK.
  Item yang tidak OK masuk catatan dan task kembali ke implementasi.
- Semua OK → `tools/task.mjs check` memastikan Definition of Done lengkap → status **done**.

### 7. Deploy staging — `/deploy staging`
- Bisa sekaligus untuk beberapa task berstatus done.
- Agent cek checklist rilis, minta konfirmasi, merge ke `develop`, push. CI/CD atau PaaS lalu deploy ke staging.
- **Kamu:** lakukan smoke test di URL staging, lalu konfirmasi ke agent.

### 8. Deploy production — `/deploy production`
- Agent menentukan versi (mis. `v0.2.0`), memindahkan CHANGELOG, minta konfirmasi,
  merge `develop` → `main`, membuat tag, push. Production ter-deploy.
- **Kamu:** smoke test production. Task jadi **shipped** dan dipindah ke `tasks/archive/`.

## Progress per tahapan: `/progress`
Struktur: **goal utama → tahapan/fase → fitur → task**.
1. Sekali di awal (otomatis dalam `/init-project`, atau jalankan `/progress`): agent menanyakan goal utama sistem dan fitur
   yang akan dibuat, lalu mengusulkan fase (mis. PH-1 MVP, PH-2 Beta, PH-3 Launch) dengan target tanggal. Kamu setujui atau ubah.
2. Setiap task disambungkan ke fase (`/task-new` menanyakannya, atau `node tools/task.mjs link T-007 PH-2`).
3. Progress dihitung otomatis dari status task, misalnya `draft` 0%, `in-progress` 40%, `done` 90%, `shipped` 100%,
   ditimbang ukuran task (S/M/L). Fitur yang belum punya task dihitung sebagai satu task M bernilai 0%, jadi fase baru
   100% bila semua fiturnya selesai. Kamu melihat persentase per **fitur**, **fase**, dan **project**.
   Contoh lengkap: [06-contoh-sesi.md](06-contoh-sesi.md).
4. `tasks/ROADMAP.md` diperbarui setiap kali status task berubah. Isinya ringkasan, progress bar, fitur yang belum
   punya task, timeline per task (dibuat, mulai, done, staging, shipped + versi), status fase (berjalan / ⚠ terlambat / selesai),
   dan riwayat kejadian.

| Perintah | Fungsi |
|---|---|
| `/progress` | laporan progress + 1 saran; setup bila belum ada goal |
| `/progress link T-007 PH-2` | sambungkan task ke fase |
| `node tools/task.mjs progress` | lihat progress di terminal (gratis, tanpa agent) |

## Temuan (findings): saran dari agent
Saat bekerja, agent sering menemukan hal di luar task: bug lain, celah keamanan, kode yang perlu dirapikan, ide perbaikan,
atau dokumentasi yang kurang. Agent **tidak** memperbaikinya diam-diam (agar scope tetap terkendali), tapi:
1. Mencatatnya di `tasks/FINDINGS.md` (`node tools/task.mjs finding ...`) dengan jenis, tingkat (high/medium/low), lokasi, dan task asalnya.
2. Menyebutkannya di akhir langkah: _"Temuan baru: F-x1y2z3 (bug/medium) ... Tinjau dengan /findings"_.
3. Temuan **high** (celah keamanan, data hilang, production rusak) langsung dilaporkan, dan agent bertanya apakah task sekarang dihentikan dulu.

**Kamu** yang memutuskan lewat `/findings`: agent menampilkan tabel temuan + rekomendasi, kamu pilih mana yang
dijadikan task (otomatis jadi task draft, lanjut `/task-detail`) dan mana yang ditutup (dengan alasan).
Jumlah temuan terbuka tampil di `tasks/BOARD.md` dan `/status`.

| Jenis | Contoh |
|---|---|
| `bug` | validasi tanggal salah di halaman lain |
| `security` | endpoint tanpa cek otorisasi |
| `tech-debt` | fungsi duplikat di 3 tempat |
| `improvement` | pencarian bisa diberi filter |
| `docs` | dokumen fitur tidak sesuai perilaku |

## Git (wajib)
Git adalah bagian wajib framework. Setiap progres juga tercatat di history git.
| Aturan | Penegak |
|---|---|
| `main` = production, `develop` = staging, 1 branch per task (`feat/T-001-...`, `fix/...`, `chore/...`) | skill + hook |
| Tidak boleh commit langsung ke `main`, rilis hanya lewat `/deploy production` | hook `pre-commit` |
| File `.env` dan pola secret (private key, token GitHub/AWS/Stripe/Slack) tidak bisa di-commit | hook `pre-commit` + CI gitleaks |
| Format commit `<type>(T-xxx): ringkasan`; di branch task wajib menyebut ID task | hook `commit-msg` |
| Setiap perubahan status task otomatis di-commit (`chore(T-001): status ...`) | `tools/task.mjs` |
| Task tidak bisa `done` jika branch belum ada, belum ada commit, atau ada perubahan belum di-commit | `task.mjs check` |
| Merge banyak task ke `develop` tanpa konflik di `LOG.md` / `BOARD.md` | `.gitattributes` |

```mermaid
gitGraph
  commit id: "init"
  branch develop
  commit id: "T-001 draft/plan"
  branch feat/T-001-login
  commit id: "feat(T-001)"
  commit id: "test(T-001)"
  checkout develop
  merge feat/T-001-login id: "deploy staging"
  checkout main
  merge develop id: "v0.1.0" tag: "v0.1.0"
```

## Perintah bantu
| Perintah | Fungsi |
|---|---|
| `/status` | Ringkasan board + 1 saran langkah berikutnya |
| `/clear` | Bersihkan konteks chat. Lakukan setelah setiap task selesai |
| `node tools/task.mjs list` | Daftar task di terminal |
| `node tools/task.mjs show T-xxx` | Status & bagian task yang sudah terisi |
| `node tools/task.mjs check T-xxx` | Cek Definition of Done |

## Di mana semua tercatat?
| Apa | Di mana |
|---|---|
| Status semua task | `tasks/BOARD.md` (otomatis) |
| Riwayat progres | `tasks/LOG.md` (otomatis, append-only) |
| Goal, tahapan, fitur, progress %, timeline & riwayat per fase | `tasks/ROADMAP.md` (otomatis dari `tasks/roadmap.json`) |
| Detail, plan, log implementasi, hasil test, acceptance | file task `tasks/T-xxx-*.md` |
| Dokumentasi fitur & proses bisnis | `docs/features/<fitur>.md`, `docs/product/business-process.md` |
| Dokumen & laporan test | `tests/cases/`, `tests/reports/` |
| Perubahan per versi | `CHANGELOG.md` |

## Status task
`draft` → `detailed` → `planned` → `in-progress` → `testing` → `review` → `done` → `staging` → `shipped`
(+ `blocked` jika butuh keputusan kamu). Status hanya diubah lewat `tools/task.mjs`.

## Plugin pendukung
| Plugin | Dipakai di langkah | Efek |
|---|---|---|
| Superpowers | detail, plan, implement, test | brainstorming, plan per langkah kecil, TDD, debugging sistematis, verifikasi sebelum klaim selesai |
| Karpathy guidelines | semua | agent menyebut asumsi, memilih solusi sederhana, hanya mengubah yang perlu |
| frontend-design | plan & implement (task ber-UI) | arah desain UI jelas dan konsisten |
| modern-web-guidance | plan & implement (HTML/CSS/JS) | memakai API web modern, bukan pola lama / library tambahan |
| code-review | test | setiap perubahan direview sebelum acceptance; temuan penting wajib diperbaiki |

Plugin dipakai **di dalam** langkah di atas. Alur, gate, dan lokasi file tetap mengikuti framework ini
(`CLAUDE.md` bagian 9).
