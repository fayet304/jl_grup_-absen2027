/* =====================================================================
   MENU WITHDRAW PENDING (akses per akun, dicentang Master)
   Withdraw pelanggan yang tersangkut. Kasir mengisi form:
   situs · merchant QRIS · tanggal (+jam) · USERID · Reference No · nominal. Tiap tiket bisa disalin.
   Atasan (hak "Proses / tolak withdraw pending", bawaan Leader + Master)
   mengisi status: "Sudah diproses" atau "Ditolak" dengan alasan.
   ===================================================================== */
daftarMenu({
  id: 'wdpending', label: 'Withdraw Pending', urutan: 43,
  icon: sv('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18"/><path d="M16.5 17.6v-5.2M14.3 14.6l2.2 2.2 2.2-2.2"/>'),
  akses: { staff: true, cs: true, admin: true, leader: true, master: true },
  tampil: () => bolehWp(),
  render: pageWp
});

let WPK = null, WPK_WAKTU = 0;
const WP_STATUS = { menunggu: ['Menunggu', 'b-warn'], selesai: ['Sudah diproses', 'b-ok'], ditolak: ['Ditolak', 'b-bad'] };
const WP_STATUS_TIKET = { menunggu: 'pending', selesai: 'sudah diproses', ditolak: 'ditolak' };
// rapikan tanggal yang ditempel dari dashboard lain. Diterima mis.:
// "2026-12-20 01:51:53", "2026-12-20 1:51", "2026/12/20 01:51:53", "20-12-2026 01:51:53", "20/12/2026 01:51:53", "2026-12-20"
// spasi ganda / tab / spasi khusus (dari salinan tabel) ikut dibersihkan.
function wpRapiTgl(v){
  const t = String(v || '').replace(/[\s\u00a0\u200b]+/g, ' ').replace(/\./g, ':').trim();
  let m = t.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/), y, mo, d;
  if (m) { [y, mo, d] = [m[1], m[2], m[3]]; }
  else { m = t.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/); if (!m) return null; [d, mo, y] = [m[1], m[2], m[3]]; }
  const z = n => String(n).padStart(2, '0');
  if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || (m[4] != null && (+m[4] > 23 || +m[5] > 59 || +(m[6] || 0) > 59))) return null;
  return `${y}-${z(mo)}-${z(d)}` + (m[4] != null ? ` ${z(m[4])}:${m[5]}:${m[6] || '00'}` : '');
}
// setelah ditempel / selesai diketik → tampilkan versi rapi
function wpTglRapikan(inp){
  const r = wpRapiTgl(inp.value);
  if (r) { inp.value = r; inp.classList.remove('salah'); } else if (inp.value.trim()) inp.classList.add('salah');
  S.wpForm.tgl = inp.value;
}
// teks tiket untuk disalin
function wpTiket(x){
  return ['Jenis : WITHDRAW PENDING', `Situs : ${x.situsNama}`, `Tanggal : ${x.tanggal}`, `USERID : ${x.player}`, `Reference No : ${x.orderId}`,
    `Nominal : ${dpFmt(x.nominal)}`, `status : ${WP_STATUS_TIKET[x.status] || x.status}`].join('\n');
}
function wpSalinTiket(id){
  const x = WPK.list.find(y => y.id === id); if (!x) return;
  salinTeks(wpTiket(x)).then(ok => toast(ok ? 'Tiket disalin' : 'Gagal menyalin'));
}
function wpLineTiket(id){ const x = WPK.list.find(y => y.id === id); if (x) bagikanLine(wpTiket(x)); }
function bolehWp(){ return !!(D && ME && ((D.wp && D.wp.boleh) || peran(ME) === 'master')); }

