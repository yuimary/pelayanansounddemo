# Peminjaman Sound System - VERSI DEMO

Versi demo publik dari aplikasi Pelayanan Sound System. Semua data disimpan di
localStorage browser masing-masing pengunjung (tidak ada server / database bersama).

**Login demo:** `demo123@gmail.com` / `demo123`

## Yang berbeda dari versi asli
| Bagian | Versi asli | Versi demo |
|---|---|---|
| Database | Firebase Firestore | localStorage browser (`demo-db.js`) |
| Login | Firebase Auth | Akun demo tetap, dicek di browser (`demo-db.js`) |
| Baca surat PDF (AI) | Gemini via `api/extract-surat` | Aktif (wajib di-host di Vercel + `GEMINI_API_KEY`) |
| Google Sheets (ekspor/impor) | Aktif | Dinonaktifkan (Excel .xlsx tetap jalan) |
| Data awal | Kosong | Terisi data contoh (bisa dikosongkan / dimuat ulang) |

## Cara menjalankan
Ini situs statis. Pilih salah satu:
- Klik dua kali `index.html` (butuh internet untuk pustaka Excel/Word dari CDN), atau
- `python3 -m http.server 8000` lalu buka http://localhost:8000, atau
- **Vercel (disarankan, wajib bila fitur baca surat PDF dipakai):** import project, lalu di Settings > Environment Variables tambahkan `GEMINI_API_KEY` (gratis di https://aistudio.google.com/apikey) dan Redeploy.
- GitHub Pages / Netlify biasa juga bisa, tapi fitur baca surat PDF tidak akan jalan (tombolnya menampilkan pesan, form tetap bisa diisi manual).

## Catatan
- Data terikat ke browser + alamat situs. Ganti browser/perangkat = data demo berbeda.
- Kunci Firebase dan Google OAuth milik instansi sudah dihapus. Kunci Gemini TIDAK ada di kode: dibaca dari Environment Variable `GEMINI_API_KEY` di server.
- Kuota gratis Gemini dipakai bersama semua pengunjung; bila habis, aplikasi menampilkan pesan dan form tetap bisa diisi manual.
