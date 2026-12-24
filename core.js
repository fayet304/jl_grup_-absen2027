/* =====================================================================
   ABSENSI KARYAWAN — CORE (inti aplikasi)
   Isi file ini: pengaturan bawaan, database, alat bantu, login, profil,
   tampilan kerangka (menu samping/bawah) dan pemuat menu.
   Menu-menu ada di file terpisah: menu-*.js (daftarnya di menus.js).
   ===================================================================== */

/* ---------- pengaturan bawaan ---------- */
const DEF_SETTINGS = {
  namaUsaha: 'JL GRUP',
  wajibSelfie: true,
  wajibLokasi: false,
  kantorLat: '', kantorLng: '', radius: 100,
  ipCek: false, ipGlobal: []
};
// Hak akses umum (bukan menu). Hak akses "buka menu" dibuat otomatis dari tiap file menu.
const AKSES_UMUM = [
  { id: 'lihatSemua',  label: 'Lihat data semua karyawan',        akses: { leader: true, master: true } },
  { id: 'setujuiIzin', label: 'Setujui / tolak izin tidak masuk', akses: { leader: true, master: true } },
  { id: 'pushDeposit', label: 'Push / tolak deposit pending',     akses: { leader: true, master: true } },
  { id: 'prosesWithdraw', label: 'Proses / tolak withdraw pending', akses: { leader: true, master: true } }
];
// Urutan dari yang paling rendah. "master" selalu punya semua akses.
const ROLE_LABEL = { staff: 'Staff', cs: 'CS', admin: 'Admin', leader: 'Leader', master: 'Master' };
const ROLE_WARNA = { staff: '', cs: 'b-info', admin: 'b-ok', leader: 'b-warn', master: 'b-pur' };
// Nama role versi lama → versi baru (dipakai sampai Code.gs baru memindahkan datanya)
const ROLE_LAMA = { admin: 'master', supervisor: 'leader', karyawan: 'staff' };
function roleBaru(){ return !!(D && D.settings && Number(D.settings.versiRole) >= 2); }
function peran(u){ const r = u && u.role; return roleBaru() ? r : (ROLE_LAMA[r] || r); }
const JENIS_CUTI = ['Sakit', 'Cuti', 'Keperluan keluarga', 'Lainnya'];
const HARI = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const HARI_URUT = [1,2,3,4,5,6,0];
const BULAN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

/* ---------- penyimpanan lokal ---------- */
const LS = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); return true; }catch(e){ return false; } },
  del(k){ try{ localStorage.removeItem(k); }catch(e){} }
};
const P = 'ab2_';

/* =====================================================================
   DATABASE
   - API_URL kosong (di menus.js)  → data tersimpan di browser HP ini saja (mode coba)
   - API_URL berisi link Apps Script → data tersimpan di Google Sheets (semua HP sama)
   Menu cukup memakai: simpan(col, obj) · hapus(col, id) · simpanSetting(s) · simpanRoleDB(r)
   Koleksi: users, divisi, shifts, izinTypes, absen, breaks, cuti (+ settings & roles)
   ===================================================================== */
const KOLEKSI = ['users','divisi','shifts','izinTypes','absen','breaks','cuti'];
const ONLINE = typeof API_URL !== 'undefined' && /^https?:\/\//.test(String(API_URL).trim());

/* ---- mode coba: simpan di browser ---- */
const DB_LOKAL = {
  async info(){
    const adm = LS.get(P + 'users', []).find(u => u.username === 'admin');
    const set = Object.assign({}, DEF_SETTINGS, LS.get(P + 'settings', {}));
    const dft = LS.get(P + 'daftar', {});
    return { namaUsaha: set.namaUsaha, lineKontak: set.lineKontak || '', bukaDaftar: !!(dft.aktif && dft.kode), passAwal: !!adm && adm.pass === await hash('admin123') };
  },
  async login(username, pass){
    const u = LS.get(P + 'users', []).find(x => x.username === username);
    if (!u || u.pass !== pass) throw new Error('Username atau password salah');
    if (u.menunggu) throw new Error('Akun kamu masih menunggu persetujuan atasan');
    if (u.aktif === false) throw new Error('Akun ini dinonaktifkan');
    catatLokal('Login', '', u);
    return { token: 'lokal', userId: u.id };
  },
  async daftarGet(){ return LS.get(P + 'daftar', {}); },
  async resetMinta(d){
    const u = LS.get(P + 'users', []).find(x => x.username === d.username), dv = u && LS.get(P + 'divisi', []).find(x => x.id === u.divisiId);
    if (u && dv && dv.nama.toLowerCase() === String(d.divisi).toLowerCase()) {
      const r = LS.get(P + 'reset', {}); r[u.id] = { nama: u.nama, username: u.username, divisi: dv.nama, kode: String(100000 + Math.floor(Math.random() * 900000)), exp: Date.now() + 9e5, dibuat: new Date().toISOString(), mode: 'atasan' };
      LS.set(P + 'reset', r);
    }
    return { mode: 'atasan' };
  },
  async resetSandi(d){
    const a = LS.get(P + 'users', []), u = a.find(x => x.username === d.username), r = LS.get(P + 'reset', {}), e = u && r[u.id];
    if (!e || e.exp < Date.now()) throw new Error('Kode tidak valid atau sudah kedaluwarsa. Minta kode baru.');
    if (String(d.kode).trim() !== e.kode) throw new Error('Kode verifikasi salah');
    u.pass = d.passBaru; LS.set(P + 'users', a); delete r[u.id]; LS.set(P + 'reset', r); return { nama: u.nama };
  },
  async resetDaftar(){ const r = LS.get(P + 'reset', {}); return Object.keys(r).filter(k => r[k].exp > Date.now()).map(k => Object.assign({ id: k }, r[k])); },
  async resetHapus(id){ const r = LS.get(P + 'reset', {}); delete r[id]; LS.set(P + 'reset', r); return true; },
  async daftarSave(d){
    const kode = String(d.kode || '').trim().toUpperCase();
    if (d.aktif && kode.length < 6) throw new Error('Kode pendaftaran minimal 6 karakter');
    const v = { kode, aktif: !!d.aktif }; LS.set(P + 'daftar', v); return v;
  },
  async daftar(d){
    const cfg = LS.get(P + 'daftar', {}), a = LS.get(P + 'users', []);
    if (!cfg.aktif || !cfg.kode) throw new Error('Pendaftaran sedang ditutup. Hubungi atasan.');
    if (String(d.kode || '').trim().toUpperCase() !== cfg.kode) throw new Error('Kode pendaftaran salah');
    if (a.some(u => u.username === d.username)) throw new Error('Username sudah dipakai, pilih yang lain');
    a.push({ id: uid(), nama: d.nama, username: d.username, pass: d.pass, telp: d.telp, role: 'staff', divisiId: '', shiftId: '',
      ipList: [], wajibAbsen: true, aktif: false, menunggu: true, daftarSendiri: true, dibuat: new Date().toISOString() });
    LS.set(P + 'users', a); return { nama: d.nama, username: d.username };
  },
  async logout(){ catatLokal('Logout', ''); },
  async logGet(){ return LS.get(P + 'log', []); },
  async all(){
    const o = {}; KOLEKSI.forEach(c => o[c] = LS.get(P + c, []));
    o.settings = LS.get(P + 'settings', {}); o.roles = LS.get(P + 'roles', {});
    return o;
  },
  async put(col, obj){
    const a = LS.get(P + col, []);
    const i = a.findIndex(x => x.id === obj.id);
    if (col === 'users' && !obj.pass && i >= 0) obj.pass = a[i].pass;     // password kosong = tidak diganti
    const lama = i >= 0 ? a[i] : null;
    if (i >= 0) a[i] = obj; else a.push(obj);
    if (col === 'cuti') catatLokal(!lama ? 'Ajukan izin tidak masuk' : lama.status !== obj.status ? (obj.status === 'disetujui' ? 'Setujui izin tidak masuk' : 'Tolak izin tidak masuk') : 'Ubah pengajuan izin', obj.jenis + ' · ' + obj.dari + (obj.catatan ? ' · catatan: ' + obj.catatan : ''));
    else if (col !== 'absen' && col !== 'breaks') catatLokal((lama ? 'Ubah ' : 'Tambah ') + (NAMA_KOL[col] || col), obj.nama || '');
    if (LS.set(P + col, a)) return obj;
    if (col === 'absen') { buangFotoLama(a); if (LS.set(P + col, a)) return obj; }
    throw new Error('Memori penyimpanan HP penuh');
  },
  async remove(col, id){
    const a = LS.get(P + col, []), lama = a.find(x => x.id === id);
    LS.set(P + col, a.filter(x => x.id !== id));
    if (lama) catatLokal('Hapus ' + (NAMA_KOL[col] || col), lama.nama || lama.jenis || '');
    return true;
  },
  async saveSettings(s){ LS.set(P + 'settings', s); catatLokal('Ubah pengaturan', ''); return s; },
  async saveRoles(r){ LS.set(P + 'roles', r); catatLokal('Ubah hak akses role', ''); return r; },
  async profil(d){
    const a = LS.get(P + 'users', []), u = a.find(x => x.id === S.session.userId);
    if (!u) throw new Error('Akun tidak ditemukan');
    if (d.passBaru) { if (u.pass !== d.passLama) throw new Error('Password lama salah'); u.pass = d.passBaru; }
    u.nama = d.nama; u.telp = d.telp; LS.set(P + 'users', a);
    return u;
  },
  async lapor(id, jenis){
    const a = LS.get(P + 'absen', []), r = a.find(x => x.id === id);
    if (!r || !r[jenis]) throw new Error('Data absen tidak ditemukan');
    if (!r[jenis].lapor) { r[jenis].lapor = new Date().toISOString(); LS.set(P + 'absen', a); }
    return r;
  },
  async line(){ throw new Error('Notifikasi LINE hanya bisa dipakai setelah tersambung ke database online'); },
  async resetAll(){ try{ Object.keys(localStorage).filter(k => k.startsWith(P)).forEach(k => localStorage.removeItem(k)); }catch(e){} }
};
// Catatan log mode coba (di HP ini saja, 500 terakhir). Mode online dicatat oleh server.
const NAMA_KOL = { users: 'akun', divisi: 'divisi', shifts: 'shift', izinTypes: 'jenis izin keluar', absen: 'data absen', breaks: 'data izin keluar', cuti: 'pengajuan izin' };
function catatLokal(aksi, detail, siapa){
  const u = siapa || ME;
  if (!u) return;                                                   // data awal mode coba tidak dicatat
  const a = LS.get(P + 'log', []);
  a.unshift({ w: new Date().toISOString(), n: u.nama || '-', u: u.username || '', a: aksi, d: detail || '', ip: '' });
  LS.set(P + 'log', a.slice(0, 500));
}
function buangFotoLama(a){
  [...a].sort((x, y) => x.masuk.waktu < y.masuk.waktu ? 1 : -1).slice(40)
    .forEach(r => { if (r.masuk) r.masuk.foto = null; if (r.pulang) r.pulang.foto = null; });
}