/* ---------------- jalur data ---------------- */
Object.assign(DB_ONLINE, {
  wpAll:    ()                    => api('wpAll'),
  wpAjukan: o                     => api('wpAjukan', { obj: o }),
  wpProses: (id, status, catatan) => api('wpProses', { id, status, catatan }),
  wpBatal:  id                    => api('wpBatal', { id }),
  wpAtur:   d                     => api('wpAtur', { data: d })
});
Object.assign(DB_LOKAL, {                                            // mode coba: disimpan di perangkat ini
  async wpAll(){
    const cfg = Object.assign({ akses: [] }, LS.get(P + 'wpCfg', {}));
    const situs = (LS.get(P + 'kasirCfg3', null) || { situs: ['pusattogel', 'kapawin69', 'hujanwin', 'kapalwinv2'].map(n => ({ id: 's-' + n, nama: n })) }).situs;
    const proses = !!PERM.prosesWithdraw;
    return { list: LS.get(P + 'wpList', []).filter(x => proses || x.userId === ME.id), situs: situs.map(x => ({ id: x.id, nama: x.nama })),
      merchant: Object.assign({ merchant: ['KitaTrust', 'XPAY'] }, LS.get(P + 'dpCfg', {})).merchant, akses: cfg.akses, boleh: { proses, atur: peran(ME) === 'master' } };
  },
  async wpAjukan(o){
    const a = LS.get(P + 'wpList', []);
    if (a.some(x => x.status !== 'ditolak' && x.orderId.toLowerCase() === String(o.orderId).trim().toLowerCase())) throw new Error('Order ID ini sudah diajukan');
    const s = (await this.wpAll()).situs.find(x => x.id === o.situsId);
    const obj = { id: uid(), dibuat: new Date().toISOString(), situsId: o.situsId, situsNama: s ? s.nama : '', merchant: o.merchant, tanggal: o.tanggal, player: o.player,
      orderId: String(o.orderId).trim(), nominal: o.nominal, catatan: o.catatan, status: 'menunggu', userId: ME.id, namaUser: ME.nama };
    a.push(obj); LS.set(P + 'wpList', a); return obj;
  },
  async wpProses(id, status, catatan){
    const a = LS.get(P + 'wpList', []), o = a.find(x => x.id === id); if (!o) throw new Error('Data tidak ditemukan');
    Object.assign(o, { status, oleh: ME.nama, diproses: new Date().toISOString(), catatanAtasan: catatan || '' }); LS.set(P + 'wpList', a); return o;
  },
  async wpBatal(id){ LS.set(P + 'wpList', LS.get(P + 'wpList', []).filter(x => x.id !== id)); return true; },
  async wpAtur(d){ LS.set(P + 'wpCfg', d); return d; }
});

async function muatWp(paksa){
  if (WPK && !paksa && Date.now() - WPK_WAKTU < 20000) return WPK;
  WPK = await DB.wpAll(); WPK_WAKTU = Date.now();
  if (D.wp) D.wp.tunggu = WPK.boleh.proses ? WPK.list.filter(x => x.status === 'menunggu' && (x.userId !== ME.id || peran(ME) === 'master')).length : 0;
  return WPK;
}

async function pageWp(){
  if (!WPK) $('#main').innerHTML = '<div class="card empty">Memuat withdraw pending…</div>';
  try { await muatWp(); }
  catch (e) {
    if (S.page !== 'wdpending') return;
    const lama = /Aksi tidak dikenal/.test(e.message);
    $('#main').innerHTML = `<div class="card empty">${lama ? 'Server belum memakai Code.gs versi Withdraw Pending.<br>Pasang Code.gs terbaru lalu Deploy → New version.' : esc(e.message)}
      <br><br><button class="btn ghost sm" onclick="WPK=null;render()">Coba lagi</button></div>`;
    return;
  }
  if (S.page !== 'wdpending') return;
  const nTunggu = WPK.list.filter(x => x.status === 'menunggu').length;
  const n = nTunggu ? ` <span class="tab-n">${nTunggu}</span>` : '';
  const t = tabs('wdpending', [...(WPK.boleh.proses ? [['daftar', 'Daftar' + n], ['ajukan', 'Ajukan']] : [['ajukan', 'Ajukan'], ['daftar', 'Pengajuanku' + n]]),
    ...(WPK.boleh.atur ? [['atur', 'Pengaturan']] : [])]);
  $('#main').innerHTML = `${t.html}<div id="sub"></div>`;
  ({ ajukan: wpForm, daftar: wpDaftar, atur: WPK.boleh.atur ? wpAturHtml : wpForm })[t.cur]();
  tengahkanAktif();
}

