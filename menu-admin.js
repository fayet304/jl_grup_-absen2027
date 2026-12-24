/* =====================================================================
   MENU ADMIN — kartu berisi tombol link
   Alamat link tidak ditampilkan; tombol langsung membuka tujuannya.
   Admin (yang punya akses menu Karyawan) bisa menambah / mengubah
   kartu dan tombol lewat tombol "Atur link".
   Data tersimpan di pengaturan (settings.linkPanel) — tidak perlu ubah Code.gs.
   ===================================================================== */
daftarMenu({
  id: 'admin', label: 'Admin', urutan: 35,
  icon: sv('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 17.5h7M17.5 14v7"/>'),
  akses: { staff: true, cs: true, admin: true, leader: true, master: true },
  render: pageAdminLink
});

// Isi awal (dipakai sampai admin menyimpan sendiri). Link diisi lewat tombol "Atur link".
const LINK_AWAL = (() => {
  const situs = ['pusattogel', 'kapalwin69', 'hujanwin', 'kapalwinv2'];
  const kartu = (id, ikon, judul, nama) => ({ id, ikon, judul, tombol: nama.map(n => ({ id: uid(), nama: n, url: '' })) });
  return [
    kartu('k-admin',     '🛠️', 'Panel Admin',     situs),
    kartu('k-garuda',    '🦅', 'Panel Garuda',    situs),
    kartu('k-livechat',  '💬', 'Livechat',        situs),
    kartu('k-talkto',    '📞', 'Talk.to',         situs),
    kartu('k-qris',      '💳', 'Panel QRIS',      ['kitatrus', 'xpay', 'minera pay', 'minera orion']),
    kartu('k-chatgacor', '🗨️', 'Panel Chatgacor', situs)
  ];
})();

let linkEdit = false;
// Daftar yang tersimpan + kartu bawaan baru yang belum ada (kecuali yang sengaja dihapus admin)
function daftarLink(){
  const simpanan = D.settings.linkPanel;
  if (!simpanan) return JSON.parse(JSON.stringify(LINK_AWAL));
  const list = JSON.parse(JSON.stringify(simpanan)), dihapus = D.settings.linkHapus || [];
  LINK_AWAL.forEach(k => {
    const ada = list.some(x => x.id === k.id || String(x.judul).trim().toLowerCase() === k.judul.toLowerCase());
    if (!ada && !dihapus.includes(k.id)) list.push(JSON.parse(JSON.stringify(k)));
  });
  return list;
}
async function simpanLink(list){
  await simpanSetting(Object.assign({}, D.settings, { linkPanel: list }));
}

function pageAdminLink(){
  pasangCssLink();
  const bisaAtur = !!PERM.karyawan;
  const list = daftarLink();
  $('#main').innerHTML = `
    ${bisaAtur ? `<div class="row" style="margin-bottom:14px;align-items:center">
      <p class="muted" style="flex:1">${linkEdit ? 'Mode atur: ketuk tombol untuk mengubah nama & link.' : 'Ketuk tombol untuk membuka halaman tujuan.'}</p>
      <button class="btn ${linkEdit ? '' : 'ghost'} sm" style="flex:none" onclick="linkEdit=!linkEdit;render()">${linkEdit ? '✓ Selesai' : '⚙ Atur link'}</button>
    </div>` : ''}
    ${bisaAtur && linkEdit ? `<div class="card" style="padding:12px 16px">
      <label class="check" style="margin:0"><input type="checkbox" ${pakaiChrome() ? 'checked' : ''} onchange="aturChrome(this.checked)">
        Di aplikasi Android JL, buka link di aplikasi Chrome (bukan di dalam aplikasi JL)</label>
    </div>` : ''}
    <div class="link-grid">
      ${list.map((k, ki) => `
        <div class="card link-card">
          <h2><span>${esc(k.ikon || '🔗')} ${esc(k.judul)}</span>
            ${linkEdit ? `<span class="acts">
              ${ki > 0 ? `<button class="btn ghost sm" onclick="geserKartu('${k.id}',-1)" title="Naik">↑</button>` : ''}
              <button class="btn ghost sm" onclick="formKartu('${k.id}')">Ubah</button></span>` : ''}
          </h2>
          <div class="link-btns">
            ${k.tombol.map(t => `<button class="link-btn ${!t.url && !linkEdit ? 'kosong' : ''}" onclick="${linkEdit ? `formTombol('${k.id}','${t.id}')` : `bukaLink('${k.id}','${t.id}')`}">
                <span>${esc(t.nama)}</span>${linkEdit ? '<small>✏️</small>' : (t.url ? '<small>↗</small>' : '<small>belum diatur</small>')}
              </button>`).join('')}
            ${linkEdit ? `<button class="link-btn tambah" onclick="formTombol('${k.id}')">+ Tombol</button>` : ''}
          </div>
        </div>`).join('')}
      ${linkEdit ? `<button class="card link-card tambah-kartu" onclick="formKartu()">+ Tambah kartu</button>` : ''}
    </div>
    ${!list.length && !linkEdit ? '<div class="card empty">Belum ada link.</div>' : ''}`;
}

