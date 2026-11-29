## Task
<!-- Judul PR mengikuti format commit: feat(T-012): login dengan email -->
- Task: [T-xxx](../tasks/T-xxx-slug.md)
- Fitur: `docs/features/<slug>.md`
- Jenis: feature / bug / chore / hotfix

## Ringkasan
<!-- 2–4 baris: apa yang berubah dan kenapa -->

## Acceptance Criteria
- [ ] AC-1:
- [ ] AC-2:

## Bukti test
- Laporan: `tests/reports/YYYY-MM-DD-T-xxx.md`
- Hasil: lint ✅ · test ✅ · build ✅ · e2e ✅ · code review ✅
<!-- Perubahan UI: lampirkan screenshot sebelum/sesudah -->

## Definition of Done
- [ ] `node tools/task.mjs check T-xxx` lulus
- [ ] Dokumen fitur & proses bisnis diperbarui
- [ ] Test case doc diperbarui, setiap AC punya test
- [ ] CHANGELOG `[Unreleased]` berisi entri dengan ID task
- [ ] Env key baru ada di `.env.example` + `docs/guide/04-env-secrets.md`
- [ ] Tidak ada secret di diff
- [ ] Branch up to date dengan base

## Catatan untuk reviewer
<!-- Bagian yang perlu perhatian khusus, risiko, langkah migrasi -->