/* ---------------- FORM AJUKAN ---------------- */
function wpForm(){
  if (S.wpMassal) return wpMassal();
  if (!WPK.situs.length) return $('#sub').innerHTML = '<div class="card empty">Belum ada daftar situs. Master bisa menambahkannya di Kasir → Pengaturan.</div>';
  const f = S.wpForm || (S.wpForm = { situsId: WPK.situs[0].id, merchant: WPK.merchant[0], tgl: '' });          // tanggal diisi manual oleh kasir
  if (!WPK.merchant.includes(f.merchant)) f.merchant = WPK.merchant[0];
  $('#sub').innerHTML = `
    <div class="card">
      <div class="wp-judul"><h2>Ajukan withdraw pending</h2><button class="btn ghost sm" onclick="S.wpMassal=true;render()">📋 Tempel banyak</button></div>
      <p class="muted" style="margin-bottom:6px">Untuk withdraw pelanggan yang tersangkut / belum diterima.</p>
      <label>Situs</label>
      <div class="chips" style="margin-bottom:0">${WPK.situs.map(x => `<button class="chip ${f.situsId === x.id ? 'on' : ''}" onclick="S.wpForm.situsId='${x.id}';wpSimpanForm();render()">${esc(x.nama)}</button>`).join('')}</div>
      <label>Merchant QRIS</label>
      <div class="chips" style="margin-bottom:0">${WPK.merchant.map((m, i) => `<button class="chip ${f.merchant === m ? 'on' : ''}" onclick="S.wpForm.merchant=WPK.merchant[${i}];wpSimpanForm();render()">${esc(m)}</button>`).join('')}</div>
      <div class="row">
        <div><label>Tanggal</label><input id="wpTgl" maxlength="40" autocomplete="off" spellcheck="false" value="${esc(f.tgl || '')}" placeholder="Tempel di sini, mis. 2026-12-20 01:51:53"
          onpaste="setTimeout(()=>wpTglRapikan(this),0)" onblur="wpTglRapikan(this)" oninput="this.classList.remove('salah')"></div>
        <div><label>USERID</label><input id="wpUser" maxlength="40" autocomplete="off" value="${esc(f.player || '')}"></div>
      </div>
      <div class="row">
        <div><label>Reference No</label><input id="wpOrd" maxlength="60" autocomplete="off" value="${esc(f.orderId || '')}" placeholder="mis. BSMJR-KITATRUST1345664"></div>
        <div><label>Nominal</label><input id="wpNom" inputmode="numeric" placeholder="0" value="${dpKetik(f.nominal)}"
          oninput="S.wpForm.nominal=dpAngka(this.value);if(!/\\.\\d{0,2}$/.test(this.value))this.value=dpKetik(S.wpForm.nominal)"
          onblur="this.value=S.wpForm.nominal?dpFmt(S.wpForm.nominal):''"></div>
      </div>
      <label>Catatan (opsional)</label>
      <input id="wpCat" maxlength="200" value="${esc(f.catatan || '')}" placeholder="mis. pelanggan sudah komplain lewat chat">
      <p class="muted" style="font-size:12.5px;margin:8px 0 0">Status diisi atasan setelah dicek: <b>Sudah diproses</b> atau <b>Ditolak</b>.</p>
      <button class="btn" id="wpBtn" style="margin-top:14px" onclick="wpKirim()">Kirim ke atasan</button>
    </div>
    ${wpRingkasSaya()}`;
}
function wpSimpanForm(){
  const f = S.wpForm, v = id => $(id) ? $(id).value : undefined;
  if (v('#wpUser') !== undefined) { f.player = v('#wpUser'); f.orderId = v('#wpOrd'); f.tgl = v('#wpTgl'); f.catatan = v('#wpCat'); }
}
async function wpKirim(){
  wpSimpanForm();
  const f = S.wpForm;
  if (!f.merchant) return toast('Pilih merchant QRIS');
  if (!String(f.tgl || '').trim()) return toast('Isi tanggal');
  const tgl = wpRapiTgl(f.tgl);
  if (!tgl) return toast('Tanggal tidak valid (contoh 2026-12-20 01:51:53)');
  if (tgl.slice(0, 10) > today()) return toast('Tanggal tidak boleh di masa depan');
  if (!String(f.player || '').trim()) return toast('Isi USERID');
  if (!String(f.orderId || '').trim()) return toast('Isi Reference No');
  if (!f.nominal) return toast('Isi nominal');
  const b = $('#wpBtn'); b.disabled = true; b.textContent = 'Mengirim…';
  try {
    const o = await DB.wpAjukan({ situsId: f.situsId, merchant: f.merchant, tanggal: tgl, player: f.player.trim(), orderId: f.orderId.trim(),
      nominal: f.nominal, catatan: (f.catatan || '').trim() });
    WPK.list.unshift(o);
    S.wpForm = { situsId: f.situsId, merchant: f.merchant, tgl: '' };
    toast('Terkirim ke atasan · menunggu diproses'); render();
  } catch (e) { b.disabled = false; b.textContent = 'Kirim ke atasan'; toast(e.message); }
}
function wpRingkasSaya(){
  const saya = WPK.list.filter(x => x.userId === ME.id).sort((a, b) => b.dibuat.localeCompare(a.dibuat)).slice(0, 5);
  if (!saya.length) return '';
  return `<div class="card"><h2>Pengajuan terakhirku</h2><div class="list">${saya.map(x => `<div class="item">
    <div class="grow"><div class="name">${esc(x.player)} · ${dpFmt(x.nominal)}</div><div class="sub">${esc(x.situsNama)}${x.merchant ? ' · ' + esc(x.merchant) : ''} · Ref ${esc(x.orderId)} · ${dpWaktu(x.dibuat)}</div>
      ${x.catatanAtasan ? `<div class="sub catatan">Catatan atasan: ${esc(x.catatanAtasan)}</div>` : ''}</div>
    ${badge(WP_STATUS[x.status][0], WP_STATUS[x.status][1])}</div>`).join('')}</div></div>`;
}

