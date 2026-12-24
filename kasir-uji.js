/* =====================================================================
   KASIR — BUKU KOIN (MODE UJI)
   Hanya terlihat oleh Master + akun penguji yang dicentang Master.
   Karyawan lain tetap melihat layar "maintenance" di menu-kasir.js.

   Tiap HARI per situs cukup satu laporan berisi 4 total terbaru:
     Total deposit QRIS (koin keluar)   Total withdraw QRIS (koin masuk)
     Total deposit manual (koin keluar) Total withdraw manual (koin masuk)
   Siapa pun (penguji) bisa memperbarui kapan saja hari itu; yang tampil angka terbaru.
   Sisa koin = koin awal hari − deposit + withdraw (± isi koin / koreksi)
   ===================================================================== */
const K_JENIS = {
  dpq:     { label: 'Total deposit QRIS',    pendek: 'DP QRIS',   ket: 'koin keluar', tanda: -1, cls: 'k-keluar', laporan: true },
  wdq:     { label: 'Total withdraw QRIS',   pendek: 'WD QRIS',   ket: 'koin masuk',  tanda: 1,  cls: 'k-masuk',  laporan: true },
  dpm:     { label: 'Total deposit manual',  pendek: 'DP manual', ket: 'koin keluar', tanda: -1, cls: 'k-keluar', laporan: true },
  wdm:     { label: 'Total withdraw manual', pendek: 'WD manual', ket: 'koin masuk',  tanda: 1,  cls: 'k-masuk',  laporan: true },
  dps:     { label: 'Deposit susulan',     pendek: 'DP susulan', ket: 'pengajuan tgl sebelumnya, sukses hari ini · koin keluar', tanda: -1, cls: 'k-keluar', laporan: true },
  wds:     { label: 'Withdraw susulan',    pendek: 'WD susulan', ket: 'pengajuan tgl sebelumnya, sukses hari ini · koin masuk',  tanda: 1,  cls: 'k-masuk',  laporan: true },
  aktual:  { label: 'Last coin provider',  pendek: 'Koin provider', ket: 'untuk dicocokkan', tanda: 0, cls: '', laporan: true, cek: true },
  isi:     { label: 'Isi koin',              pendek: 'Isi koin',  ket: 'tambah stok koin dari provider', tanda: 1, cls: 'k-masuk' },
  koreksi: { label: 'Koreksi',               pendek: 'Koreksi',   ket: 'penyesuaian selisih (+ / −)',     tanda: 0, cls: 'k-koreksi' },
  dp:      { label: 'Deposit',               pendek: 'Deposit',   ket: 'jenis lama', tanda: -1, cls: 'k-keluar', lama: true },
  wd:      { label: 'Withdraw',              pendek: 'Withdraw',  ket: 'jenis lama', tanda: 1,  cls: 'k-masuk',  lama: true }
};
const K_LAPORAN = ['dpq', 'wdq', 'dpm', 'wdm', 'aktual'];       // total di laporan harian (susulan dicatat per transaksi)
const K_OPERATE = ['dpq', 'wdq', 'dpm', 'wdm'], K_SUSULAN = ['dps', 'wds'];
// urutan di buku koin: koin masuk dulu (supaya sisa sementara tidak minus), lalu koin keluar
const K_URUT_JENIS = ['isi', 'wdq', 'wdm', 'wds', 'wd', 'dpq', 'dpm', 'dps', 'dp', 'koreksi'];
const kGerak = t => t.jenis !== 'aktual';                       // baris "last coin provider" tidak mengubah koin
// kolom rekap: jenis lama masuk ke kolom manual, isi + koreksi ke "Lainnya"
const K_KOLOM = [['dpq', 'DP QRIS', -1], ['wdq', 'WD QRIS', 1], ['dpm', 'DP manual', -1], ['wdm', 'WD manual', 1],
  ['dps', 'DP susulan', -1], ['wds', 'WD susulan', 1], ['lain', 'Lainnya', 0]];
const kKolomDari = j => ({ dp: 'dpm', wd: 'wdm', isi: 'lain', koreksi: 'lain' })[j] || j;
const K_PILIHAN = Object.keys(K_JENIS).filter(k => !K_JENIS[k].lama && !K_JENIS[k].cek);

let K = null, K_WAKTU = 0;
// Pratinjau: server belum memakai Code.gs versi Kasir → Master melihat tampilan dengan data contoh di perangkat ini saja
let K_PRATINJAU = false;
const KDB = () => K_PRATINJAU ? DB_LOKAL : DB;

