/* =====================================================================
   MENU ABSENSI
   Absen hadir/pulang (selfie, GPS, IP), izin keluar sementara, izin tidak masuk.
   ===================================================================== */
daftarMenu({
  id: 'absensi', label: 'Absensi', icon: I.absen, urutan: 20,
  akses: { staff: true, cs: true, admin: true, leader: true, master: true },
  render: pageAbsensi
});

function pageAbsensi(){
  const nTunggu = cutiMenunggu().length;
  const t = tabs('absensi', [['hadir', 'Hadir & Pulang'], ['keluar', 'Izin Keluar'], ['cuti', 'Izin Tidak Masuk'],
    ...(PERM.setujuiIzin ? [['setuju', 'Persetujuan Izin' + (nTunggu ? ` <span class="tab-n">${nTunggu}</span>` : '')]] : [])]);
  const b = activeBreak(ME.id);
  $('#main').innerHTML = (b && t.cur !== 'keluar' ? bannerIzin(b) : '') + t.html + '<div id="sub"></div>';
  ({ hadir: absHadir, keluar: absKeluar, cuti: absCuti, setuju: PERM.setujuiIzin ? absSetuju : absCuti })[t.cur]();
  tengahkanAktif();
}
function absHadir(){
  const sh = shiftOf(ME), open = openRec(ME.id);
  const done = !open && D.absen.find(r => r.userId === ME.id && r.tanggal === today() && r.pulang);
  const rec = open || done;
  const libur = !isWorkday(ME, new Date()), cuti = cutiOn(ME.id, today());
  const riwayat = D.absen.filter(r => r.userId === ME.id).sort((a, z) => a.tanggal < z.tanggal ? 1 : -1).slice(0, 7);
  $('#sub').innerHTML = `
    <div class="card">
      <div class="clock"><div class="t" data-clock>--:--:--</div><div class="d">${fmtTgl(today())}</div></div>
      <p class="muted" style="text-align:center">${sh ? `Shift <b>${esc(sh.nama)}</b> · ${sh.masuk}–${sh.pulang} · toleransi ${sh.toleransi} mnt` : 'Shift belum diatur oleh admin'}</p>
      ${!rec && libur ? `<div class="note" style="margin:12px 0 0">Hari ini jadwal libur kamu. Tetap bisa absen kalau masuk lembur.</div>` : ''}
      ${!rec && cuti ? `<div class="note" style="margin:12px 0 0">Kamu tercatat izin ${esc(cuti.jenis.toLowerCase())} hari ini.</div>` : ''}
      <div class="pair">
        <div><span>Masuk</span><b>${rec ? esc(rec.masuk.jam) : '--:--'}</b>${rec ? badge(rec.masuk.status, rec.masuk.terlambat ? 'b-warn' : 'b-ok') : ''}</div>
        <div><span>Pulang</span><b>${rec?.pulang ? esc(rec.pulang.jam) : '--:--'}</b>${rec?.pulang ? badge(rec.pulang.status, rec.pulang.cepat ? 'b-warn' : 'b-ok') : ''}</div>
      </div>
      ${rec ? ['masuk', 'pulang'].filter(j => perluLapor(rec, j) && !rec[j].lapor).map(j => `
        <div class="note" style="margin:0 0 12px">Absen ${j === 'masuk' ? 'masuk' : 'pulang'} kamu (${esc(rec[j].status)}) belum dilaporkan ke grup LINE.
          <button class="btn line-btn" style="margin-top:8px" onclick="tawarLapor('${rec.id}','${j}')"><span class="line-ic">LINE</span> Laporkan ke grup</button></div>`).join('') : ''}
      ${done ? `<button class="btn" disabled>Absen hari ini selesai ✓</button>`
        : open ? `<button class="btn" onclick="bukaAbsen('pulang')">Absen Pulang</button>`
        : `<button class="btn" onclick="bukaAbsen('masuk')">Absen Hadir</button>`}
    </div>
    <div class="card"><h2>Riwayat 7 absen terakhir</h2><div class="list">
      ${riwayat.length ? riwayat.map(r => `<div class="item"><div class="grow">
        <div class="name">${fmtTgl(r.tanggal)}</div><div class="sub">${esc(r.shiftNama)} · Masuk ${esc(r.masuk.jam)} · Pulang ${esc(r.pulang?.jam || '–')}</div></div>
        ${badge(r.masuk.status, r.masuk.terlambat ? 'b-warn' : 'b-ok')}</div>`).join('') : '<div class="empty">Belum ada riwayat</div>'}
    </div></div>`;
}

