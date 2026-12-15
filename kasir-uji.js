/* =====================================================================
   KASIR — BUKU KOIN (MODE UJI)
   Hanya terlihat oleh Master + akun penguji yang dicentang Master.
   Karyawan lain tetap melihat layar "maintenance" di menu-kasir.js.

   Sisa koin per situs = saldo awal − Deposit + Withdraw + Isi koin ± Koreksi
   contoh: 150.000 − 50.000 (deposit) + 500.000 (withdraw) = 600.000
   ===================================================================== */
const K_JENIS = {
  dpq:     { label: 'Total deposit QRIS',  pendek: 'DP QRIS',   ket: 'total deposit lewat QRIS · koin keluar',  tanda: -1, cls: 'k-keluar', utama: true, qris: true },
  wdq:     { label: 'Total withdraw QRIS', pendek: 'WD QRIS',   ket: 'total withdraw lewat QRIS · koin masuk',  tanda: 1,  cls: 'k-masuk',  utama: true, qris: true },
  dpm:     { label: 'Deposit manual',      pendek: 'DP manual', ket: 'deposit transfer manual · koin keluar',  tanda: -1, cls: 'k-keluar', utama: true },
  wdm:     { label: 'Withdraw manual',     pendek: 'WD manual', ket: 'withdraw manual · koin masuk',            tanda: 1,  cls: 'k-masuk',  utama: true },
  isi:     { label: 'Isi koin',            pendek: 'Isi koin',  ket: 'tambah stok koin dari provider',          tanda: 1,  cls: 'k-masuk' },
  koreksi: { label: 'Koreksi',             pendek: 'Koreksi',   ket: 'penyesuaian selisih (+ / −)',             tanda: 0,  cls: 'k-koreksi' },
  dp:      { label: 'Deposit',             pendek: 'Deposit',   ket: 'jenis lama',                              tanda: -1, cls: 'k-keluar', lama: true },
  wd:      { label: 'Withdraw',            pendek: 'Withdraw',  ket: 'jenis lama',                              tanda: 1,  cls: 'k-masuk',  lama: true }
};
// kolom rekap: urutan sama dengan tombol input; jenis lama masuk ke kolom manual, isi + koreksi ke "Lainnya"
const K_KOLOM = [['dpq', 'DP QRIS', -1], ['wdq', 'WD QRIS', 1], ['dpm', 'DP manual', -1], ['wdm', 'WD manual', 1], ['lain', 'Lainnya', 0]];
const kKolomDari = j => ({ dp: 'dpm', wd: 'wdm', isi: 'lain', koreksi: 'lain' })[j] || j;
const K_PILIHAN = Object.keys(K_JENIS).filter(k => !K_JENIS[k].lama);
let K = null, K_WAKTU = 0;
// Pratinjau: server belum memakai Code.gs versi Kasir → Master melihat tampilan dengan data contoh di HP ini saja
let K_PRATINJAU = false;
const KDB = () => K_PRATINJAU ? DB_LOKAL : DB;