/* ---------------- jalur data ---------------- */
Object.assign(DB_ONLINE, {
  kasirAll:     ()  => api('kasirAll'),
  kasirPut:     o   => api('kasirPut', { obj: o }),
  kasirLaporan: d   => api('kasirLaporan', { data: d }),
  kasirSusulan: d   => api('kasirSusulan', { data: d }),
  kasirHapus:   id  => api('kasirHapus', { id }),
  kasirAtur:    d   => api('kasirAtur', { data: d })
});
Object.assign(DB_LOKAL, {
  async kasirAll(){
    const hari = today();
    let cfg = LS.get(P + 'kasirCfg3', null);
    if (!cfg) {
      cfg = { situs: ['pusattogel', 'kapalwin69', 'hujanwin', 'kapalwinv2'].map(n => ({ id: 's-' + (n === 'kapalwin69' ? 'kapawin69' : n), nama: n, saldoAwal: 0, mulai: hari })), penguji: [] };
      if (ONLINE) {                                                  // isi contoh untuk pratinjau: 150.000 − 50.000 + 500.000 = 600.000
        cfg.situs[0].saldoAwal = 150000;
        const sh = { id: '', nama: '' };
        LS.set(P + 'kasirTrx3', [['dpq', -50000], ['wdq', 500000]].map(([j, e], i) => ({ id: 'contoh' + i, tanggal: hari, waktu: new Date().toISOString(),
          situsId: cfg.situs[0].id, situsNama: cfg.situs[0].nama, jenis: j, nominal: Math.abs(e), efek: e, player: '', catatan: 'data contoh',
          nama: ME.nama, userId: ME.id, diubah: '', shiftId: sh.id, shiftNama: sh.nama })));
      }
      LS.set(P + 'kasirCfg3', cfg);
    }
    const trx = LS.get(P + 'kasirTrx3', []), basis = {};
    cfg.situs.forEach(x => basis[x.id] = { tanggal: x.mulai, saldo: Number(x.saldoAwal) || 0, mulai: x.mulai });
    return { cfg, basis, trx, hari, dari: '0000-00-00', boleh: { atur: peran(ME) === 'master', kelola: ['master', 'leader'].includes(peran(ME)) } };
  },
  async kasirPut(o){
    const cfg = (await this.kasirAll()).cfg, s = cfg.situs.find(x => x.id === o.situsId);
    if (!s) throw new Error('Situs tidak dikenal');
    const n = Math.round(Number(o.nominal));
    if (!n || (o.jenis !== 'koreksi' && n < 0)) throw new Error('Nominal tidak valid');
    const a = LS.get(P + 'kasirTrx3', []), i = a.findIndex(x => x.id === o.id), lama = i >= 0 ? a[i] : null;
    const sh = D.shifts.find(x => x.id === (o.shiftId !== undefined ? o.shiftId : lama && lama.shiftId));
    const t = { id: lama ? lama.id : uid(), tanggal: o.tanggal || (lama ? lama.tanggal : today()), waktu: lama ? lama.waktu : new Date().toISOString(),
      situsId: s.id, situsNama: s.nama, jenis: o.jenis, nominal: o.jenis === 'koreksi' ? n : Math.abs(n), efek: (K_JENIS[o.jenis] || {}).tanda < 0 ? -Math.abs(n) : n,
      player: o.player || '', catatan: o.catatan || '', nama: lama ? lama.nama : ME.nama, userId: lama ? lama.userId : ME.id,
      diubah: lama ? new Date().toISOString() + ' oleh ' + ME.nama : '', shiftId: sh ? sh.id : '', shiftNama: sh ? sh.nama : '' };
    if (i >= 0) a[i] = t; else a.push(t);
    LS.set(P + 'kasirTrx3', a); return t;
  },
  async kasirLaporan(d){
    const cfg = (await this.kasirAll()).cfg, s = cfg.situs.find(x => x.id === d.situsId), sh = D.shifts.find(x => x.id === d.shiftId) || { id: '', nama: '' };
    if (!s) throw new Error('Situs tidak dikenal');
    const a = LS.get(P + 'kasirTrx3', []);
    K_LAPORAN.forEach(j => {
      const v = Math.round(Number(d.nilai[j]) || 0), i = a.findIndex(x => x.tanggal === d.tanggal && x.situsId === s.id && x.shiftId === sh.id && x.jenis === j);
      if (!v) { if (i >= 0) a.splice(i, 1); return; }
      const lama = i >= 0 ? a[i] : null;
      const t = { id: lama ? lama.id : uid(), tanggal: d.tanggal, waktu: new Date().toISOString(), situsId: s.id, situsNama: s.nama,
        jenis: j, nominal: v, efek: j === 'aktual' ? 0 : K_JENIS[j].tanda * v, player: '', catatan: d.catatan || '', nama: ME.nama, userId: ME.id,
        diubah: lama && lama.nominal !== v ? 'sebelumnya ' + lama.nominal + ' oleh ' + lama.nama : (lama ? lama.diubah : ''), shiftId: sh.id, shiftNama: sh.nama };
      if (i >= 0) a[i] = t; else a.push(t);
    });
    LS.set(P + 'kasirTrx3', a);
    return this.kasirAll();
  },
  async kasirSusulan(d){
    const cfg = (await this.kasirAll()).cfg, s = cfg.situs.find(x => x.id === d.situsId);
    if (!s) throw new Error('Situs tidak dikenal');
    const a = LS.get(P + 'kasirTrx3', []), kunci = t => [t.situsId, t.jenis, String(t.player).toLowerCase(), t.nominal, t.diajukan].join('|');
    const ada = new Set(a.filter(t => K_SUSULAN.includes(t.jenis)).map(kunci)); let tambah = 0, lewati = 0;
    d.items.forEach(x => { const v = Math.round(Number(x.nominal)); if (!v || v < 0) throw new Error('Nominal tidak valid');
      const t = { id: uid(), tanggal: d.tanggal, waktu: new Date().toISOString(), situsId: s.id, situsNama: s.nama, jenis: d.jenis, nominal: v, efek: d.jenis === 'dps' ? -v : v,
        player: x.player || '', catatan: x.catatan || '', nama: ME.nama, userId: ME.id, diubah: '', shiftId: '', shiftNama: '', diajukan: x.diajukan || '' };
      if (ada.has(kunci(t))) { lewati++; return; } ada.add(kunci(t)); a.push(t); tambah++; });
    LS.set(P + 'kasirTrx3', a);
    return { tambah, lewati, data: await this.kasirAll() };
  },
  async kasirHapus(id){ LS.set(P + 'kasirTrx3', LS.get(P + 'kasirTrx3', []).filter(x => x.id !== id)); return true; },
  async kasirAtur(d){ LS.set(P + 'kasirCfg3', d); catatLokal('Ubah pengaturan kasir', ''); return d; }
});

// Siapa yang melihat Kasir versi uji: Master selalu, akun lain kalau dicentang (server juga memeriksa ulang)
function bolehKasir(){ return !!(D && ME && (D.kasirUji === true || peran(ME) === 'master')); }

/* ---------------- angka & shift ---------------- */
// format angka seperti laporan provider: 282,665,212.00 (koma = ribuan, titik = desimal)
const K_FMT = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
const fmtKoin = n => (n < 0 ? '−' : '') + Math.abs(Math.round(n || 0)).toLocaleString('en-US', K_FMT);
const fmtEfek = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(Math.round(n || 0)).toLocaleString('en-US', K_FMT);
// saat mengetik: koma ribuan tanpa .00 supaya tidak mengganggu ketikan
const fmtKetik = n => n ? Math.round(n).toLocaleString('en-US') : '';
// baca angka ketikan / tempelan: "282,665,212.00" → 282665212 · "1,000" → 1000 · "28.266.521" → 28266521
function angkaDari(v){
  let x = String(v || '').replace(/[^\d.,]/g, '').replace(/,/g, '');
  const m = x.match(/^(\d*)\.(\d{1,2})$/);                          // satu titik + 1–2 angka di belakang = desimal
  x = m ? m[1] + '.' + m[2] : x.replace(/\./g, '');
  return Math.round(parseFloat(x)) || 0;
}

const kShifts = () => (D && D.shifts ? D.shifts.slice() : []).sort((a, b) => (a.masuk || '').localeCompare(b.masuk || ''));
const kShiftUrut = id => { const i = kShifts().findIndex(s => s.id === id); return i < 0 ? 99 : i; };
const kNamaShift = t => t.shiftNama || (D.shifts.find(s => s.id === t.shiftId) || {}).nama || 'Tanpa shift';
// shift yang sedang berjalan sekarang (jam masuk ≤ sekarang < jam pulang); kalau tidak ada: shift akun ini
function kShiftSekarang(){
  const j = hm(new Date()), sh = kShifts();
  const jalan = sh.find(s => s.masuk <= s.pulang ? (j >= s.masuk && j < s.pulang) : (j >= s.masuk || j < s.pulang));
  return (jalan || shiftOf(ME) || sh[0] || {}).id || '';
}
// urutan buku koin: tanggal → shift → jenis → waktu input
function kUrut(a, b){
  return a.tanggal.localeCompare(b.tanggal) || kShiftUrut(a.shiftId) - kShiftUrut(b.shiftId)
    || K_URUT_JENIS.indexOf(a.jenis) - K_URUT_JENIS.indexOf(b.jenis) || a.waktu.localeCompare(b.waktu);
}
// semua baris satu situs dengan sisa koin setelah tiap baris (null = sebelum saldo awal)
function kBuku(sid){
  const b = K && K.basis[sid]; if (!b) return [];
  let sisa = b.saldo;
  return K.trx.filter(t => t.situsId === sid && kGerak(t)).sort(kUrut).map(t => {
    if (t.tanggal < b.tanggal) return { t, sisa: null };
    sisa += t.efek; return { t, sisa };
  });
}
// sisa koin situs di AWAL tanggal tgl
function koinAwal(sid, tgl){
  const b = K && K.basis[sid]; if (!b || tgl < b.tanggal) return null;
  return K.trx.reduce((s, t) => t.situsId === sid && t.tanggal >= b.tanggal && t.tanggal < tgl ? s + t.efek : s, b.saldo);
}
const koinSekarang = sid => koinAwal(sid, '9999-12-31');
// sisa koin sebelum shift tertentu pada tanggal tgl
function koinSebelumShift(sid, tgl, shiftId){
  const awal = koinAwal(sid, tgl); if (awal == null) return null;
  const u = kShiftUrut(shiftId);
  return K.trx.reduce((s, t) => t.situsId === sid && t.tanggal === tgl && kShiftUrut(t.shiftId) < u ? s + t.efek : s, awal);
}
function kRingkas(list, awal){
  const k = { dpq: 0, wdq: 0, dpm: 0, wdm: 0, dps: 0, wds: 0, lain: 0 };
  list = list.filter(kGerak);
  list.forEach(t => { const c = kKolomDari(t.jenis); k[c] += c === 'lain' ? t.efek : Math.abs(t.efek); });
  const total = list.reduce((s, t) => s + t.efek, 0);
  return { awal, k, n: list.length, akhir: awal == null ? null : awal + total };
}
const rekapHari = (sid, tgl) => kRingkas(K.trx.filter(t => t.situsId === sid && t.tanggal === tgl), koinAwal(sid, tgl));
// per shift dalam satu hari (hanya shift yang punya data)
function rekapShift(sid, tgl){
  const list = K.trx.filter(t => t.situsId === sid && t.tanggal === tgl);
  const ids = [...new Set(list.map(t => t.shiftId))].sort((a, b) => kShiftUrut(a) - kShiftUrut(b));
  return ids.map(id => ({ id, nama: kNamaShift(list.find(t => t.shiftId === id)), r: kRingkas(list.filter(t => t.shiftId === id), koinSebelumShift(sid, tgl, id)) }));
}
// "150.000 − 50.000 (DP QRIS) + 500.000 (WD QRIS) = 600.000"
function kRumus(r, html){
  let out = fmtKoin(r.awal);
  K_KOLOM.forEach(([c, l, t]) => { const v = r.k[c]; if (!v) return;
    out += ` ${t < 0 || (t === 0 && v < 0) ? '−' : '+'} ${fmtKoin(Math.abs(v))}` + (html ? ` <span class="muted">(${l})</span>` : ` (${l})`); });
  return out + ' = ' + (html ? `<b>${fmtKoin(r.akhir)}</b>` : fmtKoin(r.akhir));
}
function kSel(v, t, tag){
  if (!v) return `<${tag}>—</${tag}>`;
  const minus = t < 0 || (t === 0 && v < 0);
  return `<${tag} class="${minus ? 'k-keluar' : 'k-masuk'}">${minus ? '−' : '+'}${fmtKoin(Math.abs(v))}</${tag}>`;
}