/* ---- kamera + lokasi + IP ---- */
let ctxAbsen = null;
async function bukaAbsen(jenis){
  const st = D.settings;
  const cekIP = st.ipCek && ipAllowedFor(ME).length > 0;
  const cekLok = st.wajibLokasi || (st.kantorLat && st.kantorLng);
  ctxAbsen = { jenis, lokasi: null, lokasiErr: null, ip: null, ipErr: null };
  modal(`
    <h2>Absen ${jenis === 'masuk' ? 'Hadir' : 'Pulang'}</h2>
    <p class="muted" style="margin-bottom:10px">${fmtTgl(today())} · <span data-clock></span></p>
    ${st.wajibSelfie ? `<div class="cam"><video id="vid" autoplay playsinline muted></video></div>` : ''}
    ${cekLok ? `<div class="info" id="infLok">📍 Mencari lokasi…</div>` : ''}
    ${cekIP ? `<div class="info" id="infIP">🌐 Mengecek jaringan…</div>` : ''}
    <div class="row" style="margin-top:14px">
      <button class="btn ghost" onclick="closeModal()">Batal</button>
      <button class="btn" id="btnKirim" onclick="kirimAbsen()">${st.wajibSelfie ? 'Ambil Foto & Kirim' : 'Kirim Absen'}</button>
    </div>`);
  tick();
  if (st.wajibSelfie) {
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false })
      .then(s => { camStream = s; const v = $('#vid'); if (v) v.srcObject = s; else s.getTracks().forEach(t => t.stop()); })
      .catch(() => toast('Kamera tidak bisa dibuka. Izinkan akses kamera di browser.'));
  }
  if (cekLok) {
    ambilLokasi().then(L => {
      ctxAbsen.lokasi = L;
      let txt = `📍 Lokasi didapat (akurasi ±${L.akurasi} m)`;
      if (st.kantorLat && st.kantorLng && Number(st.radius) > 0) {
        L.jarak = jarakMeter(L.lat, L.lng, Number(st.kantorLat), Number(st.kantorLng));
        txt = `📍 ${L.jarak} m dari kantor ${L.jarak <= Number(st.radius) ? '— dalam area ✓' : `— di luar area (maks ${st.radius} m)`}`;
      }
      if ($('#infLok')) $('#infLok').textContent = txt;
    }).catch(e => { ctxAbsen.lokasiErr = e.message; if ($('#infLok')) $('#infLok').textContent = '⚠️ ' + e.message + ' — aktifkan GPS & izinkan lokasi'; });
  }
  if (cekIP || st.ipCek) {
    ambilIP().then(ip => {
      ctxAbsen.ip = ip;
      if ($('#infIP')) $('#infIP').textContent = ipAllowedFor(ME).includes(ip) ? `🌐 IP ${ip} — diizinkan ✓` : `🌐 IP ${ip} — tidak terdaftar`;
    }).catch(e => { ctxAbsen.ipErr = e.message; if ($('#infIP')) $('#infIP').textContent = '⚠️ ' + e.message; });
  }
}
function jepret(){
  const v = $('#vid'); if (!v || !v.videoWidth) return null;
  const w = 360, h = Math.round(v.videoHeight * w / v.videoWidth);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.translate(w, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, w, h);
  return c.toDataURL('image/jpeg', 0.6);
}
async function kirimAbsen(){
  const st = D.settings, cx = ctxAbsen;
  if (st.wajibLokasi) {
    if (!cx.lokasi) return toast(cx.lokasiErr || 'Tunggu, lokasi sedang dicari…');
    if (cx.lokasi.jarak != null && cx.lokasi.jarak > Number(st.radius)) return toast('Kamu di luar area kantor');
  }
  if (st.ipCek && ipAllowedFor(ME).length) {
    if (!cx.ip) return toast(cx.ipErr || 'Tunggu, jaringan sedang dicek…');
    if (!ipAllowedFor(ME).includes(cx.ip)) return toast('Jaringan (IP) ini tidak diizinkan untuk absen');
  }
  let foto = null;
  if (st.wajibSelfie) { foto = jepret(); if (!foto) return toast('Kamera belum siap'); }
  const now = new Date(), L = cx.lokasi;
  const info = { waktu: now.toISOString(), jam: hm(now), foto, lat: L?.lat ?? null, lng: L?.lng ?? null, akurasi: L?.akurasi ?? null, jarak: L?.jarak ?? null, ip: cx.ip || null };
  const btn = $('#btnKirim'); btn.disabled = true;
  let tersimpan = null;
  try {
    if (cx.jenis === 'masuk') {
      const sh = shiftOf(ME);
      let start = new Date(now), telat = 0;
      if (sh) {
        const [h, m] = sh.masuk.split(':').map(Number); start.setHours(h, m, 0, 0);
        telat = Math.round((now - start) / 60000);
        if (telat < -720) { start.setDate(start.getDate() - 1); telat += 1440; }
        else if (telat > 720) { start.setDate(start.getDate() + 1); telat -= 1440; }
      }
      const tgl = ymd(start);
      if (D.absen.some(r => r.userId === ME.id && r.tanggal === tgl)) throw new Error('Kamu sudah absen hadir untuk shift ini');
      const dur = sh ? (((toMin(sh.pulang) - toMin(sh.masuk)) + 1440) % 1440 || 1440) : 0;
      const terlambat = !!sh && telat > Number(sh.toleransi || 0);
      Object.assign(info, { telat: Math.max(0, telat), terlambat, status: terlambat ? `Terlambat ${telat} mnt` : 'Tepat waktu' });
      tersimpan = await simpan('absen', { id: uid(), userId: ME.id, nama: ME.nama, tanggal: tgl, shiftId: sh?.id || null, shiftNama: sh?.nama || '-',
        shiftStart: start.toISOString(), shiftEnd: sh ? new Date(start.getTime() + dur * 60000).toISOString() : null, masuk: info, pulang: null });
    } else {
      const rec = openRec(ME.id);
      if (!rec) throw new Error('Belum ada absen hadir');
      if (activeBreak(ME.id)) throw new Error('Selesaikan dulu izin keluar kamu');
      const cepat = rec.shiftEnd ? Math.round((new Date(rec.shiftEnd) - now) / 60000) : 0;
      Object.assign(info, { cepat: Math.max(0, cepat), status: cepat > 0 ? `Pulang cepat ${cepat} mnt` : 'Pulang' });
      rec.pulang = info; tersimpan = await simpan('absen', rec);
    }
  } catch (e) { btn.disabled = false; return toast(e.message); }
  closeModal();
  toast(`Absen ${cx.jenis === 'masuk' ? 'hadir' : 'pulang'} tercatat jam ${info.jam}`);
  await render();
  if (tersimpan && perluLapor(tersimpan, cx.jenis)) tawarLapor(tersimpan.id, cx.jenis);   // terlambat / pulang cepat
}

