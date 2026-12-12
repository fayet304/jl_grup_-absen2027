# JL GRUP — Absensi Karyawan

Web absensi (GitHub Pages, domain jlgroup.cfd) + database Google Sheets (Apps Script).

## File
- `index.html` — halaman utama
- `menus.js` — PENGATURAN: link database (API_URL), logo, versi, daftar menu
- `core.js` — inti aplikasi (database, login, kerangka menu)
- `style.css` — tema biru gelap gaya kaca
- `menu-*.js` — satu file per menu (dashboard, absensi, karyawan, kasir, contoh)
- `logo.png` — logo brand di aplikasi
- `manifest.json`, `launchericon-*.png`, `.well-known/assetlinks.json` — untuk aplikasi Android (JANGAN dihapus)
- `CNAME` — domain jlgroup.cfd (JANGAN dihapus)

## Menambah menu
Salin `menu-contoh.js`, ubah isinya, tambahkan namanya di `DAFTAR_MENU` (menus.js), naikkan `VERSI`.

## Database
Kode backend ada di `Code.gs` (ditempel di Apps Script yang terhubung ke Google Sheets, bukan di repo ini).
Setelah mengubah Code.gs: Deploy → Manage deployments → Edit → Version: New version (link tetap sama).