async function muatKasir(paksa){
  if (K && !paksa && Date.now() - K_WAKTU < 30000) return K;
  try { K = await DB.kasirAll(); K_PRATINJAU = false; }
  catch (e) {
    if (!(ONLINE && peran(ME) === 'master' && /Aksi tidak dikenal/.test(e.message))) throw e;
    K_PRATINJAU = true; K = await DB_LOKAL.kasirAll();               // Code.gs di server belum versi Kasir
  }
  K_WAKTU = Date.now();
  if (!S.kSitus || !K.cfg.situs.some(x => x.id === S.kSitus)) S.kSitus = (K.cfg.situs[0] || {}).id;
  if (S.kLap) S.kLap.kunci = null;
  return K;
}

async function pageKasirUji(){
  if (!K) $('#main').innerHTML = '<div class="card empty">Memuat buku koin…</div>';
  try { await muatKasir(); }
  catch (e) { if (S.page !== 'kasir') return; $('#main').innerHTML = `<div class="card empty">${esc(e.message)}<br><br><button class="btn ghost sm" onclick="K=null;render()">Coba lagi</button></div>`; return; }
  if (S.page !== 'kasir') return;
  const t = tabs('kasir', [['input', 'Laporan harian'], ['riwayat', 'Buku koin'], ['rekap', 'Rekap'], ...(K.boleh.atur ? [['atur', 'Pengaturan']] : [])]);
  $('#main').innerHTML = `
    ${K_PRATINJAU ? `<div class="k-uji k-pratinjau-mode">👀 <b>PRATINJAU</b> · server belum memakai Code.gs versi Kasir. Yang tampil adalah
      <b>data contoh</b> di perangkat ini saja, tidak tersimpan ke database. Pasang Code.gs baru (Deploy → New version) supaya Kasir memakai data asli.
      <button class="btn ghost sm" style="margin-top:8px" onclick="kResetContoh()">Kembalikan data contoh</button></div>`
      : `<div class="k-uji">🧪 <b>MODE UJI</b> · hanya terlihat oleh penguji. Karyawan lain masih melihat layar maintenance.</div>`}
    ${t.html}<div id="sub"></div>`;
  ({ input: kInput, riwayat: kRiwayat, rekap: kRekap, atur: K.boleh.atur ? kAtur : kInput })[t.cur]();
  tengahkanAktif();
}
function chipSitus(fn){
  return `<div class="chips">${K.cfg.situs.map(x => `<button class="chip ${S.kSitus === x.id ? 'on' : ''}" onclick="S.kSitus='${x.id}';${fn}">${esc(x.nama)}</button>`).join('')}</div>`;
}

