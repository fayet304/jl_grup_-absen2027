/* =====================================================================
   MENU DEPOSIT PENDING (akses per akun, dicentang Master)
   Pelanggan sudah bayar QRIS dan sukses, tapi koin belum masuk.
   Kasir mengisi form → atasan (hak "Push / tolak deposit pending", bawaan Leader + Master)
   menandai "Sudah di-push" atau "Tolak" dengan alasan.
   Selama mode uji hanya Master + akun penguji (diatur Master) yang melihat menu ini.
   ===================================================================== */
daftarMenu({
  id: 'deppending', label: 'Deposit Pending', urutan: 42,
  icon: sv('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18"/><circle cx="16.5" cy="15" r="2.6"/><path d="M16.5 13.9V15l.8.6"/>'),
  akses: { staff: true, cs: true, admin: true, leader: true, master: true },
  tampil: () => bolehDp(),
  render: pageDp
});

let DPK = null, DPK_WAKTU = 0;
const DP_STATUS = { menunggu: ['Menunggu', 'b-warn'], selesai: ['Sudah di-push', 'b-ok'], ditolak: ['Ditolak', 'b-bad'] };
function bolehDp(){ return !!(D && ME && ((D.dp && D.dp.uji) || peran(ME) === 'master')); }

/* ---------------- jalur data ---------------- */
Object.assign(DB_ONLINE, {
  dpAll:    ()                   => api('dpAll'),
  dpAjukan: o                    => api('dpAjukan', { obj: o }),
  dpProses: (id, status, catatan) => api('dpProses', { id, status, catatan }),
  dpBatal:  id                   => api('dpBatal', { id }),
  dpAtur:   d                    => api('dpAtur', { data: d })
});
Object.assign(DB_LOKAL, {                                            // mode coba: disimpan di perangkat ini
  async dpAll(){
    const cfg = Object.assign({ penguji: [], merchant: ['KitaTrust', 'XPAY'], hapusHari: 30 }, LS.get(P + 'dpCfg', {}));
    const situs = (LS.get(P + 'kasirCfg3', null) || { situs: ['pusattogel', 'kapalwin69', 'hujanwin', 'kapalwinv2'].map(n => ({ id: 's-' + (n === 'kapalwin69' ? 'kapawin69' : n), nama: n })) }).situs;
    const push = !!PERM.pushDeposit;
    return { list: LS.get(P + 'dpList', []).filter(x => push || x.userId === ME.id), situs: situs.map(x => ({ id: x.id, nama: x.nama })),
      merchant: cfg.merchant, penguji: cfg.penguji, hapusHari: cfg.hapusHari, boleh: { push, atur: peran(ME) === 'master' } };
  },
  async dpAjukan(o){
    const a = LS.get(P + 'dpList', []);
    const sama = (p, q) => p && q && String(p).toLowerCase() === String(q).trim().toLowerCase();
    if (a.some(x => x.status !== 'ditolak' && (sama(x.rrn, o.rrn) || sama(x.orderId, o.orderId)))) throw new Error('RRN / Order ID ini sudah diajukan');
    const s = (await this.dpAll()).situs.find(x => x.id === o.situsId);
    const obj = { id: uid(), dibuat: new Date().toISOString(), situsId: o.situsId, situsNama: s ? s.nama : '', merchant: o.merchant, player: o.player, rrn: String(o.rrn || '').trim(), orderId: String(o.orderId || '').trim(),
      nominal: o.nominal, tglTransfer: o.tglTransfer, bukti: o.bukti, catatan: o.catatan, status: 'menunggu', userId: ME.id, namaUser: ME.nama };
    a.push(obj); LS.set(P + 'dpList', a); return obj;
  },
  async dpProses(id, status, catatan){
    const a = LS.get(P + 'dpList', []), o = a.find(x => x.id === id); if (!o) throw new Error('Data tidak ditemukan');
    Object.assign(o, { status, oleh: ME.nama, diproses: new Date().toISOString(), catatanAtasan: catatan || '' }); LS.set(P + 'dpList', a); return o;
  },
  async dpBatal(id){ LS.set(P + 'dpList', LS.get(P + 'dpList', []).filter(x => x.id !== id)); return true; },
  async dpAtur(d){ LS.set(P + 'dpCfg', d); return d; }
});

