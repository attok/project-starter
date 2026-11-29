# Release Checklist

## A. Sebelum deploy staging
- [ ] Semua task yang di-merge berstatus `done` (`node tools/task.mjs check <ID>` lulus)
- [ ] CI hijau di branch task
- [ ] `.env.example` lengkap untuk key baru; key sudah diset di environment staging
- [ ] Migrasi database (jika ada) sudah diuji lokal

## B. Smoke test staging (setelah deploy)
- [ ] Aplikasi terbuka, halaman utama tampil
- [ ] Health check / endpoint utama merespons 200
- [ ] Login / alur utama berjalan
- [ ] Fitur dari task release ini berjalan sesuai AC
- [ ] Tidak ada error baru di log

## C. Sebelum deploy production
- [ ] Staging lulus smoke test (B) dan disetujui user
- [ ] Versi ditentukan (SemVer) dan CHANGELOG `[Unreleased]` dipindah ke versi
- [ ] Backup database production dibuat (jika ada perubahan data/migrasi)
- [ ] Secret production sudah diset di environment production
- [ ] Rencana rollback jelas (tag versi sebelumnya: `vX.Y.Z`)

## D. Setelah deploy production
- [ ] Smoke test (B) di production
- [ ] Task dipindah ke status `shipped` dan di-archive
- [ ] Pantau log 15–30 menit
