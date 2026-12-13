/* =====================================================================
   MENU DASHBOARD
   Statistik hadir/izin/terlambat/libur/sedang izin, grafik 7 hari, persetujuan izin.
   ===================================================================== */
daftarMenu({
  id: 'dashboard', label: 'Dashboard', icon: I.dash, urutan: 10,
  akses: { staff: true, cs: true, admin: true, leader: true, master: true },
  render: pageDashboard
});

function pageDashboard(){
  if (!PERM.lihatSemua) return dashPribadi();
  let staff = D.users.filter(u => u.aktif !== false && u.wajibAbsen !== false);
  if (S.divF) staff = staff.filter(u => u.divisiId === S.divF);
  const ids = new Set(staff.map(u => u.id));
  const rows = staff.map(u => ({ u, s: statusUser(u) }));
  const c = { hadir: 0, telat: 0, izin: 0, libur: 0, belum: 0 };
  rows.forEach(({ s }) => {
    if (s.rec) { c.hadir++; if (s.rec.masuk.terlambat) c.telat++; }
    if (s.k === 'izin') c.izin++; if (s.k === 'libur') c.libur++; if (s.k === 'belum') c.belum++;
  });
  const keluar = D.breaks.filter(b => !b.selesai && ids.has(b.userId));
  const pending = D.cuti.filter(x => x.status === 'menunggu' && ids.has(x.userId));
  const nm = id => D.users.find(u => u.id === id);

  const days = [...Array(7)].map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - 6 + i); const k = ymd(d);
    const rs = D.absen.filter(r => r.tanggal === k && ids.has(r.userId));
    return { d, hadir: rs.length, telat: rs.filter(r => r.masuk.terlambat).length };
  });
  const max = Math.max(1, staff.length, ...days.map(x => x.hadir));
  const urut = { keluar: 0, hadir: 1, belum: 2, pulang: 3, izin: 4, libur: 5 };
  rows.sort((a, b) => urut[a.s.k] - urut[b.s.k] || a.u.nama.localeCompare(b.u.nama));

  const sc = (label, val, color, sub) => `<div class="scard" style="--c:${color}"><span>${label}</span><b>${val}</b><small>${sub || ''}</small></div>`;
  $('#main').innerHTML = `
    <div class="row" style="margin-bottom:14px;align-items:center">
      <select onchange="S.divF=this.value;render()" style="max-width:260px">
        <option value="">Semua divisi (${D.users.filter(u => u.aktif !== false && u.wajibAbsen !== false).length} orang)</option>
        ${D.divisi.map(d => `<option value="${d.id}" ${S.divF === d.id ? 'selected' : ''}>${esc(d.nama)}</option>`).join('')}
      </select>
      <button class="btn ghost sm" style="flex:none" onclick="exportCSV()">Unduh rekap bulan ini</button>
    </div>
    <div class="stats">
      ${sc('Hadir', c.hadir, '#4ade80', `dari ${staff.length} karyawan`)}
      ${sc('Terlambat', c.telat, '#fbbf24', c.hadir ? Math.round(c.telat / c.hadir * 100) + '% dari yang hadir' : '')}
      ${sc('Izin', c.izin, '#60a5fa', 'tidak masuk hari ini')}
      ${sc('Libur', c.libur, '#94a3b8', 'sesuai jadwal shift')}
      ${sc('Sedang izin', keluar.length, '#c084fc', 'keluar sementara')}
      ${sc('Belum absen', c.belum, '#f87171', 'seharusnya masuk')}
    </div>

    <div class="grid2" style="margin-bottom:14px">
      <div class="card">
        <h2>Sedang izin keluar ${badge(keluar.length, 'b-pur')}</h2>
        <div class="list">${keluar.length ? keluar.map(b => { const u = nm(b.userId) || { nama: '?' }; return `
          <div class="item">${avatar(u)}<div class="grow"><div class="name">${esc(u.nama)}</div>
          <div class="sub">${esc(b.ikon)} ${esc(b.nama)} · mulai ${jamDari(b.mulai)} · jatah ${esc(b.durasi)} mnt</div></div>
          <b class="cd" data-until="${deadline(b)}"></b></div>`; }).join('') : '<div class="empty">Tidak ada yang sedang izin</div>'}</div>
      </div>
      <div class="card">
        <h2>Kehadiran 7 hari</h2>
        <div class="bars">${days.map(x => `<div class="bar">
          <div class="col"><div class="fill" style="height:${x.hadir / max * 100}%"><div class="late" style="height:${x.hadir ? x.telat / x.hadir * 100 : 0}%"></div></div></div>
          <b>${x.hadir}</b><span>${HARI[x.d.getDay()].slice(0, 3)}</span></div>`).join('')}</div>
        <div class="legend"><span><i style="background:var(--brand)"></i>Tepat waktu</span><span><i style="background:#f59e0b"></i>Terlambat</span></div>
      </div>
    </div>

    ${pending.length ? `<div class="card"><h2>Pengajuan izin tidak masuk ${badge(pending.length, 'b-info')}</h2><div class="list">
      ${pending.map(x => { const u = nm(x.userId) || { nama: '?' }; return `<div class="item">${avatar(u)}
        <div class="grow"><div class="name">${esc(u.nama)} — ${esc(x.jenis)}</div>
        <div class="sub">${fmtTglPendek(x.dari)}${x.sampai !== x.dari ? ' – ' + fmtTglPendek(x.sampai) : ''} · ${esc(x.alasan || '-')}</div></div>
        ${PERM.setujuiIzin ? `<div class="acts"><button class="btn ghost sm danger-t" onclick="setCuti('${x.id}','ditolak')">Tolak</button>
        <button class="btn sm" onclick="setCuti('${x.id}','disetujui')">Setujui</button></div>` : badge('Menunggu')}
      </div>`; }).join('')}</div></div>` : ''}

    <div class="card"><h2>Status karyawan hari ini</h2>
      <div class="scroll"><table>
        <tr><th>Karyawan</th><th>Masuk</th><th>Pulang</th><th>Status</th></tr>
        ${rows.length ? rows.map(({ u, s }) => `<tr>
          <td><div style="display:flex;gap:10px;align-items:center">${s.rec?.masuk?.foto ? `<img class="thumb" src="${esc(s.rec.masuk.foto)}" onclick="lihatFoto('${s.rec.id}','masuk')">` : avatar(u)}
            <div><div class="name">${esc(u.nama)}</div><div class="sub">${esc(divOf(u)?.nama || '-')} · ${esc(shiftOf(u)?.nama || 'tanpa shift')}</div></div></div></td>
          <td>${s.rec ? esc(s.rec.masuk.jam) : '–'}</td>
          <td>${s.rec?.pulang ? esc(s.rec.pulang.jam) : '–'}</td>
          <td>${badge(s.label, s.cls)} ${badgeLapor(s.rec)}</td></tr>`).join('') : `<tr><td colspan="4" class="empty">Belum ada karyawan. Tambahkan di menu Karyawan.</td></tr>`}
      </table></div>
    </div>`;
}

