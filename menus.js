/* =====================================================================
   DAFTAR MENU
   Cara menambah menu baru:
   1. Salin file menu-contoh.js, ganti namanya, mis. menu-laporan.js
   2. Ubah isinya (id, label, urutan, tampilan)
   3. Tambahkan nama filenya ke daftar di bawah
   4. Naikkan angka VERSI supaya HP karyawan langsung memuat versi baru

   Mau menyembunyikan menu? Cukup hapus namanya dari daftar.
   ===================================================================== */

const VERSI = '50';

// Link Web App Google Apps Script (dari Deploy → Web app → URL, berakhiran /exec).
// Kosongkan ('') untuk mode coba: data hanya tersimpan di HP masing-masing.
const API_URL = 'https://script.google.com/macros/s/AKfycbw5OvfOuJZzM2BkpBdEmHugkBZbqgL2Ur_MgLEFOUhyeGymorECUOaHFlxbIA2MvVyq/exec';

// Logo brand: upload file gambar ke repo dengan nama ini (PNG persegi, mis. 512x512)
const LOGO = 'logo.png';

const DAFTAR_MENU = [
  'menu-dashboard.js',
  'menu-absensi.js',
  'menu-karyawan.js',
  'menu-admin.js',
  'menu-histori.js',
  'kasir-uji.js',
  'menu-kasir.js',
  'menu-deposit-pending.js',
  'menu-withdraw-pending.js',
  'menu-log.js',
];
