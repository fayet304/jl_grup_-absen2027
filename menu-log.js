/* =====================================================================
   MENU CATATAN LOG — siapa melakukan apa & kapan di sistem
   Login/logout, login gagal, keluar otomatis (IP), perubahan akun,
   divisi/shift/jenis izin, persetujuan izin, pengaturan, reset sandi.
   Dicatat oleh server (sheet "log"), tidak bisa diubah dari aplikasi.
   Bawaan hanya untuk Master (bisa dibuka untuk role lain di Karyawan → Role).
   ===================================================================== */
daftarMenu({
  id: 'log', label: 'Catatan Log', urutan: 45,
  icon: sv('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6M9 9h2"/>'),
  akses: { master: true },
  render: pageLog
});

// kelompok aksi → untuk filter & warna
const LOG_GRUP = [
  ['semua', 'Semua', null],
  ['masuk', 'Login & keluar', /^(Login|Logout|Keluar otomatis)/],
  ['gagal', 'Gagal & keamanan', /(gagal|Keluar otomatis|Tolak pendaftaran)/i],
  ['akun', 'Akun', /(akun|pendaftaran|reset sandi|profil)/i],
  ['izin', 'Izin', /izin/i],
  ['atur', 'Pengaturan', /(pengaturan|hak akses|divisi|shift|LINE|kode)/i]
];
function warnaLog(a){
  if (/gagal|Keluar otomatis/i.test(a)) return 'b-bad';
  if (/^(Hapus|Tolak|Batalkan)/.test(a)) return 'b-warn';
  if (/^(Login|Logout)$/.test(a)) return 'b-info';
  if (/^(Setujui|Tambah|Daftar|Reset sandi berhasil)/.test(a)) return 'b-ok';
  return 'b-pur';
}

async function pageLog(){
  const f = S.log || (S.log = { grup: 'semua', q: '', tgl: '', batas: 150 });
  if (!S.logData || Date.now() - S.logData.t > 60000) {
    $('#main').innerHTML = '<div class="card empty">Memuat catatan log…</div>';
    try { S.logData = { t: Date.now(), isi: await DB.logGet() }; }
    catch (e) { if (S.page !== 'log') return; $('#main').innerHTML = `<div class="card empty">${esc(e.message)}<br><br><button class="btn ghost sm" onclick="S.logData=null;render()">Coba lagi</button></div>`; return; }
    if (S.page !== 'log') return;
  }
  const g = LOG_GRUP.find(x => x[0] === f.grup) || LOG_GRUP[0], q = f.q.trim().toLowerCase();
  const list = S.logData.isi.filter(x => (!g[2] || g[2].test(x.a)) && (!f.tgl || ymd(new Date(x.w)) === f.tgl)
    && (!q || [x.n, x.u, x.a, x.d, x.ip].join(' ').toLowerCase().includes(q)));
  const tampil = list.slice(0, f.batas);
  let tglLalu = '';
  $('#main').innerHTML = `
    <div class="card">
      <div class="row" style="align-items:flex-end">
        <div><label>Tanggal</label><input type="date" value="${esc(f.tgl)}" onchange="S.log.tgl=this.value;S.log.batas=150;render()"></div>
        <div><label>Cari</label><input id="lgCari" value="${esc(f.q)}" placeholder="Nama, aksi, IP…"
          oninput="S.log.q=this.value;clearTimeout(S.lT);S.lT=setTimeout(()=>{render();const i=$('#lgCari');i.focus();i.setSelectionRange(i.value.length,i.value.length)},350)"></div>
      </div>
      <div class="chips" style="margin:12px 0 0">${LOG_GRUP.map(([k, l]) => `<button class="chip ${f.grup === k ? 'on' : ''}" onclick="S.log.grup='${k}';S.log.batas=150;render()">${l}</button>`).join('')}</div>
    </div>
    <div class="card">
      <h2>${list.length} catatan
        <button class="btn ghost sm" style="margin-left:auto;flex:none" onclick="S.logData=null;render()">⟳ Muat ulang</button>
        <button class="btn ghost sm" style="flex:none" onclick="unduhLog()">Unduh CSV</button></h2>
      ${tampil.length ? `<div class="h-list">${tampil.map(x => {
        const t = ymd(new Date(x.w)), kepala = t !== tglLalu ? `<div class="h-tgl">${fmtTgl(t)}</div>` : '';
        tglLalu = t;
        return kepala + `<div class="h-item">
          <div class="h-jam">${jamDari(x.w)}<small>${new Date(x.w).getSeconds().toString().padStart(2, '0')}</small></div>
          <div class="grow">
            <div class="name">${badge(x.a, warnaLog(x.a))} ${esc(x.n)}${x.u ? ` <span class="sub">@${esc(x.u)}</span>` : ''}</div>
            ${x.d ? `<div class="sub" style="white-space:normal">${esc(x.d)}</div>` : ''}
            ${x.ip ? `<div class="sub">IP ${esc(x.ip)}</div>` : ''}
          </div>
        </div>`; }).join('')}</div>` : '<div class="empty">Belum ada catatan pada filter ini</div>'}
      ${list.length > tampil.length ? `<button class="btn ghost" style="margin-top:12px" onclick="S.log.batas+=150;render()">Tampilkan lebih banyak (${list.length - tampil.length} lagi)</button>` : ''}
    </div>
    <p class="muted" style="font-size:12.5px">Menampilkan ${ONLINE ? '1.500' : '500'} catatan terbaru. Catatan lengkap ada di sheet "log" Google Sheets.
      Absen & izin keluar karyawan ada di menu Histori.</p>`;
}

function unduhLog(){
  const isi = (S.logData && S.logData.isi) || [];
  const csv = [['Waktu', 'Nama', 'Username', 'Aksi', 'Detail', 'IP'],
    ...isi.map(x => [ymd(new Date(x.w)) + ' ' + jamDari(x.w), x.n, x.u || '', x.a, x.d || '', x.ip || ''])]
    .map(a => a.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `catatan_log_${today()}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
