/* =====================================================================
   MENU HISTORI — semua aktivitas karyawan dalam satu linimasa
   Absen masuk/pulang, izin keluar, izin tidak masuk (diajukan & diputus).
   Karyawan biasa hanya melihat aktivitasnya sendiri.
   Data dari server: ±2 bulan terakhir.
   ===================================================================== */
daftarMenu({
  id: 'histori', label: 'Histori', urutan: 38,
  icon: sv('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/>'),
  akses: { staff: true, cs: true, admin: true, leader: true, master: true },
  render: pageHistori
});

const H_JENIS = [['semua', 'Semua'], ['masuk', 'Absen masuk'], ['pulang', 'Absen pulang'], ['keluar', 'Izin keluar'], ['cuti', 'Izin tidak masuk']];
const H_RENTANG = [['0', 'Hari ini'], ['6', '7 hari'], ['29', '30 hari'], ['62', 'Semua']];

function aktivitasSemua(){
  const ev = [];
  const nama = id => (D.users.find(u => u.id === id) || {}).nama;
  D.absen.forEach(r => {
    const n = r.nama || nama(r.userId) || '?';
    if (r.masuk && r.masuk.waktu) ev.push({ w: r.masuk.waktu, j: 'masuk', uid: r.userId, n, ikon: '🟢', judul: 'Absen masuk',
      det: `Jam ${r.masuk.jam} · shift ${r.shiftNama || '-'}`, st: r.masuk.status, cls: r.masuk.terlambat ? 'b-warn' : 'b-ok', foto: r.masuk.foto ? [r.id, 'masuk'] : null });
    if (r.pulang && r.pulang.waktu) ev.push({ w: r.pulang.waktu, j: 'pulang', uid: r.userId, n, ikon: '🔵', judul: 'Absen pulang',
      det: `Jam ${r.pulang.jam} · shift ${r.shiftNama || '-'}`, st: r.pulang.status, cls: r.pulang.cepat > 0 ? 'b-warn' : 'b-info', foto: r.pulang.foto ? [r.id, 'pulang'] : null });
  });
  D.breaks.forEach(b => {
    if (!b.mulai) return;
    ev.push({ w: b.mulai, j: 'keluar', uid: b.userId, n: nama(b.userId) || b.namaUser || '?', ikon: b.ikon || '⏱️', judul: 'Izin keluar · ' + b.nama,
      det: `${jamDari(b.mulai)}–${b.selesai ? jamDari(b.selesai) : '…'} · jatah ${b.durasi} mnt${b.lama != null ? ` · ${b.lama} mnt` : ''}`,
      st: !b.selesai ? 'Sedang keluar' : b.lewat > 0 ? `Lewat ${b.lewat} mnt` : 'Tepat waktu', cls: !b.selesai ? 'b-pur' : b.lewat > 0 ? 'b-bad' : 'b-ok' });
  });
  D.cuti.forEach(c => {
    const n = nama(c.userId) || c.namaUser || '?', tgl = fmtTglPendek(c.dari) + (c.sampai !== c.dari ? ' – ' + fmtTglPendek(c.sampai) : '');
    if (c.dibuat) ev.push({ w: c.dibuat, j: 'cuti', uid: c.userId, n, ikon: '📝', judul: 'Ajukan izin tidak masuk · ' + c.jenis,
      det: `${tgl} · ${c.alasan || '-'}`, st: c.status === 'menunggu' ? 'Menunggu' : 'Diajukan', cls: c.status === 'menunggu' ? 'b-info' : '' });
    if (c.diputus) ev.push({ w: c.diputus, j: 'cuti', uid: c.userId, n, ikon: c.status === 'disetujui' ? '✅' : '⛔',
      judul: 'Izin tidak masuk ' + c.status + ' · ' + c.jenis, det: `${tgl} · oleh ${c.oleh || '-'}${c.catatan ? ' · catatan: ' + c.catatan : ''}`,
      st: c.status === 'disetujui' ? 'Disetujui' : 'Ditolak', cls: c.status === 'disetujui' ? 'b-ok' : 'b-bad' });
  });
  return ev.sort((a, z) => a.w < z.w ? 1 : -1);
}