/* ---- izin keluar sementara ---- */
function cekIzin(t, rec){
  if (!rec) return 'Absen hadir dulu';
  if (activeBreak(ME.id)) return 'Masih ada izin aktif';
  const used = D.breaks.filter(b => b.userId === ME.id && b.typeId === t.id && b.tanggal === rec.tanggal).length;
  if (Number(t.kuota) > 0 && used >= Number(t.kuota)) return 'Jatah hari ini habis';
  if (t.dari && t.sampai) {
    const n = toMin(hm(new Date())), a = toMin(t.dari), z = toMin(t.sampai);
    const ok = a <= z ? (n >= a && n <= z) : (n >= a || n <= z);
    if (!ok) return `Hanya ${t.dari}–${t.sampai}`;
  }
  return null;
}
function absKeluar(){
  const rec = openRec(ME.id), b = activeBreak(ME.id);
  const types = D.izinTypes.filter(t => t.aktif !== false);
  const hariIni = D.breaks.filter(x => x.userId === ME.id && rec && x.tanggal === rec.tanggal).sort((a, z) => a.mulai < z.mulai ? 1 : -1);
  $('#sub').innerHTML = `
    ${b ? bannerIzin(b) : ''}
    ${!rec ? `<div class="note">Izin keluar hanya bisa dipakai setelah absen hadir dan sebelum absen pulang.</div>` : ''}
    <div class="card"><h2>Pilih jenis izin</h2>
      <div class="izin-grid">${types.map(t => {
        const used = rec ? D.breaks.filter(x => x.userId === ME.id && x.typeId === t.id && x.tanggal === rec.tanggal).length : 0;
        const why = cekIzin(t, rec);
        return `<button class="ibtn" ${why ? 'disabled' : ''} onclick="mulaiIzin('${t.id}')">
          <span class="ic">${esc(t.ikon)}</span><b>${esc(t.nama)}</b>
          <small>${t.durasi} menit${Number(t.kuota) > 0 ? ` · sisa ${Math.max(0, t.kuota - used)}x` : ''}</small>
          ${why ? `<small style="color:var(--bad)">${esc(why)}</small>` : (t.dari && t.sampai ? `<small>${t.dari}–${t.sampai}</small>` : '')}
        </button>`; }).join('') || '<div class="empty">Belum ada jenis izin</div>'}</div>
    </div>
    <div class="card"><h2>Izin keluar shift ini</h2><div class="list">
      ${hariIni.length ? hariIni.map(x => `<div class="item"><span style="font-size:22px">${esc(x.ikon)}</span>
        <div class="grow"><div class="name">${esc(x.nama)}</div>
        <div class="sub">${jamDari(x.mulai)} – ${x.selesai ? jamDari(x.selesai) : 'sekarang'}${x.selesai ? ` · ${esc(x.lama)} mnt` : ''}</div></div>
        ${!x.selesai ? badge('Berjalan', 'b-pur') : x.lewat > 0 ? badge(`Lewat ${x.lewat} mnt`, 'b-bad') : badge('Tepat', 'b-ok')}</div>`).join('') : '<div class="empty">Belum ada izin keluar</div>'}
    </div></div>`;
}
async function mulaiIzin(typeId){
  const t = D.izinTypes.find(x => x.id === typeId), rec = openRec(ME.id);
  const why = cekIzin(t, rec); if (why) return toast(why);
  if (!confirm(`Mulai izin ${t.nama} selama ${t.durasi} menit?`)) return;
  await simpan('breaks', { id: uid(), userId: ME.id, typeId: t.id, nama: t.nama, ikon: t.ikon, durasi: Number(t.durasi),
    tanggal: rec.tanggal, mulai: new Date().toISOString(), selesai: null });
  toast(`Izin ${t.nama} dimulai — kembali sebelum ${t.durasi} menit`); render();
}
async function selesaiIzin(){
  const b = activeBreak(ME.id); if (!b) return;
  const now = new Date(); b.selesai = now.toISOString();
  b.lama = Math.max(1, Math.round((now - new Date(b.mulai)) / 60000));
  b.lewat = Math.max(0, b.lama - b.durasi);
  await simpan('breaks', b);
  toast(b.lewat > 0 ? `Tercatat kembali — lewat ${b.lewat} menit` : 'Tercatat kembali tepat waktu'); render();
}

