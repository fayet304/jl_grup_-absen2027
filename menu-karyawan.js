/* =====================================================================
   MENU KARYAWAN
   Akun, divisi, role & hak akses, shift, jenis izin, IP & lokasi.
   ===================================================================== */
daftarMenu({
  id: 'karyawan', label: 'Karyawan', icon: I.users, urutan: 30,
  akses: { admin: true, supervisor: false, karyawan: false },
  render: pageKaryawan
});

function pageKaryawan(){
  const t = tabs('karyawan', [['akun', 'Akun'], ['divisi', 'Divisi'], ['role', 'Role'], ['shift', 'Shift'], ['izin', 'Izin'], ['ip', 'IP & Lokasi']]);
  $('#main').innerHTML = t.html + '<div id="sub"></div>';
  ({ akun: kAkun, divisi: kDivisi, role: kRole, shift: kShift, izin: kIzin, ip: kIP })[t.cur]();
}

/* ---- akun ---- */
function kAkun(){
  $('#sub').innerHTML = `
    <div class="row" style="margin-bottom:14px">
      <input placeholder="Cari nama atau username…" value="${esc(S.q)}" oninput="S.q=this.value;listAkun()">
      <button class="btn" style="flex:none;width:auto" onclick="formAkun()">+ Tambah akun</button>
    </div>
    <div class="card"><div class="list" id="listAkun"></div></div>`;
  listAkun();
}
function listAkun(){
  const q = S.q.toLowerCase();
  const list = D.users.filter(u => !q || u.nama.toLowerCase().includes(q) || u.username.includes(q))
    .sort((a, b) => a.nama.localeCompare(b.nama));
  const rc = { admin: 'b-pur', supervisor: 'b-info', karyawan: '' };
  $('#listAkun').innerHTML = list.length ? list.map(u => `<div class="item">${avatar(u, true)}
    <div class="grow"><div class="name">${esc(u.nama)} ${u.aktif === false ? badge('Nonaktif', 'b-bad') : ''}</div>
      <div class="sub">@${esc(u.username)} · ${esc(divOf(u)?.nama || 'Tanpa divisi')} · Shift ${esc(shiftOf(u)?.nama || '-')}${u.ipList?.length ? ' · IP khusus' : ''}</div>
      <div style="margin-top:3px">${badge(ROLE_LABEL[u.role], rc[u.role])}</div></div>
    <div class="acts"><button class="btn ghost sm" onclick="formAkun('${u.id}')">Ubah</button></div>
  </div>`).join('') : '<div class="empty">Tidak ada akun</div>';
}
function formAkun(id){
  const u = D.users.find(x => x.id === id) || { nama: '', username: '', telp: '', role: 'karyawan', divisiId: D.divisi[0]?.id || '', shiftId: D.shifts[0]?.id || '', ipList: [], wajibAbsen: true, aktif: true };
  const opt = (arr, cur) => `<option value="">— Tidak ada —</option>` + arr.map(x => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(x.nama)}</option>`).join('');
  modal(`
    <h2>${id ? 'Ubah akun' : 'Tambah akun'}</h2>
    <label>Nama lengkap</label><input id="aNama" value="${esc(u.nama)}">
    <div class="row">
      <div><label>Username</label><input id="aUser" autocapitalize="none" spellcheck="false" value="${esc(u.username)}"></div>
      <div><label>No. HP</label><input id="aTelp" inputmode="tel" value="${esc(u.telp || '')}"></div>
    </div>
    <label>Password ${id ? '(kosongkan kalau tidak diganti)' : ''}</label><input id="aPass" type="text" placeholder="minimal 6 karakter">
    <div class="row">
      <div><label>Role</label><select id="aRole">${Object.keys(ROLE_LABEL).map(r => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}</select></div>
      <div><label>Divisi</label><select id="aDiv">${opt(D.divisi, u.divisiId)}</select></div>
    </div>
    <label>Shift</label><select id="aShift">${opt(D.shifts.map(s => ({ ...s, nama: `${s.nama} (${s.masuk}–${s.pulang})` })), u.shiftId)}</select>
    <label>IP yang diizinkan untuk absen (pisahkan dengan koma, kosongkan = ikut pengaturan umum)</label>
    <input id="aIP" value="${esc((u.ipList || []).join(', '))}" placeholder="mis. 103.12.34.56">
    <label class="check"><input type="checkbox" id="aWajib" ${u.wajibAbsen !== false ? 'checked' : ''}> Wajib absen (dihitung di dashboard)</label>
    <label class="check"><input type="checkbox" id="aAktif" ${u.aktif !== false ? 'checked' : ''}> Akun aktif (bisa login)</label>
    <div class="row" style="margin-top:16px">
      <button class="btn ghost" onclick="closeModal()">Batal</button>
      <button class="btn" onclick="simpanAkun('${id || ''}')">Simpan</button>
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
  if (id === ME.id && (role !== 'admin' || !aktif)) return toast('Tidak bisa menurunkan role / menonaktifkan akun sendiri');
  const u = {
    ...(old || { id: uid(), dibuat: new Date().toISOString() }),
    nama, username, telp: $('#aTelp').value.trim(), role, aktif,
    divisiId: $('#aDiv').value, shiftId: $('#aShift').value,
    ipList: $('#aIP').value.split(/[,\s]+/).map(s => s.trim()).filter(Boolean),
    wajibAbsen: $('#aWajib').checked
  };
  if (pass) u.pass = await hash(pass);
  await simpan('users', u); closeModal(); toast('Akun disimpan'); render();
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
      <p class="muted" style="margin-bottom:10px">Atur menu dan fitur yang bisa dibuka tiap role. Admin selalu punya akses penuh supaya tidak terkunci.</p>
      <div class="scroll"><table>
        <tr><th>Akses</th>${roles.map(r => `<th class="c">${ROLE_LABEL[r]}<br><span class="muted">${D.users.filter(u => u.role === r).length} org</span></th>`).join('')}</tr>
        ${daftarAkses().map(({ id: k, label: l }) => `<tr><td>${l}</td>${roles.map(r => `<td class="c"><input type="checkbox" style="width:20px;height:20px" id="rp_${r}_${k}" ${D.roles[r][k] ? 'checked' : ''} ${r === 'admin' ? 'disabled' : ''}></td>`).join('')}</tr>`).join('')}
      </table></div>
      <button class="btn" style="margin-top:14px" onclick="simpanRole()">Simpan hak akses</button>
    </div>`;
}
async function simpanRole(){
  const out = {};
  for (const r of Object.keys(ROLE_LABEL)) { out[r] = {}; for (const { id: k } of daftarAkses()) out[r][k] = r === 'admin' ? true : $(`#rp_${r}_${k}`).checked; }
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
function kIP(){
  const s = D.settings;
  $('#sub').innerHTML = `
    <div class="card"><h2>Database ${ONLINE ? badge('Online', 'b-ok') : badge('Mode coba', 'b-warn')}</h2>
      <p class="muted">${ONLINE ? 'Tersambung ke Google Sheets. Semua HP memakai data yang sama.' : 'Data masih tersimpan di browser HP ini saja. Isi API_URL di menus.js untuk menyambungkan ke Google Sheets.'}</p>
    </div>
    <div class="card"><h2>Pembatasan IP</h2>
      <p class="muted">Kalau aktif, absen hanya bisa dari jaringan dengan IP terdaftar (mis. WiFi kantor). IP khusus per orang diatur di form Akun dan menggantikan daftar ini.</p>
      <label class="check"><input type="checkbox" id="gIpCek" ${s.ipCek ? 'checked' : ''}> Aktifkan cek IP saat absen</label>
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
    ipCek: $('#gIpCek').checked, ipGlobal: $('#gIpList').value.split(/[\s,]+/).map(x => x.trim()).filter(Boolean)
  }));
  toast('Pengaturan disimpan'); render();
}
async function resetSemua(){
  if (!confirm('Yakin hapus SEMUA data (akun, absen, izin, pengaturan) di browser ini?')) return;
  if (!confirm('Sekali lagi: data tidak bisa dikembalikan. Lanjut?')) return;
  await DB.resetAll(); await seedLokal(); keluarPaksa('Semua data dihapus');
}