/* ---------------- LAPORAN HARIAN (input) ---------------- */
const kLapHari = (sid, tgl) => K.trx.filter(t => t.situsId === sid && t.tanggal === tgl && K_LAPORAN.includes(t.jenis));
const kLainHari = (sid, tgl) => K.trx.filter(t => t.situsId === sid && t.tanggal === tgl && !K_LAPORAN.includes(t.jenis) && !K_SUSULAN.includes(t.jenis));
const kSusulanHari = (sid, tgl, j) => K.trx.filter(t => t.situsId === sid && t.tanggal === tgl && t.jenis === j);
function kLapIsi(){
  // isi formulir dengan angka terbaru hari itu
  const L = S.kLap, ada = kLapHari(S.kSitus, L.tanggal);
  L.nilai = {}; K_LAPORAN.forEach(j => { const t = ada.filter(x => x.jenis === j).sort((a, b) => b.waktu.localeCompare(a.waktu))[0]; L.nilai[j] = t ? t.nominal : 0; });
  const baru = ada.slice().sort((a, b) => b.waktu.localeCompare(a.waktu))[0];
  L.catatan = baru ? baru.catatan || '' : '';
  L.ada = ada; L.terakhir = baru || null; L.kunci = S.kSitus + '|' + L.tanggal;
}
function kInput(){
  const sid = S.kSitus, situs = K.cfg.situs.find(x => x.id === sid);
  if (!situs) return $('#sub').innerHTML = '<div class="card empty">Belum ada situs. Master bisa menambahkannya di tab Pengaturan.</div>';
  const L = S.kLap || (S.kLap = { tanggal: K.hari });
  if (!K.boleh.kelola) L.tanggal = K.hari;
  if (L.kunci !== sid + '|' + L.tanggal) kLapIsi();
  const sisa = koinSekarang(sid), awal = koinAwal(sid, L.tanggal), lain = kLainHari(sid, L.tanggal);
  $('#sub').innerHTML = `
    ${chipSitus('render()')}
    <div class="card k-sisa">
      <div class="muted">Sisa koin ${esc(situs.nama)} saat ini</div>
      <div class="k-angka ${sisa < 0 ? 'minus' : ''}">${sisa == null ? '—' : fmtKoin(sisa)}</div>
      ${sisa < 0 ? '<div class="note" style="margin-top:10px">Sisa koin minus. Cek ulang laporan atau tambahkan Isi koin / Koreksi.</div>' : ''}
    </div>
    <div class="card">
      <h2>Laporan harian</h2>
      ${K.boleh.kelola ? `<label>Tanggal</label><input type="date" value="${L.tanggal}" max="${K.hari}" min="${situs.mulai > K.dari ? situs.mulai : K.dari}"
          onchange="S.kLap.tanggal=this.value;render()">` : `<div class="muted" style="margin-bottom:4px">${fmtTgl(L.tanggal)}</div>`}
      ${L.terakhir ? `<div class="k-terbaru">Terakhir diperbarui <b>${esc(L.terakhir.nama)}</b> pukul ${jamDari(L.terakhir.waktu)}.
          Isi dengan <b>total terbaru hari ini</b>; angka lama akan diganti.</div>`
        : `<div class="k-terbaru">Belum ada laporan ${L.tanggal === K.hari ? 'hari ini' : 'di tanggal ini'}. Isi dengan total sampai saat ini; siapa pun bisa memperbaruinya nanti.</div>`}
      <div class="k-awal">Koin awal hari: <b>${awal == null ? '—' : fmtKoin(awal)}</b></div>
      <div class="k-bagian">1 · Operate hari ini</div>
      <div class="k-lap">${K_OPERATE.map(kKotak).join('')}</div>
      <div class="k-bagian">2 · Susulan <small>pengajuan tanggal sebelumnya yang baru sukses hari ini (belum masuk angka Operate)</small></div>
      ${kSusulanHtml(sid, L.tanggal)}
      <div class="k-bagian">3 · Cek dengan provider <small>opsional · isi Last Coin di provider saat ini</small></div>
      <div class="k-lap k-lap-1">${kKotak('aktual')}</div>
      <label>Catatan (opsional)</label>
      <input id="kCat" maxlength="200" value="${esc(L.catatan || '')}" placeholder="mis. ada selisih 5,000 sedang dicek" oninput="S.kLap.catatan=this.value">
      <div class="k-hasil" id="kHasil"></div>
      <button class="btn" id="kBtn" style="margin-top:12px" onclick="kKirimLap()">${L.ada.length ? 'Perbarui laporan' : 'Simpan laporan'}</button>
    </div>
    <div class="card">
      <h2>Lainnya <span class="muted" style="font-size:13px;font-weight:500">isi koin dari provider / koreksi selisih</span></h2>
      ${lain.length ? `<div class="list" style="margin-bottom:10px">${lain.map(kBarisLain).join('')}</div>` : ''}
      ${kFormLain()}
    </div>`;
  kHitungLap();
}
function kKotak(j){
  const J = K_JENIS[j], L = S.kLap;
  return `<div class="k-lap-item ${J.cls}"><label>${J.cek ? J.label : J.label} <small>${J.ket}</small></label>
    <input id="lap_${j}" inputmode="numeric" autocomplete="off" placeholder="0" value="${L.nilai[j] ? fmtKoin(L.nilai[j]) : ''}" oninput="this._pilih=0;kKetikLap('${j}',this)"
      onblur="this.value=S.kLap.nilai['${j}']?fmtKoin(S.kLap.nilai['${j}']):''" onfocus="this.value=fmtKetik(S.kLap.nilai['${j}']);this.select();this._pilih=1;setTimeout(()=>{if(this._pilih)this.select()},0)"></div>`;
}
function kKetikLap(j, el){
  const n = angkaDari(el.value); S.kLap.nilai[j] = n;
  if (!/\.\d{0,2}$/.test(el.value)) el.value = fmtKetik(n);     // biarkan ".00" yang sedang diketik
  kHitungLap();
}
function kHitungLap(){
  const el = $('#kHasil'); if (!el) return;
  const L = S.kLap, awal = koinAwal(S.kSitus, L.tanggal);
  if (awal == null) return el.innerHTML = '<span class="muted">Tanggal ini sebelum saldo awal situs.</span>';
  const lain = kLainHari(S.kSitus, L.tanggal).reduce((s, t) => s + t.efek, 0);
  const v = j => L.nilai[j] || 0, sus = j => kSusulanHari(S.kSitus, L.tanggal, j).reduce((a, t) => a + t.nominal, 0);
  const r = { awal, k: { dpq: v('dpq'), wdq: v('wdq'), dpm: v('dpm'), wdm: v('wdm'), dps: sus('dps'), wds: sus('wds'), lain } };
  r.akhir = awal - r.k.dpq + r.k.wdq - r.k.dpm + r.k.wdm - r.k.dps + r.k.wds + lain;
  el.innerHTML = `<div class="k-akhir">Sisa koin <b class="${r.akhir < 0 ? 'k-keluar' : ''}">${fmtKoin(r.akhir)}</b></div><div class="muted">${kRumus(r, true)}</div>
    ${kCekProvider(r.akhir, v('aktual'))}`;
}
// bandingkan hitungan dengan Last Coin provider
function kCekProvider(hitung, aktual){
  if (!aktual) return '';
  const sel = aktual - hitung;
  return !sel ? `<div class="k-cek ok">✓ Cocok dengan provider (${fmtKoin(aktual)})</div>`
    : `<div class="k-cek beda">Selisih <b>${fmtEfek(sel)}</b> dengan provider (${fmtKoin(aktual)}).
       ${sel > 0 ? 'Koin di provider lebih banyak: kemungkinan ada <b>withdraw susulan</b> yang belum diisi, atau deposit yang terhitung berlebih.'
                 : 'Koin di provider lebih sedikit: kemungkinan ada <b>deposit susulan</b> yang belum diisi, atau withdraw yang terhitung berlebih.'}</div>`;
}
async function kKirimLap(){
  const L = S.kLap, nilai = {}; K_LAPORAN.forEach(j => nilai[j] = L.nilai[j] || 0);
  if (!L.ada.length && !K_LAPORAN.some(j => nilai[j] && j !== 'aktual')) return toast('Isi minimal satu total');
  const b = $('#kBtn'); b.disabled = true; b.textContent = 'Menyimpan…';
  try {
    K = await KDB().kasirLaporan({ situsId: S.kSitus, shiftId: '', tanggal: L.tanggal, nilai, catatan: (L.catatan || '').trim() });
    K_WAKTU = Date.now(); L.kunci = null;
    toast(`Laporan tersimpan · sisa koin ${fmtKoin(koinSekarang(S.kSitus))}`); render();
  } catch (e) { b.disabled = false; b.textContent = 'Simpan laporan'; toast(e.message); }
}