// ---- jalur data (online: Apps Script, mode coba: disimpan di HP ini) ----
Object.assign(DB_ONLINE, {
  kasirAll:   ()  => api('kasirAll'),
  kasirPut:   o   => api('kasirPut', { obj: o }),
  kasirHapus: id  => api('kasirHapus', { id }),
  kasirAtur:  d   => api('kasirAtur', { data: d })
});
Object.assign(DB_LOKAL, {
  async kasirAll(){
    const hari = today(), cfg = LS.get(P + 'kasirCfg2', null) || { situs: ['pusattogel', 'kapawin69', 'hujanwin', 'kapalwinv2'].map(n => ({ id: 's-' + n, nama: n, saldoAwal: 0, mulai: hari })), penguji: [] };
    if (ONLINE && !LS.get(P + 'kasirCfg2', null)) {                // isi contoh untuk pratinjau: 150.000 − 50.000 + 500.000 = 600.000
      cfg.situs[0].saldoAwal = 150000; LS.set(P + 'kasirCfg2', cfg);
      const w = new Date();
      LS.set(P + 'kasirTrx2', [['dpq', -50000, ''], ['wdq', 500000, '']].map(([j, e, pl], i) => ({ id: 'contoh' + i, tanggal: hari,
        waktu: new Date(w.getTime() - (2 - i) * 600000).toISOString(), situsId: cfg.situs[0].id, situsNama: cfg.situs[0].nama, jenis: j,
        nominal: Math.abs(e), efek: e, player: pl, catatan: 'data contoh', nama: ME.nama, userId: ME.id, diubah: '' })));
    }
    const trx = LS.get(P + 'kasirTrx2', []), basis = {};
    cfg.situs.forEach(x => basis[x.id] = { tanggal: x.mulai, saldo: Number(x.saldoAwal) || 0, mulai: x.mulai });
    return { cfg, basis, trx, hari, dari: '0000-00-00', boleh: { atur: peran(ME) === 'master', kelola: ['master', 'leader'].includes(peran(ME)) } };
  },
  async kasirPut(o){
    const cfg = (await this.kasirAll()).cfg, s = cfg.situs.find(x => x.id === o.situsId);
    if (!s) throw new Error('Situs tidak dikenal');
    const n = Math.round(Number(o.nominal));
    if (!n || (o.jenis !== 'koreksi' && n < 0)) throw new Error('Nominal tidak valid');
    const a = LS.get(P + 'kasirTrx2', []), i = a.findIndex(x => x.id === o.id), lama = i >= 0 ? a[i] : null;
    const t = { id: lama ? lama.id : uid(), tanggal: o.tanggal || (lama ? lama.tanggal : today()), waktu: lama ? lama.waktu : new Date().toISOString(),
      situsId: s.id, situsNama: s.nama, jenis: o.jenis, nominal: o.jenis === 'koreksi' ? n : Math.abs(n), efek: (K_JENIS[o.jenis] || {}).tanda < 0 ? -n : n,
      player: o.player || '', catatan: o.catatan || '', nama: lama ? lama.nama : ME.nama, userId: lama ? lama.userId : ME.id, diubah: lama ? new Date().toISOString() + ' oleh ' + ME.nama : '' };
    if (i >= 0) a[i] = t; else a.push(t);
    LS.set(P + 'kasirTrx2', a); return t;
  },
  async kasirHapus(id){ LS.set(P + 'kasirTrx2', LS.get(P + 'kasirTrx2', []).filter(x => x.id !== id)); return true; },
  async kasirAtur(d){ LS.set(P + 'kasirCfg2', d); catatLokal('Ubah pengaturan kasir', ''); return d; }
});

// Siapa yang melihat Kasir versi uji: Master selalu, akun lain kalau dicentang (server juga memeriksa ulang)
function bolehKasir(){ return !!(D && ME && (D.kasirUji === true || peran(ME) === 'master')); }

const fmtKoin = n => (n < 0 ? '−' : '') + Math.abs(Math.round(n || 0)).toLocaleString('id-ID');
const fmtEfek = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(Math.round(n || 0)).toLocaleString('id-ID');
const angkaDari = v => Number(String(v || '').replace(/[^\d]/g, '')) || 0;

// sisa koin situs di AWAL tanggal tgl (null kalau sebelum saldo awal / di luar data)
function koinAwal(sid, tgl){
  const b = K && K.basis[sid]; if (!b || tgl < b.tanggal) return null;
  return K.trx.reduce((s, t) => t.situsId === sid && t.tanggal >= b.tanggal && t.tanggal < tgl ? s + t.efek : s, b.saldo);
}
const koinSekarang = sid => koinAwal(sid, '9999-12-31');
function rekapHari(sid, tgl){
  const awal = koinAwal(sid, tgl), list = K.trx.filter(t => t.situsId === sid && t.tanggal === tgl);
  const k = { dpq: 0, wdq: 0, dpm: 0, wdm: 0, lain: 0 };
  list.forEach(t => { const c = kKolomDari(t.jenis); k[c] += c === 'lain' ? t.efek : Math.abs(t.efek); });
  const total = list.reduce((s, t) => s + t.efek, 0);
  return { awal, k, n: list.length, akhir: awal == null ? null : awal + total };
}