/* ---- izin tidak masuk ---- */
function absCuti(){
  const mine = D.cuti.filter(x => x.userId === ME.id).sort((a, z) => a.dibuat < z.dibuat ? 1 : -1);
  const stCls = { menunggu: '', disetujui: 'b-ok', ditolak: 'b-bad' };
  $('#sub').innerHTML = `
    <div class="card"><h2>Ajukan izin tidak masuk</h2>
      <label>Jenis</label><select id="cJenis">${JENIS_CUTI.map(j => `<option>${j}</option>`).join('')}</select>
      <div class="row">
        <div><label>Dari tanggal</label><input type="date" id="cDari" value="${today()}"></div>
        <div><label>Sampai tanggal</label><input type="date" id="cSampai" value="${today()}"></div>
      </div>
      <label>Alasan</label><textarea id="cAlasan" placeholder="Tulis alasan singkat"></textarea>
      <button class="btn" style="margin-top:14px" onclick="kirimCuti()">Kirim pengajuan</button>
    </div>
    <div class="card"><h2>Pengajuan saya</h2><div class="list">
      ${mine.length ? mine.map(x => `<div class="item"><div class="grow">
        <div class="name">${esc(x.jenis)} · ${fmtTglPendek(x.dari)}${x.sampai !== x.dari ? ' – ' + fmtTglPendek(x.sampai) : ''}</div>
        <div class="sub">${esc(x.alasan || '-')}${x.oleh ? ` · ${x.status === 'ditolak' ? 'ditolak' : 'disetujui'} oleh ${esc(x.oleh)}` : ''}</div>
        ${x.catatan ? `<div class="sub catatan">Catatan atasan: ${esc(x.catatan)}</div>` : ''}</div>
        ${badge(x.status[0].toUpperCase() + x.status.slice(1), stCls[x.status])}
        ${x.status === 'menunggu' ? `<button class="btn ghost sm danger-t" onclick="batalCuti('${x.id}')">Batal</button>` : ''}
      </div>`).join('') : '<div class="empty">Belum ada pengajuan</div>'}
    </div></div>`;
}
async function kirimCuti(){
  const dari = $('#cDari').value, sampai = $('#cSampai').value, alasan = $('#cAlasan').value.trim();
  if (!dari || !sampai) return toast('Isi tanggal');
  if (sampai < dari) return toast('Tanggal sampai tidak boleh sebelum tanggal dari');
  if (!alasan) return toast('Alasan wajib diisi');
  await simpan('cuti', { id: uid(), userId: ME.id, jenis: $('#cJenis').value, dari, sampai, alasan, status: 'menunggu', dibuat: new Date().toISOString() });
  toast('Pengajuan terkirim, menunggu persetujuan'); render();
}
async function batalCuti(id){ if (!confirm('Batalkan pengajuan ini?')) return; await hapus('cuti', id); render(); }