/* lainnya: isi koin / koreksi (baris satuan, ikut tanggal yang dipilih) */
function kFormLain(){
  const f = S.kLain || (S.kLain = { jenis: 'isi', tanda: 1 });
  return `<div class="chips" style="margin-bottom:4px">
      <button class="chip ${f.jenis === 'isi' ? 'on' : ''}" onclick="S.kLain.jenis='isi';render()">+ Isi koin</button>
      <button class="chip ${f.jenis === 'koreksi' && f.tanda > 0 ? 'on' : ''}" onclick="S.kLain.jenis='koreksi';S.kLain.tanda=1;render()">Koreksi +</button>
      <button class="chip ${f.jenis === 'koreksi' && f.tanda < 0 ? 'on' : ''}" onclick="S.kLain.jenis='koreksi';S.kLain.tanda=-1;render()">Koreksi −</button></div>
    <div class="row" style="align-items:flex-end">
      <div><label>Nominal</label><input id="lnNom" inputmode="numeric" placeholder="0" oninput="if(!/\.\d{0,2}$/.test(this.value))this.value=fmtKetik(angkaDari(this.value))" onblur="this.value=angkaDari(this.value)?fmtKoin(angkaDari(this.value)):''"></div>
      <div><label>Catatan</label><input id="lnCat" maxlength="200" placeholder="${f.jenis === 'isi' ? 'mis. top up dari provider' : 'alasan koreksi'}"></div>
      <div style="flex:none"><button class="btn ghost" id="lnBtn" onclick="kKirimLain()">Simpan</button></div>
    </div>`;
}
async function kKirimLain(){
  const f = S.kLain, n = angkaDari($('#lnNom').value);
  if (!n) return toast('Isi nominal');
  if (f.jenis === 'koreksi' && !$('#lnCat').value.trim()) return toast('Tulis alasan koreksi');
  const b = $('#lnBtn'); b.disabled = true;
  try {
    const t = await KDB().kasirPut({ situsId: S.kSitus, shiftId: '', tanggal: S.kLap.tanggal, jenis: f.jenis,
      nominal: f.jenis === 'koreksi' ? n * (f.tanda < 0 ? -1 : 1) : n, catatan: $('#lnCat').value.trim() });
    K.trx.push(t); toast(`${K_JENIS[t.jenis].label} ${fmtEfek(t.efek)} tersimpan`); render();
  } catch (e) { b.disabled = false; toast(e.message); }
}
function kBarisLain(t){
  return `<div class="item k-trx"><div class="grow"><div class="name"><span class="${K_JENIS[t.jenis].cls}">${K_JENIS[t.jenis].label}</span> ${t.catatan ? '· ' + esc(t.catatan) : ''}</div>
    <div class="sub">oleh ${esc(t.nama)} · ${jamDari(t.waktu)}</div></div>
    <div class="k-nilai"><b class="${t.efek < 0 ? 'k-keluar' : 'k-masuk'}">${fmtEfek(t.efek)}</b></div>
    ${kBolehUbah(t) ? `<button class="btn ghost sm" style="flex:none" onclick="kUbah('${t.id}')">Ubah</button>` : ''}</div>`;
}
function kBolehUbah(t){ return K.boleh.kelola || (t.userId === ME.id && t.tanggal === K.hari); }

/* ---------------- BUKU KOIN (seperti tabel provider: sisa koin di tiap baris) ---------------- */
function kRiwayat(){
  const sid = S.kSitus, tgl = S.kTgl || K.hari, jenis = S.kJenis || 'semua';
  const hari = kBuku(sid).filter(x => x.t.tanggal === tgl);
  const tampil = hari.filter(({ t }) => jenis === 'semua' || kKolomDari(t.jenis) === jenis).reverse();      // terbaru di atas
  const awal = koinAwal(sid, tgl), sisaAkhir = hari.length ? hari[hari.length - 1].sisa : awal;
  $('#sub').innerHTML = `
    ${chipSitus('render()')}
    <div class="card">
      <div class="row" style="align-items:flex-end">
        <div><label>Tanggal</label><input type="date" value="${tgl}" max="${K.hari}" min="${K.dari}" onchange="S.kTgl=this.value;render()"></div>
        <div style="flex:none"><button class="btn ghost" onclick="K=null;render()">⟳ Muat ulang</button></div>
      </div>
      <div class="chips" style="margin:12px 0 0">${[['semua', 'Semua'], ...K_KOLOM.map(([c, l]) => [c, l])].map(([k, l]) =>
        `<button class="chip ${jenis === k ? 'on' : ''}" onclick="S.kJenis='${k}';render()">${l}</button>`).join('')}</div>
    </div>
    <div class="card"><h2>Buku koin ${esc((K.cfg.situs.find(x => x.id === sid) || {}).nama || '')} · ${fmtTglPendek(tgl)}
      <button class="btn ghost sm" style="margin-left:auto;flex:none" onclick="kUnduhBuku()">Unduh CSV</button></h2>
      <div class="k-tbl k-buku-pc"><table class="k-buku">
        <thead><tr><th>No</th><th>Waktu</th><th>Info</th><th>Catatan</th><th>Oleh</th><th>Koin</th><th>Sisa koin</th></tr></thead>
        <tbody>
          <tr class="k-last"><td colspan="6">Sisa terakhir</td><td><b>${sisaAkhir == null ? '—' : fmtKoin(sisaAkhir)}</b></td></tr>
          ${tampil.map(({ t, sisa }, i) => `<tr ${kBolehUbah(t) ? `class="k-klik" onclick="kUbah('${t.id}')"` : ''}>
            <td>${i + 1}</td><td>${jamDari(t.waktu)}</td>
            <td>${K_JENIS[t.jenis] ? K_JENIS[t.jenis].pendek : esc(t.jenis)}</td>
            <td class="k-cat">${esc([t.diajukan ? 'diajukan ' + fmtAju(t.diajukan) : '', t.player, t.catatan].filter(Boolean).join(' · ')) || '—'}${t.diubah ? ' <i class="muted">(diubah)</i>' : ''}</td>
            <td>${esc(t.nama)}</td>
            <td class="${t.efek < 0 ? 'k-keluar' : 'k-masuk'}">${fmtEfek(t.efek)}</td>
            <td>${sisa == null ? '—' : fmtKoin(sisa)}</td></tr>`).join('')}
          <tr class="k-last"><td colspan="6">Koin awal ${fmtTglPendek(tgl)}</td><td>${awal == null ? '—' : fmtKoin(awal)}</td></tr>
        </tbody>
      </table></div>
      <div class="k-buku-hp">
        <div class="k-hp-last"><span>Sisa terakhir</span><b>${sisaAkhir == null ? '—' : fmtKoin(sisaAkhir)}</b></div>
        ${tampil.map(({ t, sisa }) => `<div class="k-hp-row ${kBolehUbah(t) ? 'k-klik' : ''}" ${kBolehUbah(t) ? `onclick="kUbah('${t.id}')"` : ''}>
          <div class="grow"><div class="name"><span class="${K_JENIS[t.jenis] ? K_JENIS[t.jenis].cls : ''}">${K_JENIS[t.jenis] ? K_JENIS[t.jenis].pendek : esc(t.jenis)}</span></div>
            <div class="sub">${jamDari(t.waktu)} · ${esc(t.nama)}${t.catatan || t.player ? ' · ' + esc([t.diajukan ? 'diajukan ' + fmtAju(t.diajukan) : '', t.player, t.catatan].filter(Boolean).join(' · ')) : ''}${t.diubah ? ' · <i>diubah</i>' : ''}</div></div>
          <div class="k-nilai"><b class="${t.efek < 0 ? 'k-keluar' : 'k-masuk'}">${fmtEfek(t.efek)}</b><small>sisa ${sisa == null ? '—' : fmtKoin(sisa)}</small></div>
        </div>`).join('')}
        <div class="k-hp-last"><span>Koin awal ${fmtTglPendek(tgl)}</span><b>${awal == null ? '—' : fmtKoin(awal)}</b></div>
      </div>
      ${tampil.length ? '' : '<div class="empty">Belum ada catatan di tanggal ini</div>'}
      <p class="muted" style="font-size:12.5px;margin-top:10px">Sisa koin = sisa baris sebelumnya ± koin baris itu. Urutan: koin masuk (isi koin, withdraw) lalu koin keluar (deposit), koreksi terakhir.
        ${K.boleh.kelola ? 'Ketuk baris untuk mengubah.' : 'Ketuk baris milikmu (hari ini) untuk mengubah.'}</p>
    </div>`;
}
function kUnduhBuku(){
  const sid = S.kSitus, tgl = S.kTgl || K.hari;
  kUnduhCsv([['No', 'Tanggal', 'Jam', 'Situs', 'Info', 'Catatan', 'Oleh', 'Koin', 'Sisa koin'],
    ...kBuku(sid).filter(x => x.t.tanggal === tgl).map(({ t, sisa }, i) => [i + 1, t.tanggal, jamDari(t.waktu), t.situsNama,
      K_JENIS[t.jenis] ? K_JENIS[t.jenis].pendek : t.jenis, [t.player, t.catatan].filter(Boolean).join(' · '), t.nama, t.efek, sisa ?? ''])],
    `buku_koin_${(K.cfg.situs.find(x => x.id === sid) || {}).nama || 'situs'}_${tgl}.csv`);
}

