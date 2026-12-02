# 04 — Env & Secrets

## Aturan
1. **Semua credential** (password, API key, token, secret, private key, URL database berisi password)
   hanya boleh ada di file `.env*`. File `.env*` tidak boleh di-commit (sudah di `.gitignore`).
2. Setiap key wajib tercatat di `.env.example` dengan nilai **placeholder** (`CHANGE_ME`), bukan nilai asli.
3. Agent dilarang membaca `.env` (diblokir di `.claude/settings.json`). Kamu yang mengisi nilainya.
4. Variabel yang terlihat di browser (`NEXT_PUBLIC_*`, `VITE_*`) **bukan tempat secret**.
5. Staging dan production memakai secret **berbeda**.
6. CI menjalankan **gitleaks** untuk mendeteksi secret yang bocor. Kalau terdeteksi: segera **ganti (rotate)** secret itu.
   Menghapus commit saja tidak cukup.

## Lokasi file
| File | Isi | Commit? |
|---|---|---|
| `.env.example` (root) | variabel docker compose / deploy | ✅ |
| `src/.env.example` atau `src/<app>/.env.example` | variabel aplikasi | ✅ |
| `.env`, `src/**/.env` | nilai asli lokal | ❌ |
| Server / GitHub Environments / dashboard PaaS | nilai asli staging & production | ❌ (tidak di repo) |

## Menambah key baru
1. Tambah ke `.env.example` yang sesuai: `PAYMENT_API_KEY=CHANGE_ME`
2. Tambah baris di tabel di bawah.
3. Isi nilai asli di `.env` lokal, lalu di staging & production sebelum deploy.

## Daftar key
| Key | App | Wajib | Keterangan | Di-set di staging/prod |
|---|---|---|---|---|
| `APP_NAME` | root | ✅ | nama aplikasi | ✅ |
| `DB_PASSWORD` | root | jika ada DB container | password database (compose) | ✅ |
| `DATABASE_URL` | app (Node) | jika ada DB | connection string Prisma | ✅ |
| `*_SUPABASE_URL`, `*_SUPABASE_PUBLISHABLE_KEY` | app | jika Supabase | URL & key publik Supabase (boleh terlihat di browser) | ✅ |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` (`GEMINI_API_KEY` di Laravel) | app (server) | jika `--ai` | key provider AI; isi hanya yang dipakai; **tanpa** prefix publik; CI & test tidak butuh (pakai fake) | ✅ |
| `DJANGO_SECRET_KEY` | app (Django) | ✅ | dibuat acak otomatis di `.env` lokal saat init; staging/production wajib nilai acak sendiri | ✅ |
| `DEBUG`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS` | app (Django) | ✅ | production: `DEBUG=False`, domain + `127.0.0.1`, `https://<domain>` | ✅ |
| `SUPABASE_SECRET_KEY` | app (server) | jika Supabase | key rahasia, **hanya di server**, tanpa prefix `NEXT_PUBLIC_`/`VITE_` | ✅ |