/* ---- mode online: Google Apps Script ---- */
let sibuk = 0;
function tandaSibuk(n){ sibuk = Math.max(0, sibuk + n); document.body.classList.toggle('sibuk', sibuk > 0); }
const BACA_SAJA = ['all', 'info'];          // aman diulang otomatis kalau koneksi putus
async function kirimApi(action, data, batasDetik){
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), batasDetik * 1000);
  try {
    return await fetch(String(API_URL).trim(), {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl.signal,
      body: JSON.stringify(Object.assign({ action, token: S.session && S.session.token }, data))
    });
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Server terlalu lama merespons. Coba lagi.');
    throw new Error('Tidak bisa terhubung ke server. Cek internet kamu.');
  } finally { clearTimeout(tm); }
}
// Kalau "wajib IP terdaftar" aktif, setiap permintaan membawa IP saat ini (server mengeceknya)
const wajibIp = () => !!((D && D.settings && D.settings.ipLogin) || (S.infoLogin && S.infoLogin.ipLogin));
async function api(action, data = {}){
  tandaSibuk(1);
  try {
    if (S.session && wajibIp() && action !== 'login' && action !== 'logout' && data.ip === undefined) {
      try { data = Object.assign({}, data, { ip: await ambilIP() }); } catch (e) { data = Object.assign({}, data, { ip: '' }); }
    }
    let r;
    try { r = await kirimApi(action, data, 40); }
    catch (e) {
      if (!BACA_SAJA.includes(action)) throw e;
      await new Promise(ok => setTimeout(ok, 1500));       // coba sekali lagi
      r = await kirimApi(action, data, 40);
    }
    let j;
    try { j = await r.json(); } catch (e) { throw new Error('Balasan server tidak dikenali. Cek API_URL di menus.js.'); }
    if (!j.ok) {
      if (j.error === 'SESI_HABIS') { keluarPaksa('Sesi berakhir, silakan login lagi'); throw new Error('Sesi berakhir'); }
      if (data.ip === '' && /Jaringan tidak bisa dicek/.test(j.error)) throw new Error(TIPS_IP);
      if (String(j.error).indexOf('IP_DITOLAK:') === 0) {
        const ip = String(j.error).split(':').slice(1).join(':');
        keluarPaksa(`Kamu otomatis keluar karena jaringan berubah (IP ${ip} tidak terdaftar). Login lagi dari jaringan kantor.`);
        throw new Error('Sesi berakhir');
      }
      throw new Error(j.error || 'Gagal memproses');
    }
    return j.data;
  } finally { tandaSibuk(-1); }
}
const DB_ONLINE = {
  info:         ()          => api('info'),
  login:        (username, pass, ip) => api('login', { username, pass, ip }),
  logout:       ()          => api('logout').catch(() => {}),
  all:          ()          => api('all'),
  put:          (col, obj)  => api('put', { col, obj }),
  remove:       (col, id)   => api('remove', { col, id }),
  saveSettings: s           => api('saveSettings', { data: s }),
  saveRoles:    r           => api('saveRoles', { data: r }),
  profil:       d           => api('profil', { data: d }),
  line:         (aksi, d)   => api(aksi, { data: d || {} }),
  lapor:        (id, jenis) => api('lapor', { id, jenis }),
  daftar:       d           => api('daftar', { data: d }),
  resetMinta:   d           => api('resetMinta', { data: d }),
  resetSandi:   d           => api('resetSandi', { data: d }),
  resetDaftar:  ()          => api('resetDaftar'),
  resetHapus:   id          => api('resetHapus', { id }),
  daftarGet:    ()          => api('daftarGet'),
  daftarSave:   d           => api('daftarSave', { data: d }),
  logGet:       ()          => api('logGet'),          // lineInfo, lineSave, lineTangkap, lineLepas, lineTes
  async resetAll(){ throw new Error('Mode online: data dihapus langsung dari Google Sheets'); }
};
const DB = ONLINE ? DB_ONLINE : DB_LOKAL;