/* ---------------- DAFTAR ---------------- */
function wpDaftar(){
  const f = S.wpF || (S.wpF = 'menunggu'), q = (S.wpQ || '').trim().toLowerCase();
  const urut = WPK.list.slice().sort((a, b) => f === 'menunggu' ? a.dibuat.localeCompare(b.dibuat) : (b.diproses || b.dibuat).localeCompare(a.diproses || a.dibuat));
  const list = urut.filter(x => (f === 'semua' || x.status === f) && (!q || [x.player, x.orderId, x.namaUser, x.situsNama, x.merchant].join(' ').toLowerCase().includes(q)));
  const n = k => WPK.list.filter(x => x.status === k).length;
  const total = list.reduce((a, x) => a + x.nominal, 0);
  $('#sub').innerHTML = `
    <div class="chips">${[['menunggu', 'Menunggu'], ['selesai', 'Sudah diproses'], ['ditolak', 'Ditolak'], ['semua', 'Semua']].map(([k, l]) =>
      `<button class="chip ${f === k ? 'on' : ''}" onclick="S.wpF='${k}';render()">${l} <b>${k === 'semua' ? WPK.list.length : n(k)}</b></button>`).join('')}</div>
    <div class="card">
      <div class="row" style="align-items:flex-end">
        <div><label>Cari</label><input id="wpCari" value="${esc(S.wpQ || '')}" placeholder="USERID, Reference No, kasir, situs, merchant…"
          oninput="S.wpQ=this.value;clearTimeout(S.wpT);S.wpT=setTimeout(()=>{render();const i=$('#wpCari');i.focus();i.setSelectionRange(i.value.length,i.value.length)},350)"></div>
        <div style="flex:none;display:flex;gap:8px"><button class="btn ghost" style="white-space:nowrap" onclick="wpSalinDaftar()">📋 Salin daftar</button><button class="btn ghost" onclick="WPK=null;render()">⟳ Muat ulang</button></div>
      </div>
      <div class="muted" style="margin-top:10px;font-size:13px">${list.length} pengajuan · total <b style="color:var(--ink)">${dpFmt(total)}</b></div>
    </div>
    ${list.length ? list.map(wpKartu).join('') : `<div class="card empty">${f === 'menunggu' ? 'Tidak ada withdraw pending yang menunggu 👍' : 'Belum ada data'}</div>`}
    <p class="muted" style="font-size:12.5px">Data: yang masih menunggu + yang diproses ±45 hari terakhir. Semua data juga ada di sheet "withdraw_pending".</p>`;
}
function wpKartu(x){
  const [lbl, cls] = WP_STATUS[x.status] || [x.status, ''];
  const sendiri = x.userId === ME.id && peran(ME) !== 'master';
  const bisaProses = WPK.boleh.proses && x.status === 'menunggu' && !sendiri;
  const bisaBatal = x.status === 'menunggu' && (x.userId === ME.id || peran(ME) === 'master');
  const info = WPK.boleh.proses && x.status === 'menunggu' && sendiri ? '<span class="muted" style="font-size:12.5px;margin-right:auto;align-self:center">Pengajuanmu sendiri diproses atasan lain</span>' : '';
  return `<div class="card dp-kartu">
    <div class="dp-atas"><b class="dp-nom">${dpFmt(x.nominal)}</b><span class="dp-status">${badge(lbl, cls)}${tombolTiket('wpSalinTiket', 'wpLineTiket', x.id)}</span></div>
    <div class="dp-baris"><span>Situs</span><b>${esc(x.situsNama)}</b></div>
    ${x.merchant ? `<div class="dp-baris"><span>Merchant</span><b>${esc(x.merchant)}</b></div>` : ''}
    <div class="dp-baris"><span>Tanggal</span><b>${esc(x.tanggal)}</b></div>
    <div class="dp-baris"><span>USERID</span><b>${esc(x.player)}</b></div>
    <div class="dp-baris"><span>Reference No</span><b class="dp-rrn">${esc(x.orderId)}</b><button class="dp-salin" title="Salin Reference No" onclick="salinTeks(WPK.list.find(y=>y.id==='${x.id}').orderId).then(()=>toast('Reference No disalin'))">⧉</button></div>
    <div class="sub" style="margin-top:4px">Diajukan ${esc(x.namaUser)} · ${dpWaktu(x.dibuat)}${x.catatan ? ' · ' + esc(x.catatan) : ''}</div>
    ${x.oleh ? `<div class="sub ${x.status === 'ditolak' ? 'catatan' : ''}">${x.status === 'selesai' ? 'Diproses' : 'Ditolak'} oleh ${esc(x.oleh)} · ${dpWaktu(x.diproses)}${x.catatanAtasan ? ' · ' + esc(x.catatanAtasan) : ''}</div>` : ''}
    ${bisaProses || bisaBatal || info ? `<div class="dp-aksi">${info}
      ${bisaBatal ? `<button class="btn ghost sm" onclick="wpBatal('${x.id}')">Batalkan</button>` : ''}
      ${bisaProses ? `<button class="btn ghost sm danger-t" onclick="wpProses('${x.id}','ditolak')">Tolak</button>
        <button class="btn sm" onclick="wpProses('${x.id}','selesai')">✓ Sudah diproses</button>` : ''}
    </div>` : ''}
  </div>`;
}
function wpProses(id, status){
  const x = WPK.list.find(y => y.id === id); if (!x) return;
  const tolak = status === 'ditolak';
  modal(`<h2>${tolak ? 'Tolak withdraw pending?' : 'Tandai sudah diproses?'}</h2>
    <p class="muted" style="margin-bottom:10px"><b>${esc(x.player)}</b> · ${dpFmt(x.nominal)} · ${esc(x.situsNama)}${x.merchant ? ' · ' + esc(x.merchant) : ''}<br>Ref ${esc(x.orderId)} · ${esc(x.tanggal)}</p>
    <label>${tolak ? 'Alasan penolakan (wajib)' : 'Catatan (opsional)'}</label>
    <textarea id="wpCatA" maxlength="200" placeholder="${tolak ? 'mis. Reference No tidak ditemukan' : 'mis. sudah dikirim ulang jam 14:05'}"></textarea>
    <div class="row" style="margin-top:14px"><button class="btn ghost" onclick="closeModal()">Batal</button>
      <button class="btn ${tolak ? 'danger' : ''}" id="wpPBtn" onclick="wpKirimProses('${x.id}','${status}')">${tolak ? 'Tolak' : '✓ Sudah diproses'}</button></div>`);
}
async function wpKirimProses(id, status){
  const catatan = $('#wpCatA').value.trim();
  if (status === 'ditolak' && !catatan) return toast('Tulis alasan penolakan');
  const b = $('#wpPBtn'); b.disabled = true; b.textContent = 'Menyimpan…';
  try {
    const o = await DB.wpProses(id, status, catatan);
    WPK.list[WPK.list.findIndex(y => y.id === id)] = o;
    if (D.wp && D.wp.tunggu) D.wp.tunggu--;
    closeModal(); toast(status === 'selesai' ? 'Ditandai sudah diproses' : 'Pengajuan ditolak'); render();
  } catch (e) { b.disabled = false; b.textContent = status === 'selesai' ? '✓ Sudah diproses' : 'Tolak'; toast(e.message); if (/sudah diproses/.test(e.message)) { closeModal(); WPK = null; render(); } }
}
async function wpBatal(id){
  const x = WPK.list.find(y => y.id === id); if (!x) return;
  if (!confirm(`Batalkan pengajuan ${x.player} · ${dpFmt(x.nominal)}?`)) return;
  try { await DB.wpBatal(id); WPK.list = WPK.list.filter(y => y.id !== id); toast('Pengajuan dibatalkan'); render(); }
  catch (e) { toast(e.message); }
}