/* ---- persetujuan izin tidak masuk (untuk yang punya hak "Setujui / tolak izin") ---- */
const lamaHari = (a, z) => Math.round((new Date(z + 'T00:00') - new Date(a + 'T00:00')) / 864e5) + 1;
// Pengajuan sendiri tidak bisa disetujui sendiri (kecuali Master)
const bisaPutus = x => PERM.setujuiIzin && (x.userId !== ME.id || peran(ME) === 'master');
function cutiMenunggu(){ return D.cuti.filter(x => x.status === 'menunggu' && bisaPutus(x)); }

function absSetuju(){
  const f = S.fCuti || 'menunggu';
  const semua = D.cuti.slice().sort((a, z) => f === 'menunggu' ? (a.dibuat < z.dibuat ? -1 : 1) : ((a.diputus || a.dibuat) < (z.diputus || z.dibuat) ? 1 : -1));
  const list = f === 'semua' ? semua : semua.filter(x => x.status === f);
  const n = k => D.cuti.filter(x => x.status === k).length;
  const stCls = { menunggu: 'b-info', disetujui: 'b-ok', ditolak: 'b-bad' };
  const nm = x => D.users.find(u => u.id === x.userId) || { nama: x.namaUser || '?' };
  $('#sub').innerHTML = `
    <div class="chips">${[['menunggu', 'Menunggu', n('menunggu')], ['disetujui', 'Disetujui', n('disetujui')], ['ditolak', 'Ditolak', n('ditolak')], ['semua', 'Semua', D.cuti.length]]
      .map(([k, l, c]) => `<button class="chip ${f === k ? 'on' : ''}" onclick="S.fCuti='${k}';render()">${l} <b>${c}</b></button>`).join('')}</div>
    <div class="card"><div class="list">
      ${list.length ? list.map(x => { const u = nm(x), dv = u.divisiId ? divOf(u) : null, hr = lamaHari(x.dari, x.sampai); return `
        <div class="item cuti-item">
          ${avatar(u)}
          <div class="grow">
            <div class="name">${esc(u.nama)} ${badge(x.jenis, 'b-pur')}</div>
            <div class="sub">${fmtTglPendek(x.dari)}${x.sampai !== x.dari ? ' – ' + fmtTglPendek(x.sampai) : ''} · ${hr} hari${dv ? ' · ' + esc(dv.nama) : ''}</div>
            <div class="sub">Alasan: ${esc(x.alasan || '-')}</div>
            <div class="sub">Diajukan ${x.dibuat ? fmtTglPendek(ymd(new Date(x.dibuat))) + ' ' + jamDari(x.dibuat) : '-'}${x.oleh ? ` · diputus ${esc(x.oleh)}${x.diputus ? ' ' + fmtTglPendek(ymd(new Date(x.diputus))) + ' ' + jamDari(x.diputus) : ''}` : ''}</div>
            ${x.catatan ? `<div class="sub catatan">Catatan: ${esc(x.catatan)}</div>` : ''}
          </div>
          <div class="acts kolom">
            ${x.status === 'menunggu'
              ? (bisaPutus(x) ? `<button class="btn sm" onclick="putusCuti('${x.id}','disetujui')">Setujui</button>
                 <button class="btn ghost sm danger-t" onclick="putusCuti('${x.id}','ditolak')">Tolak</button>` : badge('Menunggu atasan lain'))
              : badge(x.status[0].toUpperCase() + x.status.slice(1), stCls[x.status])}
          </div>
        </div>`; }).join('') : `<div class="empty">${f === 'menunggu' ? 'Tidak ada pengajuan yang menunggu 👍' : 'Belum ada data'}</div>`}
    </div></div>
    <p class="muted" style="font-size:12.5px">Data yang tampil: pengajuan ±2 bulan terakhir. Karyawan melihat keputusan & catatanmu di menu Absensi → Izin Tidak Masuk.</p>`;
}