/* ---------------- UBAH / HAPUS satu baris ---------------- */
function kUbah(id){
  const t = K.trx.find(x => x.id === id); if (!t || !kBolehUbah(t)) return;
  const jenisPilih = [...K_PILIHAN, ...(K_JENIS[t.jenis] && K_JENIS[t.jenis].lama ? [t.jenis] : [])];
  modal(`<h2>Ubah catatan</h2>
    <p class="muted" style="margin-bottom:6px">${esc(t.situsNama)} · ${fmtTglPendek(t.tanggal)}</p>
    <label>Jenis</label><select id="eJenis">${jenisPilih.map(k => `<option value="${k}" ${k === t.jenis ? 'selected' : ''}>${K_JENIS[k].label}</option>`).join('')}</select>
    <label>Nominal ${t.jenis === 'koreksi' ? '(pakai tanda minus untuk mengurangi koin)' : ''}</label>
    <input id="eNom" inputmode="numeric" value="${t.jenis === 'koreksi' ? t.efek : t.nominal}">
    ${K.boleh.kelola ? `<label>Tanggal</label><input id="eTgl" type="date" value="${t.tanggal}" max="${K.hari}">` : ''}
    <label>Catatan</label><input id="eCat" maxlength="200" value="${esc(t.catatan)}">
    <div class="row" style="margin-top:14px">
      <button class="btn ghost danger-t" onclick="kHapus('${t.id}')">Hapus</button>
      <button class="btn" id="eBtn" onclick="kSimpanUbah('${t.id}')">Simpan</button>
    </div>
    <button class="btn ghost" style="margin-top:8px" onclick="closeModal()">Batal</button>`);
}
async function kSimpanUbah(id){
  const t = K.trx.find(x => x.id === id), jenis = $('#eJenis').value;
  const raw = String($('#eNom').value).trim(), minus = /^[-−]/.test(raw), n = angkaDari(raw) * (jenis === 'koreksi' && minus ? -1 : 1);
  if (!n) return toast('Nominal tidak valid');
  const b = $('#eBtn'); b.disabled = true; b.textContent = 'Menyimpan…';
  try {
    const baru = await KDB().kasirPut({ id, situsId: t.situsId, shiftId: t.shiftId || '', jenis, nominal: n,
      tanggal: $('#eTgl') ? $('#eTgl').value : t.tanggal, player: t.player, catatan: $('#eCat').value.trim() });
    K.trx[K.trx.findIndex(x => x.id === id)] = baru;
    if (S.kLap) S.kLap.kunci = null;
    closeModal(); toast('Catatan diubah'); render();
  } catch (e) { b.disabled = false; b.textContent = 'Simpan'; toast(e.message); }
}
async function kHapus(id){
  const t = K.trx.find(x => x.id === id); if (!t) return;
  if (!confirm(`Hapus ${K_JENIS[t.jenis].label} ${fmtKoin(Math.abs(t.efek))} (${t.situsNama}, ${fmtTglPendek(t.tanggal)})? Sisa koin akan dihitung ulang.`)) return;
  try { await KDB().kasirHapus(id); K.trx = K.trx.filter(x => x.id !== id); if (S.kLap) S.kLap.kunci = null; closeModal(); toast('Catatan dihapus'); render(); }
  catch (e) { toast(e.message); }
}