/* ---------------- PENGATURAN (Master) ---------------- */
function wpAturHtml(){
  const c = S.wpCfg || (S.wpCfg = { akses: (WPK.akses || []).slice() });
  const calon = D.users.filter(u => !u.menunggu && u.aktif !== false && peran(u) !== 'master').sort((a, b) => a.nama.localeCompare(b.nama));
  $('#sub').innerHTML = `
    <div class="card"><h2>Akses menu Withdraw Pending</h2>
      <p class="muted" style="margin-bottom:10px">Hanya akun yang dicentang yang bisa melihat dan memakai menu ini. Master selalu bisa. Yang boleh mengisi status diatur di Karyawan → Role ("Proses / tolak withdraw pending").</p>
      ${calon.map(u => `<label class="check"><input type="checkbox" ${c.akses.includes(u.id) ? 'checked' : ''}
        onchange="S.wpCfg.akses=this.checked?[...new Set([...S.wpCfg.akses,'${u.id}'])]:S.wpCfg.akses.filter(x=>x!=='${u.id}')">
        ${esc(u.nama)} <span class="muted">@${esc(u.username)} · ${ROLE_LABEL[peran(u)] || ''}</span></label>`).join('') || '<div class="empty">Belum ada akun lain</div>'}
    </div>
    <p class="muted" style="font-size:12.5px;margin:0 0 10px">Daftar situs diambil dari Kasir → Pengaturan. Daftar merchant QRIS sama dengan Deposit Pending → Pengaturan.</p>
    <div class="row"><button class="btn ghost" onclick="S.wpCfg=null;render()">Batalkan perubahan</button>
      <button class="btn" id="wpABtn" onclick="wpSimpanAtur()">Simpan pengaturan</button></div>`;
}
async function wpSimpanAtur(){
  const b = $('#wpABtn'); b.disabled = true; b.textContent = 'Menyimpan…';
  try { await DB.wpAtur(S.wpCfg); S.wpCfg = null; WPK = null; toast('Pengaturan disimpan'); render(); }
  catch (e) { b.disabled = false; b.textContent = 'Simpan pengaturan'; toast(e.message); }
}

