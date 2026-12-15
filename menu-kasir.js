/* =====================================================================
   MENU KASIR
   - Penguji (Master + akun yang dicentang Master): Buku Koin versi uji → kasir-uji.js
   - Karyawan lain: layar terminal "sedang pembuatan fitur" di bawah ini.
   Saat Kasir siap dipakai semua, cukup buka untuk semua akun di pengaturan Kasir.
   ===================================================================== */
daftarMenu({
  id: 'kasir', label: 'Kasir', icon: I.kasir, urutan: 40,
  akses: { staff: true, cs: true, admin: true, leader: true, master: true },
  render: pageKasir
});

// Daftar progres fitur yang tampil di tab PROGRES — ubah sesuai perkembangan
const KASIR_PROGRES = [
  { nama: 'Desain tampilan kasir', status: '80%' },
  { nama: 'Input transaksi',       status: '45%' },
  { nama: 'Riwayat transaksi',     status: '20%' },
  { nama: 'Laporan harian',        status: 'ANTRE' },
  { nama: 'Sinkron database',      status: 'ANTRE' }
];

let kasirTimer = null;

function pageKasir(){
  if (typeof bolehKasir === 'function' && bolehKasir()) { clearInterval(kasirTimer); return pageKasirUji(); }
  pageKasirPerawatan();
}

function pageKasirPerawatan(){
  pasangCssKasir();
  $('#main').innerHTML = `
  <div class="crt-wrap">
    <input type="radio" id="ksr-stat" name="ksr-tabs" checked>
    <input type="radio" id="ksr-prog" name="ksr-tabs">
    <input type="radio" id="ksr-info" name="ksr-tabs">

    <div class="crt-chassis">
      <div class="screw tl"></div><div class="screw tr"></div>
      <div class="screw bl"></div><div class="screw br"></div>

      <div class="crt-screen">
        <div class="screen-glass"></div>
        <div class="scanlines"></div>

        <div class="boot">
          <header class="top-bar">
            <div class="dyn-title flicker-text"></div>
            <div class="ln flex"></div>
            <div class="stats-info">
              <span>VER <b>0.1</b></span>
              <span>MODE <b>DEV</b></span>
              <span class="pulse-icon">⚙</span>
            </div>
          </header>

          <section class="middle">
            <!-- TAB STATUS -->
            <div class="tab-c c-stat">
              <aside class="side-menu">
                <div>UI</div><div>DB</div><div>API</div>
                <div class="active-box">KSR</div>
              </aside>
              <div class="clock-display">
                <div class="terminal-block"><div class="time" id="ksrJam">--<span class="blink-colon">:</span>--</div></div>
                <div class="date" id="ksrTgl">--.--.----</div>
                <div class="maint-text">SEDANG MAINTENANCE</div>
              </div>
              <aside class="right-menu">
                <div class="loader-ring"><div class="loader-core"></div></div>
                <div class="rad-text">BUILD</div>
              </aside>
            </div>

            <!-- TAB PROGRES -->
            <div class="tab-c c-prog">
              <div class="prog-title">&gt; PROGRES PEMBUATAN FITUR KASIR</div>
              <ul class="task-list">
                ${KASIR_PROGRES.map((t, i) => `<li class="${i === 1 ? 'active-line' : ''}"><span>${esc(t.nama)}</span><span>${esc(t.status)}</span></li>`).join('')}
              </ul>
            </div>

            <!-- TAB INFO -->
            <div class="tab-c c-info">
              <div class="radar"><span></span><div class="blip"></div></div>
              <div class="radar-text flicker-fast">MENYIAPKAN FITUR KASIR...</div>
              <div class="info-small">Menu ini akan aktif otomatis setelah fitur selesai dibuat</div>
            </div>
          </section>

          <footer class="bottom-bar">
            <label for="ksr-stat" class="nav-i">STATUS</label>
            <div class="ln flex"></div>
            <label for="ksr-prog" class="nav-i">PROGRES</label>
            <div class="ln flex"></div>
            <label for="ksr-info" class="nav-i">INFO</label>
            <div class="ln flex"></div>
            <div class="eq-vis"><div class="eq e1"></div><div class="eq e2"></div><div class="eq e3"></div><div class="eq e4"></div></div>
          </footer>
        </div>
      </div>
    </div>
    <p class="crt-caption">Fitur kasir sedang dibuat. Terima kasih sudah menunggu 🙏</p>
  </div>`;

  // jam & tanggal di layar
  clearInterval(kasirTimer);
  const upd = () => {
    const j = $('#ksrJam'), t = $('#ksrTgl');
    if (!j) return clearInterval(kasirTimer);      // sudah pindah menu
    const n = new Date();
    j.innerHTML = `${pad(n.getHours())}<span class="blink-colon">:</span>${pad(n.getMinutes())}`;
    t.textContent = `${pad(n.getDate())}.${pad(n.getMonth() + 1)}.${n.getFullYear()}`;
  };
  upd(); kasirTimer = setInterval(upd, 1000);
}