const dpFmt = n => Math.round(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dpKetik = n => n ? Math.round(n).toLocaleString('en-US') : '';
function dpAngka(v){
  let x = String(v || '').replace(/[^\d.,]/g, '').replace(/,/g, '');
  const m = x.match(/^(\d*)\.(\d{1,2})$/); x = m ? m[1] + '.' + m[2] : x.replace(/\./g, '');
  return Math.round(parseFloat(x)) || 0;
}
// RRN dan/atau Order ID → teks ringkas
const dpRef = x => [x.rrn ? 'RRN ' + x.rrn : '', x.orderId ? 'Order ' + x.orderId : ''].filter(Boolean).join(' · ') || '—';
const dpWaktu = iso => iso ? `${fmtTglPendek(ymd(new Date(iso)))} ${jamDari(iso)}` : '—';
const dpTglTf = t => { const m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/); return m ? `${fmtTglPendek(`${m[1]}-${m[2]}-${m[3]}`)}${m[4] ? ' ' + m[4] : ''}` : (t || '—'); };

async function muatDp(paksa){
  if (DPK && !paksa && Date.now() - DPK_WAKTU < 20000) return DPK;
  DPK = await DB.dpAll(); DPK_WAKTU = Date.now();
  if (D.dp) D.dp.tunggu = DPK.boleh.push ? DPK.list.filter(x => x.status === 'menunggu' && (x.userId !== ME.id || peran(ME) === 'master')).length : 0;
  return DPK;
}

async function pageDp(){
  if (!DPK) $('#main').innerHTML = '<div class="card empty">Memuat deposit pending…</div>';
  try { await muatDp(); }
  catch (e) {
    if (S.page !== 'deppending') return;
    const lama = /Aksi tidak dikenal/.test(e.message);
    $('#main').innerHTML = `<div class="card empty">${lama ? 'Server belum memakai Code.gs versi Deposit Pending.<br>Pasang Code.gs terbaru lalu Deploy → New version.' : esc(e.message)}
      <br><br><button class="btn ghost sm" onclick="DPK=null;render()">Coba lagi</button></div>`;
    return;
  }
  if (S.page !== 'deppending') return;
  const nTunggu = DPK.list.filter(x => x.status === 'menunggu').length;
  const t = tabs('deppending', [...(DPK.boleh.push ? [['daftar', 'Daftar' + (nTunggu ? ` <span class="tab-n">${nTunggu}</span>` : '')], ['ajukan', 'Ajukan']]
      : [['ajukan', 'Ajukan'], ['daftar', 'Pengajuanku' + (nTunggu ? ` <span class="tab-n">${nTunggu}</span>` : '')]]),
    ...(DPK.boleh.atur ? [['atur', 'Pengaturan']] : [])]);
  $('#main').innerHTML = `${t.html}<div id="sub"></div>`;
  ({ ajukan: dpForm, daftar: dpDaftar, atur: DPK.boleh.atur ? dpAturHtml : dpForm })[t.cur]();
  tengahkanAktif();
}