/* ---------------- TEMPEL BANYAK (salin tabel dari dashboard withdraw) ----------------
   Tiap baris dibaca otomatis: USERID, Order Id (→ Reference No), Tanggal Awal, Jumlah.
   Kolom dicari dari isinya (tanggal "2026-12-24 12:04:50", jumlah "151,000.00"),
   jadi tetap terbaca walau kolom centang / No ikut tersalin atau tidak. */
function wpParseBaris(baris){
  const t = baris.split('\t').map(x => x.replace(/[\u00a0\u200b]/g, ' ').trim());
  const iTgl = t.findIndex(x => /^\d{4}[-\/]\d{1,2}[-\/]\d{1,2}[ T]+\d{1,2}:\d{2}(:\d{2})?$/.test(x));
  if (iTgl < 0) return null;
  const iNom = t.findIndex((x, i) => i > iTgl && /^\d{1,3}(,\d{3})*(\.\d{1,2})?$|^\d+(\.\d{1,2})?$/.test(x) && Number(x.replace(/,/g, '')) > 0);
  const kode = x => /^[A-Za-z0-9][\w\-\/.#]{3,59}$/.test(x);
  // Order Id: kolom sebelum tanggal yang bukan UUID (Third Id) dan berpola kode
  let order = '';
  for (let i = iTgl - 1; i >= 0; i--) {
    const x = t[i];
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)) continue;
    if (kode(x) && /[A-Za-z]/.test(x) && /\d/.test(x) && /-/.test(x)) { order = x; break; }
  }
  // USERID: isian pertama yang bukan nomor urut / kosong / centang
  const user = t.find(x => x && !/^\d{1,4}$/.test(x) && !/^(☐|☑|✓|true|false)$/i.test(x)) || '';
  return { player: user.slice(0, 40), orderId: order, tanggal: wpRapiTgl(t[iTgl]), nominal: iNom >= 0 ? Math.round(Number(t[iNom].replace(/,/g, ''))) : 0,
    statusAsal: t[iNom + 1] || '' };
}
function wpTebakMerchant(order){
  const o = String(order).toUpperCase();
  return WPK.merchant.find(m => o.includes(String(m).toUpperCase().replace(/\s+/g, ''))) || '';
}
function wpMassalBaca(){
  const m = S.wpM, teks = ($('#wpTeks') ? $('#wpTeks').value : m.teks) || '';
  m.teks = teks;
  m.baris = teks.split(/\r?\n/).filter(x => x.trim()).map(wpParseBaris).filter(Boolean).map(r => {
    const masalah = !r.player ? 'USERID kosong' : !r.orderId ? 'Order Id tidak terbaca' : !r.tanggal ? 'tanggal tidak terbaca' : !r.nominal ? 'jumlah tidak terbaca'
      : r.tanggal.slice(0, 10) > today() ? 'tanggal di masa depan' : '';
    const sudah = WPK.list.find(x => x.status !== 'ditolak' && x.orderId.toLowerCase() === r.orderId.toLowerCase());
    return Object.assign(r, { merchant: wpTebakMerchant(r.orderId) || m.merchant, pilih: !masalah && !sudah, masalah, sudah: sudah ? (sudah.status === 'selesai' ? 'sudah diproses' : 'sudah diajukan') : '', hasil: '' });
  });
  render();
}
function wpMassal(){
  const m = S.wpM || (S.wpM = { situsId: (S.wpForm && S.wpForm.situsId) || WPK.situs[0].id, merchant: WPK.merchant[0], teks: '', baris: [], catatan: '' });
  const siap = m.baris.filter(r => r.pilih && !r.hasil);
  const total = siap.reduce((a, r) => a + r.nominal, 0);
  $('#sub').innerHTML = `
    <div class="card">
      <div class="wp-judul"><h2>Tempel banyak sekaligus</h2><button class="btn ghost sm" onclick="S.wpMassal=false;render()">← Form satuan</button></div>
      <p class="muted" style="margin-bottom:6px">Blok baris-baris di tabel withdraw dashboard (yang <i>wait for payment</i>), salin (Ctrl+C), lalu tempel di kotak bawah. USERID, Order Id, Tanggal Awal, dan Jumlah dibaca otomatis.</p>
      <label>Situs</label>
      <div class="chips" style="margin-bottom:0">${WPK.situs.map(x => `<button class="chip ${m.situsId === x.id ? 'on' : ''}" onclick="S.wpM.situsId='${x.id}';S.wpM.teks=$('#wpTeks').value;render()">${esc(x.nama)}</button>`).join('')}</div>
      <label>Merchant QRIS <span class="muted" style="font-weight:400">(otomatis dari Order Id kalau terbaca, mis. KITATRUST)</span></label>
      <div class="chips" style="margin-bottom:0">${WPK.merchant.map((x, i) => `<button class="chip ${m.merchant === x ? 'on' : ''}" onclick="S.wpM.merchant=WPK.merchant[${i}];S.wpM.baris.forEach(r=>{if(!wpTebakMerchant(r.orderId))r.merchant=S.wpM.merchant});S.wpM.teks=$('#wpTeks').value;render()">${esc(x)}</button>`).join('')}</div>
      <label>Tempel data di sini</label>
      <textarea id="wpTeks" rows="5" spellcheck="false" placeholder="Tempel baris tabel withdraw di sini (mis. 1 · userid · nama · rekening · bank · ORDER-ID · … · 2026-12-20 01:51:53 · - · 100,000.00 · wait for payment)"
        onpaste="setTimeout(wpMassalBaca,0)" style="font-family:ui-monospace,monospace;font-size:12.5px;white-space:pre;overflow:auto">${esc(m.teks)}</textarea>
      <div class="row" style="margin-top:8px">
        <button class="btn ghost" onclick="wpMassalBaca()">🔍 Baca data</button>
        <button class="btn ghost" onclick="S.wpM.teks='';S.wpM.baris=[];render()">Kosongkan</button>
      </div>
      <label>Catatan untuk semua tiket (opsional)</label>
      <input id="wpMCat" maxlength="200" value="${esc(m.catatan)}" oninput="S.wpM.catatan=this.value" placeholder="mis. Kendala pending Withdraw">
    </div>
    ${m.baris.length ? `<div class="card">
      <h2>${m.baris.length} baris terbaca</h2>
      <div class="wp-tabel-wrap"><table class="wp-tabel">
        <thead><tr><th></th><th>USERID</th><th>Reference No</th><th>Tanggal</th><th class="kanan">Nominal</th><th>QRIS</th><th>Keterangan</th></tr></thead>
        <tbody>${m.baris.map((r, i) => `<tr class="${r.hasil === 'ok' ? 'ok' : r.masalah || r.sudah || (r.hasil && r.hasil !== 'ok') ? 'redup' : ''}">
          <td><input type="checkbox" ${r.pilih ? 'checked' : ''} ${r.masalah || r.hasil === 'ok' ? 'disabled' : ''} onchange="S.wpM.baris[${i}].pilih=this.checked;S.wpM.teks=$('#wpTeks').value;render()"></td>
          <td><b>${esc(r.player)}</b></td><td class="mono">${esc(r.orderId || '—')}</td><td class="mono">${esc(r.tanggal || '—')}</td>
          <td class="kanan mono">${r.nominal ? dpFmt(r.nominal) : '—'}</td><td>${esc(r.merchant)}</td>
          <td>${r.hasil === 'ok' ? '<span class="b-ok badge">✓ terkirim</span>' : r.hasil ? `<span class="wp-err">${esc(r.hasil)}</span>`
            : r.masalah ? `<span class="wp-err">${esc(r.masalah)}</span>` : r.sudah ? `<span class="muted">${esc(r.sudah)} — dilewati</span>` : ''}</td></tr>`).join('')}</tbody>
      </table></div>
      <div class="muted" style="margin:10px 0;font-size:13px">${siap.length} tiket akan dikirim · total <b style="color:var(--ink)">${dpFmt(total)}</b> · situs <b style="color:var(--ink)">${esc((WPK.situs.find(x => x.id === m.situsId) || {}).nama || '')}</b></div>
      <button class="btn" id="wpMBtn" ${siap.length ? '' : 'disabled'} onclick="wpMassalKirim()">Kirim ${siap.length} tiket ke atasan</button>
    </div>` : ''}`;
}
async function wpMassalKirim(){
  const m = S.wpM; m.teks = $('#wpTeks').value;
  const siap = m.baris.filter(r => r.pilih && !r.hasil);
  if (!siap.length) return;
  const b = $('#wpMBtn'); b.disabled = true;
  let ok = 0;
  for (let i = 0; i < siap.length; i++) {
    const r = siap[i];
    if ($('#wpMBtn')) $('#wpMBtn').textContent = `Mengirim ${i + 1} / ${siap.length}…`;
    try {
      const o = await DB.wpAjukan({ situsId: m.situsId, merchant: r.merchant, tanggal: r.tanggal, player: r.player, orderId: r.orderId,
        nominal: r.nominal, catatan: (m.catatan || '').trim() });
      WPK.list.unshift(o); r.hasil = 'ok'; r.pilih = false; ok++;
    } catch (e) { r.hasil = e.message; r.pilih = false; }
  }
  const gagal = siap.length - ok;
  toast(`${ok} tiket terkirim` + (gagal ? ` · ${gagal} gagal (lihat keterangan)` : ''), 5000);
  render();
}