function dashPribadi(){
  const s = statusUser(ME), b = activeBreak(ME.id), sh = shiftOf(ME);
  const ym = today().slice(0, 7);
  const recs = D.absen.filter(r => r.userId === ME.id && r.tanggal.startsWith(ym));
  const brks = D.breaks.filter(x => x.userId === ME.id && x.tanggal.startsWith(ym) && x.selesai);
  let hariIzin = 0;
  D.cuti.filter(x => x.userId === ME.id && x.status === 'disetujui').forEach(x => {
    for (let d = new Date(x.dari + 'T00:00'); ymd(d) <= x.sampai; d.setDate(d.getDate() + 1)) if (ymd(d).startsWith(ym)) hariIzin++;
  });
  const riwayat = D.absen.filter(r => r.userId === ME.id).sort((a, z) => a.tanggal < z.tanggal ? 1 : -1).slice(0, 7);
  const sc = (label, val, color, sub) => `<div class="scard" style="--c:${color}"><span>${label}</span><b>${val}</b><small>${sub || ''}</small></div>`;
  $('#main').innerHTML = `
    ${b ? bannerIzin(b) : ''}
    <div class="card">
      <h2>Hari ini ${badge(s.label, s.cls)}</h2>
      <div class="pair">
        <div><span>Masuk</span><b>${s.rec ? esc(s.rec.masuk.jam) : '--:--'}</b></div>
        <div><span>Pulang</span><b>${s.rec?.pulang ? esc(s.rec.pulang.jam) : '--:--'}</b></div>
      </div>
      <p class="muted" style="margin-bottom:12px">Shift ${esc(sh ? `${sh.nama} (${sh.masuk}–${sh.pulang})` : 'belum diatur')}</p>
      ${PERM.absensi ? `<button class="btn" onclick="go('absensi')">Buka menu Absensi</button>` : ''}
    </div>
    <h3 class="muted" style="margin:4px 0 8px">Bulan ini</h3>
    <div class="stats">
      ${sc('Hadir', recs.length, '#4ade80', 'hari')}
      ${sc('Terlambat', recs.filter(r => r.masuk.terlambat).length, '#fbbf24', 'kali')}
      ${sc('Izin tidak masuk', hariIzin, '#60a5fa', 'hari')}
      ${sc('Izin keluar', brks.length, '#c084fc', brks.reduce((a, x) => a + (x.lama || 0), 0) + ' menit total')}
    </div>
    <div class="card"><h2>Riwayat terakhir</h2><div class="list">
      ${riwayat.length ? riwayat.map(r => `<div class="item"><div class="grow">
        <div class="name">${fmtTgl(r.tanggal)}</div><div class="sub">Masuk ${esc(r.masuk.jam)} · Pulang ${esc(r.pulang?.jam || '–')}</div></div>
        ${badge(r.masuk.status, r.masuk.terlambat ? 'b-warn' : 'b-ok')}</div>`).join('') : '<div class="empty">Belum ada riwayat</div>'}
    </div></div>`;
}
async function setCuti(id, status){
  const x = D.cuti.find(c => c.id === id); if (!x) return;
  x.status = status; x.oleh = ME.nama; x.diputus = new Date().toISOString();
  await simpan('cuti', x); toast(status === 'disetujui' ? 'Izin disetujui' : 'Izin ditolak'); render();
}
function exportCSV(){
  const ym = today().slice(0, 7);
  const recs = D.absen.filter(r => r.tanggal.startsWith(ym)).sort((a, b) => a.tanggal < b.tanggal ? -1 : 1);
  const head = ['Tanggal','Nama','Divisi','Shift','Masuk','Status masuk','Pulang','Status pulang','Jarak (m)','IP'];
  const rows = recs.map(r => { const u = D.users.find(x => x.id === r.userId);
    return [r.tanggal, r.nama, (u && divOf(u)?.nama) || '', r.shiftNama, r.masuk.jam, r.masuk.status, r.pulang?.jam || '', r.pulang?.status || 'Tidak absen pulang', r.masuk.jarak ?? '', r.masuk.ip || '']; });
  const brk = D.breaks.filter(b => b.tanggal.startsWith(ym));
  const csv = [head, ...rows, [], ['IZIN KELUAR'], ['Tanggal','Nama','Jenis','Mulai','Selesai','Lama (mnt)','Lewat (mnt)'],
    ...brk.map(b => [b.tanggal, (D.users.find(u => u.id === b.userId) || {}).nama || '', b.nama, jamDari(b.mulai), b.selesai ? jamDari(b.selesai) : '', b.lama ?? '', b.lewat ?? ''])]
    .map(a => a.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `rekap_absensi_${ym}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function lihatFoto(id, jenis){
  const r = D.absen.find(x => x.id === id); const x = r && r[jenis]; if (!x || !x.foto) return;
  modal(`<img class="bigimg" src="${esc(x.foto)}">
    <p style="margin-top:10px"><b>${esc(r.nama)}</b> — ${jenis} ${x.jam}, ${fmtTgl(r.tanggal)}</p>
    <p class="muted">${x.lat != null ? `<a href="https://maps.google.com/?q=${Number(x.lat)},${Number(x.lng)}" target="_blank" rel="noopener">Lihat lokasi di peta</a>` : 'Tanpa lokasi'}${x.jarak != null ? ` · ${esc(x.jarak)} m dari kantor` : ''}${x.ip ? ` · IP ${esc(x.ip)}` : ''}</p>
    <button class="btn ghost" style="margin-top:12px" onclick="closeModal()">Tutup</button>`);
}