/* ---------------- FORM AJUKAN ---------------- */
function dpForm(){
  if (!DPK.situs.length) return $('#sub').innerHTML = '<div class="card empty">Belum ada daftar situs. Master bisa menambahkannya di Kasir → Pengaturan.</div>';
  const f = S.dpForm || (S.dpForm = { situsId: DPK.situs[0].id, merchant: DPK.merchant[0], tgl: today() });
  f.tgl = String(f.tgl || today()).slice(0, 10);
  $('#sub').innerHTML = `
    <div class="card">
      <h2>Ajukan deposit pending</h2>
      <p class="muted" style="margin-bottom:6px">Untuk pelanggan yang sudah bayar QRIS (sukses) tapi koinnya belum masuk.</p>
      <label>Situs</label>
      <div class="chips" style="margin-bottom:0">${DPK.situs.map(x => `<button class="chip ${f.situsId === x.id ? 'on' : ''}" onclick="S.dpForm.situsId='${x.id}';dpSimpanForm();render()">${esc(x.nama)}</button>`).join('')}</div>
      <label>Merchant QRIS</label>
      <div class="chips" style="margin-bottom:0">${DPK.merchant.map((m, i) => `<button class="chip ${f.merchant === m ? 'on' : ''}" onclick="S.dpForm.merchant=DPK.merchant[${i}];dpSimpanForm();render()">${esc(m)}</button>`).join('')}</div>
      <label>User ID pelanggan</label><input id="dpUser" maxlength="40" autocomplete="off" value="${esc(f.player || '')}">
      <div class="row">
        <div><label>RRN</label><input id="dpRrn" maxlength="60" autocomplete="off" value="${esc(f.rrn || '')}" placeholder="dari bukti transfer"></div>
        <div><label>Order ID</label><input id="dpOrd" maxlength="60" autocomplete="off" value="${esc(f.orderId || '')}" placeholder="dari bukti transfer"></div>
      </div>
      <p class="muted" style="font-size:12.5px;margin:4px 0 0">Isi salah satu atau keduanya, sesuai yang ada di bukti.</p>
      <div class="row">
        <div><label>Nominal</label><input id="dpNom" inputmode="numeric" placeholder="0" value="${dpKetik(f.nominal)}"
          oninput="S.dpForm.nominal=dpAngka(this.value);if(!/\\.\\d{0,2}$/.test(this.value))this.value=dpKetik(S.dpForm.nominal)"
          onblur="this.value=S.dpForm.nominal?dpFmt(S.dpForm.nominal):''"></div>
        <div><label>Tanggal transfer</label><input id="dpTgl" type="date" value="${esc(f.tgl || '')}" max="${today()}"></div>
      </div>
      <label>Foto bukti transfer</label>
      <div class="dp-bukti">
        ${f.bukti ? `<img src="${f.bukti}" alt="bukti"><button class="btn ghost sm" onclick="S.dpForm.bukti=null;dpSimpanForm();render()">Ganti foto</button>`
          : `<label class="dp-pilih"><input type="file" accept="image/*" capture="environment" onchange="dpPilihFoto(this)">📷 Ambil foto<small>kamera</small></label>
             <label class="dp-pilih"><input type="file" accept="image/*" onchange="dpPilihFoto(this)">🖼️ Pilih gambar<small>galeri / file</small></label>`}
      </div>
      <label>Catatan (opsional)</label>
      <input id="dpCat" maxlength="200" value="${esc(f.catatan || '')}" placeholder="mis. pelanggan sudah konfirmasi lewat chat">
      <button class="btn" id="dpBtn" style="margin-top:14px" onclick="dpKirim()">Kirim ke atasan</button>
    </div>
    ${dpRingkasSaya()}`;
}
function kDtLokal(d){ const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; }
function dpSimpanForm(){
  const f = S.dpForm, v = id => $(id) ? $(id).value : undefined;
  if (v('#dpUser') !== undefined) { f.player = v('#dpUser'); f.rrn = v('#dpRrn'); f.orderId = v('#dpOrd'); f.tgl = v('#dpTgl'); f.catatan = v('#dpCat'); }
}
// foto dikecilkan dulu (maks 1280 px, JPEG) supaya cepat terkirim dari HP
function dpPilihFoto(inp){
  const file = inp.files && inp.files[0]; if (!file) return;
  dpSimpanForm();
  const rd = new FileReader();
  rd.onload = () => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1100 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let q = 0.7, url = c.toDataURL('image/jpeg', q);                // ±100–300 KB, hemat ruang Drive
      while (url.length > 500000 && q > 0.35) { q -= 0.1; url = c.toDataURL('image/jpeg', q); }
      S.dpForm.bukti = url; inp.value = ''; render();
    };
    img.onerror = () => toast('File bukan gambar');
    img.src = rd.result;
  };
  rd.readAsDataURL(file);
}
async function dpKirim(){
  dpSimpanForm();
  const f = S.dpForm;
  if (!String(f.player || '').trim()) return toast('Isi user ID pelanggan');
  if (!String(f.rrn || '').trim() && !String(f.orderId || '').trim()) return toast('Isi RRN atau Order ID (minimal salah satu)');
  if (!f.nominal) return toast('Isi nominal');
  if (!f.tgl) return toast('Isi tanggal transfer');
  if (f.tgl > today()) return toast('Tanggal transfer tidak boleh di masa depan');
  if (!f.bukti) return toast('Lampirkan foto bukti transfer');
  const b = $('#dpBtn'); b.disabled = true; b.textContent = 'Mengirim…';
  try {
    const o = await DB.dpAjukan({ situsId: f.situsId, merchant: f.merchant, player: f.player.trim(), rrn: String(f.rrn || '').trim(), orderId: String(f.orderId || '').trim(), nominal: f.nominal,
      tglTransfer: f.tgl.slice(0, 10), bukti: f.bukti, catatan: (f.catatan || '').trim() });
    DPK.list.unshift(o);
    S.dpForm = { situsId: f.situsId, merchant: f.merchant, tgl: today() };
    toast('Terkirim ke atasan · menunggu push'); render();
  } catch (e) { b.disabled = false; b.textContent = 'Kirim ke atasan'; toast(e.message); }
}
function dpRingkasSaya(){
  const saya = DPK.list.filter(x => x.userId === ME.id).sort((a, b) => b.dibuat.localeCompare(a.dibuat)).slice(0, 5);
  if (!saya.length) return '';
  return `<div class="card"><h2>Pengajuan terakhirku</h2><div class="list">${saya.map(x => `<div class="item">
    <div class="grow"><div class="name">${esc(x.player)} · ${dpFmt(x.nominal)}</div><div class="sub">${esc(x.situsNama)} · ${esc(dpRef(x))} · ${dpWaktu(x.dibuat)}</div>
      ${x.catatanAtasan ? `<div class="sub catatan">Catatan atasan: ${esc(x.catatanAtasan)}</div>` : ''}</div>
    ${badge(DP_STATUS[x.status][0], DP_STATUS[x.status][1])}</div>`).join('')}</div></div>`;
}

