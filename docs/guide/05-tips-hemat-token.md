# 05 — Tips: Efektif & Hemat Token

## Kebiasaan yang paling berpengaruh
1. **Satu task, satu sesi.** Setelah task selesai (atau pindah task), ketik `/clear`.
   Semua konteks penting sudah tersimpan di file task, jadi agent tidak "lupa".
2. **Selalu sebut ID task**: `/task-plan T-004`, bukan "lanjutkan yang tadi".
3. **Task kecil.** Ukuran L dipecah jadi beberapa S/M. Task kecil = konteks kecil = lebih murah & lebih akurat.
4. **Jawab pertanyaan agent sekaligus** dalam satu pesan.
5. **Revisi spesifik.** "Ganti langkah 3: pakai tabel `users`, jangan buat tabel baru" lebih baik
   daripada "plannya kurang pas".
6. **Jangan tempel log panjang.** Cukup baris error utama + perintah yang dijalankan.
7. **Bug baru saat mengerjakan task lain?** Jangan minta diperbaiki di tengah jalan.
   Catat dengan `/task-new` lalu kerjakan setelahnya.

## Kalau agent berputar-putar
- Agent wajib berhenti setelah gagal 2× dengan cara yang sama (status `blocked`).
- Pilih salah satu opsi yang ditawarkan, atau beri info tambahan (versi, error lengkap, contoh data).
- Masih buntu: `/clear`, lalu `/task-implement T-xxx`. Agent melanjutkan dari catatan di file task dengan konteks bersih.

## Kapan boleh di luar alur?
Pertanyaan biasa ("apa fungsi file X?") tidak perlu task. Semua **perubahan kode** tetap lewat task,
termasuk yang kecil (pakai size S: detail + plan bisa satu langkah).

## Cek cepat tanpa agent (gratis)
```
node tools/task.mjs list
node tools/task.mjs show T-004
node tools/task.mjs check T-004
```