// Setujui / tolak dengan catatan (catatan wajib saat menolak)
function putusCuti(id, status){
  const x = D.cuti.find(c => c.id === id); if (!x) return;
  const u = D.users.find(v => v.id === x.userId) || { nama: x.namaUser || '?' }, tolak = status === 'ditolak';
  modal(`<h2 style="margin-bottom:6px">${tolak ? 'Tolak' : 'Setujui'} izin?</h2>
    <p class="muted" style="margin-bottom:10px"><b>${esc(u.nama)}</b> · ${esc(x.jenis)} · ${fmtTglPendek(x.dari)}${x.sampai !== x.dari ? ' – ' + fmtTglPendek(x.sampai) : ''} (${lamaHari(x.dari, x.sampai)} hari)<br>Alasan: ${esc(x.alasan || '-')}</p>
    <label>${tolak ? 'Alasan penolakan (wajib)' : 'Catatan untuk karyawan (boleh kosong)'}</label>
    <textarea id="pcCatatan" maxlength="200" placeholder="${tolak ? 'mis. Jadwal sedang penuh, ajukan tanggal lain' : 'mis. Semoga cepat sembuh'}"></textarea>
    <div class="row" style="margin-top:14px">
      <button class="btn ghost" onclick="closeModal()">Batal</button>
      <button class="btn ${tolak ? 'danger' : ''}" id="pcBtn" onclick="kirimPutusCuti('${x.id}','${status}')">${tolak ? 'Tolak' : 'Setujui'}</button>
    </div>`);
}
async function kirimPutusCuti(id, status){
  const catatan = $('#pcCatatan').value.trim();
  if (status === 'ditolak' && !catatan) return toast('Tulis alasan penolakan');
  const x = D.cuti.find(c => c.id === id); if (!x) return closeModal();
  const b = $('#pcBtn'); b.disabled = true; b.textContent = 'Menyimpan…';
  try {
    await simpan('cuti', Object.assign({}, x, { status, catatan, oleh: ME.nama, diputus: new Date().toISOString() }));
    closeModal(); toast(status === 'disetujui' ? 'Izin disetujui' : 'Izin ditolak'); render();
  } catch (e) { b.disabled = false; b.textContent = status === 'disetujui' ? 'Setujui' : 'Tolak'; toast(e.message); }
}