/* ---------------- DAFTAR ---------------- */
function dpDaftar(){
  const f = S.dpF || (S.dpF = 'menunggu'), q = (S.dpQ || '').trim().toLowerCase();
  const urut = DPK.list.slice().sort((a, b) => f === 'menunggu' ? a.dibuat.localeCompare(b.dibuat) : (b.diproses || b.dibuat).localeCompare(a.diproses || a.dibuat));
  const list = urut.filter(x => (f === 'semua' || x.status === f) && (!q || [x.player, x.rrn, x.orderId, x.namaUser, x.situsNama, x.merchant].join(' ').toLowerCase().includes(q)));
  const n = k => DPK.list.filter(x => x.status === k).length;
  const total = list.reduce((a, x) => a + x.nominal, 0);
  $('#sub').innerHTML = `
    <div class="chips">${[['menunggu', 'Menunggu'], ['selesai', 'Sudah di-push'], ['ditolak', 'Ditolak'], ['semua', 'Semua']].map(([k, l]) =>
      `<button class="chip ${f === k ? 'on' : ''}" onclick="S.dpF='${k}';render()">${l} <b>${k === 'semua' ? DPK.list.length : n(k)}</b></button>`).join('')}</div>
    <div class="card">
      <div class="row" style="align-items:flex-end">
        <div><label>Cari</label><input id="dpCari" value="${esc(S.dpQ || '')}" placeholder="User ID, RRN, Order ID, kasir, situs…"
          oninput="S.dpQ=this.value;clearTimeout(S.dpT);S.dpT=setTimeout(()=>{render();const i=$('#dpCari');i.focus();i.setSelectionRange(i.value.length,i.value.length)},350)"></div>
        <div style="flex:none"><button class="btn ghost" onclick="DPK=null;render()">⟳ Muat ulang</button></div>
      </div>
      <div class="muted" style="margin-top:10px;font-size:13px">${list.length} pengajuan · total <b style="color:var(--ink)">${dpFmt(total)}</b></div>
    </div>
    ${list.length ? list.map(dpKartu).join('') : `<div class="card empty">${f === 'menunggu' ? 'Tidak ada deposit pending yang menunggu 👍' : 'Belum ada data'}</div>`}
    <p class="muted" style="font-size:12.5px">Data: yang masih menunggu + yang diproses ±45 hari terakhir. Semua data juga ada di sheet "deposit_pending".</p>`;
}
// teks tiket untuk disalin / diteruskan ke grup LINE
const DP_STATUS_TIKET = { menunggu: 'pending', selesai: 'sudah di-push', ditolak: 'ditolak' };
function dpTiket(x){
  return ['Jenis : DEPOSIT PENDING', `Situs : ${x.situsNama}`, `Merchant : ${x.merchant}`, `Tanggal transfer : ${x.tglTransfer}`, `USERID : ${x.player}`,
    x.rrn ? `RRN : ${x.rrn}` : '', x.orderId ? `Order ID : ${x.orderId}` : '', `Nominal : ${dpFmt(x.nominal)}`,
    `status : ${DP_STATUS_TIKET[x.status] || x.status}`, x.catatanAtasan ? `Catatan atasan : ${x.catatanAtasan}` : '',
    x.bukti ? `Bukti : ${String(x.bukti).replace('&sz=w1200', '&sz=w2000')}` : ''].filter(Boolean).join('\n');
}
function dpSalinTiket(id){ const x = DPK.list.find(y => y.id === id); if (x) salinTeks(dpTiket(x)).then(ok => toast(ok ? 'Tiket disalin' : 'Gagal menyalin')); }
function dpLineTiket(id){ const x = DPK.list.find(y => y.id === id); if (x) bagikanLine(dpTiket(x)); }
// tombol salin + LINE di samping status (dipakai juga di Withdraw Pending)
function tombolTiket(fnSalin, fnLine, id){
  return `<span class="tiket-btn"><button class="dp-salin" title="Salin tiket" onclick="${fnSalin}('${id}')">⧉</button><button class="dp-salin tiket-line" title="Teruskan ke grup LINE" onclick="${fnLine}('${id}')">LINE</button></span>`;
}
function dpKartu(x){
  const [lbl, cls] = DP_STATUS[x.status] || [x.status, ''];
  const bisaPush = DPK.boleh.push && x.status === 'menunggu' && (x.userId !== ME.id || peran(ME) === 'master');
  const bisaBatal = x.status === 'menunggu' && (x.userId === ME.id || peran(ME) === 'master');
  return `<div class="card dp-kartu">
    <div class="dp-isi">
      ${x.bukti ? `<a class="dp-thumb" href="${esc(x.bukti)}" target="_blank" rel="noopener" onclick="event.preventDefault();dpLihatBukti('${x.id}')"><img src="${esc(x.bukti)}" alt="bukti" loading="lazy"></a>` : `<div class="dp-thumb kosong">${x.buktiDihapus ? 'foto dihapus otomatis' : 'tanpa bukti'}</div>`}
      <div class="grow">
        <div class="dp-atas"><b class="dp-nom">${dpFmt(x.nominal)}</b><span class="dp-status">${badge(lbl, cls)}${tombolTiket('dpSalinTiket', 'dpLineTiket', x.id)}</span></div>
        <div class="dp-baris"><span>User ID</span><b>${esc(x.player)}</b></div>
        ${x.rrn ? `<div class="dp-baris"><span>RRN</span><b class="dp-rrn">${esc(x.rrn)}</b><button class="dp-salin" title="Salin" onclick="salinTeks(DPK.list.find(y=>y.id==='${x.id}').rrn).then(()=>toast('RRN disalin'))">⧉</button></div>` : ''}
        ${x.orderId ? `<div class="dp-baris"><span>Order ID</span><b class="dp-rrn">${esc(x.orderId)}</b><button class="dp-salin" title="Salin" onclick="salinTeks(DPK.list.find(y=>y.id==='${x.id}').orderId).then(()=>toast('Order ID disalin'))">⧉</button></div>` : ''}
        <div class="dp-baris"><span>Situs · QRIS</span><b>${esc(x.situsNama)} · ${esc(x.merchant)}</b></div>
        <div class="dp-baris"><span>Transfer</span><b>${dpTglTf(x.tglTransfer)}</b></div>
        <div class="sub" style="margin-top:4px">Diajukan ${esc(x.namaUser)} · ${dpWaktu(x.dibuat)}${x.catatan ? ' · ' + esc(x.catatan) : ''}</div>
        ${x.oleh ? `<div class="sub ${x.status === 'ditolak' ? 'catatan' : ''}">${x.status === 'selesai' ? 'Di-push' : 'Ditolak'} oleh ${esc(x.oleh)} · ${dpWaktu(x.diproses)}${x.catatanAtasan ? ' · ' + esc(x.catatanAtasan) : ''}</div>` : ''}
      </div>
    </div>
    ${bisaPush || bisaBatal ? `<div class="dp-aksi">
      ${DPK.boleh.push && !bisaPush && x.status === 'menunggu' ? '<span class="muted" style="font-size:12.5px;margin-right:auto;align-self:center">Pengajuanmu sendiri diproses atasan lain</span>' : ''}
      ${bisaBatal ? `<button class="btn ghost sm" onclick="dpBatal('${x.id}')">Batalkan</button>` : ''}
      ${bisaPush ? `<button class="btn ghost sm danger-t" onclick="dpProses('${x.id}','ditolak')">Tolak</button>
        <button class="btn sm" onclick="dpProses('${x.id}','selesai')">✓ Sudah di-push</button>` : ''}
    </div>` : (DPK.boleh.push && x.status === 'menunggu' ? '<div class="dp-aksi"><span class="muted" style="font-size:12.5px">Pengajuanmu sendiri diproses atasan lain</span></div>' : '')}
  </div>`;
}
function dpLihatBukti(id){
  const x = DPK.list.find(y => y.id === id); if (!x) return;
  modal(`<h2>Bukti transfer</h2><p class="muted" style="margin-bottom:8px">${esc(x.player)} · ${dpFmt(x.nominal)} · ${esc(dpRef(x))}</p>
    <img src="${esc(x.bukti)}" alt="bukti" style="width:100%;border-radius:12px;background:#000">
    <div class="row" style="margin-top:12px"><button class="btn ghost" onclick="closeModal()">Tutup</button>
      <button class="btn ghost" onclick="bukaLuar(DPK.list.find(y=>y.id==='${x.id}').bukti.replace('&sz=w1200','&sz=w2000'))">Buka ukuran penuh</button></div>`);
}
function dpProses(id, status){
  const x = DPK.list.find(y => y.id === id); if (!x) return;
  const tolak = status === 'ditolak';
  modal(`<h2>${tolak ? 'Tolak deposit pending?' : 'Tandai sudah di-push?'}</h2>
    <p class="muted" style="margin-bottom:10px"><b>${esc(x.player)}</b> · ${dpFmt(x.nominal)} · ${esc(x.situsNama)} · ${esc(x.merchant)}<br>${esc(dpRef(x))} · transfer ${dpTglTf(x.tglTransfer)}</p>
    ${tolak ? '' : '<div class="note" style="margin-bottom:6px">Pastikan koin sudah benar-benar di-push di panel sebelum menandai.</div>'}
    <label>${tolak ? 'Alasan penolakan (wajib)' : 'Catatan (opsional)'}</label>
    <textarea id="dpCatA" maxlength="200" placeholder="${tolak ? 'mis. RRN tidak ditemukan di mutasi QRIS' : 'mis. sudah di-push jam 14:05'}"></textarea>
    <div class="row" style="margin-top:14px"><button class="btn ghost" onclick="closeModal()">Batal</button>
      <button class="btn ${tolak ? 'danger' : ''}" id="dpPBtn" onclick="dpKirimProses('${x.id}','${status}')">${tolak ? 'Tolak' : '✓ Sudah di-push'}</button></div>`);
}
async function dpKirimProses(id, status){
  const catatan = $('#dpCatA').value.trim();
  if (status === 'ditolak' && !catatan) return toast('Tulis alasan penolakan');
  const b = $('#dpPBtn'); b.disabled = true; b.textContent = 'Menyimpan…';
  try {
    const o = await DB.dpProses(id, status, catatan);
    DPK.list[DPK.list.findIndex(y => y.id === id)] = o;
    if (D.dp && D.dp.tunggu) D.dp.tunggu--;
    closeModal(); toast(status === 'selesai' ? 'Ditandai sudah di-push' : 'Pengajuan ditolak'); render();
  } catch (e) { b.disabled = false; b.textContent = status === 'selesai' ? '✓ Sudah di-push' : 'Tolak'; toast(e.message); if (/sudah diproses/.test(e.message)) { closeModal(); DPK = null; render(); } }
}
async function dpBatal(id){
  const x = DPK.list.find(y => y.id === id); if (!x) return;
  if (!confirm(`Batalkan pengajuan ${x.player} · ${dpFmt(x.nominal)}?`)) return;
  try { await DB.dpBatal(id); DPK.list = DPK.list.filter(y => y.id !== id); toast('Pengajuan dibatalkan'); render(); }
  catch (e) { toast(e.message); }
}

