/* =====================================================================
   CONTOH MENU BARU — salin file ini untuk membuat menu sendiri
   File ini TIDAK dimuat sampai namanya ditambahkan ke menus.js
   ===================================================================== */

daftarMenu({
  id: 'contoh',            // nama unik, huruf kecil tanpa spasi
  label: 'Contoh',         // tulisan di menu
  urutan: 37,              // posisi: Dashboard 10, Absensi 20, Karyawan 30, Admin 35, Histori 38, Kasir 40, Deposit Pending 42, Catatan Log 45
  // ikon: pakai I.dash / I.absen / I.users / I.kasir, atau buat sendiri dengan sv('...')
  icon: sv('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
  // siapa yang boleh buka (bisa diubah lagi di Karyawan → Role)
  akses: { master: true },
  render: halamanContoh
});

function halamanContoh(){
  // Data yang tersedia: D.users, D.divisi, D.shifts, D.absen, D.breaks, D.cuti, D.settings
  // Akun yang sedang login: ME   ·   Hak aksesnya: PERM
  $('#main').innerHTML = `
    <div class="card">
      <h2>Halo, ${esc(ME.nama)}</h2>
      <p class="muted">Ini menu contoh. Ada ${D.users.length} akun terdaftar.</p>
      <button class="btn" style="margin-top:14px" onclick="toast('Tombol ditekan')">Coba tombol</button>
    </div>`;
}