/* ---- data yang sedang dipakai aplikasi (disimpan di memori, D) ---- */
async function muatData(){
  const raw = await DB.all();
  const o = {};
  KOLEKSI.forEach(c => o[c] = raw[c] || []);
  o.settings = Object.assign({}, DEF_SETTINGS, raw.settings || {});
  o.rolesRaw = raw.roles || {};
  o.kasirUji = raw.kasirUji === true;                  // boleh membuka Kasir versi uji (diputuskan server)
  o.dp = raw.dp || { uji: false, tunggu: 0 };
  o.wp = raw.wp || { boleh: false, tunggu: 0 };            // Withdraw Pending: boleh lihat + jumlah menunggu            // Deposit Pending (mode uji) + jumlah menunggu
  D = o; S.dimuat = Date.now();
  D.roles = gabungRole(o.rolesRaw);                    // setelah D terisi (perlu tahu versi role)
  if (raw.waktuServer) {
    const selisih = Math.round(Math.abs(Date.now() - new Date(raw.waktuServer).getTime()) / 60000);
    if (selisih > 5 && !S.peringatanJam) { S.peringatanJam = true; setTimeout(() => toast(`Jam HP kamu beda ${selisih} menit dari server. Atur jam HP ke otomatis supaya bisa absen.`, 7000), 800); }
  }
}
function gabungRole(r){
  const out = {};
  if (!roleBaru()) {                                               // pengaturan role versi lama
    const L = r || {};
    r = Object.assign({ leader: L.supervisor, staff: L.karyawan, cs: L.karyawan, admin: L.karyawan },
      ...Object.keys(ROLE_LABEL).filter(k => k !== 'admin' && L[k]).map(k => ({ [k]: L[k] })));
  }
  for (const role of Object.keys(ROLE_LABEL)) {
    out[role] = {};
    for (const a of daftarAkses()) {
      const v = r[role] && r[role][a.id];
      out[role][a.id] = role === 'master' ? true                      // master selalu punya semua akses
        : (v !== undefined ? !!v : !!(a.akses || {})[role]);
    }
  }
  return out;
}
async function simpan(col, obj){
  const saved = await DB.put(col, obj);
  const a = D[col], i = a.findIndex(x => x.id === saved.id);
  if (i >= 0) a[i] = saved; else a.push(saved);
  return saved;
}
async function hapus(col, id){
  await DB.remove(col, id);
  D[col] = D[col].filter(x => x.id !== id);
}
async function simpanSetting(s){ D.settings = Object.assign({}, DEF_SETTINGS, await DB.saveSettings(s)); }
async function simpanRoleDB(r){ D.rolesRaw = await DB.saveRoles(r); D.roles = gabungRole(D.rolesRaw); }

/* ---------- helper ---------- */
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
const today = () => ymd(new Date());
const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmtTgl = s => { const [y, m, d] = s.split('-').map(Number); const dt = new Date(y, m - 1, d); return `${HARI[dt.getDay()]}, ${d} ${BULAN[m - 1]} ${y}`; };
const fmtTglPendek = s => { const [, m, d] = s.split('-').map(Number); return `${d} ${BULAN[m - 1]}`; };
const mmss = s => pad(Math.floor(s / 60)) + ':' + pad(s % 60);
const jamDari = iso => hm(new Date(iso));

async function hash(p){
  if (window.crypto && crypto.subtle) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('absen::' + p));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  return 'p:' + p;
}
function toast(msg, ms = 2800){
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), ms);
}
function avatar(u, lg){
  const colors = ['#2563eb','#0891b2','#7c3aed','#d97706','#e11d48','#059669','#4f46e5','#c026d3'];
  let h = 0; for (const c of u.nama) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const ini = u.nama.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  return `<span class="avatar ${lg ? 'lg' : ''}" style="background:${colors[h % colors.length]}">${esc(ini)}</span>`;
}
function badge(text, cls){ return `<span class="badge ${cls || ''}">${esc(text)}</span>`; }
function jarakMeter(lat1, lon1, lat2, lon2){
  const R = 6371000, rad = x => x * Math.PI / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}
function ambilLokasi(){
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('HP tidak mendukung GPS'));
    navigator.geolocation.getCurrentPosition(
      p => res({ lat: p.coords.latitude, lng: p.coords.longitude, akurasi: Math.round(p.coords.accuracy) }),
      e => rej(new Error(e.code === 1 ? 'Izin lokasi ditolak' : 'Lokasi tidak didapat')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}
let IPCACHE = { ip: null, t: 0 };
// IP publik (IPv4) ditanyakan ke beberapa layanan sekaligus; jawaban pertama yang valid dipakai.
// Kalau satu layanan diblokir (pemblokir iklan, DNS pribadi, ISP), layanan lain tetap menjawab.
// 1.1.1.1 berupa alamat angka, jadi tidak ikut terblokir oleh pemblokir berbasis DNS.
const LAYANAN_IP = [
  ['https://1.1.1.1/cdn-cgi/trace', t => (t.match(/^ip=(.+)$/m) || [])[1]],
  ['https://api.ipify.org', t => t],
  ['https://ipv4.icanhazip.com/', t => t],
  ['https://checkip.amazonaws.com/', t => t],
  ['https://www.cloudflare.com/cdn-cgi/trace', t => (t.match(/^ip=(.+)$/m) || [])[1]]
];
const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
async function ambilIP(){
  if (IPCACHE.ip && Date.now() - IPCACHE.t < 60000) return IPCACHE.ip;
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 8000);
  try {
    const ip = await Promise.any(LAYANAN_IP.map(async ([url, ambil]) => {
      const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
      if (!r.ok) throw new Error('status ' + r.status);
      const v = String(ambil(await r.text()) || '').trim();
      if (!IPV4.test(v)) throw new Error('bukan IPv4');
      return v;
    }));
    IPCACHE = { ip, t: Date.now() };
    return ip;
  } catch (e) { throw new Error(TIPS_IP); }
  finally { clearTimeout(tm); ctl.abort(); }
}
const TIPS_IP = 'IP jaringan tidak terbaca. Matikan pemblokir iklan / VPN / "DNS pribadi" di pengaturan HP, lalu coba lagi.';