/* ---------------- PENGATURAN (Master) ---------------- */
function dpAturHtml(){
  const c = S.dpCfg || (S.dpCfg = { penguji: (DPK.penguji || []).slice(), merchant: DPK.merchant.slice(), hapusHari: DPK.hapusHari || 30 });
  const calon = D.users.filter(u => !u.menunggu && u.aktif !== false && peran(u) !== 'master').sort((a, b) => a.nama.localeCompare(b.nama));
  $('#sub').innerHTML = `
    <div class="card"><h2>Merchant QRIS</h2>
      <p class="muted" style="margin-bottom:6px">Satu merchant per baris. Daftar ini juga dipakai di menu Withdraw Pending.</p>
      <textarea id="dpMerch" rows="4" oninput="S.dpCfg.merchant=this.value.split('\\n').map(x=>x.trim()).filter(Boolean)">${esc(c.merchant.join('\n'))}</textarea>
    </div>
    <div class="card"><h2>Foto bukti</h2>
      <p class="muted" style="margin-bottom:6px">Supaya Google Drive tidak penuh, foto bukti dihapus otomatis setelah pengajuan di-push / ditolak sekian hari. Data pengajuannya tetap tersimpan. Foto dari pengajuan yang dibatalkan langsung dihapus.</p>
      <label>Hapus foto setelah (hari)</label>
      <input id="dpHapus" type="number" min="3" max="365" inputmode="numeric" value="${c.hapusHari}" oninput="S.dpCfg.hapusHari=Number(this.value)||30" style="max-width:160px">
    </div>
    <div class="card"><h2>Akses menu Deposit Pending</h2>
      <p class="muted" style="margin-bottom:10px">Hanya akun yang dicentang yang bisa melihat dan memakai menu ini. Master selalu bisa. Yang boleh push diatur di Karyawan → Role ("Push / tolak deposit pending").</p>
      ${calon.map(u => `<label class="check"><input type="checkbox" ${c.penguji.includes(u.id) ? 'checked' : ''}
        onchange="S.dpCfg.penguji=this.checked?[...new Set([...S.dpCfg.penguji,'${u.id}'])]:S.dpCfg.penguji.filter(x=>x!=='${u.id}')">
        ${esc(u.nama)} <span class="muted">@${esc(u.username)} · ${ROLE_LABEL[peran(u)] || ''}</span></label>`).join('') || '<div class="empty">Belum ada akun lain</div>'}
    </div>
    <p class="muted" style="font-size:12.5px;margin:0 0 10px">Daftar situs diambil dari Kasir → Pengaturan.</p>
    <div class="row"><button class="btn ghost" onclick="S.dpCfg=null;render()">Batalkan perubahan</button>
      <button class="btn" id="dpABtn" onclick="dpSimpanAtur()">Simpan pengaturan</button></div>`;
}
async function dpSimpanAtur(){
  const c = S.dpCfg;
  if (!c.merchant.length) return toast('Minimal satu merchant');
  if (!(c.hapusHari >= 3 && c.hapusHari <= 365)) return toast('Hapus foto: isi 3–365 hari');
  const b = $('#dpABtn'); b.disabled = true; b.textContent = 'Menyimpan…';
  try { await DB.dpAtur(c); S.dpCfg = null; DPK = null; toast('Pengaturan disimpan'); render(); }
  catch (e) { b.disabled = false; b.textContent = 'Simpan pengaturan'; toast(e.message); }
}