/* ---------------- SALIN DAFTAR (untuk diteruskan ke vendor) ----------------
   Pilih situs, status, merchant → teks rapi berisi semua tiket yang cocok. */
function wpSalinDaftar(){
  const c = S.wpSD || (S.wpSD = { situs: 'semua', status: 'menunggu', merchant: 'semua' });
  const situs = [...new Map(WPK.list.map(x => [x.situsId, x.situsNama])).entries()];
  WPK.situs.forEach(x => { if (!situs.some(([id]) => id === x.id)) situs.push([x.id, x.nama]); });
  const merchant = [...new Set([...WPK.merchant, ...WPK.list.map(x => x.merchant).filter(Boolean)])];
  const chip = (kunci, nilai, label) => `<button class="chip ${c[kunci] === nilai ? 'on' : ''}" onclick="S.wpSD.${kunci}=${JSON.stringify(nilai).replace(/"/g, '&quot;')};wpSalinDaftar()">${esc(label)}</button>`;
  const pilih = wpDaftarTerpilih(), teks = wpTeksDaftar(pilih);
  S.wpTeksSD = teks;
  modal(`<h2>Salin daftar pending</h2>
    <p class="muted" style="margin-bottom:4px">Pilih data yang mau diteruskan ke vendor.</p>
    <label>Situs</label><div class="chips" style="margin-bottom:0">${chip('situs', 'semua', 'Semua')}${situs.map(([id, nm]) => chip('situs', id, nm)).join('')}</div>
    <label>Status</label><div class="chips" style="margin-bottom:0">${[['menunggu', 'Menunggu'], ['selesai', 'Sudah diproses'], ['ditolak', 'Ditolak'], ['semua', 'Semua']].map(([k, l]) => chip('status', k, l)).join('')}</div>
    <label>Merchant QRIS</label><div class="chips" style="margin-bottom:0">${chip('merchant', 'semua', 'Semua')}${merchant.map(m => chip('merchant', m, m)).join('')}</div>
    <label>${pilih.length} tiket</label>
    <pre class="pratinjau" style="max-height:260px;overflow:auto">${pilih.length ? esc(teks) : 'Tidak ada tiket yang cocok.'}</pre>
    <div class="row" style="margin-top:12px">
      <button class="btn ghost" onclick="closeModal()">Tutup</button>
      <button class="btn ghost" ${pilih.length ? '' : 'disabled'} onclick="salinTeks(S.wpTeksSD).then(ok=>toast(ok?'${pilih.length} tiket disalin':'Gagal menyalin'))">⧉ Salin</button>
      <button class="btn line-btn" style="margin-top:0" ${pilih.length ? '' : 'disabled'} onclick="closeModal();bagikanLine(S.wpTeksSD)"><span class="line-ic">LINE</span> Kirim</button>
    </div>`);
}
function wpDaftarTerpilih(){
  const c = S.wpSD;
  return WPK.list.filter(x => (c.situs === 'semua' || x.situsId === c.situs) && (c.status === 'semua' || x.status === c.status) && (c.merchant === 'semua' || x.merchant === c.merchant))
    .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)));
}
function wpTeksDaftar(list){
  return list.map(x => [`Situs : ${x.situsNama}`, x.merchant ? `Merchant : ${x.merchant}` : '', `Tanggal : ${x.tanggal}`, `USERID : ${x.player}`, `Reference No : ${x.orderId}`, `Nominal : ${dpFmt(x.nominal)}`].filter(Boolean).join('\n')).join('\n\n');
}