async function muatKasir(paksa){
  if (K && !paksa && Date.now() - K_WAKTU < 30000) return K;
  try { K = await DB.kasirAll(); K_PRATINJAU = false; }
  catch (e) {
    if (!(ONLINE && peran(ME) === 'master' && /Aksi tidak dikenal/.test(e.message))) throw e;
    K_PRATINJAU = true; K = await DB_LOKAL.kasirAll();           // Code.gs di server belum versi Kasir
  }
  K_WAKTU = Date.now();
  if (!S.kSitus || !K.cfg.situs.some(x => x.id === S.kSitus)) S.kSitus = (K.cfg.situs[0] || {}).id;
  return K;
}

async function pageKasirUji(){
  if (!K) $('#main').innerHTML = '<div class="card empty">Memuat buku koin…</div>';
  try { await muatKasir(); }
  catch (e) { if (S.page !== 'kasir') return; $('#main').innerHTML = `<div class="card empty">${esc(e.message)}<br><br><button class="btn ghost sm" onclick="K=null;render()">Coba lagi</button></div>`; return; }
  if (S.page !== 'kasir') return;
  const tab = [['input', 'Input'], ['rekap', 'Rekap'], ['riwayat', 'Riwayat'], ...(K.boleh.atur ? [['atur', 'Pengaturan']] : [])];
  const t = tabs('kasir', tab);
  $('#main').innerHTML = `
    ${K_PRATINJAU ? `<div class="k-uji k-pratinjau-mode">👀 <b>PRATINJAU</b> · server belum memakai Code.gs versi Kasir. Yang tampil adalah
      <b>data contoh</b> di perangkat ini saja, tidak tersimpan ke database. Pasang Code.gs baru (Deploy → New version) supaya Kasir memakai data asli.
      <button class="btn ghost sm" style="margin-top:8px" onclick="kResetContoh()">Kembalikan data contoh</button></div>`
      : `<div class="k-uji">🧪 <b>MODE UJI</b> · hanya terlihat oleh penguji. Karyawan lain masih melihat layar maintenance.</div>`}
    ${t.html}<div id="sub"></div>`;
  ({ input: kInput, rekap: kRekap, riwayat: kRiwayat, atur: K.boleh.atur ? kAtur : kInput })[t.cur]();
  tengahkanAktif();
}

function chipSitus(fn){
  return `<div class="chips">${K.cfg.situs.map(x => `<button class="chip ${S.kSitus === x.id ? 'on' : ''}" onclick="S.kSitus='${x.id}';${fn}">${esc(x.nama)}</button>`).join('')}</div>`;
}