/* ---------------- REKAP per hari ---------------- */
const K_RENTANG = [['6', '7 hari'], ['29', '30 hari'], ['44', 'Semua']];
function kHariList(){
  const n = Number(S.kRentang || '6'), out = [];
  for (let i = 0; i <= n; i++){ const d = new Date(K.hari + 'T12:00'); d.setDate(d.getDate() - i); const t = ymd(d); if (t < K.dari) break; out.push(t); }
  return out;
}
function kRekap(){
  const sid = S.kSitus, situs = K.cfg.situs.find(x => x.id === sid) || {}, rentang = S.kRentang || '6';
  const hari = kHariList().filter(t => t >= situs.mulai).map(t => { const lap = kLapHari(sid, t).sort((a, b) => b.waktu.localeCompare(a.waktu));
    return { t, r: rekapHari(sid, t), baru: lap[0], akt: (lap.find(x => x.jenis === 'aktual') || {}).nominal }; });
  const tgl = S.kTgl || K.hari, semua = K.cfg.situs.map(x => ({ x, r: rekapHari(x.id, tgl) }));
  const adaAwal = semua.filter(b => b.r.awal != null), sum = c => semua.reduce((s, b) => s + (b.r.k[c] || 0), 0);
  $('#sub').innerHTML = `
    ${chipSitus('render()')}
    <div class="card">
      <h2>${esc(situs.nama || '')} · per hari
        <button class="btn ghost sm" style="margin-left:auto;flex:none" onclick="K=null;render()">⟳</button>
        <button class="btn ghost sm" style="flex:none" onclick="kUnduhRekap()">Unduh CSV</button></h2>
      <div class="chips">${K_RENTANG.map(([k, l]) => `<button class="chip ${rentang === k ? 'on' : ''}" onclick="S.kRentang='${k}';render()">${l}</button>`).join('')}</div>
      <div class="k-tbl"><table>
        <thead><tr><th>Tanggal</th><th>Koin awal</th>${K_KOLOM.map(([, l]) => `<th>${l}</th>`).join('')}<th>Sisa koin</th><th>Koin provider</th><th>Selisih</th><th>Diperbarui</th></tr></thead>
        <tbody>${hari.map(({ t, r, baru, akt }) => `<tr class="k-klik" onclick="S.kTgl='${t}';setSub('kasir','riwayat')">
            <td><b>${fmtTglPendek(t)}</b>${t === K.hari ? ' <span class="badge b-info">hari ini</span>' : ''}</td><td>${r.awal == null ? '—' : fmtKoin(r.awal)}</td>
            ${K_KOLOM.map(([c, , s]) => kSel(r.k[c], s, 'td')).join('')}
            <td><b class="${r.akhir < 0 ? 'k-keluar' : ''}">${r.akhir == null ? '—' : fmtKoin(r.akhir)}</b></td>
            <td>${akt ? fmtKoin(akt) : '—'}</td>
            <td>${!akt || r.akhir == null ? '—' : akt === r.akhir ? '<span class="k-masuk">✓ cocok</span>' : `<b class="k-keluar">${fmtEfek(akt - r.akhir)}</b>`}</td>
            <td class="k-oleh">${baru ? esc(baru.nama) + ' · ' + jamDari(baru.waktu) : '<span class="muted">belum ada</span>'}</td></tr>`).join('')
          || `<tr><td colspan="${K_KOLOM.length + 6}" class="muted">Belum ada data</td></tr>`}</tbody>
      </table></div>
      <p class="muted" style="font-size:12.5px;margin-top:10px">Ketuk satu hari untuk melihat buku koinnya. Sisa koin hari ini = koin awal besok.</p>
    </div>
    ${K.cfg.situs.length > 1 ? `<div class="card"><h2>Semua situs
        <input type="date" value="${tgl}" max="${K.hari}" min="${K.dari}" onchange="S.kTgl=this.value;render()" style="margin-left:auto;width:auto;flex:none"></h2>
      <div class="k-tbl"><table>
        <thead><tr><th>Situs</th><th>Awal</th>${K_KOLOM.map(([, l]) => `<th>${l}</th>`).join('')}<th>Sisa</th></tr></thead>
        <tbody>${semua.map(({ x, r }) => `<tr><td><b>${esc(x.nama)}</b></td><td>${r.awal == null ? '—' : fmtKoin(r.awal)}</td>
          ${K_KOLOM.map(([c, , t]) => kSel(r.k[c], t, 'td')).join('')}<td><b class="${r.akhir < 0 ? 'k-keluar' : ''}">${r.akhir == null ? '—' : fmtKoin(r.akhir)}</b></td></tr>`).join('')}</tbody>
        <tfoot><tr><th>Total</th><th>${adaAwal.length ? fmtKoin(adaAwal.reduce((s, b) => s + b.r.awal, 0)) : '—'}</th>${K_KOLOM.map(([c, , t]) => kSel(sum(c), t, 'th')).join('')}
          <th>${adaAwal.length ? fmtKoin(adaAwal.reduce((s, b) => s + b.r.akhir, 0)) : '—'}</th></tr></tfoot>
      </table></div></div>` : ''}`;
}
function kUnduhRekap(){
  const rows = [['Tanggal', 'Situs', 'Koin awal', ...K_KOLOM.map(([, l]) => l), 'Sisa koin', 'Koin provider', 'Selisih', 'Terakhir diperbarui']];
  K.cfg.situs.forEach(x => kHariList().filter(t => t >= x.mulai).forEach(t => { const r = rekapHari(x.id, t), lap = kLapHari(x.id, t).sort((p, q) => q.waktu.localeCompare(p.waktu));
    const b = lap[0], akt = (lap.find(y => y.jenis === 'aktual') || {}).nominal;
    rows.push([t, x.nama, r.awal ?? '', ...K_KOLOM.map(([c]) => r.k[c]), r.akhir ?? '', akt || '', akt && r.akhir != null ? akt - r.akhir : '', b ? b.nama + ' ' + jamDari(b.waktu) : '']); }));
  kUnduhCsv(rows, `rekap_koin_${K.hari}.csv`);
}
function kUnduhCsv(rows, nama){
  const csv = rows.map(a => a.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = nama; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

/* ---------------- PENGATURAN (Master) ---------------- */
function kAtur(){
  const c = S.kCfg || (S.kCfg = JSON.parse(JSON.stringify(K.cfg)));
  const calon = D.users.filter(u => !u.menunggu && u.aktif !== false && peran(u) !== 'master').sort((a, b) => a.nama.localeCompare(b.nama));
  $('#sub').innerHTML = `
    <div class="card">
      <h2>Situs & saldo awal koin</h2>
      <p class="muted" style="margin-bottom:10px">Isi sisa koin tiap situs pada awal tanggal mulai. Setelah itu sisa koin dihitung otomatis dari laporan shift.</p>
      ${c.situs.map((x, i) => `<div class="k-situs">
        <div><label>Nama situs</label><input value="${esc(x.nama)}" maxlength="40" oninput="S.kCfg.situs[${i}].nama=this.value"></div>
        <div><label>Saldo awal koin</label><input inputmode="numeric" value="${fmtKoin(x.saldoAwal)}" oninput="S.kCfg.situs[${i}].saldoAwal=angkaDari(this.value)*(/^[-−]/.test(this.value.trim())?-1:1)"></div>
        <div><label>Mulai tanggal</label><input type="date" value="${x.mulai}" max="${K.hari}" onchange="S.kCfg.situs[${i}].mulai=this.value"></div>
        <button class="btn ghost sm danger-t" style="flex:none;align-self:flex-end" onclick="S.kCfg.situs.splice(${i},1);render()" title="Hapus situs">✕</button>
      </div>`).join('')}
      <button class="btn ghost" style="margin-top:12px" onclick="S.kCfg.situs.push({id:'s-'+uid(),nama:'',saldoAwal:0,mulai:K.hari});render()">+ Tambah situs</button>
    </div>
    <div class="card">
      <h2>Penguji Kasir</h2>
      <p class="muted" style="margin-bottom:10px">Akun yang dicentang bisa memakai Kasir versi uji. Master selalu bisa. Akun lain tetap melihat layar maintenance.</p>
      ${calon.length ? calon.map(u => `<label class="check"><input type="checkbox" ${c.penguji.includes(u.id) ? 'checked' : ''}
          onchange="S.kCfg.penguji=this.checked?[...new Set([...S.kCfg.penguji,'${u.id}'])]:S.kCfg.penguji.filter(x=>x!=='${u.id}')">
          ${esc(u.nama)} <span class="muted">@${esc(u.username)} · ${ROLE_LABEL[peran(u)] || ''}</span></label>`).join('') : '<div class="empty">Belum ada akun lain</div>'}
    </div>
    <div class="row">
      <button class="btn ghost" onclick="S.kCfg=null;render()">Batalkan perubahan</button>
      <button class="btn" id="kAturBtn" onclick="kSimpanAtur()">Simpan pengaturan</button>
    </div>
    <p class="muted" style="font-size:12.5px;margin-top:10px">Mengubah saldo awal atau tanggal mulai akan menghitung ulang semua sisa koin situs itu.</p>`;
}
async function kSimpanAtur(){
  const c = S.kCfg;
  if (!c.situs.length) return toast('Minimal satu situs');
  if (c.situs.some(x => !String(x.nama).trim())) return toast('Nama situs belum diisi');
  const b = $('#kAturBtn'); b.disabled = true; b.textContent = 'Menyimpan…';
  try { await KDB().kasirAtur(c); S.kCfg = null; K = null; if (S.kLap) S.kLap.kunci = null; toast('Pengaturan kasir disimpan'); render(); }
  catch (e) { b.disabled = false; b.textContent = 'Simpan pengaturan'; toast(e.message); }
}

// pratinjau: hapus data contoh di perangkat ini lalu isi ulang contoh awal
function kResetContoh(){
  if (!confirm('Kembalikan data contoh ke awal (150.000 − 50.000 + 500.000)?')) return;
  LS.del(P + 'kasirCfg3'); LS.del(P + 'kasirTrx3'); K = null; S.kCfg = null; S.kLap = null; render();
}

/* ---------------- SUSULAN per transaksi ---------------- */
// "2026-02-28 20:11" → "28/02/2026 20:11"
const fmtAju = v => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/); return m ? `${m[3]}/${m[2]}/${m[1]}${m[4] ? ' ' + m[4] : ''}` : (v || '—'); };
function kSusulanHtml(sid, tgl){
  const f = S.kSus || (S.kSus = { jenis: 'dps' });
  const blok = j => {
    const list = kSusulanHari(sid, tgl, j).sort((a, b) => (a.diajukan || '').localeCompare(b.diajukan || '')), tot = list.reduce((a, t) => a + t.nominal, 0);
    return `<div class="k-sus ${K_JENIS[j].cls}">
      <div class="k-sus-kepala"><b>${K_JENIS[j].label}</b><span>${list.length} transaksi · <b>${fmtKoin(tot)}</b></span></div>
      ${list.length ? `<div class="k-sus-list">${list.map(t => `<div class="k-sus-row">
          <span class="k-sus-w">${fmtAju(t.diajukan)}</span><span class="k-sus-u">${esc(t.player || '—')}</span><span class="k-sus-n">${fmtKoin(t.nominal)}</span>
          ${kBolehUbah(t) ? `<button class="k-sus-x" title="Hapus" onclick="kHapus('${t.id}')">✕</button>` : '<span></span>'}</div>`).join('')}</div>` : ''}
    </div>`;
  };
  return `${blok('dps')}${blok('wds')}
    <div class="k-sus-form">
      <div class="chips" style="margin:0 0 6px">${K_SUSULAN.map(j => `<button class="chip ${f.jenis === j ? 'on' : ''}" onclick="S.kSus.jenis='${j}';render()">${K_JENIS[j].label}</button>`).join('')}</div>
      <div class="k-sus-input">
        <input id="susW" type="datetime-local" value="${esc(f.w || '')}" onchange="S.kSus.w=this.value" title="Waktu pengajuan">
        <input id="susU" maxlength="40" placeholder="Username" value="${esc(f.u || '')}" oninput="S.kSus.u=this.value">
        <input id="susN" inputmode="numeric" placeholder="Nominal" value="${f.n ? fmtKetik(f.n) : ''}" oninput="S.kSus.n=angkaDari(this.value);if(!/\.\d{0,2}$/.test(this.value))this.value=fmtKetik(S.kSus.n)">
        <button class="btn ghost" id="susBtn" onclick="kTambahSusulan()">+ Tambah</button>
      </div>
      <button class="btn ghost sm" style="margin-top:8px" onclick="kTempelSusulan()">📋 Tempel banyak dari spreadsheet</button>
    </div>`;
}
async function kSimpanSusulan(jenis, items, tombol){
  const b = tombol && $(tombol); if (b) b.disabled = true;
  try {
    const r = await KDB().kasirSusulan({ situsId: S.kSitus, tanggal: S.kLap.tanggal, jenis, items });
    K = r.data; K_WAKTU = Date.now(); if (S.kLap) S.kLap.kunci = null;
    toast(`${r.tambah} ${K_JENIS[jenis].label.toLowerCase()} tersimpan${r.lewati ? ` · ${r.lewati} dilewati (sudah ada)` : ''}`);
    return r;
  } catch (e) { if (b) b.disabled = false; toast(e.message); throw e; }
}
async function kTambahSusulan(){
  const f = S.kSus, n = angkaDari($('#susN').value), u = $('#susU').value.trim(), w = $('#susW').value;
  if (!w) return toast('Isi waktu pengajuan');
  if (!u) return toast('Isi username');
  if (!n) return toast('Isi nominal');
  try { await kSimpanSusulan(f.jenis, [{ diajukan: w.replace('T', ' '), player: u, nominal: n }], '#susBtn'); S.kSus = { jenis: f.jenis, w }; render(); } catch (e) {}
}