function cariLink(list, kid, tid){
  const k = list.find(x => x.id === kid);
  return { k, t: k && tid ? k.tombol.find(x => x.id === tid) : null };
}
// Apakah web sedang dibuka dari aplikasi Android JL (bukan dari browser biasa)?
const DI_APK_ANDROID = (() => {
  try {
    if (!/Android/i.test(navigator.userAgent)) return false;
    if (document.referrer.indexOf('android-app://') === 0) sessionStorage.setItem('jl_apk', '1');
    return sessionStorage.getItem('jl_apk') === '1' || matchMedia('(display-mode: standalone)').matches;
  } catch (e) { return false; }
})();
const pakaiChrome = () => D.settings.linkChrome !== false;      // bawaan: aktif

// Link "intent" Android: menyuruh HP membuka link di aplikasi Chrome, bukan di dalam aplikasi JL
function linkChrome(url){
  const u = new URL(url);
  return 'intent://' + u.host + u.pathname + u.search +          // bagian #... dibuang supaya format intent tidak rusak
    '#Intent;scheme=' + u.protocol.replace(':', '') + ';package=com.android.chrome;' +
    'S.browser_fallback_url=' + encodeURIComponent(url) + ';end';
}

function bukaLink(kid, tid){
  const { t } = cariLink(daftarLink(), kid, tid);
  if (!t || !t.url) return toast('Link belum diatur oleh admin');
  let url = t.url.trim();
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  if (DI_APK_ANDROID && pakaiChrome()) {
    try { location.href = linkChrome(url); return; } catch (e) {}
  }
  const w = window.open(url, '_blank');
  if (w) { try { w.opener = null; } catch (e) {} }
  else toast('Browser memblokir tab baru. Izinkan pop-up untuk situs ini.');
}

async function aturChrome(v){
  await simpanSetting(Object.assign({}, D.settings, { linkChrome: !!v }));
  toast(v ? 'Link akan dibuka di aplikasi Chrome' : 'Link dibuka di dalam aplikasi JL'); render();
}

/* ---- atur kartu ---- */
function formKartu(kid){
  const k = kid ? cariLink(daftarLink(), kid).k : { ikon: '🔗', judul: '' };
  modal(`
    <h2>${kid ? 'Ubah kartu' : 'Tambah kartu'}</h2>
    <div class="row">
      <div style="flex:0 0 80px"><label>Ikon</label><input id="lkIkon" value="${esc(k.ikon || '')}" maxlength="4" style="text-align:center;font-size:20px"></div>
      <div><label>Judul kartu</label><input id="lkJudul" value="${esc(k.judul)}" placeholder="mis. Panel Admin"></div>
    </div>
    <div class="row" style="margin-top:16px">
      <button class="btn ghost" onclick="closeModal()">Batal</button>
      <button class="btn" onclick="simpanKartu('${kid || ''}')">Simpan</button>
    </div>
    ${kid ? `<button class="btn ghost danger-t" style="margin-top:10px" onclick="hapusKartu('${kid}')">Hapus kartu beserta tombolnya</button>` : ''}`);
}
async function simpanKartu(kid){
  const judul = $('#lkJudul').value.trim(); if (!judul) return toast('Judul wajib diisi');
  const list = daftarLink(), ikon = $('#lkIkon').value.trim() || '🔗';
  if (kid) Object.assign(cariLink(list, kid).k, { judul, ikon });
  else list.push({ id: uid(), ikon, judul, tombol: [] });
  await simpanLink(list); closeModal(); toast('Kartu disimpan'); render();
}
async function hapusKartu(kid){
  if (!confirm('Hapus kartu ini beserta semua tombolnya?')) return;
  const dihapus = [...new Set([...(D.settings.linkHapus || []), kid])];   // supaya kartu bawaan tidak muncul lagi
  await simpanSetting(Object.assign({}, D.settings, { linkPanel: daftarLink().filter(k => k.id !== kid), linkHapus: dihapus }));
  closeModal(); render();
}
async function geserKartu(kid, arah){
  const list = daftarLink(), i = list.findIndex(k => k.id === kid), j = i + arah;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await simpanLink(list); render();
}