/* ---------------- INPUT ---------------- */
function kInput(){
  const sid = S.kSitus, situs = K.cfg.situs.find(x => x.id === sid);
  if (!situs) return $('#sub').innerHTML = '<div class="card empty">Belum ada situs. Master bisa menambahkannya di tab Pengaturan.</div>';
  const f = S.kForm || (S.kForm = { jenis: 'dpq', tanda: 1 });
  if (!K_JENIS[f.jenis] || K_JENIS[f.jenis].lama) f.jenis = 'dpq';
  const J = K_JENIS[f.jenis];
  const sisa = koinSekarang(sid), r = rekapHari(sid, K.hari);
  const hariIni = K.trx.filter(t => t.situsId === sid && t.tanggal === K.hari).sort((a, b) => a.waktu < b.waktu ? 1 : -1);
  $('#sub').innerHTML = `
    ${chipSitus('render()')}
    <div class="card k-sisa">
      <div class="muted">Sisa koin ${esc(situs.nama)} saat ini</div>
      <div class="k-angka ${sisa < 0 ? 'minus' : ''}">${sisa == null ? '—' : fmtKoin(sisa)}</div>
      ${r.awal != null ? `<div class="k-rumus">Awal hari ini <b>${fmtKoin(r.awal)}</b>${K_KOLOM.map(([c, l, t]) => !r.k[c] ? '' :
        ` · ${l} <span class="${(t || r.k[c]) < 0 ? 'k-keluar' : 'k-masuk'}">${t < 0 ? '−' + fmtKoin(r.k[c]) : fmtEfek(t ? r.k[c] : r.k[c])}</span>`).join('')}</div>`
        : `<div class="k-rumus">Saldo awal situs ini mulai ${fmtTglPendek(situs.mulai)}</div>`}
      ${sisa < 0 ? '<div class="note" style="margin-top:10px">Sisa koin minus. Cek ulang catatan atau tambahkan Isi koin / Koreksi.</div>' : ''}
    </div>
    <div class="card">
      <h2>Catat transaksi</h2>
      <div class="k-jenis">${K_PILIHAN.filter(k => K_JENIS[k].utama).map(k => { const j = K_JENIS[k]; return `
        <button class="${f.jenis === k ? 'on ' + j.cls : ''}" onclick="S.kForm.jenis='${k}';kSimpanForm();render()"><b>${j.label}</b><small>${j.ket}</small></button>`; }).join('')}</div>
      <div class="k-lain"><span class="muted">Lainnya:</span>${K_PILIHAN.filter(k => !K_JENIS[k].utama).map(k =>
        `<button class="chip ${f.jenis === k ? 'on' : ''}" onclick="S.kForm.jenis='${k}';kSimpanForm();render()" title="${esc(K_JENIS[k].ket)}">${K_JENIS[k].label}</button>`).join('')}</div>
      ${f.jenis === 'koreksi' ? `<div class="chips" style="margin:12px 0 0">
        <button class="chip ${f.tanda > 0 ? 'on' : ''}" onclick="S.kForm.tanda=1;kSimpanForm();render()">+ Tambah koin</button>
        <button class="chip ${f.tanda < 0 ? 'on' : ''}" onclick="S.kForm.tanda=-1;kSimpanForm();render()">− Kurangi koin</button></div>` : ''}
      <label>${J.qris ? J.label : 'Nominal koin'}${J.qris ? ' <span class="muted">(isi total dari laporan QRIS)</span>' : ''}</label>
      <input id="kNom" inputmode="numeric" autocomplete="off" placeholder="0" value="${f.nominal ? fmtKoin(f.nominal) : ''}" oninput="kKetikNominal(this)">
      <div class="k-cepat">${[50000, 100000, 500000, 1000000].map(n => `<button class="chip" onclick="kTambahNominal(${n})">+${fmtKoin(n)}</button>`).join('')}
        <button class="chip" onclick="kTambahNominal(0)">Hapus</button></div>
      <div class="row">
        ${J.qris ? '' : `<div><label>Player / ID (opsional)</label><input id="kPlayer" maxlength="40" value="${esc(f.player || '')}" oninput="S.kForm.player=this.value"></div>`}
        <div><label>Catatan (opsional)</label><input id="kCat" maxlength="200" placeholder="${J.qris ? 'mis. rekap shift pagi' : ''}" value="${esc(f.catatan || '')}" oninput="S.kForm.catatan=this.value"></div>
      </div>
      <div class="k-pratinjau" id="kPra"></div>
      <button class="btn" id="kBtn" style="margin-top:12px" onclick="kKirim()">Simpan</button>
    </div>
    <div class="card"><h2>Hari ini · ${esc(situs.nama)} <span class="muted" style="font-size:13px;font-weight:500">${hariIni.length} transaksi</span></h2>
      ${hariIni.length ? `<div class="list">${hariIni.slice(0, 8).map(kBarisTrx).join('')}</div>
        ${hariIni.length > 8 ? `<button class="btn ghost sm" style="margin-top:10px" onclick="setSub('kasir','riwayat')">Lihat semua di Riwayat</button>` : ''}`
        : '<div class="empty">Belum ada transaksi hari ini</div>'}
    </div>`;
  kPratinjau();
}
function kSimpanForm(){
  const n = $('#kNom'); if (n) S.kForm.nominal = angkaDari(n.value);
}
function kKetikNominal(el){
  const n = angkaDari(el.value); S.kForm.nominal = n;
  el.value = n ? fmtKoin(n) : '';
  kPratinjau();
}
function kTambahNominal(n){
  S.kForm.nominal = n ? (S.kForm.nominal || 0) + n : 0;
  const el = $('#kNom'); el.value = S.kForm.nominal ? fmtKoin(S.kForm.nominal) : ''; kPratinjau();
}
function kEfekForm(){
  const f = S.kForm, n = f.nominal || 0;
  return f.jenis === 'koreksi' ? n * (f.tanda < 0 ? -1 : 1) : n * K_JENIS[f.jenis].tanda;
}
function kPratinjau(){
  const el = $('#kPra'); if (!el) return;
  const sisa = koinSekarang(S.kSitus), e = kEfekForm();
  el.innerHTML = !S.kForm.nominal || sisa == null ? '' :
    `${fmtKoin(sisa)} <span class="${e < 0 ? 'k-keluar' : 'k-masuk'}">${fmtEfek(e)}</span> = sisa koin menjadi <b class="${sisa + e < 0 ? 'k-keluar' : ''}">${fmtKoin(sisa + e)}</b>`;
}
async function kKirim(){
  kSimpanForm();
  const f = S.kForm;
  if (!f.nominal) return toast('Isi nominal koin');
  const b = $('#kBtn'); b.disabled = true; b.textContent = 'Menyimpan…';
  try {
    const t = await KDB().kasirPut({ situsId: S.kSitus, jenis: f.jenis, nominal: f.jenis === 'koreksi' ? f.nominal * (f.tanda < 0 ? -1 : 1) : f.nominal,
      player: K_JENIS[f.jenis].qris ? '' : (f.player || '').trim(), catatan: (f.catatan || '').trim() });
    K.trx.push(t);
    toast(`${K_JENIS[t.jenis].label} ${fmtKoin(Math.abs(t.efek))} tersimpan · sisa ${fmtKoin(koinSekarang(t.situsId))}`);
    S.kForm = { jenis: f.jenis, tanda: 1 };
    render();
  } catch (e) { b.disabled = false; b.textContent = 'Simpan'; toast(e.message); }
}