function historiTersaring(){
  const f = S.hist || (S.hist = { jenis: 'semua', rentang: '6', user: '', q: '', batas: 150 });
  const dari = (() => { const d = new Date(); d.setDate(d.getDate() - Number(f.rentang)); return ymd(d); })();
  const q = f.q.trim().toLowerCase();
  return aktivitasSemua().filter(e => {
    if (f.jenis !== 'semua' && e.j !== f.jenis) return false;
    if (f.user && e.uid !== f.user) return false;
    if (ymd(new Date(e.w)) < dari) return false;
    if (q && !(e.n + ' ' + e.judul + ' ' + e.det + ' ' + e.st).toLowerCase().includes(q)) return false;
    return true;
  });
}

function pageHistori(){
  const f = S.hist || (S.hist = { jenis: 'semua', rentang: '6', user: '', q: '', batas: 150 });
  const semua = PERM.lihatSemua || PERM.karyawan;
  const list = historiTersaring(), tampil = list.slice(0, f.batas);
  const hitung = k => list.filter(e => e.j === k).length;
  let tglLalu = '';
  const baris = tampil.map(e => {
    const t = ymd(new Date(e.w)), kepala = t !== tglLalu ? `<div class="h-tgl">${fmtTgl(t)}</div>` : '';
    tglLalu = t;
    return kepala + `<div class="h-item">
      <div class="h-jam">${jamDari(e.w)}</div>
      <div class="h-ikon">${esc(e.ikon)}</div>
      <div class="grow">
        <div class="name">${semua ? esc(e.n) + ' · ' : ''}${esc(e.judul)}</div>
        <div class="sub">${esc(e.det)}</div>
      </div>
      ${e.foto ? `<button class="btn ghost sm" style="flex:none" onclick="lihatFoto('${e.foto[0]}','${e.foto[1]}')">Foto</button>` : ''}
      ${badge(e.st, e.cls)}
    </div>`;
  }).join('');
  const karyawan = D.users.filter(u => !u.menunggu).sort((a, b) => a.nama.localeCompare(b.nama));
  $('#main').innerHTML = `
    <div class="card">
      <div class="row" style="align-items:flex-end">
        <div><label>Rentang</label><select onchange="S.hist.rentang=this.value;S.hist.batas=150;render()">
          ${H_RENTANG.map(([k, l]) => `<option value="${k}" ${f.rentang === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        ${semua ? `<div><label>Karyawan</label><select onchange="S.hist.user=this.value;S.hist.batas=150;render()">
          <option value="">Semua karyawan</option>
          ${karyawan.map(u => `<option value="${u.id}" ${f.user === u.id ? 'selected' : ''}>${esc(u.nama)}</option>`).join('')}</select></div>` : ''}
      </div>
      <label>Cari</label>
      <input id="hCari" value="${esc(f.q)}" placeholder="Nama, jenis izin, status…" oninput="S.hist.q=this.value;clearTimeout(S.hT);S.hT=setTimeout(()=>{render();const i=$('#hCari');i.focus();i.setSelectionRange(i.value.length,i.value.length)},350)">
      <div class="chips" style="margin:12px 0 0">${H_JENIS.map(([k, l]) => `<button class="chip ${f.jenis === k ? 'on' : ''}" onclick="S.hist.jenis='${k}';S.hist.batas=150;render()">${l}${k !== 'semua' ? ` <b>${hitung(k)}</b>` : ''}</button>`).join('')}</div>
    </div>
    <div class="card">
      <h2>${list.length} aktivitas <button class="btn ghost sm" style="margin-left:auto;flex:none" onclick="unduhHistori()">Unduh CSV</button></h2>
      ${tampil.length ? `<div class="h-list">${baris}</div>` : '<div class="empty">Tidak ada aktivitas pada filter ini</div>'}
      ${list.length > tampil.length ? `<button class="btn ghost" style="margin-top:12px" onclick="S.hist.batas+=150;render()">Tampilkan lebih banyak (${list.length - tampil.length} lagi)</button>` : ''}
    </div>
    <p class="muted" style="font-size:12.5px">Histori mencakup data ±2 bulan terakhir. Data lebih lama tetap tersimpan di Google Sheets.</p>`;
}

function unduhHistori(){
  const list = historiTersaring();
  const csv = [['Tanggal', 'Jam', 'Nama', 'Aktivitas', 'Detail', 'Status'],
    ...list.map(e => [ymd(new Date(e.w)), jamDari(e.w), e.n, e.judul, e.det, e.st])]
    .map(a => a.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `histori_aktivitas_${today()}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