/* ---- atur tombol ---- */
function formTombol(kid, tid){
  const { k, t } = cariLink(daftarLink(), kid, tid);
  const x = t || { nama: '', url: '' };
  modal(`
    <h2>${tid ? 'Ubah tombol' : 'Tambah tombol'} — ${esc(k.judul)}</h2>
    <label>Nama tombol</label><input id="ltNama" value="${esc(x.nama)}" placeholder="mis. xpay">
    <label>Link tujuan</label><input id="ltUrl" value="${esc(x.url)}" placeholder="https://..." inputmode="url" autocapitalize="none" spellcheck="false">
    <p class="muted" style="margin-top:6px">Link ini tidak tampil di tombol; karyawan hanya melihat namanya.</p>
    <div class="row" style="margin-top:16px">
      <button class="btn ghost" onclick="closeModal()">Batal</button>
      <button class="btn" onclick="simpanTombol('${kid}','${tid || ''}')">Simpan</button>
    </div>
    ${tid ? `<div class="row" style="margin-top:10px">
      <button class="btn ghost" onclick="geserTombol('${kid}','${tid}',-1)">← Geser</button>
      <button class="btn ghost" onclick="geserTombol('${kid}','${tid}',1)">Geser →</button></div>
      <button class="btn ghost danger-t" style="margin-top:10px" onclick="hapusTombol('${kid}','${tid}')">Hapus tombol</button>` : ''}`);
}
async function simpanTombol(kid, tid){
  const nama = $('#ltNama').value.trim(), url = $('#ltUrl').value.trim();
  if (!nama) return toast('Nama tombol wajib diisi');
  if (url && /\s/.test(url)) return toast('Link tidak boleh berisi spasi');
  const list = daftarLink(), { k, t } = cariLink(list, kid, tid);
  if (t) Object.assign(t, { nama, url }); else k.tombol.push({ id: uid(), nama, url });
  await simpanLink(list); closeModal(); toast('Tombol disimpan'); render();
}
async function hapusTombol(kid, tid){
  if (!confirm('Hapus tombol ini?')) return;
  const list = daftarLink(), { k } = cariLink(list, kid);
  k.tombol = k.tombol.filter(t => t.id !== tid);
  await simpanLink(list); closeModal(); render();
}
async function geserTombol(kid, tid, arah){
  const list = daftarLink(), { k } = cariLink(list, kid);
  const i = k.tombol.findIndex(t => t.id === tid), j = i + arah;
  if (j < 0 || j >= k.tombol.length) return;
  [k.tombol[i], k.tombol[j]] = [k.tombol[j], k.tombol[i]];
  await simpanLink(list); closeModal(); render();
}

function pasangCssLink(){
  if (document.getElementById('css-link')) return;
  const st = document.createElement('style'); st.id = 'css-link';
  st.textContent = `
  .link-grid{display:grid;gap:14px}
  @media (min-width:900px){ .link-grid{grid-template-columns:1fr 1fr} .link-grid .card{margin-bottom:0} }
  .link-card h2 span:first-child{font-size:15.5px}
  .link-btns{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .link-btn{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;padding:13px 14px;border-radius:14px;cursor:pointer;
    border:1px solid rgba(96,165,250,.28);color:var(--ink);font-size:14.5px;font-weight:650;
    background:linear-gradient(135deg,rgba(59,130,246,.22),rgba(34,211,238,.08));box-shadow:inset 0 1px 0 rgba(255,255,255,.08);transition:transform .1s,border-color .2s}
  .link-btn small{font-size:11.5px;font-weight:500;color:var(--muted)}
  .link-btn:active{transform:scale(.97)}
  .link-btn:hover{border-color:rgba(96,165,250,.6)}
  .link-btn span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
  .link-btn.kosong{opacity:.5}
  .link-btn.tambah{align-items:center;justify-content:center;border-style:dashed;background:transparent;color:var(--accent)}
  .tambah-kartu{border-style:dashed;color:var(--accent);font-size:15px;font-weight:600;cursor:pointer;min-height:120px;font-family:inherit}`;
  document.head.appendChild(st);
}