/* baris transaksi (dipakai di Input & Riwayat) */
function kBolehUbah(t){ return K.boleh.kelola || (t.userId === ME.id && t.tanggal === K.hari); }
function kBarisTrx(t, sisaSesudah){
  const j = K_JENIS[t.jenis] || { label: t.jenis, cls: '' };
  return `<div class="item k-trx">
    <div class="h-jam">${jamDari(t.waktu)}</div>
    <div class="grow">
      <div class="name"><span class="${j.cls}">${j.label}</span> ${t.player ? '· ' + esc(t.player) : ''}</div>
      <div class="sub">${esc(t.situsNama)} · oleh ${esc(t.nama)}${t.catatan ? ' · ' + esc(t.catatan) : ''}${t.diubah ? ' · <i>diubah</i>' : ''}</div>
    </div>
    <div class="k-nilai"><b class="${t.efek < 0 ? 'k-keluar' : 'k-masuk'}">${fmtEfek(t.efek)}</b>${sisaSesudah != null ? `<small>sisa ${fmtKoin(sisaSesudah)}</small>` : ''}</div>
    ${kBolehUbah(t) ? `<button class="btn ghost sm" style="flex:none" onclick="kUbah('${t.id}')">Ubah</button>` : ''}
  </div>`;
}

/* ---------------- UBAH / HAPUS ---------------- */
function kUbah(id){
  const t = K.trx.find(x => x.id === id); if (!t) return;
  modal(`<h2>Ubah transaksi</h2>
    <label>Situs</label><select id="eSitus">${K.cfg.situs.map(x => `<option value="${x.id}" ${x.id === t.situsId ? 'selected' : ''}>${esc(x.nama)}</option>`).join('')}</select>
    <label>Jenis</label><select id="eJenis">${[...K_PILIHAN, ...(K_JENIS[t.jenis] && K_JENIS[t.jenis].lama ? [t.jenis] : [])].map(k => `<option value="${k}" ${k === t.jenis ? 'selected' : ''}>${K_JENIS[k].label}</option>`).join('')}</select>
    <label>Nominal ${t.jenis === 'koreksi' ? '(pakai tanda minus untuk mengurangi koin)' : ''}</label>
    <input id="eNom" inputmode="numeric" value="${t.jenis === 'koreksi' ? t.efek : t.nominal}">
    ${K.boleh.kelola ? `<label>Tanggal</label><input id="eTgl" type="date" value="${t.tanggal}" max="${K.hari}">` : ''}
    <label>Player / ID</label><input id="ePlayer" maxlength="40" value="${esc(t.player)}">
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
    const baru = await KDB().kasirPut({ id, situsId: $('#eSitus').value, jenis, nominal: n, tanggal: $('#eTgl') ? $('#eTgl').value : t.tanggal,
      player: $('#ePlayer').value.trim(), catatan: $('#eCat').value.trim() });
    K.trx[K.trx.findIndex(x => x.id === id)] = baru;
    closeModal(); toast('Transaksi diubah'); render();
  } catch (e) { b.disabled = false; b.textContent = 'Simpan'; toast(e.message); }
}
async function kHapus(id){
  const t = K.trx.find(x => x.id === id); if (!t) return;
  if (!confirm(`Hapus ${K_JENIS[t.jenis].label} ${fmtKoin(Math.abs(t.efek))} (${t.situsNama})? Sisa koin akan dihitung ulang.`)) return;
  try { await KDB().kasirHapus(id); K.trx = K.trx.filter(x => x.id !== id); closeModal(); toast('Transaksi dihapus'); render(); }
  catch (e) { toast(e.message); }
}

/* ---------------- REKAP ---------------- */
function kRekap(){
  const tgl = S.kTgl || K.hari;
  const baris = K.cfg.situs.map(x => ({ x, r: rekapHari(x.id, tgl) }));
  const sum = c => baris.reduce((s, b) => s + (b.r.k[c] || 0), 0);
  const adaAwal = baris.filter(b => b.r.awal != null);
  $('#sub').innerHTML = `
    <div class="card">
      <div class="row" style="align-items:flex-end">
        <div><label>Tanggal</label><input type="date" value="${tgl}" max="${K.hari}" min="${K.dari}" onchange="S.kTgl=this.value;render()"></div>
        <div style="flex:none"><button class="btn ghost" onclick="K=null;render()">⟳ Muat ulang</button></div>
      </div>
    </div>
    <div class="card">
      <h2>Rekap koin ${fmtTgl(tgl)} <button class="btn ghost sm" style="margin-left:auto;flex:none" onclick="kUnduhRekap()">Unduh CSV</button></h2>
      <div class="k-tbl"><table>
        <thead><tr><th>Situs</th><th>Awal</th>${K_KOLOM.map(([, l]) => `<th>${l}</th>`).join('')}<th>Sisa</th></tr></thead>
        <tbody>${baris.map(({ x, r }) => `<tr>
          <td><b>${esc(x.nama)}</b><div class="sub">${r.n} trx</div></td>
          <td>${r.awal == null ? '—' : fmtKoin(r.awal)}</td>
          ${K_KOLOM.map(([c, , t]) => kSel(r.k[c], t, 'td')).join('')}
          <td><b class="${r.akhir < 0 ? 'k-keluar' : ''}">${r.akhir == null ? '—' : fmtKoin(r.akhir)}</b></td></tr>`).join('')}
        </tbody>
        ${K.cfg.situs.length > 1 ? `<tfoot><tr><th>Total</th><th>${adaAwal.length ? fmtKoin(adaAwal.reduce((s, b) => s + b.r.awal, 0)) : '—'}</th>
          ${K_KOLOM.map(([c, , t]) => kSel(sum(c), t, 'th')).join('')}<th>${adaAwal.length ? fmtKoin(adaAwal.reduce((s, b) => s + b.r.akhir, 0)) : '—'}</th></tr></tfoot>` : ''}
      </table></div>
      <div class="k-rumus-list">${baris.filter(b => b.r.awal != null && b.r.n).map(({ x, r }) =>
        `<div><b>${esc(x.nama)}</b>: ${kRumus(r, true)}</div>`).join('')}</div>
    </div>
    ${kRekapKasir(tgl)}`;
}
function kSel(v, t, tag){
  if (!v) return `<${tag}>—</${tag}>`;
  const minus = t < 0 || (t === 0 && v < 0);
  return `<${tag} class="${minus ? 'k-keluar' : 'k-masuk'}">${minus ? '−' : '+'}${fmtKoin(Math.abs(v))}</${tag}>`;
}
function kRekapKasir(tgl){
  const list = K.trx.filter(t => t.tanggal === tgl), per = {};
  list.forEach(t => { const p = per[t.userId] || (per[t.userId] = { nama: t.nama, n: 0, dp: 0, wd: 0 }); p.n++;
    const c = kKolomDari(t.jenis); if (c === 'dpq' || c === 'dpm') p.dp += Math.abs(t.efek); if (c === 'wdq' || c === 'wdm') p.wd += Math.abs(t.efek); });
  const a = Object.values(per).sort((x, y) => y.n - x.n);
  if (!a.length) return '';
  return `<div class="card"><h2>Per kasir</h2><div class="k-tbl"><table>
    <thead><tr><th>Kasir</th><th>Catatan</th><th>Total deposit</th><th>Total withdraw</th></tr></thead>
    <tbody>${a.map(p => `<tr><td>${esc(p.nama)}</td><td>${p.n}</td><td class="k-keluar">${p.dp ? fmtKoin(p.dp) : '—'}</td><td class="k-masuk">${p.wd ? fmtKoin(p.wd) : '—'}</td></tr>`).join('')}</tbody>
  </table></div></div>`;
}
function kUnduhRekap(){
  const tgl = S.kTgl || K.hari;
  const rows = [['Tanggal', 'Situs', 'Awal', ...K_KOLOM.map(([, l]) => l), 'Sisa', 'Jumlah catatan'],
    ...K.cfg.situs.map(x => { const r = rekapHari(x.id, tgl); return [tgl, x.nama, r.awal ?? '', ...K_KOLOM.map(([c]) => r.k[c]), r.akhir ?? '', r.n]; })];
  kUnduhCsv(rows, `rekap_koin_${tgl}.csv`);
}
function kUnduhCsv(rows, nama){
  const csv = rows.map(a => a.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = nama; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

/* ---------------- RIWAYAT ---------------- */
function kRiwayat(){
  const tgl = S.kTgl || K.hari, sid = S.kSitus, jenis = S.kJenis || 'semua', q = (S.kCari || '').trim().toLowerCase();
  const urut = K.trx.filter(t => t.situsId === sid && t.tanggal === tgl).sort((a, b) => a.waktu < b.waktu ? -1 : 1);
  let jalan = koinAwal(sid, tgl);
  const denganSisa = urut.map(t => { if (jalan != null) jalan += t.efek; return { t, sisa: jalan }; }).reverse();
  const tampil = denganSisa.filter(({ t }) => (jenis === 'semua' || t.jenis === jenis) && (!q || [t.player, t.catatan, t.nama].join(' ').toLowerCase().includes(q)));
  $('#sub').innerHTML = `
    ${chipSitus('render()')}
    <div class="card">
      <div class="row" style="align-items:flex-end">
        <div><label>Tanggal</label><input type="date" value="${tgl}" max="${K.hari}" min="${K.dari}" onchange="S.kTgl=this.value;render()"></div>
        <div><label>Cari</label><input id="kCari" value="${esc(S.kCari || '')}" placeholder="Player, catatan, kasir…"
          oninput="S.kCari=this.value;clearTimeout(S.kT);S.kT=setTimeout(()=>{render();const i=$('#kCari');i.focus();i.setSelectionRange(i.value.length,i.value.length)},350)"></div>
      </div>
      <div class="chips" style="margin:12px 0 0">${[['semua', 'Semua'], ...K_PILIHAN.map(k => [k, K_JENIS[k].pendek])].map(([k, l]) =>
        `<button class="chip ${jenis === k ? 'on' : ''}" onclick="S.kJenis='${k}';render()">${l}</button>`).join('')}</div>
    </div>
    <div class="card"><h2>${tampil.length} transaksi
      <button class="btn ghost sm" style="margin-left:auto;flex:none" onclick="kUnduhRiwayat()">Unduh CSV</button></h2>
      ${tampil.length ? `<div class="list">${tampil.map(({ t, sisa }) => kBarisTrx(t, sisa)).join('')}</div>` : '<div class="empty">Tidak ada transaksi</div>'}
      ${koinAwal(sid, tgl) != null ? `<p class="muted" style="font-size:12.5px;margin-top:10px">Koin awal hari itu: ${fmtKoin(koinAwal(sid, tgl))}. Kolom "sisa" = sisa koin setelah transaksi tersebut.</p>` : ''}
    </div>`;
}
function kUnduhRiwayat(){
  const tgl = S.kTgl || K.hari;
  const list = K.trx.filter(t => t.tanggal === tgl).sort((a, b) => a.waktu < b.waktu ? -1 : 1);
  kUnduhCsv([['Tanggal', 'Jam', 'Situs', 'Jenis', 'Efek koin', 'Player / ID', 'Catatan', 'Kasir'],
    ...list.map(t => [t.tanggal, jamDari(t.waktu), t.situsNama, K_JENIS[t.jenis]?.label || t.jenis, t.efek, t.player, t.catatan, t.nama])], `transaksi_koin_${tgl}.csv`);
}

/* ---------------- PENGATURAN (Master) ---------------- */
function kAtur(){
  const c = S.kCfg || (S.kCfg = JSON.parse(JSON.stringify(K.cfg)));
  const calon = D.users.filter(u => !u.menunggu && u.aktif !== false && peran(u) !== 'master').sort((a, b) => a.nama.localeCompare(b.nama));
  $('#sub').innerHTML = `
    <div class="card">
      <h2>Situs & saldo awal koin</h2>
      <p class="muted" style="margin-bottom:10px">Isi sisa koin tiap situs pada awal tanggal mulai. Setelah itu sisa koin dihitung otomatis dari transaksi.</p>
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
  try { await KDB().kasirAtur(c); S.kCfg = null; K = null; toast('Pengaturan kasir disimpan'); render(); }
  catch (e) { b.disabled = false; b.textContent = 'Simpan pengaturan'; toast(e.message); }
}

// pratinjau: hapus data contoh di perangkat ini lalu isi ulang contoh awal
function kResetContoh(){
  if (!confirm('Kembalikan data contoh ke awal (150.000 − 50.000 + 500.000)?')) return;
  LS.del(P + 'kasirCfg2'); LS.del(P + 'kasirTrx2'); K = null; S.kCfg = null; render();
}

// "150.000 − 50.000 (DP QRIS) + 500.000 (WD QRIS) = 600.000"
function kRumus(r, html){
  let out = fmtKoin(r.awal);
  K_KOLOM.forEach(([c, l, t]) => { const v = r.k[c]; if (!v) return;
    const tanda = t === 0 ? (v < 0 ? '−' : '+') : (t < 0 ? '−' : '+');
    out += ` ${tanda} ${fmtKoin(Math.abs(v))}` + (html ? ` <span class="muted">(${l})</span>` : ` (${l})`); });
  return out + ' = ' + (html ? `<b>${fmtKoin(r.akhir)}</b>` : fmtKoin(r.akhir));
}
