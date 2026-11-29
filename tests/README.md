# Tests

## Strategi
| Level | Lokasi kode | Tool | Kapan |
|---|---|---|---|
| Unit / integration | di dalam `src/` sesuai konvensi stack (`*.test.ts`, `src/tests/` Laravel) | Vitest / Pest | setiap task |
| E2E | `tests/e2e/*.spec.ts` | Playwright | fitur dengan UI / alur user |
| Manual | `tests/cases/<feature>.md` (Type = manual) | user | hal yang sulit diotomasi |

Perintah tepatnya ada di `project.config.json` → `apps[].commands` dan `e2e.command`.

## Dokumen
| Dokumen | Lokasi | Isi |
|---|---|---|
| Test case | `tests/cases/<feature>.md` | Daftar TC per fitur, mapping ke AC, status terakhir |
| Test report | `tests/reports/YYYY-MM-DD-<ID>.md` | Hasil run per task (perintah, hasil, gagal, manual) |
| Checklist | `tests/checklists/acceptance.md`, `release.md` | Gate acceptance & deploy |

## Aturan
- Setiap Acceptance Criteria (AC) minimal punya 1 test case.
- ID test case: `TC-<feature>-<n>` (contoh `TC-auth-3`), stabil, tidak dipakai ulang.
- Test tidak boleh memakai credential asli. Pakai data dummy / `.env.test`.
