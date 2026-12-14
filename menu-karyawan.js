/* =====================================================================
   MENU KARYAWAN
   Akun, divisi, role & hak akses, shift, jenis izin, IP & lokasi.
   ===================================================================== */
daftarMenu({
  id: 'karyawan', label: 'Karyawan', icon: I.users, urutan: 30,
  akses: { master: true },
  render: pageKaryawan
});

function pageKaryawan(){
  const t = tabs('karyawan', [['akun', 'Akun'], ['divisi', 'Divisi'], ['role', 'Role'], ['shift', 'Shift'], ['izin', 'Izin'], ['line', 'LINE'], ['ip', 'IP & Lokasi']]);
  $('#main').innerHTML = t.html + '<div id="sub"></div>';
  ({ akun: kAkun, divisi: kDivisi, role: kRole, shift: kShift, izin: kIzin, line: kLine, ip: kIP })[t.cur]();
}

/* ---- akun ---- */
function kAkun(){
  const tunggu = D.users.filter(u => u.menunggu).sort((a, b) => (a.dibuat || '') < (b.dibuat || '') ? -1 : 1);
  $('#sub').innerHTML = `
    <div id="kartuReset"></div>
    <div class="card" id="kartuDaftar"><h2>Pendaftaran akun oleh karyawan</h2><div class="muted">Memuat…</div></div>
    ${tunggu.length ? `<div class="card"><h2>Menunggu persetujuan ${badge(tunggu.length, 'b-warn')}</h2><div class="list">
      ${tunggu.map(u => `<div class="item">${avatar(u, true)}
        <div class="grow"><div class="name">${esc(u.nama)}</div>
          <div class="sub">@${esc(u.username)}${u.telp ? ' · ' + esc(u.telp) : ''}${u.dibuat ? ' · daftar ' + fmtTglPendek(ymd(new Date(u.dibuat))) : ''}</div></div>
        <div class="acts"><button class="btn ghost sm danger-t" onclick="tolakDaftar('${u.id}')">Tolak</button>
          <button class="btn sm" onclick="formAkun('${u.id}')">Atur & setujui</button></div>
      </div>`).join('')}</div></div>` : ''}
    <div class="row" style="margin-bottom:14px">
      <input placeholder="Cari nama atau username…" value="${esc(S.q)}" oninput="S.q=this.value;listAkun()">
      <button class="btn" style="flex:none;width:auto" onclick="formAkun()">+ Tambah akun</button>
    </div>
    <div class="card"><div class="list" id="listAkun"></div></div>`;
  listAkun();
  muatKodeDaftar();
  muatReset();
}
/* ---- permintaan reset sandi dari halaman login ---- */
let RESET = [];
async function muatReset(){
  try { RESET = await DB.resetDaftar() || []; } catch (e) { RESET = []; return; }
  const el = $('#kartuReset'); if (!el) return;
  if (!RESET.length) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="card"><h2>Permintaan reset sandi ${badge(RESET.length, 'b-warn')}</h2>
    <p class="muted">Pastikan yang meminta memang karyawan tersebut, lalu kirim kodenya ke grup LINE. Kode berlaku 15 menit sejak diminta.</p>
    <div class="list">${RESET.map((r, i) => `<div class="item">
      <div class="grow"><div class="name">${esc(r.nama)} <span class="sub">@${esc(r.username)} · ${esc(r.divisi)}</span></div>
        <div class="sub">${r.mode === 'bot' ? 'Kode sudah dikirim bot ke grup LINE' : `Kode: <b style="font-size:16px;letter-spacing:2px;color:var(--ink)">${esc(r.kode)}</b>`} · berlaku sampai ${hm(new Date(r.exp))}</div></div>
      <div class="acts">
        ${r.mode !== 'bot' ? `<button class="btn sm line-btn" style="margin:0" onclick="kirimKodeReset(${i})"><span class="line-ic">LINE</span> Kirim</button>` : ''}
        <button class="btn ghost sm danger-t" onclick="hapusReset('${esc(r.id)}')">Hapus</button></div>
    </div>`).join('')}</div></div>`;
}
function kirimKodeReset(i){
  const r = RESET[i]; if (!r) return;
  bagikanLine('🔑 Kode reset sandi untuk @' + r.username + ' (' + r.nama + '): ' + r.kode + '\nBerlaku sampai jam ' + hm(new Date(r.exp)) + '. Masukkan di halaman "Reset sandi" aplikasi.');
}
async function hapusReset(id){
  if (!confirm('Hapus permintaan reset sandi ini? Kodenya tidak bisa dipakai lagi.')) return;
  await DB.resetHapus(id); toast('Permintaan dihapus'); muatReset();
}
/* ---- kode pendaftaran ---- */
async function muatKodeDaftar(){
  let c = {};
  try { c = await DB.daftarGet() || {}; }
  catch (e) { if (!$('#kartuDaftar')) return; $('#kartuDaftar').innerHTML = `<h2>Pendaftaran akun oleh karyawan</h2><div class="note">${esc(e.message)}${/Aksi tidak dikenal/.test(e.message) ? ' — pasang Code.gs terbaru di Apps Script dulu.' : ''}</div>`; return; }
  if (!$('#kartuDaftar')) return;
  $('#kartuDaftar').innerHTML = `
    <h2>Pendaftaran akun oleh karyawan ${c.aktif && c.kode ? badge('Dibuka', 'b-ok') : badge('Ditutup')}</h2>
    <p class="muted">Kalau dibuka, halaman login menampilkan "Belum punya akun? Daftar di sini". Karyawan mengisi datanya sendiri + kode ini; akunnya masuk ke daftar <b>Menunggu persetujuan</b> sampai kamu mengatur role, divisi & shift lalu menyetujuinya.</p>
    <label>Kode pendaftaran (minimal 6 karakter)</label>
    <div class="row">
      <input id="kdKode" value="${esc(c.kode || '')}" autocapitalize="characters" spellcheck="false" style="text-transform:uppercase;letter-spacing:2px">
      <button class="btn ghost" style="flex:none;width:auto" onclick="$('#kdKode').value=kodeAcak()">Acak</button>
    </div>
    <label class="check"><input type="checkbox" id="kdAktif" ${c.aktif ? 'checked' : ''}> Buka pendaftaran</label>
    <button class="btn" style="margin-top:12px" onclick="simpanKodeDaftar()">Simpan</button>
    <p class="muted" style="margin-top:10px">Bagikan kode hanya ke karyawan baru. Ganti kodenya kalau sudah tersebar, atau tutup pendaftaran kalau tidak sedang menerima karyawan.</p>`;
}
function kodeAcak(){
  const h = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';           // tanpa huruf/angka yang mirip (O/0, I/1)
  const b = new Uint32Array(8); crypto.getRandomValues(b);
  return [...b].map(x => h[x % h.length]).join('');
}
async function simpanKodeDaftar(){
  const kode = $('#kdKode').value.trim().toUpperCase(), aktif = $('#kdAktif').checked;
  if (aktif && kode.length < 6) return toast('Kode minimal 6 karakter');
  await DB.daftarSave({ kode, aktif });
  toast(aktif ? 'Pendaftaran dibuka dengan kode ' + kode : 'Pendaftaran ditutup');
  muatKodeDaftar();
}
async function tolakDaftar(id){
  const u = D.users.find(x => x.id === id);
  if (!confirm(`Tolak & hapus pendaftaran ${u ? u.nama : ''}?`)) return;
  await hapus('users', id); toast('Pendaftaran ditolak'); render();
}
function listAkun(){
  const q = S.q.toLowerCase();
  const list = D.users.filter(u => !u.menunggu && (!q || u.nama.toLowerCase().includes(q) || u.username.includes(q)))
    .sort((a, b) => a.nama.localeCompare(b.nama));
  $('#listAkun').innerHTML = list.length ? list.map(u => `<div class="item">${avatar(u, true)}
    <div class="grow"><div class="name">${esc(u.nama)} ${u.aktif === false ? badge('Nonaktif', 'b-bad') : ''}</div>
      <div class="sub">@${esc(u.username)} · ${esc(divOf(u)?.nama || 'Tanpa divisi')} · Shift ${esc(shiftOf(u)?.nama || '-')}${u.ipList?.length ? ' · IP khusus' : ''}</div>
      <div style="margin-top:3px">${badge(ROLE_LABEL[peran(u)] || u.role, ROLE_WARNA[peran(u)])}</div></div>
    <div class="acts"><button class="btn ghost sm" onclick="formAkun('${u.id}')">Ubah</button></div>
  </div>`).join('') : '<div class="empty">Tidak ada akun</div>';
}
function formAkun(id){
  const u = D.users.find(x => x.id === id) || { nama: '', username: '', telp: '', role: 'staff', divisiId: D.divisi[0]?.id || '', shiftId: D.shifts[0]?.id || '', ipList: [], wajibAbsen: true, aktif: true };
  const opt = (arr, cur) => `<option value="">— Tidak ada —</option>` + arr.map(x => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(x.nama)}</option>`).join('');
  modal(`
    <h2>${u.menunggu ? 'Atur & setujui pendaftaran' : id ? 'Ubah akun' : 'Tambah akun'}</h2>
    ${u.menunggu ? `<div class="note">Didaftarkan sendiri oleh karyawan. Atur role, divisi & shift, pastikan "Akun aktif" tercentang, lalu tekan <b>Setujui</b>.</div>` : ''}
    <label>Nama lengkap</label><input id="aNama" value="${esc(u.nama)}">
    <div class="row">
      <div><label>Username</label><input id="aUser" autocapitalize="none" spellcheck="false" value="${esc(u.username)}"></div>
      <div><label>No. HP</label><input id="aTelp" inputmode="tel" value="${esc(u.telp || '')}"></div>
    </div>
    <label>Password ${id ? '(kosongkan kalau tidak diganti)' : ''}</label><input id="aPass" type="text" placeholder="minimal 6 karakter">
    <div class="row">
      <div><label>Role</label><select id="aRole">${Object.keys(ROLE_LABEL).map(r => `<option value="${r}" ${peran(u) === r ? 'selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}</select></div>
      <div><label>Divisi</label><select id="aDiv">${opt(D.divisi, u.divisiId)}</select></div>
    </div>
    <label>Shift</label><select id="aShift">${opt(D.shifts.map(s => ({ ...s, nama: `${s.nama} (${s.masuk}–${s.pulang})` })), u.shiftId)}</select>
    <label>IP yang diizinkan untuk absen (pisahkan dengan koma, kosongkan = ikut pengaturan umum)</label>
    <input id="aIP" value="${esc((u.ipList || []).join(', '))}" placeholder="mis. 103.12.34.56">
    <label class="check"><input type="checkbox" id="aWajib" ${u.wajibAbsen !== false ? 'checked' : ''}> Wajib absen (dihitung di dashboard)</label>
    <label class="check"><input type="checkbox" id="aAktif" ${u.aktif !== false || u.menunggu ? 'checked' : ''}> Akun aktif (bisa login)</label>
    <div class="row" style="margin-top:16px">
      <button class="btn ghost" onclick="closeModal()">Batal</button>
      <button class="btn" onclick="simpanAkun('${id || ''}')">${u.menunggu ? 'Setujui' : 'Simpan'}</button>
    </div>
    ${id && id !== ME.id ? `<button class="btn ghost danger-t" style="margin-top:10px" onclick="hapusAkun('${id}')">Hapus akun</button>` : ''}`);
}
async function simpanAkun(id){
  const old = D.users.find(x => x.id === id);
  const nama = $('#aNama').value.trim(), username = $('#aUser').value.trim().toLowerCase(), pass = $('#aPass').value;
  if (!nama) return toast('Nama wajib diisi');
  if (!/^[a-z0-9._]{3,20}$/.test(username)) return toast('Username 3–20 huruf kecil/angka, tanpa spasi');
  if (D.users.some(x => x.username === username && x.id !== id)) return toast('Username sudah dipakai');
  if (!old && pass.length < 6) return toast('Password minimal 6 karakter');
  if (old && pass && pass.length < 6) return toast('Password minimal 6 karakter');
  const role = $('#aRole').value, aktif = $('#aAktif').checked;
  if (id === ME.id && (role !== peran(ME) || !aktif)) return toast('Tidak bisa mengubah role / menonaktifkan akun sendiri');
  const u = {
    ...(old || { id: uid(), dibuat: new Date().toISOString() }),
    nama, username, telp: $('#aTelp').value.trim(), role, aktif,
    divisiId: $('#aDiv').value, shiftId: $('#aShift').value,
    ipList: $('#aIP').value.split(/[,\s]+/).map(s => s.trim()).filter(Boolean),
    wajibAbsen: $('#aWajib').checked
  };
  if (pass) u.pass = await hash(pass);
  const disetujui = old && old.menunggu && aktif;
  if (old && old.menunggu) u.menunggu = !aktif;                  // disetujui = aktif dicentang
  await simpan('users', u); closeModal();
  toast(disetujui ? `${nama} disetujui — sekarang bisa login` : 'Akun disimpan'); render();
}
async function hapusAkun(id){
  if (!confirm('Hapus akun ini? Riwayat absennya tetap tersimpan.')) return;
  await hapus('users', id); closeModal(); toast('Akun dihapus'); render();
}

/* ---- divisi ---- */
function kDivisi(){
  $('#sub').innerHTML = `
    <div class="card"><h2>Tambah divisi</h2>
      <div class="row"><input id="dvNama" placeholder="mis. Gudang"><button class="btn" style="flex:none;width:auto" onclick="tambahDivisi()">Tambah</button></div>
    </div>
    <div class="card"><h2>Daftar divisi</h2><div class="list">
      ${D.divisi.length ? D.divisi.map(d => { const n = D.users.filter(u => u.divisiId === d.id); return `<div class="item">
        <div class="grow"><div class="name">${esc(d.nama)}</div><div class="sub">${n.length} orang${n.length ? ': ' + esc(n.slice(0, 4).map(u => u.nama.split(' ')[0]).join(', ')) + (n.length > 4 ? '…' : '') : ''}</div></div>
        <div class="acts"><button class="btn ghost sm" onclick="ubahDivisi('${d.id}')">Ubah</button>
        <button class="btn ghost sm danger-t" onclick="hapusDivisi('${d.id}')">Hapus</button></div></div>`; }).join('') : '<div class="empty">Belum ada divisi</div>'}
    </div></div>`;
}
async function tambahDivisi(){
  const nama = $('#dvNama').value.trim(); if (!nama) return toast('Isi nama divisi');
  await simpan('divisi', { id: uid(), nama }); toast('Divisi ditambahkan'); render();
}
async function ubahDivisi(id){
  const d = D.divisi.find(x => x.id === id); const nama = prompt('Nama divisi', d.nama);
  if (!nama || !nama.trim()) return; d.nama = nama.trim(); await simpan('divisi', d); render();
}
async function hapusDivisi(id){
  const n = D.users.filter(u => u.divisiId === id);
  if (!confirm(n.length ? `${n.length} orang di divisi ini akan jadi "tanpa divisi". Lanjut hapus?` : 'Hapus divisi ini?')) return;
  for (const u of n) await simpan('users', { ...u, divisiId: '' });
  await hapus('divisi', id); render();
}

/* ---- role ---- */
function kRole(){
  const roles = Object.keys(ROLE_LABEL);
  $('#sub').innerHTML = `
    <div class="card"><h2>Hak akses per role</h2>
      <p class="muted" style="margin-bottom:10px">Atur menu dan fitur yang bisa dibuka tiap role. Master selalu punya akses penuh supaya tidak terkunci.</p>
      <div class="scroll"><table>
        <tr><th>Akses</th>${roles.map(r => `<th class="c">${ROLE_LABEL[r]}<br><span class="muted">${D.users.filter(u => peran(u) === r).length} org</span></th>`).join('')}</tr>
        ${daftarAkses().map(({ id: k, label: l }) => `<tr><td>${l}</td>${roles.map(r => `<td class="c"><input type="checkbox" style="width:20px;height:20px" id="rp_${r}_${k}" ${D.roles[r][k] ? 'checked' : ''} ${r === 'master' ? 'disabled' : ''}></td>`).join('')}</tr>`).join('')}
      </table></div>
      <button class="btn" style="margin-top:14px" onclick="simpanRole()">Simpan hak akses</button>
    </div>`;
}
async function simpanRole(){
  const out = {};
  for (const r of Object.keys(ROLE_LABEL)) { out[r] = {}; for (const { id: k } of daftarAkses()) out[r][k] = r === 'master' ? true : $(`#rp_${r}_${k}`).checked; }
  await simpanRoleDB(out); toast('Hak akses disimpan'); render();
}

/* ---- shift ---- */
function kShift(){
  $('#sub').innerHTML = `
    <button class="btn" style="margin-bottom:14px" onclick="formShift()">+ Tambah shift</button>
    <div class="card"><h2>Shift tersedia</h2><div class="list">
      ${D.shifts.length ? D.shifts.map(s => `<div class="item">
        <div class="grow"><div class="name">${esc(s.nama)} · ${s.masuk}–${s.pulang}${toMin(s.pulang) < toMin(s.masuk) ? ' (lewat tengah malam)' : ''}</div>
        <div class="sub">Toleransi ${s.toleransi} mnt · ${HARI_URUT.filter(h => s.hari.includes(h)).map(h => HARI[h].slice(0, 3)).join(', ') || 'tidak ada hari kerja'} · ${D.users.filter(u => u.shiftId === s.id).length} orang</div></div>
        <div class="acts"><button class="btn ghost sm" onclick="formShift('${s.id}')">Ubah</button>
        <button class="btn ghost sm danger-t" onclick="hapusShift('${s.id}')">Hapus</button></div></div>`).join('') : '<div class="empty">Belum ada shift</div>'}
    </div></div>`;
}
function formShift(id){
  const s = D.shifts.find(x => x.id === id) || { nama: '', masuk: '08:00', pulang: '17:00', toleransi: 10, hari: [1,2,3,4,5,6] };
  modal(`
    <h2>${id ? 'Ubah shift' : 'Tambah shift'}</h2>
    <label>Nama shift</label><input id="sNama" value="${esc(s.nama)}" placeholder="mis. Pagi">
    <div class="row">
      <div><label>Jam masuk</label><input type="time" id="sMasuk" value="${s.masuk}"></div>
      <div><label>Jam pulang</label><input type="time" id="sPulang" value="${s.pulang}"></div>
    </div>
    <label>Toleransi terlambat (menit)</label><input type="number" id="sTol" min="0" value="${s.toleransi}">
    <label>Hari kerja (hari lain dihitung libur)</label>
    <div class="days">${HARI_URUT.map(h => `<label><input type="checkbox" class="sHari" value="${h}" ${s.hari.includes(h) ? 'checked' : ''}>${HARI[h].slice(0, 3)}</label>`).join('')}</div>
    <div class="row" style="margin-top:16px">
      <button class="btn ghost" onclick="closeModal()">Batal</button>
      <button class="btn" onclick="simpanShift('${id || ''}')">Simpan</button>
    </div>`);
}
async function simpanShift(id){
  const nama = $('#sNama').value.trim(); if (!nama) return toast('Nama shift wajib diisi');
  const masuk = $('#sMasuk').value, pulang = $('#sPulang').value;
  if (!masuk || !pulang || masuk === pulang) return toast('Jam masuk & pulang tidak valid');
  const hari = [...document.querySelectorAll('.sHari:checked')].map(x => Number(x.value));
  await simpan('shifts', { id: id || uid(), nama, masuk, pulang, toleransi: Math.max(0, Number($('#sTol').value) || 0), hari });
  closeModal(); toast('Shift disimpan'); render();
}
async function hapusShift(id){
  const n = D.users.filter(u => u.shiftId === id);
  if (!confirm(n.length ? `${n.length} orang memakai shift ini dan akan jadi "tanpa shift". Lanjut hapus?` : 'Hapus shift ini?')) return;
  for (const u of n) await simpan('users', { ...u, shiftId: '' });
  await hapus('shifts', id); render();
}

/* ---- jenis izin ---- */
function kIzin(){
  $('#sub').innerHTML = `
    <button class="btn" style="margin-bottom:14px" onclick="formIzin()">+ Tambah jenis izin</button>
    <div class="card"><h2>Jenis izin keluar sementara</h2><div class="list">
      ${D.izinTypes.length ? D.izinTypes.map(t => `<div class="item"><span style="font-size:24px">${esc(t.ikon)}</span>
        <div class="grow"><div class="name">${esc(t.nama)} ${t.aktif === false ? badge('Nonaktif') : ''}</div>
        <div class="sub">${t.durasi} menit · ${Number(t.kuota) > 0 ? `maks ${t.kuota}x/hari` : 'tanpa batas kali'}${t.dari && t.sampai ? ` · hanya ${t.dari}–${t.sampai}` : ' · kapan saja'}</div></div>
        <div class="acts"><button class="btn ghost sm" onclick="formIzin('${t.id}')">Ubah</button>
        <button class="btn ghost sm danger-t" onclick="hapusIzin('${t.id}')">Hapus</button></div></div>`).join('') : '<div class="empty">Belum ada jenis izin</div>'}
    </div></div>`;
}
function formIzin(id){
  const t = D.izinTypes.find(x => x.id === id) || { ikon: '⏱️', nama: '', durasi: 10, kuota: 0, dari: '', sampai: '', aktif: true };
  modal(`
    <h2>${id ? 'Ubah jenis izin' : 'Tambah jenis izin'}</h2>
    <div class="row">
      <div style="flex:0 0 80px"><label>Ikon</label><input id="iIkon" value="${esc(t.ikon)}" maxlength="4" style="text-align:center;font-size:20px"></div>
      <div><label>Nama izin</label><input id="iNama" value="${esc(t.nama)}" placeholder="mis. Merokok"></div>
    </div>
    <div class="row">
      <div><label>Durasi (menit)</label><input type="number" id="iDur" min="1" value="${t.durasi}"></div>
      <div><label>Maks per hari (0 = bebas)</label><input type="number" id="iKuota" min="0" value="${t.kuota}"></div>
    </div>
    <label>Hanya boleh di jam tertentu (kosongkan = kapan saja)</label>
    <div class="row">
      <div><input type="time" id="iDari" value="${t.dari || ''}"></div>
      <div><input type="time" id="iSampai" value="${t.sampai || ''}"></div>
    </div>
    <label class="check"><input type="checkbox" id="iAktif" ${t.aktif !== false ? 'checked' : ''}> Aktif</label>
    <div class="row" style="margin-top:16px">
      <button class="btn ghost" onclick="closeModal()">Batal</button>
      <button class="btn" onclick="simpanIzin('${id || ''}')">Simpan</button>
    </div>`);
}
async function simpanIzin(id){
  const nama = $('#iNama').value.trim(), durasi = Number($('#iDur').value);
  if (!nama) return toast('Nama izin wajib diisi');
  if (!(durasi > 0)) return toast('Durasi minimal 1 menit');
  const dari = $('#iDari').value, sampai = $('#iSampai').value;
  if ((dari && !sampai) || (!dari && sampai)) return toast('Isi jam mulai dan jam akhir, atau kosongkan keduanya');
  await simpan('izinTypes', { id: id || uid(), ikon: $('#iIkon').value.trim() || '⏱️', nama, durasi, kuota: Math.max(0, Number($('#iKuota').value) || 0), dari, sampai, aktif: $('#iAktif').checked });
  closeModal(); toast('Jenis izin disimpan'); render();
}
async function hapusIzin(id){ if (!confirm('Hapus jenis izin ini? Riwayatnya tetap tersimpan.')) return; await hapus('izinTypes', id); render(); }

/* ---- IP & lokasi & umum ---- */
/* ---- LINE: kontak bantuan di halaman login + notifikasi ke grup ---- */
let LINE_INFO = null;
async function kLine(){
  const s = D.settings;
  $('#sub').innerHTML = `
    <div class="card"><h2>Kontak bantuan di halaman login</h2>
      <p class="muted">Tombol hijau "Lupa username / password? Hubungi kami" muncul di halaman login dan membuka link ini (misalnya link undangan grup LINE atau akun LINE admin).</p>
      <label>Link LINE</label>
      <input id="lnKontak" value="${esc(s.lineKontak || '')}" placeholder="https://line.me/R/ti/g/..." inputmode="url" autocapitalize="none" spellcheck="false">
      <button class="btn" style="margin-top:12px" onclick="simpanKontakLine()">Simpan link</button>
    </div>
    <div class="card"><h2>Karyawan melapor ke grup LINE ${s.laporLine !== false ? badge('Aktif', 'b-ok') : badge('Nonaktif')}</h2>
      <p class="muted">Setelah karyawan absen, muncul tombol "Laporkan ke grup LINE". LINE di HP karyawan terbuka dengan pesan yang sudah terisi; karyawan memilih grup kantor lalu menekan Kirim. Gratis, tanpa bot. Dashboard menampilkan siapa yang sudah / belum melapor.</p>
      <label class="check"><input type="checkbox" id="lpAktif" ${s.laporLine !== false ? 'checked' : ''}> Minta karyawan melapor ke grup LINE</label>
      <label>Absen yang dilaporkan</label>
      <select id="lpSemua">
        <option value="semua" ${s.laporSemua !== false ? 'selected' : ''}>Semua absen masuk & pulang (termasuk tepat waktu)</option>
        <option value="masalah" ${s.laporSemua === false ? 'selected' : ''}>Hanya terlambat & pulang cepat</option>
      </select>
      <label>Link undangan grup laporan (opsional — untuk karyawan yang belum masuk grup)</label>
      <input id="lpGrup" value="${esc(s.lineGrupLapor || '')}" placeholder="https://line.me/R/ti/g/..." inputmode="url" autocapitalize="none" spellcheck="false">
      <button class="btn" style="margin-top:12px" onclick="simpanLapor()">Simpan</button>
    </div>
    <div class="card" id="lnNotif"><h2>Notifikasi otomatis lewat bot (opsional)</h2><div class="muted">${ONLINE ? 'Memuat…' : 'Hanya bisa dipakai setelah tersambung ke database online.'}</div></div>`;
  if (!ONLINE) return;
  try { LINE_INFO = await DB.line('lineInfo'); } catch (e) { if (!$('#lnNotif')) return; $('#lnNotif').innerHTML = `<h2>Notifikasi ke grup LINE</h2><div class="note">${esc(e.message)}${/Aksi tidak dikenal/.test(e.message) ? ' — pasang Code.gs terbaru di Apps Script dulu.' : ''}</div>`; return; }
  tampilLine();
}
function tampilLine(){
  const L = LINE_INFO;
  if (!L || !$('#lnNotif')) return;                 // sudah pindah tab sebelum data LINE selesai dimuat
  const status = !L.adaToken ? badge('Belum ada token', 'b-warn') : !L.grup ? badge('Grup belum terhubung', 'b-warn') : L.aktif ? badge('Aktif', 'b-ok') : badge('Nonaktif');
  $('#lnNotif').innerHTML = `
    <h2>Notifikasi otomatis lewat bot (opsional) ${status}</h2>
    <p class="muted">Pesan otomatis dikirim ke grup saat ada karyawan absen <b>terlambat</b> atau <b>pulang cepat</b>.</p>
    <div class="note" style="margin-top:10px">LINE menghitung kuota per anggota grup: 1 notifikasi ke grup berisi 20 orang = 20 pesan. Kuota gratis per bulan terbatas, jadi sebaiknya pakai grup kecil khusus atasan.</div>
    <label>Channel access token (dari LINE Developers)</label>
    <input id="lnToken" type="password" placeholder="${L.adaToken ? '•••••••• (sudah tersimpan — isi hanya kalau mau ganti)' : 'tempel token di sini'}" autocomplete="off">
    <label class="check"><input type="checkbox" id="lnAktif" ${L.aktif ? 'checked' : ''}> Kirim notifikasi</label>
    <label class="check"><input type="checkbox" id="lnTelat" ${L.telat ? 'checked' : ''}> Saat absen terlambat</label>
    <label class="check"><input type="checkbox" id="lnCepat" ${L.cepat ? 'checked' : ''}> Saat pulang cepat</label>
    <button class="btn" style="margin-top:14px" onclick="simpanLine()">Simpan</button>

    <h2 style="margin-top:22px">Grup tujuan ${L.grup ? badge('Terhubung ' + L.grup, 'b-ok') : ''}</h2>
    ${L.menunggu ? `<div class="note">Menunggu grup… Dalam 15 menit: masukkan bot LINE ke grup, atau ketik <b>/daftar</b> di grup yang sudah ada botnya.
      <button class="btn ghost sm" style="margin-top:8px" onclick="aksiLine('lineInfo')">⟳ Cek status</button></div>` : ''}
    <div class="row">
      <button class="btn ghost" onclick="aksiLine('lineTangkap')" ${L.adaToken ? '' : 'disabled'}>${L.grup ? 'Ganti grup' : 'Hubungkan grup'}</button>
      <button class="btn ghost" onclick="aksiLine('lineTes')" ${L.grup && L.adaToken ? '' : 'disabled'}>Kirim pesan tes</button>
    </div>
    ${L.grup ? `<button class="btn ghost danger-t" style="margin-top:10px" onclick="aksiLine('lineLepas')">Putuskan grup</button>` : ''}
    ${L.galat ? `<div class="note" style="margin-top:12px">Pengiriman terakhir gagal (${esc(L.galatWaktu ? new Date(L.galatWaktu).toLocaleString('id-ID') : '')}): ${esc(L.galat)}</div>` : ''}

    <h2 style="margin-top:22px">Cara menyiapkan (sekali saja)</h2>
    <ol class="muted" style="padding-left:18px;line-height:1.7">
      <li>Buat akun LINE Official (gratis) di <b>manager.line.biz</b>, lalu aktifkan <b>Messaging API</b> di pengaturannya.</li>
      <li>Di <b>developers.line.biz</b> → channel Messaging API: buat <b>Channel access token (long-lived)</b>, tempel di kolom token di atas, lalu Simpan.</li>
      <li>Di channel yang sama, isi <b>Webhook URL</b> dengan link ini dan aktifkan <b>Use webhook</b>:<br>
        <input readonly value="${esc(API_URL)}" onclick="this.select()" style="margin-top:6px;font-size:12.5px"></li>
      <li>Aktifkan <b>Allow bot to join group chats</b> (di LINE Official Account Manager → Settings).</li>
      <li>Tekan <b>Hubungkan grup</b>, lalu masukkan bot ke grup LINE tujuan (atau ketik <b>/daftar</b> di grup itu).</li>
      <li>Tekan <b>Kirim pesan tes</b> untuk memastikan.</li>
    </ol>`;
}
async function simpanKontakLine(){
  const v = $('#lnKontak').value.trim();
  if (v && !/^(https?:\/\/)?(line\.me|lin\.ee|liff\.line\.me)\//i.test(v) && !confirm('Link ini bukan link LINE. Tetap simpan?')) return;
  await simpanSetting(Object.assign({}, D.settings, { lineKontak: v }));
  toast(v ? 'Link LINE disimpan — muncul di halaman login' : 'Tombol LINE di halaman login dihapus');
}
async function simpanLapor(){
  const grup = $('#lpGrup').value.trim();
  if (grup && !/^(https?:\/\/)?(line\.me|lin\.ee)\//i.test(grup) && !confirm('Link ini bukan link LINE. Tetap simpan?')) return;
  await simpanSetting(Object.assign({}, D.settings, { laporLine: $('#lpAktif').checked, laporSemua: $('#lpSemua').value === 'semua', lineGrupLapor: grup }));
  toast('Pengaturan laporan LINE disimpan'); render();
}
async function simpanLine(){
  const d = { token: $('#lnToken').value.trim(), aktif: $('#lnAktif').checked, telat: $('#lnTelat').checked, cepat: $('#lnCepat').checked };
  if (d.aktif && !d.token && !LINE_INFO.adaToken) return toast('Isi token LINE dulu');
  LINE_INFO = await DB.line('lineSave', d); toast('Pengaturan LINE disimpan'); tampilLine();
}
async function aksiLine(aksi){
  if (aksi === 'lineLepas' && !confirm('Putuskan grup? Notifikasi tidak dikirim sampai grup dihubungkan lagi.')) return;
  const hasil = await DB.line(aksi);
  if (aksi === 'lineTes') { toast('Pesan tes terkirim — cek grup LINE'); LINE_INFO = await DB.line('lineInfo'); }
  else LINE_INFO = hasil;
  tampilLine();
}

function kIP(){
  const s = D.settings;
  $('#sub').innerHTML = `
    <div class="card"><h2>Database ${ONLINE ? badge('Online', 'b-ok') : badge('Mode coba', 'b-warn')}</h2>
      <p class="muted">${ONLINE ? 'Tersambung ke Google Sheets. Semua HP memakai data yang sama.' : 'Data masih tersimpan di browser HP ini saja. Isi API_URL di menus.js untuk menyambungkan ke Google Sheets.'}</p>
    </div>
    <div class="card"><h2>Pembatasan IP</h2>
      <p class="muted">Kalau aktif, absen hanya bisa dari jaringan dengan IP terdaftar (mis. WiFi kantor). IP khusus per orang diatur di form Akun dan menggantikan daftar ini.</p>
      <label class="check"><input type="checkbox" id="gIpCek" ${s.ipCek ? 'checked' : ''}> Aktifkan cek IP saat absen</label>
      <label class="check"><input type="checkbox" id="gIpLogin" ${s.ipLogin ? 'checked' : ''}> Wajib IP terdaftar saat login (akun Master tetap bisa login dari mana saja)</label>
      <label>Daftar IP yang diizinkan (satu per baris)</label>
      <textarea id="gIpList" placeholder="103.12.34.56">${esc((s.ipGlobal || []).join('\n'))}</textarea>
      <button class="btn ghost" style="margin-top:10px" onclick="deteksiIP()">🌐 Tambahkan IP jaringan saya sekarang</button>
    </div>
    <div class="card"><h2>Lokasi kantor</h2>
      <p class="muted">Kosongkan kalau karyawan boleh absen dari mana saja (kerja dari rumah).</p>
      <label class="check"><input type="checkbox" id="gLok" ${s.wajibLokasi ? 'checked' : ''}> Wajib lokasi GPS saat absen</label>
      <div class="row">
        <div><label>Latitude</label><input id="gLat" inputmode="decimal" value="${esc(s.kantorLat)}"></div>
        <div><label>Longitude</label><input id="gLng" inputmode="decimal" value="${esc(s.kantorLng)}"></div>
      </div>
      <label>Radius maksimal (meter)</label><input type="number" id="gRad" value="${esc(s.radius)}">
      <button class="btn ghost" style="margin-top:10px" onclick="pakaiLokasiSaya()">📍 Pakai lokasi saya sekarang</button>
    </div>
    <div class="card"><h2>Umum</h2>
      <label>Nama usaha</label><input id="gNama" value="${esc(s.namaUsaha)}">
      <label class="check"><input type="checkbox" id="gSelfie" ${s.wajibSelfie ? 'checked' : ''}> Wajib selfie saat absen</label>
    </div>
    <button class="btn" onclick="simpanAtur()">Simpan pengaturan</button>
    ${ONLINE ? '' : `<button class="btn red" style="margin-top:24px" onclick="resetSemua()">Hapus semua data di browser ini</button>`}`;
}
async function deteksiIP(){
  toast('Mengecek IP…');
  try { const ip = await ambilIP(); const ta = $('#gIpList'); const arr = ta.value.split(/\s+/).filter(Boolean);
    if (!arr.includes(ip)) arr.push(ip); ta.value = arr.join('\n'); toast('IP ' + ip + ' ditambahkan — jangan lupa Simpan'); }
  catch (e) { toast(e.message); }
}
async function pakaiLokasiSaya(){
  toast('Mencari lokasi…');
  try { const L = await ambilLokasi(); $('#gLat').value = L.lat.toFixed(6); $('#gLng').value = L.lng.toFixed(6); toast(`Lokasi diisi (akurasi ±${L.akurasi} m) — jangan lupa Simpan`); }
  catch (e) { toast(e.message); }
}
async function simpanAtur(){
  await simpanSetting(Object.assign({}, D.settings, {
    namaUsaha: $('#gNama').value.trim() || 'JL GRUP',
    wajibSelfie: $('#gSelfie').checked, wajibLokasi: $('#gLok').checked,
    kantorLat: $('#gLat').value.trim(), kantorLng: $('#gLng').value.trim(), radius: Math.max(0, Number($('#gRad').value) || 0),
    ipCek: $('#gIpCek').checked, ipLogin: $('#gIpLogin').checked, ipGlobal: $('#gIpList').value.split(/[\s,]+/).map(x => x.trim()).filter(Boolean)
  }));
  const st = D.settings;
  if (st.ipLogin && !(st.ipGlobal || []).length && !D.users.some(u => (u.ipList || []).length))
    toast('Pengaturan disimpan. Catatan: daftar IP masih kosong, jadi login belum dibatasi.', 6000);
  else toast('Pengaturan disimpan'); render();
}
async function resetSemua(){
  if (!confirm('Yakin hapus SEMUA data (akun, absen, izin, pengaturan) di browser ini?')) return;
  if (!confirm('Sekali lagi: data tidak bisa dikembalikan. Lanjut?')) return;
  await DB.resetAll(); await seedLokal(); keluarPaksa('Semua data dihapus');
}