// tempel dari spreadsheet: tiap baris "2/28/2025 20:11 <tab> dekengan91 <tab> 50,000"
function kBacaTanggal(t){
  const m = String(t).match(/(\d{1,4})[\/.-](\d{1,2})[\/.-](\d{1,4})(?:[ T]+(\d{1,2}):(\d{2})(?::\d{2})?)?/);
  if (!m) return null;
  let [, a, b, c, hh, mm] = m, y, mo, d;
  if (a.length === 4) { y = a; mo = b; d = c; }                       // 2025-02-28
  else {
    y = c.length === 2 ? '20' + c : c;
    if (+a > 12) { d = a; mo = b; } else if (+b > 12) { mo = a; d = b; } else { mo = a; d = b; }   // 2/28/2025 (bulan/tanggal) seperti di spreadsheet
  }
  if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` + (hh ? ` ${String(hh).padStart(2, '0')}:${mm}` : '');
}
function kParseSusulan(teks){
  return String(teks || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map((l, i) => {
    const bagian = l.split(/\t|\s{2,}|\s*;\s*|\s*\|\s*/).map(x => x.trim()).filter(Boolean);
    let w = null, n = 0, ui = [];
    bagian.forEach(x => {
      if (!w && kBacaTanggal(x) && /\d[\/.-]\d/.test(x)) { w = kBacaTanggal(x); return; }
      if (/^[\d.,]+$/.test(x) && !/^\d{1,2}:\d{2}$/.test(x)) { n = angkaDari(x); return; }
      if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(x) && w && w.length === 10) { w += ' ' + x.slice(0, 5).padStart(5, '0'); return; }
      ui.push(x);
    });
    const u = ui.join(' ');
    const salah = !w ? 'waktu pengajuan tidak terbaca' : !u ? 'username kosong' : !n ? 'nominal tidak terbaca' : '';
    return { no: i + 1, asli: l, diajukan: w || '', player: u, nominal: n, salah };
  });
}
function kTempelSusulan(){
  const f = S.kSus;
  modal(`<h2>Tempel susulan</h2>
    <p class="muted" style="margin-bottom:8px">Copy baris dari spreadsheet (kolom: waktu pengajuan · username · nominal), lalu tempel di sini. Satu baris = satu transaksi.</p>
    <div class="chips" style="margin-bottom:6px">${K_SUSULAN.map(j => `<button class="chip ${f.jenis === j ? 'on' : ''}" onclick="S.kSus.jenis='${j}';document.querySelectorAll('#tsJenis .chip').forEach(c=>c.classList.toggle('on',c.dataset.j==='${j}'))" data-j="${j}">${K_JENIS[j].label}</button>`).join('')}</div>
    <textarea id="tsTeks" rows="7" placeholder="2/28/2025 20:11&#9;dekengan91&#9;50,000&#10;2/28/2025 20:11&#9;rungkad7&#9;300,000" oninput="kPratinjauTempel()"></textarea>
    <div id="tsHasil" class="k-ts-hasil"></div>
    <div class="row" style="margin-top:12px">
      <button class="btn ghost" onclick="closeModal()">Batal</button>
      <button class="btn" id="tsBtn" onclick="kSimpanTempel()" disabled>Simpan</button>
    </div>`);
  const ch = document.querySelector('#mdl .chips'); if (ch) ch.id = 'tsJenis';
}
function kPratinjauTempel(){
  const rows = kParseSusulan($('#tsTeks').value), ok = rows.filter(r => !r.salah), tot = ok.reduce((a, r) => a + r.nominal, 0);
  $('#tsHasil').innerHTML = !rows.length ? '' : `
    <div class="k-ts-ring">${ok.length} baris terbaca · total <b>${fmtKoin(tot)}</b>${rows.length - ok.length ? ` · <span class="k-keluar">${rows.length - ok.length} baris bermasalah</span>` : ''}</div>
    <div class="k-tbl"><table class="k-ts-tbl"><thead><tr><th>#</th><th>Waktu pengajuan</th><th>Username</th><th>Nominal</th></tr></thead><tbody>
      ${rows.map(r => r.salah ? `<tr class="k-ts-salah"><td>${r.no}</td><td colspan="3">${esc(r.asli)}<br><small>${r.salah}</small></td></tr>`
        : `<tr><td>${r.no}</td><td>${fmtAju(r.diajukan)}</td><td>${esc(r.player)}</td><td>${fmtKoin(r.nominal)}</td></tr>`).join('')}
    </tbody></table></div>`;
  const b = $('#tsBtn'); b.disabled = !ok.length; b.textContent = ok.length ? `Simpan ${ok.length} baris` : 'Simpan';
}
async function kSimpanTempel(){
  const rows = kParseSusulan($('#tsTeks').value).filter(r => !r.salah);
  if (!rows.length) return;
  try { await kSimpanSusulan(S.kSus.jenis, rows.map(r => ({ diajukan: r.diajukan, player: r.player, nominal: r.nominal })), '#tsBtn'); closeModal(); render(); } catch (e) {}
}