/* ---------- ikon ---------- */
const sv = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I = {
  dash:   sv('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
  absen:  sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  users:  sv('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.6c2.5.3 4.3 2.1 5 5"/>'),
  kasir:  sv('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/>'),
  logout: sv('<path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M14 16l4-4-4-4M18 12H8"/>')
};
/* =====================================================================
   PENDAFTARAN MENU
   Setiap file menu-*.js memanggil daftarMenu({...}) untuk mendaftarkan diri.
   ===================================================================== */
const MENUS = [];
function daftarMenu(m){
  // m = { id, label, icon, urutan, akses:{staff,cs,admin,leader,master}, render() }
  if (MENUS.some(x => x.id === m.id)) return console.warn('Menu ganda:', m.id);
  MENUS.push(Object.assign({ urutan: 50, akses: { master: true } }, m));
  MENUS.sort((a, b) => a.urutan - b.urutan);
}
// semua hak akses: "buka menu X" + akses umum
function daftarAkses(){
  return [
    ...MENUS.map(m => ({ id: m.id, label: 'Buka menu ' + m.label, akses: m.akses })),
    ...AKSES_UMUM
  ];
}
// Logo brand: diambil dari file LOGO (atur di menus.js). Kalau file belum ada, pakai ikon jam.
function logoBrand(){
  const f = typeof LOGO !== 'undefined' ? LOGO : 'logo.png';
  const v = typeof VERSI !== 'undefined' ? VERSI : '1';
  return `<span class="logo-box"><img src="${f}?v=${v}" alt="Logo" onerror="this.parentNode.classList.add('nologo')">${I.absen}</span>`;
}
const MENU_KELUAR = { id: 'logout', label: 'Keluar', icon: I.logout };

/* ---------- state ---------- */
let D = null, ME = null, PERM = {}, tickTimer = null, camStream = null;
const S = { session: LS.get(P + 'session', null), page: 'dashboard', sub: {}, q: '', divF: '' };

/* ---------- data awal mode coba (sekali saja) ---------- */
async function seedLokal(){
  if (LS.get(P + 'seeded', false)) return;
  const dv = { id: uid(), nama: 'Umum' };
  await DB_LOKAL.put('divisi', dv);
  await DB_LOKAL.put('divisi', { id: uid(), nama: 'Kasir' });
  const sh = { id: uid(), nama: 'Pagi', masuk: '08:00', pulang: '17:00', toleransi: 10, hari: [1,2,3,4,5,6] };
  await DB_LOKAL.put('shifts', sh);
  await DB_LOKAL.put('shifts', { id: uid(), nama: 'Siang', masuk: '14:00', pulang: '22:00', toleransi: 10, hari: [1,2,3,4,5,6] });
  await DB_LOKAL.put('shifts', { id: uid(), nama: 'Malam', masuk: '22:00', pulang: '06:00', toleransi: 10, hari: [0,1,2,3,4,5,6] });
  const izin = [
    ['🚬','Merokok',5,4,'',''], ['🕌','Ibadah',15,5,'',''], ['🚻','Toilet',10,0,'',''],
    ['🍽️','Makan',30,1,'11:00','14:00'], ['📝','Lainnya',10,2,'','']
  ];
  for (const [ikon, nama, durasi, kuota, dari, sampai] of izin)
    await DB_LOKAL.put('izinTypes', { id: uid(), ikon, nama, durasi, kuota, dari, sampai, aktif: true });
  await DB_LOKAL.put('users', {
    id: uid(), nama: 'Administrator', username: 'admin', pass: await hash('admin123'), telp: '',
    role: 'master', divisiId: dv.id, shiftId: sh.id, ipList: [], wajibAbsen: false, aktif: true, dibuat: new Date().toISOString()
  });
  LS.set(P + 'settings', Object.assign(LS.get(P + 'settings', {}), { versiRole: 2 }));
  LS.set(P + 'seeded', true);
}
/* ---------- logika absen ---------- */
const shiftOf = u => D.shifts.find(s => s.id === u.shiftId);
const divOf = u => D.divisi.find(d => d.id === u.divisiId);
const isWorkday = (u, d) => { const sh = shiftOf(u); return !sh || sh.hari.includes(d.getDay()); };
const activeBreak = id => D.breaks.find(b => b.userId === id && !b.selesai);
const deadline = b => new Date(new Date(b.mulai).getTime() + b.durasi * 60000).toISOString();
function openRec(id){
  const now = Date.now();
  return D.absen.filter(r => r.userId === id && r.masuk && !r.pulang && now < (r.shiftEnd
      ? new Date(r.shiftEnd).getTime() + 8 * 3600e3
      : new Date(r.masuk.waktu).getTime() + 20 * 3600e3))
    .sort((a, b) => a.masuk.waktu < b.masuk.waktu ? 1 : -1)[0];
}
const cutiOn = (id, tgl) => D.cuti.find(c => c.userId === id && c.status === 'disetujui' && c.dari <= tgl && c.sampai >= tgl);
function statusUser(u){
  const t = today();
  const rec = openRec(u.id) || D.absen.find(r => r.userId === u.id && r.tanggal === t);
  if (rec) {
    if (rec.pulang) return { k: 'pulang', label: 'Pulang ' + rec.pulang.jam, cls: '', rec };
    const b = activeBreak(u.id);
    if (b) return { k: 'keluar', label: b.ikon + ' ' + b.nama, cls: 'b-pur', rec };
    return { k: 'hadir', label: rec.masuk.status, cls: rec.masuk.terlambat ? 'b-warn' : 'b-ok', rec };
  }
  const c = cutiOn(u.id, t);
  if (c) return { k: 'izin', label: 'Izin ' + c.jenis.toLowerCase(), cls: 'b-info' };
  if (!isWorkday(u, new Date())) return { k: 'libur', label: 'Libur', cls: '' };
  return { k: 'belum', label: 'Belum absen', cls: 'b-bad' };
}
// kotak hitung mundur izin keluar (dipakai Dashboard & Absensi)
function bannerIzin(b){
  return `<div class="banner"><div>${esc(b.ikon)} Sedang izin <b>${esc(b.nama)}</b> sejak ${jamDari(b.mulai)} (jatah ${esc(b.durasi)} menit)</div>
    <div class="cd" data-until="${deadline(b)}">--:--</div>
    <button class="btn" onclick="selesaiIzin()">Saya sudah kembali</button></div>`;
}
const ipAllowedFor = u => (u.ipList && u.ipList.length) ? u.ipList : (D.settings.ipGlobal || []);

/* =====================================================================
   RENDER
   ===================================================================== */
// Dipanggil dari index.html: muat semua file menu dulu, lalu jalankan aplikasi
async function mulai(){
  const versi = typeof VERSI !== 'undefined' ? VERSI : '1';
  const files = typeof DAFTAR_MENU !== 'undefined' ? DAFTAR_MENU : [];
  // semua file menu diunduh bersamaan (lebih cepat), tetap dijalankan berurutan
  // file yang gagal dimuat (mis. tepat saat web sedang diperbarui) dicoba sekali lagi
  const muat = (f, ke) => new Promise(res => {
    const sc = document.createElement('script');
    sc.src = f + '?v=' + versi + (ke ? '&ulang=' + Date.now() : ''); sc.async = false;
    sc.onload = res;
    sc.onerror = () => {
      sc.remove();
      if (!ke) return setTimeout(() => muat(f, 1).then(res), 1500);
      console.error('Gagal memuat ' + f); toast('File ' + f + ' gagal dimuat. Muat ulang halaman.'); res();
    };
    document.body.appendChild(sc);
  });
  await Promise.all(files.map(f => muat(f, 0)));
  if (!ONLINE) await seedLokal();
  render(true);
}

async function render(muatUlang){
  clearInterval(tickTimer);
  if (!S.session) return renderLogin();
  if (!D || muatUlang || !ONLINE) {
    if (ONLINE && !D) $('#app').innerHTML = `<div class="login"><div class="muted">Memuat data…</div></div>`;
    try { await muatData(); }
    catch (e) { if (S.session) renderGagal(e.message); return; }
  }
  document.title = D.settings.namaUsaha;
  ME = D.users.find(u => u.id === S.session.userId && u.aktif !== false);
  if (!ME) return keluarPaksa('Akun tidak ditemukan atau dinonaktifkan');
  PERM = D.roles[peran(ME)] || {};
  // menu bisa disembunyikan sementara (mis. mode uji) lewat tampil() di file menunya
  const menus = [...MENUS.filter(m => PERM[m.id] && (!m.tampil || m.tampil())), MENU_KELUAR];
  if (!menus.some(m => m.id === S.page)) S.page = menus[0].id;
  const nTunggu = (PERM.setujuiIzin && typeof cutiMenunggu === 'function') ? cutiMenunggu().length : 0;
  const nDp = (PERM.pushDeposit && D.dp && D.dp.tunggu) || 0;
  const nWp = (PERM.prosesWithdraw && D.wp && D.wp.tunggu) || 0;
  const angka = { absensi: nTunggu, deppending: nDp, wdpending: nWp };
  const titik = m => angka[m.id] ? `<i class="nav-n">${angka[m.id]}</i>` : '';
  const nav = m => `<button class="nav ${S.page === m.id ? 'on' : ''} ${m.id === 'logout' ? 'out' : ''}" onclick="go('${m.id}')">${m.icon}${titik(m)}<span>${m.label}</span></button>`;
  const title = (MENUS.find(m => m.id === S.page) || {}).label || 'Absensi';
  const nMerah = nTunggu + nDp + nWp;
  // HP: satu tombol menu (☰) di samping profil → panel berisi semua menu
  const ubin = m => `<button class="mnav-item ${S.page === m.id ? 'on' : ''}" onclick="tutupMenuHp();go('${m.id}')">${m.icon}${titik(m)}<span>${m.label}</span></button>`;
  $('#app').innerHTML = `
    <div class="shell">
      <aside class="side">
        <div class="brand">${logoBrand()}<span>${esc(D.settings.namaUsaha)}</span></div>
        <nav style="display:flex;flex-direction:column;gap:4px;flex:1">${menus.map(nav).join('')}</nav>
      </aside>
      <div class="body">
        <header class="top">
          <div><h1>${title}</h1><small>${fmtTgl(today())} · <span data-clock></span></small></div>
          <div style="display:flex;gap:8px;align-items:center">
            ${ONLINE ? `<button class="me refresh" title="Muat ulang data" onclick="render(true)">⟳</button>` : ''}
            <button class="me" onclick="bukaProfil()">${avatar(ME)}<span>${esc(ME.nama.split(' ')[0])}</span></button>
            <button class="me menu-hp" title="Menu" aria-label="Buka menu" onclick="bukaMenuHp()">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
              ${nMerah ? `<i class="nav-n">${nMerah}</i>` : ''}</button>
          </div>
        </header>
        ${ONLINE ? '' : `<div class="mode-coba">Mode coba — data hanya tersimpan di HP ini</div>`}
        <main id="main"></main>
      </div>
      <div class="mnav" id="mnav" onclick="if(event.target===this)tutupMenuHp()">
        <div class="mnav-panel" role="dialog" aria-label="Menu">
          <div class="mnav-kepala">${avatar(ME)}<div class="grow"><b>${esc(ME.nama)}</b><small>${ROLE_LABEL[peran(ME)] || ''} · ${esc(D.settings.namaUsaha)}</small></div>
            <button class="mnav-tutup" aria-label="Tutup menu" onclick="tutupMenuHp()">✕</button></div>
          <div class="mnav-grid">${menus.filter(m => m.id !== 'logout').map(ubin).join('')}</div>
          <button class="mnav-keluar" onclick="tutupMenuHp();go('logout')">${MENU_KELUAR.icon}<span>Keluar</span></button>
        </div>
      </div>
    </div>`;
  const menu = MENUS.find(m => m.id === S.page);
  if (menu) menu.render(); else $('#main').innerHTML = '<div class="card empty">Belum ada menu yang bisa kamu buka. Hubungi admin.</div>';
  tengahkanAktif();
  tick(); tickTimer = setInterval(tick, 1000);
}
function bukaMenuHp(){ const m = $('#mnav'); if (m) { m.classList.add('buka'); document.body.classList.add('mnav-buka'); } }
function tutupMenuHp(){ const m = $('#mnav'); if (m) m.classList.remove('buka'); document.body.classList.remove('mnav-buka'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') tutupMenuHp(); });
// Tab / menu bawah yang sedang dibuka digeser ke tengah (kalau barisnya lebih lebar dari layar HP)
function tengahkanAktif(){
  requestAnimationFrame(() => document.querySelectorAll('.tabs, nav.bottom').forEach(b => {
    const on = b.querySelector('.on'); if (!on || b.scrollWidth <= b.clientWidth) return;
    b.scrollLeft = on.offsetLeft - (b.clientWidth - on.clientWidth) / 2;
  }));
}
function renderGagal(msg){
  $('#app').innerHTML = `<div class="login"><div class="login-box" style="text-align:center">
    <h1 style="font-size:18px;margin-bottom:8px">Gagal memuat data</h1>
    <p class="muted" style="margin-bottom:16px">${esc(msg)}</p>
    <button class="btn" onclick="render(true)">Coba lagi</button>
    <button class="btn ghost" style="margin-top:10px" onclick="keluarPaksa()">Keluar</button></div></div>`;
}
function keluarPaksa(pesan){
  S.session = null; LS.del(P + 'session'); D = null; ME = null; closeModal();
  if (typeof K !== 'undefined') K = null;                          // data kasir akun sebelumnya tidak boleh terbawa
  S.kForm = S.kCfg = S.kCari = S.kLap = S.kLain = null;
  if (typeof DPK !== 'undefined') DPK = null;                      // data deposit pending akun sebelumnya
  S.dpForm = S.dpCfg = null;
  if (typeof WPK !== 'undefined') WPK = null;                      // data withdraw pending akun sebelumnya
  S.wpForm = S.wpCfg = S.wpM = null; S.wpMassal = false;
  if (pesan) toast(pesan, 7000);
  IP_TERAKHIR = null;
  render();
}
function tick(){
  const now = new Date();
  document.querySelectorAll('[data-clock]').forEach(el => el.textContent = hm(now) + ':' + pad(now.getSeconds()));
  document.querySelectorAll('[data-until]').forEach(el => {
    const left = Math.round((new Date(el.dataset.until) - now) / 1000);
    if (left >= 0) { el.textContent = mmss(left); el.classList.remove('over'); }
    else { el.textContent = '+' + mmss(-left) + ' lewat'; el.classList.add('over'); }
  });
}
function go(id){
  if (id === 'logout') return logout();
  S.page = id; render(); window.scrollTo(0, 0);
}
function logout(){
  if (!confirm('Keluar dari akun ini?')) return;
  DB.logout();
  S.page = 'dashboard'; keluarPaksa();
}
function setSub(page, v){ S.sub[page] = v; render(); }
function tabs(page, items){
  const cur = S.sub[page] || items[0][0];
  return { cur, html: `<div class="tabs">${items.map(([k, l]) => `<button class="${cur === k ? 'on' : ''}" onclick="setSub('${page}','${k}')">${l}</button>`).join('')}</div>` };
}
function modal(html){
  closeModal();
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'mdl';
  m.innerHTML = `<div class="sheet">${html}</div>`;
  m.addEventListener('click', e => { if (e.target === m) closeModal(); });
  document.body.appendChild(m);
}
function closeModal(){
  if (camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; }
  $('#mdl')?.remove();
}
function togglePw(id, b){ const i = $('#' + id); i.type = i.type === 'password' ? 'text' : 'password'; b.textContent = i.type === 'password' ? 'Lihat' : 'Tutup'; }

/* =================== LOGIN =================== */
async function renderLogin(){
  let info = { namaUsaha: 'JL GRUP', passAwal: false }, err = '';
  try { info = await DB.info(); } catch (e) { err = e.message; }
  if (S.session) return render(true);           // sudah login saat menunggu
  document.title = info.namaUsaha;
  S.infoLogin = info;
  if (S.layarLogin === 'daftar' && info.bukaDaftar) return renderDaftar();
  if (S.layarLogin === 'reset') return renderReset();
  S.layarLogin = 'login';
  $('#app').innerHTML = `
    <div class="login"><div class="login-box">
      <div class="logo">${logoBrand()}</div>
      <h1>${esc(info.namaUsaha)}</h1>
      <p class="muted">Masuk untuk melanjutkan</p>
      <form onsubmit="doLogin(event)">
        <label>Username</label>
        <input id="lgU" autocomplete="username" autocapitalize="none" spellcheck="false" required>
        <label>Password</label>
        <div class="pw"><input id="lgP" type="password" autocomplete="current-password" required>
          <button type="button" onclick="togglePw('lgP',this)">Lihat</button></div>
        <button class="btn" id="lgBtn" style="margin-top:18px">Masuk</button>
      </form>
      <p class="muted" style="text-align:center;margin-top:14px">Lupa sandi?
        <a href="#" onclick="S.layarLogin='reset';renderReset();return false" style="font-weight:600">Reset di sini</a></p>
      ${info.bukaDaftar ? `<p class="muted" style="text-align:center;margin-top:6px">Belum punya akun?
          <a href="#" onclick="S.layarLogin='daftar';renderDaftar();return false" style="font-weight:600">Daftar di sini</a></p>` : ''}
      ${info.lineKontak ? `<button type="button" class="btn line-btn" data-url="${esc(info.lineKontak)}" onclick="bukaLuar(this.dataset.url)">
          <span class="line-ic">LINE</span> Lupa username / password? Hubungi kami</button>` : ''}
      ${tombolPasangIos()}
      ${err ? `<div class="note" style="margin:16px 0 0">${esc(err)}</div>` : ''}
      ${ONLINE ? '' : `<p class="muted" style="margin-top:14px;text-align:center">Mode coba (belum tersambung database)</p>`}
    </div></div>`;
}
/* =================== RESET SANDI (dari halaman login) =================== */
function renderReset(){
  const info = S.infoLogin || {}, R = S.reset || (S.reset = {});
  const opsi = (info.divisi || []).map(d => `<option ${R.divisi === d ? 'selected' : ''}>${esc(d)}</option>`).join('');
  $('#app').innerHTML = `
    <div class="login"><div class="login-box">
      <div class="logo">${logoBrand()}</div>
      <h1>Reset sandi</h1>
      ${!R.diminta ? `
        <p class="muted">Isi username & divisi kamu, lalu tekan <b>Minta kode</b>.</p>
        <form onsubmit="mintaKodeReset(event)">
          <label>Username</label><input id="rsUser" autocapitalize="none" spellcheck="false" required value="${esc(R.username || '')}">
          <label>Divisi</label>
          ${opsi ? `<select id="rsDiv" required><option value="">— pilih divisi —</option>${opsi}</select>` : `<input id="rsDiv" required value="${esc(R.divisi || '')}">`}
          <button class="btn" id="rsMinta" style="margin-top:18px">Minta kode</button>
        </form>` : `
        <div class="note" style="margin:8px 0 4px">${R.mode === 'bot'
          ? 'Kalau username & divisi cocok, <b>kode verifikasi sudah dikirim ke grup LINE kantor</b>. Buka grup LINE lalu masukkan kodenya di bawah (berlaku 15 menit).'
          : 'Kalau username & divisi cocok, <b>permintaanmu sudah masuk ke atasan</b>. Kabari grup LINE kantor, atasan akan mengirim kode verifikasinya (berlaku 15 menit).'}</div>
        ${R.mode !== 'bot' ? `<button class="btn line-btn" onclick="kabariReset()"><span class="line-ic">LINE</span> Kabari grup LINE</button>` : ''}
        <form onsubmit="kirimReset(event)">
          <label>Username</label><input value="${esc(R.username)}" disabled>
          <label>Kode verifikasi (6 angka)</label>
          <input id="rsKode" inputmode="numeric" maxlength="6" required autocomplete="one-time-code" style="letter-spacing:4px;font-size:18px">
          <label>Password baru</label>
          <div class="pw"><input id="rsPass" type="password" autocomplete="new-password" required placeholder="minimal 6 karakter">
            <button type="button" onclick="togglePw('rsPass',this)">Lihat</button></div>
          <label>Ulangi password baru</label><input id="rsPass2" type="password" autocomplete="new-password" required>
          <button class="btn" id="rsKirim" style="margin-top:18px">Reset sandi</button>
        </form>
        <button class="btn ghost" style="margin-top:10px" onclick="S.reset={username:S.reset.username,divisi:S.reset.divisi};renderReset()">Minta kode lagi</button>`}
      <button class="btn ghost" style="margin-top:10px" onclick="S.layarLogin='login';S.reset=null;renderLogin()">← Kembali ke login</button>
    </div></div>`;
}
async function mintaKodeReset(e){
  e.preventDefault();
  const username = $('#rsUser').value.trim().toLowerCase(), divisi = $('#rsDiv').value.trim(), btn = $('#rsMinta');
  if (!username || !divisi) return toast('Isi username dan divisi');
  btn.disabled = true; btn.textContent = 'Memproses…';
  try {
    const r = await DB.resetMinta({ username, divisi });
    S.reset = { username, divisi, diminta: true, mode: r.mode };
    renderReset();
  } catch (err) { btn.disabled = false; btn.textContent = 'Minta kode'; toast(err.message); }
}
function kabariReset(){
  const R = S.reset || {}, nama = (S.infoLogin || {}).namaUsaha || 'JL GRUP';
  bagikanLine('🔑 Saya @' + R.username + ' (' + R.divisi + ') minta kode reset sandi aplikasi ' + nama + '. Mohon dikirim kodenya. Terima kasih.');
}
async function kirimReset(e){
  e.preventDefault();
  const R = S.reset || {}, kode = $('#rsKode').value.trim(), p1 = $('#rsPass').value, p2 = $('#rsPass2').value, btn = $('#rsKirim');
  if (!/^\d{6}$/.test(kode)) return toast('Kode verifikasi 6 angka');
  if (p1.length < 6) return toast('Password minimal 6 karakter');
  if (p1 !== p2) return toast('Ulangi password tidak sama');
  btn.disabled = true; btn.textContent = 'Memproses…';
  try {
    const r = await DB.resetSandi({ username: R.username, kode, passBaru: await hash(p1) });
    S.reset = null; S.layarLogin = 'login';
    await renderLogin();
    if ($('#lgU')) $('#lgU').value = R.username;
    toast(`Sandi ${r.nama} berhasil diganti. Silakan login.`, 5000);
  } catch (err) { btn.disabled = false; btn.textContent = 'Reset sandi'; toast(err.message); }
}

/* =================== DAFTAR AKUN (oleh karyawan sendiri) =================== */
function renderDaftar(){
  const info = S.infoLogin || { namaUsaha: 'JL GRUP' };
  $('#app').innerHTML = `
    <div class="login"><div class="login-box">
      <div class="logo">${logoBrand()}</div>
      <h1>Daftar akun</h1>
      <p class="muted">${esc(info.namaUsaha)} · isi data kamu, lalu masukkan kode pendaftaran dari atasan.</p>
      <form onsubmit="kirimDaftar(event)">
        <label>Nama lengkap</label><input id="dfNama" autocomplete="name" required maxlength="60">
        <label>Username (untuk login)</label>
        <input id="dfUser" autocapitalize="none" spellcheck="false" required placeholder="huruf kecil/angka, mis. budi.s" maxlength="20">
        <label>No. HP</label><input id="dfTelp" inputmode="tel" autocomplete="tel" maxlength="20">
        <label>Password</label>
        <div class="pw"><input id="dfPass" type="password" autocomplete="new-password" required placeholder="minimal 6 karakter">
          <button type="button" onclick="togglePw('dfPass',this)">Lihat</button></div>
        <label>Ulangi password</label><input id="dfPass2" type="password" autocomplete="new-password" required>
        <label>Kode pendaftaran</label>
        <input id="dfKode" autocapitalize="characters" spellcheck="false" required placeholder="dari atasan" style="text-transform:uppercase;letter-spacing:2px">
        <button class="btn" id="dfBtn" style="margin-top:18px">Daftar</button>
      </form>
      <button class="btn ghost" style="margin-top:10px" onclick="S.layarLogin='login';renderLogin()">← Kembali ke login</button>
    </div></div>`;
}
async function kirimDaftar(e){
  e.preventDefault();
  const nama = $('#dfNama').value.trim(), username = $('#dfUser').value.trim().toLowerCase();
  const p1 = $('#dfPass').value, p2 = $('#dfPass2').value, btn = $('#dfBtn');
  if (nama.length < 2) return toast('Isi nama lengkap');
  if (!/^[a-z0-9._]{3,20}$/.test(username)) return toast('Username 3–20 huruf kecil/angka, tanpa spasi');
  if (p1.length < 6) return toast('Password minimal 6 karakter');
  if (p1 !== p2) return toast('Ulangi password tidak sama');
  btn.disabled = true; btn.textContent = 'Mendaftarkan…';
  try {
    const r = await DB.daftar({ nama, username, telp: $('#dfTelp').value.trim(), pass: await hash(p1), kode: $('#dfKode').value });
    $('#app').innerHTML = `
      <div class="login"><div class="login-box" style="text-align:center">
        <div style="font-size:46px">✅</div>
        <h1 style="margin:8px 0">Pendaftaran terkirim</h1>
        <p class="muted">Terima kasih, <b>${esc(r.nama)}</b>. Akun <b>@${esc(r.username)}</b> sudah tercatat dan sedang <b>menunggu persetujuan atasan</b> (role, divisi & shift diatur oleh atasan).</p>
        <p class="muted" style="margin-top:10px">Kamu bisa login setelah disetujui.</p>
        <button class="btn" style="margin-top:18px" onclick="S.layarLogin='login';renderLogin()">Ke halaman login</button>
      </div></div>`;
  } catch (err) {
    btn.disabled = false; btn.textContent = 'Daftar';
    toast(err.message);
  }
}

/* ---------- lapor ke grup LINE (dikirim oleh akun LINE karyawan sendiri) ---------- */
const pakaiLapor = () => D && D.settings.laporLine !== false;
const laporSemua = () => D && D.settings.laporSemua !== false;      // bawaan: semua absen dilaporkan
const bermasalah = (r, jenis) => jenis === 'masuk' ? !!r.masuk.terlambat : Number(r.pulang.cepat) > 0;
function perluLapor(r, jenis){
  if (!pakaiLapor() || !r || !r[jenis]) return false;
  return laporSemua() || bermasalah(r, jenis);
}
// judul popup / pengingat sesuai status absen
function judulLapor(r, jenis){
  if (jenis === 'masuk') return r.masuk.terlambat ? 'Kamu absen terlambat' : 'Absen masuk tepat waktu';
  return Number(r.pulang.cepat) > 0 ? 'Kamu pulang lebih cepat' : 'Absen pulang tercatat';
}
function teksLapor(r, jenis){
  const u = D.users.find(x => x.id === r.userId) || ME || {};
  const dv = divOf(u), sh = D.shifts.find(x => x.id === r.shiftId);
  const baris = [
    jenis === 'masuk' ? (r.masuk.terlambat ? '⚠️ ABSEN TERLAMBAT' : '✅ ABSEN MASUK')
                      : (Number(r.pulang.cepat) > 0 ? '⏰ PULANG CEPAT' : '🏁 ABSEN PULANG'),
    'Nama: ' + (r.nama || u.nama) + (dv ? ' (' + dv.nama + ')' : ''),
    'Shift: ' + (sh ? sh.nama + ' ' + sh.masuk + '–' + sh.pulang : (r.shiftNama || '-')),
    'Tanggal: ' + fmtTgl(r.tanggal),
    jenis === 'masuk'
      ? 'Masuk: ' + r.masuk.jam + (r.masuk.terlambat ? ' (terlambat ' + (r.masuk.telat || 0) + ' menit)' : ' (tepat waktu)')
      : 'Pulang: ' + r.pulang.jam + (Number(r.pulang.cepat) > 0 ? ' (' + r.pulang.cepat + ' menit sebelum jam pulang)' : ' (sesuai jadwal)'),
    '— dikirim dari aplikasi absensi ' + D.settings.namaUsaha
  ];
  return baris.join('\n');
}
function badgeLapor(r){
  if (!r) return '';
  const js = ['masuk', 'pulang'].filter(j => perluLapor(r, j));
  if (!js.length) return '';
  return js.every(j => r[j].lapor) ? badge('✓ Lapor LINE', 'b-ok') : badge('Belum lapor LINE', 'b-bad');
}
function tawarLapor(id, jenis){
  const r = D.absen.find(x => x.id === id); if (!r) return;
  const grup = D.settings.lineGrupLapor;
  document.querySelectorAll('.toast').forEach(t => t.remove());     // jangan menutupi tombol
  modal(`
    <p style="color:var(--ok);font-weight:600;margin-bottom:6px">✓ Absen ${jenis === 'masuk' ? 'hadir' : 'pulang'} tercatat jam ${esc(r[jenis].jam)}</p>
    <h2>${judulLapor(r, jenis)}</h2>
    <p class="muted">Laporkan ke grup LINE kantor. Pesan di bawah sudah terisi otomatis — tinggal pilih grup lalu tekan Kirim di LINE.</p>
    <pre class="pratinjau">${esc(teksLapor(r, jenis))}</pre>
    <button class="btn line-btn" onclick="laporkan('${id}','${jenis}')"><span class="line-ic">LINE</span> Laporkan ke grup LINE</button>
    ${grup ? `<button class="btn ghost" style="margin-top:10px" data-url="${esc(grup)}" onclick="bukaLuar(this.dataset.url)">Belum masuk grup? Gabung dulu</button>` : ''}
    <button class="btn ghost" style="margin-top:10px" onclick="closeModal()">Nanti saja</button>`);
}
// Kirim teks lewat LINE milik pengguna sendiri.
// HP: langsung membuka aplikasi LINE dengan pesan terisi.
// Laptop/PC: LINE untuk PC tidak mendukung link "share", jadi pesan disalin otomatis lalu tinggal ditempel.
const DI_HP = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
/* ---------- iPhone / iPad: pasang ke layar utama ---------- */
const DI_IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const SUDAH_TERPASANG = !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
const IOS_BROWSER_LAIN = DI_IOS && /CriOS|FxiOS|EdgiOS|OPiOS|Line\/|FBAN|FBAV|Instagram/i.test(navigator.userAgent);
const perluPasangIos = () => DI_IOS && !SUDAH_TERPASANG;
const IKON_BAGIKAN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:18px;height:18px;vertical-align:-3px"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
const IKON_TAMBAH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="width:18px;height:18px;vertical-align:-3px"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
function panduanIos(){
  const lain = IOS_BROWSER_LAIN;
  modal(`<div style="text-align:center;margin-bottom:6px"><img src="apple-touch-icon.png?v=2" alt="" style="width:64px;height:64px;border-radius:15px;box-shadow:0 8px 20px rgba(0,0,0,.4)"></div>
    <h2 style="text-align:center;margin-bottom:4px">Pasang di iPhone / iPad</h2>
    <p class="muted" style="text-align:center;margin-bottom:14px">Aplikasi akan muncul di layar utama dan terbuka layar penuh, tanpa App Store.</p>
    ${lain ? `<div class="note">Kamu sedang membuka lewat aplikasi lain (bukan Safari). Salin alamat ini lalu buka di <b>Safari</b> dulu:
      <div style="display:flex;gap:8px;margin-top:8px"><input readonly value="${esc(location.origin + location.pathname)}" style="font-size:16px">
      <button class="btn sm" style="flex:none" onclick="salinTeks('${esc(location.origin + location.pathname)}').then(()=>toast('Alamat disalin'))">Salin</button></div></div>` : ''}
    <ol class="langkah">
      <li>Buka web ini di <b>Safari</b>.</li>
      <li>Ketuk tombol <b>Bagikan</b> ${IKON_BAGIKAN} (di bawah layar iPhone, atau kanan atas di iPad).</li>
      <li>Gulir ke bawah, pilih <b>Tambahkan ke Layar Utama</b> ${IKON_TAMBAH}.</li>
      <li>Ketuk <b>Tambah</b> di kanan atas.</li>
      <li>Buka aplikasi <b>JL GRUP</b> dari layar utama, lalu login sekali lagi.</li>
    </ol>
    <p class="muted" style="font-size:12.5px;margin-top:10px">Izinkan kamera & lokasi saat diminta, supaya bisa absen selfie.</p>
    <button class="btn" style="margin-top:14px" onclick="closeModal()">Mengerti</button>
    ${S.session ? '' : `<button class="btn ghost" style="margin-top:8px" onclick="LS.set(P+'tutupIos',1);closeModal();render()">Jangan tampilkan lagi</button>`}`);
}
function tombolPasangIos(){
  if (!perluPasangIos() || LS.get(P + 'tutupIos', 0)) return '';
  return `<button type="button" class="btn ghost pasang-ios" onclick="panduanIos()">${IKON_TAMBAH} Pasang di layar utama iPhone</button>`;
}
async function salinTeks(teks){
  try { await navigator.clipboard.writeText(teks); return true; }
  catch (e) {
    const t = document.createElement('textarea'); t.value = teks; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (x) {}
    t.remove(); return ok;
  }
}
async function bagikanLine(teks){
  const web = 'https://line.me/R/share?text=' + encodeURIComponent(teks);
  if (/Android/i.test(navigator.userAgent)) {
    location.href = 'intent://line.me/R/share?text=' + encodeURIComponent(teks) +
      '#Intent;scheme=https;package=jp.naver.line.android;S.browser_fallback_url=' + encodeURIComponent(web) + ';end';
    toast('Pilih grup kantor di LINE, lalu tekan Kirim', 5000);
    return;
  }
  if (DI_HP) { const w = window.open(web, '_blank'); if (!w) location.href = web; toast('Pilih grup kantor di LINE, lalu tekan Kirim', 5000); return; }
  const ok = await salinTeks(teks);
  S.teksLine = teks;
  modal(`
    <h2>${ok ? '✓ Pesan sudah disalin' : 'Salin pesan ini'}</h2>
    <p class="muted">LINE untuk laptop/PC tidak bisa dibuka langsung dari browser dengan pesan terisi. Caranya:</p>
    <ol class="muted" style="padding-left:18px;line-height:1.8;margin:8px 0">
      <li>Buka aplikasi <b>LINE</b> di PC (tombol di bawah, atau dari menu Start / Dock).</li>
      <li>Pilih <b>grup kantor</b>.</li>
      <li>Klik kolom ketik, tekan <b>Ctrl + V</b> (Mac: <b>⌘ + V</b>), lalu <b>Enter</b>.</li>
    </ol>
    <pre class="pratinjau">${esc(teks)}</pre>
    <a class="btn line-btn" href="line://" style="text-decoration:none"><span class="line-ic">LINE</span> Buka aplikasi LINE</a>
    <button class="btn ghost" style="margin-top:10px" onclick="salinTeks(S.teksLine).then(ok => toast(ok ? 'Pesan disalin' : 'Gagal menyalin — blok teksnya lalu salin manual'))">Salin lagi</button>
    <button class="btn ghost" style="margin-top:10px" onclick="closeModal()">Selesai</button>`);
}
async function laporkan(id, jenis){
  const r = D.absen.find(x => x.id === id); if (!r) return;
  closeModal();
  await bagikanLine(teksLapor(r, jenis));
  try {
    const baru = await DB.lapor(id, jenis);
    const i = D.absen.findIndex(x => x.id === id); if (i >= 0) D.absen[i] = baru;
  } catch (e) { r[jenis].lapor = new Date().toISOString(); }   // server lama: cukup ditandai di HP ini
  if (S.page === 'absensi') render();
}

// buka link luar (LINE, dll.) — di aplikasi Android diteruskan ke aplikasinya
function bukaLuar(url, langsung){
  url = String(url || '').trim(); if (!url || /^(javascript|data|vbscript):/i.test(url)) return;
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  if (!langsung && !DI_HP && /^https?:\/\/(line\.me|lin\.ee)\//i.test(url)) {
    S.urlLine = url;
    return modal(`
      <h2>Buka di LINE</h2>
      <p class="muted">Di laptop/PC, link LINE menampilkan <b>kode QR</b> (bukan langsung membuka aplikasi). Pilih salah satu:</p>
      <ol class="muted" style="padding-left:18px;line-height:1.8;margin:8px 0">
        <li><b>Paling mudah:</b> buka link, lalu scan kode QR-nya dengan aplikasi LINE di HP.</li>
        <li>Atau buka aplikasi LINE di PC dan cari grup / kontak kantor secara manual.</li>
      </ol>
      <button class="btn line-btn" onclick="bukaLuar(S.urlLine, true);closeModal()"><span class="line-ic">LINE</span> Buka link (kode QR)</button>
      <a class="btn ghost" href="line://" style="margin-top:10px;text-decoration:none">Buka aplikasi LINE di PC</a>
      <button class="btn ghost" style="margin-top:10px" onclick="closeModal()">Tutup</button>`);
  }
  const w = window.open(url, '_blank');
  if (w) { try { w.opener = null; } catch (e) {} } else location.href = url;
}
async function doLogin(e){
  e.preventDefault();
  const u = $('#lgU').value.trim().toLowerCase(), p = $('#lgP').value, btn = $('#lgBtn');
  btn.disabled = true; btn.textContent = 'Memeriksa…';
  try {
    let ip = '';
    if (S.infoLogin && S.infoLogin.ipLogin) {
      btn.textContent = 'Mengecek jaringan…';
      try { ip = await ambilIP(); } catch (er) { ip = ''; }   // tetap kirim: server yang memutuskan (Master tetap bisa masuk)
      btn.textContent = 'Memeriksa…';
    }
    let r;
    try { r = await DB.login(u, await hash(p), ip); }
    catch (er) { if (!ip && /Jaringan tidak bisa dicek/.test(er.message)) throw new Error(TIPS_IP); throw er; }
    S.session = { token: r.token, userId: r.userId }; LS.set(P + 'session', S.session);
    IP_TERAKHIR = ip || null;
    S.page = 'dashboard'; S.sub = {}; D = null;
    render(true);
  } catch (err) {
    btn.disabled = false; btn.textContent = 'Masuk';
    toast(err.message);
  }
}

/* =================== PROFIL SAYA =================== */
function bukaProfil(){
  const dv = divOf(ME), sh = shiftOf(ME);
  modal(`
    <div style="display:flex;gap:12px;align-items:center;margin-bottom:6px">${avatar(ME, true)}
      <div><h2 style="margin:0">${esc(ME.nama)}</h2>
      <div class="sub">@${esc(ME.username)} · ${ROLE_LABEL[peran(ME)] || ME.role} · ${esc(dv?.nama || 'Tanpa divisi')} · Shift ${esc(sh?.nama || '-')}</div></div></div>
    <label>Nama</label><input id="pfNama" value="${esc(ME.nama)}">
    <label>No. HP</label><input id="pfTelp" inputmode="tel" value="${esc(ME.telp || '')}">
    <label>Password lama (isi kalau mau ganti password)</label><input id="pfOld" type="password">
    <label>Password baru</label><input id="pfNew" type="password" placeholder="minimal 6 karakter">
    <div class="row" style="margin-top:16px">
      <button class="btn ghost" onclick="closeModal()">Tutup</button>
      <button class="btn" onclick="simpanProfil()">Simpan</button>
    </div>
    ${perluPasangIos() ? `<button class="btn ghost" style="margin-top:10px" onclick="panduanIos()">${IKON_TAMBAH} Pasang di layar utama iPhone</button>` : ''}`);
}
async function simpanProfil(){
  const nama = $('#pfNama').value.trim(); if (!nama) return toast('Nama wajib diisi');
  const oldP = $('#pfOld').value, newP = $('#pfNew').value;
  if ((oldP || newP) && newP.length < 6) return toast('Password baru minimal 6 karakter');
  const u = await DB.profil({ nama, telp: $('#pfTelp').value.trim(),
    passLama: newP ? await hash(oldP) : '', passBaru: newP ? await hash(newP) : '' });
  const i = D.users.findIndex(x => x.id === u.id); if (i >= 0) D.users[i] = u;
  closeModal(); toast('Profil disimpan'); render();
}

/* ---------- penanganan error & muat ulang otomatis ---------- */
window.addEventListener('unhandledrejection', e => {
  const m = e.reason && e.reason.message;
  if (m && m !== 'Sesi berakhir') toast(m);
});
function bolehSegarkan(batas){
  return ONLINE && S.session && D && !$('#mdl') && document.visibilityState === 'visible'
    && Date.now() - (S.dimuat || 0) > batas
    && (S.page === 'dashboard' || (S.page === 'absensi' && S.sub.absensi !== 'cuti'));
}
setInterval(() => { if (bolehSegarkan(45000) && S.page === 'dashboard') render(true); }, 15000);
document.addEventListener('visibilitychange', () => { if (bolehSegarkan(20000)) render(true); });

/* ---------- pantau IP selama login (kalau "wajib IP terdaftar" aktif) ---------- */
// Tiap 1 menit & tiap aplikasi dibuka lagi: ambil IP; kalau berubah, minta server memeriksa.
// Server mengeluarkan akun otomatis kalau IP barunya tidak terdaftar. Master tidak dicek.
let IP_TERAKHIR = null;
async function pantauIp(){
  if (!ONLINE || !S.session || !D || !ME || !wajibIp() || peran(ME) === 'master') return;
  let ip;
  try { IPCACHE.t = 0; ip = await ambilIP(); } catch (e) { return; }      // internet putus sesaat: coba lagi nanti
  if (ip === IP_TERAKHIR) return;
  try { await api('cekIp', { ip }); IP_TERAKHIR = ip; } catch (e) {}
}
setInterval(pantauIp, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pantauIp(); });