// CSS khusus menu kasir — dipasang sekali, semuanya di dalam .crt-wrap supaya tidak bentrok
function pasangCssKasir(){
  if (document.getElementById('css-kasir')) return;
  const st = document.createElement('style');
  st.id = 'css-kasir';
  st.textContent = `
.crt-wrap{--crt:#38bdf8;--crt-glow:rgba(56,189,248,.6);--crt-bg:#020817;
  font-family:"Courier New",Courier,monospace;text-transform:uppercase;width:100%;max-width:680px;margin:0 auto;container-type:inline-size;container-name:crt}
.crt-wrap ::selection{background:var(--crt);color:var(--crt-bg)}
.crt-wrap input[type=radio]{display:none}
.crt-chassis{position:relative;width:100%;padding:2.2rem;border-radius:2rem;
  background-image:radial-gradient(rgba(255,255,255,.04) 1px,transparent 1px),linear-gradient(135deg,#1e293b,#0b1220,#172036);
  background-size:3px 3px,100% 100%;border:2px solid #334155;
  box-shadow:inset 0 0 20px #000,0 20px 40px rgba(0,0,0,.7),0 0 0 2px #1e293b,0 5px 25px rgba(56,189,248,.15)}
.crt-wrap .screw{position:absolute;width:14px;height:14px;border-radius:50%;background:linear-gradient(45deg,#64748b,#0f172a);border:1px solid #000;box-shadow:inset 1px 1px 2px rgba(255,255,255,.2)}
.crt-wrap .screw::after{content:"";position:absolute;top:50%;left:50%;width:10px;height:2px;background:#000;transform:translate(-50%,-50%) rotate(45deg)}
.crt-wrap .tl{top:14px;left:14px}.crt-wrap .tr{top:14px;right:14px;transform:rotate(90deg)}
.crt-wrap .bl{bottom:14px;left:14px;transform:rotate(180deg)}.crt-wrap .br{bottom:14px;right:14px;transform:rotate(270deg)}
.crt-screen{background:var(--crt-bg);border-radius:1.4rem;position:relative;overflow:hidden;border:8px solid #050a14;aspect-ratio:4/3;
  box-shadow:inset 0 0 60px #000,0 0 10px rgba(0,0,0,.8)}
.screen-glass{position:absolute;inset:0;z-index:10;pointer-events:none;background:radial-gradient(circle at 50% 50%,rgba(255,255,255,.03) 0%,rgba(0,0,0,.4) 80%);box-shadow:inset 0 0 50px rgba(0,0,0,.9)}
.screen-glass::after{content:"";position:absolute;top:0;left:0;width:100%;height:15%;background:linear-gradient(to bottom,transparent,rgba(56,189,248,.12),transparent);animation:kScan 7s linear infinite}
.scanlines{position:absolute;inset:0;z-index:9;pointer-events:none;background:linear-gradient(rgba(18,16,16,0) 50%,rgba(0,0,0,.25) 50%);background-size:100% 4px}
.boot{height:100%;padding:1.5rem;display:flex;flex-direction:column;color:var(--crt);text-shadow:0 0 4px var(--crt-glow);opacity:0;animation:kOn 1.2s cubic-bezier(.23,1,.32,1) forwards}
.crt-wrap .ln{height:2px;background:var(--crt);box-shadow:0 0 8px var(--crt-glow);opacity:.8}
.crt-wrap .flex{flex-grow:1;margin:0 10px}
.top-bar,.bottom-bar{display:flex;align-items:center;font-size:.9rem;font-weight:bold}
.top-bar{margin-bottom:1.2rem}
.dyn-title{letter-spacing:1px}
.stats-info{display:flex;gap:12px}
.stats-info b{font-weight:900}
.bottom-bar{margin-top:auto}
.nav-i{padding:4px 10px;cursor:pointer;border:1px solid transparent;transition:all .2s;margin:0;color:inherit;font-size:inherit}
.nav-i:hover{background:rgba(56,189,248,.15)}
.middle{flex-grow:1;display:flex;flex-direction:column;justify-content:center;min-height:0}
.tab-c{display:none;width:100%;height:100%;animation:kGlitch .4s ease-out}
#ksr-stat:checked ~ .crt-chassis .dyn-title::before{content:"STATUS_SISTEM"}
#ksr-prog:checked ~ .crt-chassis .dyn-title::before{content:"PROGRES_FITUR"}
#ksr-info:checked ~ .crt-chassis .dyn-title::before{content:"INFO_KASIR"}
#ksr-stat:checked ~ .crt-chassis .c-stat,#ksr-prog:checked ~ .crt-chassis .c-prog,#ksr-info:checked ~ .crt-chassis .c-info{display:flex}
#ksr-stat:checked ~ .crt-chassis label[for=ksr-stat],#ksr-prog:checked ~ .crt-chassis label[for=ksr-prog],#ksr-info:checked ~ .crt-chassis label[for=ksr-info]{background:var(--crt);color:var(--crt-bg);text-shadow:none;box-shadow:0 0 10px var(--crt-glow)}
.c-stat{justify-content:space-between;align-items:center}
.side-menu{display:flex;flex-direction:column;gap:10px;font-size:1rem}
.active-box{border:2px solid var(--crt);padding:2px 8px;box-shadow:inset 0 0 10px var(--crt-glow)}
.clock-display{display:flex;flex-direction:column;align-items:center}
.terminal-block{background:var(--crt);border-radius:6px;padding:10px 20px;margin-bottom:6px;box-shadow:0 0 25px var(--crt-glow);animation:kPulseBox 4s infinite alternate}
.terminal-block .time{color:var(--crt-bg);font-size:4rem;font-weight:bold;text-shadow:none;line-height:1.1}
.crt-wrap .date{font-size:1.2rem;font-weight:bold;letter-spacing:2px}
.maint-text{margin-top:8px;font-size:.85rem;letter-spacing:2px;animation:kBlink 1.6s step-end infinite}
.right-menu{display:flex;flex-direction:column;align-items:center;gap:10px}
.rad-text{font-size:1rem;font-weight:bold;letter-spacing:2px}
.loader-ring{width:50px;height:50px;position:relative;border-radius:50%;box-shadow:0 0 15px var(--crt-glow);animation:kSpin 3s linear infinite;
  background:conic-gradient(var(--crt) 0deg 90deg,transparent 90deg 180deg,var(--crt) 180deg 270deg,transparent 270deg 360deg)}
.loader-core{position:absolute;inset:10px;background:var(--crt-bg);border-radius:50%}
.loader-core::after{content:"";position:absolute;inset:6px;background:var(--crt);border-radius:50%;animation:kPulse 1.5s infinite}
.c-prog{flex-direction:column;justify-content:flex-start;font-size:1rem}
.prog-title{margin-bottom:8px;font-weight:bold;letter-spacing:1px}
.task-list{list-style:none;padding:0;margin:0;width:100%}
.task-list li{display:flex;justify-content:space-between;gap:10px;padding:6px;border-bottom:1px dashed rgba(56,189,248,.3);cursor:default}
.task-list li:hover,.task-list .active-line{background:var(--crt);color:var(--crt-bg);font-weight:bold;text-shadow:none;box-shadow:0 0 10px var(--crt-glow);padding:6px 11px}
.c-info{justify-content:center;align-items:center;flex-direction:column;gap:12px;text-align:center}
.radar{position:relative;width:160px;height:160px;background:rgba(56,189,248,.1);border-radius:50%;display:flex;align-items:center;justify-content:center;overflow:hidden;box-shadow:inset 0 0 20px var(--crt-glow);border:2px solid var(--crt)}
.radar::before{content:"";position:absolute;inset:20px;background:rgba(56,189,248,.15);border-radius:50%;border:1px dashed rgba(56,189,248,.3)}
.radar::after{content:"";position:absolute;width:50px;height:50px;background:rgba(56,189,248,.25);border-radius:50%;border:1px solid var(--crt)}
.radar span{position:absolute;top:50%;left:50%;width:100%;height:100%;transform-origin:top left;animation:kSpin 2s linear infinite;box-shadow:6px -100px 40px -30px var(--crt);border-top:2px solid var(--crt);z-index:2}
.blip{position:absolute;width:6px;height:6px;background:#fff;border-radius:50%;top:35px;left:100px;box-shadow:0 0 10px #fff,0 0 20px var(--crt);animation:kBlip 2s infinite;z-index:3}
.radar-text{font-weight:bold;letter-spacing:1px}
.info-small{font-size:.75rem;opacity:.75;max-width:80%;text-transform:none}
.eq-vis{display:flex;gap:3px;align-items:flex-end;height:15px;margin-left:10px}
.eq{width:4px;background:var(--crt);animation:kEq 1s infinite alternate}
.e1{animation-delay:.1s}.e2{animation-delay:.3s}.e3{animation-delay:0s}.e4{animation-delay:.4s}
.blink-colon{animation:kBlink 1s step-end infinite}
.flicker-text{animation:kFlick .15s infinite}
.flicker-fast{animation:kFlick .08s infinite}
.pulse-icon{animation:kPulse 1.5s infinite ease-in-out}
.crt-caption{text-align:center;color:var(--muted);font-size:13px;margin-top:14px;text-transform:none;font-family:system-ui,sans-serif}

@keyframes kGlitch{0%{opacity:0;filter:contrast(200%);transform:translateY(-2px);text-shadow:3px 0 rgba(255,0,0,.7),-3px 0 rgba(0,0,255,.7)}
  20%{opacity:.8;text-shadow:-3px 0 rgba(255,0,0,.7),3px 0 rgba(0,0,255,.7)}
  50%{opacity:.5;filter:contrast(150%) hue-rotate(20deg);transform:translateY(2px)}
  100%{opacity:1;filter:contrast(100%);transform:translateY(0);text-shadow:0 0 4px var(--crt-glow)}}
@keyframes kScan{0%{transform:translateY(-100%)}100%{transform:translateY(800%)}}
@keyframes kOn{0%{transform:scale(1,.005);opacity:0;filter:brightness(10)}30%{transform:scale(1,.005);opacity:1;filter:brightness(5)}60%{transform:scale(1,1);filter:brightness(2)}100%{transform:scale(1,1);opacity:1;filter:brightness(1)}}
@keyframes kSpin{100%{transform:rotate(360deg)}}
@keyframes kBlip{0%,85%{opacity:0}90%{opacity:1;transform:scale(1.5)}100%{opacity:0}}
@keyframes kEq{0%{height:3px}100%{height:15px}}
@keyframes kPulseBox{0%{box-shadow:0 0 15px var(--crt-glow)}100%{box-shadow:0 0 35px var(--crt-glow)}}
@keyframes kBlink{0%,100%{opacity:1}50%{opacity:0}}
@keyframes kFlick{0%,100%{opacity:1}50%{opacity:.8}}
@keyframes kPulse{0%,100%{opacity:1}50%{opacity:.3}}

@container crt (max-width:600px){
  .crt-chassis{padding:1.5rem;border-radius:1.5rem}
  .crt-screen{border-width:5px}
  .boot{padding:1.2rem}
  .terminal-block .time{font-size:3rem}
  .top-bar,.bottom-bar{font-size:.8rem}
  .side-menu,.task-list,.c-prog{font-size:.85rem}
  .radar{width:130px;height:130px}.radar::before{inset:15px}.radar::after{width:40px;height:40px}.blip{top:30px;left:85px}
}
/* HP: layar dibuat lebih tinggi supaya tulisan tetap terbaca */
@container crt (max-width:450px){
  .crt-chassis{padding:1.1rem;border-radius:1.2rem}
  .crt-wrap .tl,.crt-wrap .tr{top:8px}.crt-wrap .bl,.crt-wrap .br{bottom:8px}
  .crt-wrap .tl,.crt-wrap .bl{left:8px}.crt-wrap .tr,.crt-wrap .br{right:8px}
  .crt-wrap .screw{width:10px;height:10px}.crt-wrap .screw::after{width:7px}
  .crt-screen{border-width:4px;aspect-ratio:auto;min-height:400px}
  .boot{padding:1rem;min-height:400px}
  .top-bar,.bottom-bar{font-size:.7rem}
  .stats-info{gap:6px}
  .crt-wrap .flex{margin:0 5px}
  .nav-i{padding:3px 5px}
  .c-stat{flex-direction:column;gap:18px;justify-content:center}
  .side-menu{flex-direction:row;gap:8px;font-size:.8rem}
  .terminal-block{padding:6px 14px}
  .terminal-block .time{font-size:2.8rem}
  .crt-wrap .date{font-size:1rem}
  .right-menu{flex-direction:row}
  .loader-ring{width:34px;height:34px}.loader-core{inset:7px}.loader-core::after{inset:4px}
  .rad-text{font-size:.8rem}
  .task-list,.c-prog{font-size:.75rem}
  .radar{width:120px;height:120px}.radar::before{inset:14px}.radar::after{width:36px;height:36px}.blip{top:26px;left:75px}
  .radar-text{font-size:.8rem}
}`;
  document.head.appendChild(st);
}
