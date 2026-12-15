/* ============================================================
   MODE GELAP / TERANG
   Pilihan disimpan di localStorage ('theme'). Skrip kecil di <head>
   index.html menerapkan tema lebih awal supaya layar tidak berkedip.
   ============================================================ */
const THEME_KEY = 'theme';

function applyTheme(theme){
  const dark = theme === 'dark';
  if(dark) document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');

  const meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute('content', dark ? '#0b1220' : '#edf3f9');

  const label = dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap';
  document.querySelectorAll('.theme-toggle').forEach(b => {
    b.setAttribute('aria-label', label);
    b.setAttribute('title', label);
  });
}

function toggleTheme(){
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  try{ localStorage.setItem(THEME_KEY, next); }catch(e){}
  applyTheme(next);
}

applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

/* ============================================================
   DIALOG NOTIFIKASI (pengganti alert / confirm / prompt bawaan browser)
   Tampil dengan gaya aplikasi, ikut mode terang/gelap.
   - appAlert(pesan, {title, type})            -> Promise<void>
   - appConfirm(pesan, {title, okText, ...})   -> Promise<boolean>
   - appPrompt(pesan, nilaiAwal, {title, ...}) -> Promise<string|null>
   Beberapa dialog yang muncul bersamaan dibuat antre satu per satu.
   ============================================================ */
const DIALOG_ICONS = {
  info:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r="0.6" fill="currentColor"/></svg>',
  success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16 9.5"/></svg>',
  warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5L21.5 20H2.5L12 3.5Z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r="0.6" fill="currentColor"/></svg>',
  error:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>',
  question:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.2"/><circle cx="12" cy="16.9" r="0.6" fill="currentColor"/></svg>'
};
const DIALOG_TITLES = { info: 'Informasi', success: 'Berhasil', warning: 'Perhatian', error: 'Terjadi Kesalahan', question: 'Konfirmasi' };

let dialogQueue = Promise.resolve();

function showDialog(opts){
  const run = () => new Promise(resolve => {
    const type = opts.type || 'info';
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay app-dialog-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');

    const box = document.createElement('div');
    box.className = 'modal-box app-dialog app-dialog-' + type;

    const icon = document.createElement('div');
    icon.className = 'app-dialog-icon';
    icon.innerHTML = DIALOG_ICONS[type] || DIALOG_ICONS.info;

    const h = document.createElement('h3');
    h.textContent = opts.title || DIALOG_TITLES[type] || 'Informasi';

    const msg = document.createElement('p');
    msg.className = 'app-dialog-msg';
    msg.textContent = opts.message || '';

    box.appendChild(icon);
    box.appendChild(h);
    box.appendChild(msg);

    let inputEl = null;
    if(opts.input){
      inputEl = document.createElement('input');
      inputEl.type = 'text';
      inputEl.className = 'app-dialog-input';
      inputEl.value = opts.defaultValue || '';
      box.appendChild(inputEl);
    }

    const actions = document.createElement('div');
    actions.className = 'modal-actions';

    const prevFocus = document.activeElement;
    const close = (result) => {
      document.removeEventListener('keydown', onKey, true);
      overlay.remove();
      if(prevFocus && prevFocus.focus){ try{ prevFocus.focus(); }catch(e){} }
      resolve(result);
    };
    const accept = () => close(opts.input ? inputEl.value : true);
    const cancel = () => close(opts.input ? null : false);

    let cancelBtn = null;
    if(opts.cancelText){
      cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'clear-btn';
      cancelBtn.textContent = opts.cancelText;
      cancelBtn.addEventListener('click', cancel);
      actions.appendChild(cancelBtn);
    }
    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = opts.danger ? 'app-dialog-danger' : '';
    okBtn.textContent = opts.okText || 'OK';
    okBtn.addEventListener('click', accept);
    actions.appendChild(okBtn);
    box.appendChild(actions);

    function onKey(e){
      if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); (cancelBtn ? cancel : accept)(); }
      else if(e.key === 'Enter' && document.activeElement !== cancelBtn){ e.preventDefault(); e.stopPropagation(); accept(); }
      else if(e.key === 'Tab'){
        const f = [inputEl, cancelBtn, okBtn].filter(Boolean);
        const i = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      }
    }
    document.addEventListener('keydown', onKey, true);
    // Klik di luar kotak = batal (untuk dialog yang punya tombol Batal)
    overlay.addEventListener('mousedown', e => { if(e.target === overlay && cancelBtn) cancel(); });

    overlay.appendChild(box);
    document.body.appendChild(overlay);
    (inputEl || okBtn).focus();
    if(inputEl) inputEl.select();
  });
  const p = dialogQueue.then(run);
  dialogQueue = p.catch(() => {});
  return p;
}

function appAlert(message, opts){
  const o = Object.assign({}, opts);
  if(!o.type){
    const m = String(message || '');
    if(/^(gagal|error|terjadi kesalahan)/i.test(m)) o.type = 'error';
    else if(/^(berhasil|import selesai|sync status selesai)/i.test(m)) o.type = 'success';
    else if(/^(isi|pilih|tanggal|tidak ada|belum|spreadsheet|library)/i.test(m)) o.type = 'warning';
    else o.type = 'info';
  }
  return showDialog(Object.assign({ message: String(message || '') }, o));
}
function appConfirm(message, opts){
  return showDialog(Object.assign({ type: 'question', okText: 'Ya', cancelText: 'Batal', message: String(message || '') }, opts));
}
function appPrompt(message, defaultValue, opts){
  return showDialog(Object.assign({ type: 'question', input: true, defaultValue: defaultValue || '', okText: 'Simpan', cancelText: 'Batal', message: String(message || '') }, opts));
}

// Status boleh "belum dipilih" (string kosong). Data lama yang belum punya field
// status (undefined) tetap dianggap 'Proses'.
function statusOf(b){ return (b && b.status === '') ? '' : ((b && b.status) || 'Proses'); }
function statusLabel(st){ return st === '' ? 'Belum diproses' : st; }

/* ---------- Notifikasi kecil (toast) ----------
   Untuk pesan berhasil yang tidak perlu diklik OK. actionText/onAction
   menambahkan tautan, misal "Lihat di Rekap". Hilang sendiri setelah 5 detik. */
function showToast(message, opts){
  const o = opts || {};
  const wrap = document.getElementById('toast-wrap');
  if(!wrap){ appAlert(message); return; }
  const t = document.createElement('div');
  t.className = 'toast toast-' + (o.type || 'success');
  t.setAttribute('role', 'status');
  const msg = document.createElement('span');
  msg.textContent = message;
  t.appendChild(msg);
  if(o.actionText && o.onAction){
    const a = document.createElement('button');
    a.type = 'button';
    a.className = 'toast-action';
    a.textContent = o.actionText;
    a.addEventListener('click', () => { t.remove(); o.onAction(); });
    t.appendChild(a);
  }
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'toast-close';
  x.setAttribute('aria-label', 'Tutup');
  x.innerHTML = '&times;';
  x.addEventListener('click', () => t.remove());
  t.appendChild(x);
  wrap.appendChild(t);
  setTimeout(() => { t.classList.add('toast-hide'); setTimeout(() => t.remove(), 300); }, o.duration || 5000);
}

/* ---------- Menu tarik-turun toolbar Rekap (Export / Import & Sync) ---------- */
function closeTbMenus(){
  document.querySelectorAll('.tb-dropdown').forEach(m => { m.hidden = true; });
  document.querySelectorAll('.tb-menu > .tb-btn, .tb-menu > .mn-label').forEach(b => b.setAttribute('aria-expanded', 'false'));
}
function toggleTbMenu(ev, id){
  ev.stopPropagation();
  const menu = document.getElementById(id);
  const wasOpen = menu && !menu.hidden;
  closeTbMenus();
  if(!menu || wasOpen) return;
  menu.hidden = false;
  ev.currentTarget.setAttribute('aria-expanded', 'true');
  const first = menu.querySelector('button');
  if(first) first.focus();
}
document.addEventListener('click', e => { if(!e.target.closest('.tb-menu')) closeTbMenus(); });
document.addEventListener('keydown', e => { if(e.key === 'Escape') closeTbMenus(); });

// Jarak maksimal (hari) pemasangan sebelum / pembongkaran sesudah acara supaya
// dianggap satu kegiatan dengan acara itu. Ubah angka ini bila perlu.
const JADWAL_MAX_HARI = 30;

// Tanggal ISO +/- n hari (waktu lokal)
function addDaysISO(iso, n){
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return localDateKey(d);
}

// Entri Pemasangan & Pembongkaran milik satu acara (sama persis dengan cara
// export menggabungkannya): pemasangan = yang paling awal, maks. JADWAL_MAX_HARI hari
// sebelum acara & tidak milik hari acara lain yang lebih awal; pembongkaran =
// yang paling akhir, maks. JADWAL_MAX_HARI hari sesudah & tidak milik hari acara berikutnya.
function findRelatedEntries(b){
  const empty = { pasang: null, bongkar: null };
  if(!b || !b.date) return empty;
  const key = mergeKeyOf(b);
  const same = bookings.filter(x => x.id !== b.id && x.date && mergeKeyOf(x) === key);
  const otherAcara = same.filter(isAcaraEntry).map(x => x.date);
  const lo = addDaysISO(b.date, -JADWAL_MAX_HARI), hi = addDaysISO(b.date, JADWAL_MAX_HARI);
  const stamp = x => x.date + ' ' + (x.time || '');
  const pasang = same.filter(x => jenisKind(x) === 'pasang' && x.date >= lo && x.date <= b.date
      && !otherAcara.some(d => d >= x.date && d < b.date))
    .sort((x, y) => stamp(x).localeCompare(stamp(y)))[0] || null;
  const bongkar = same.filter(x => jenisKind(x) === 'bongkar' && x.date >= b.date && x.date <= hi
      && !otherAcara.some(d => d > b.date && d <= x.date))
    .sort((x, y) => stamp(y).localeCompare(stamp(x)))[0] || null;
  return { pasang, bongkar };
}
// Kebalikan findRelatedEntries: acara pemilik satu entri pemasangan/pembongkaran.
function findParentAcara(x){
  if(!x || !x.date) return null;
  const kind = jenisKind(x);
  const key = mergeKeyOf(x);
  const acaras = bookings.filter(a => a.id !== x.id && a.date && isAcaraEntry(a) && mergeKeyOf(a) === key);
  if(kind === 'pasang'){
    const hi = addDaysISO(x.date, JADWAL_MAX_HARI);
    return acaras.filter(a => a.date >= x.date && a.date <= hi).sort((a, b) => a.date.localeCompare(b.date))[0] || null;
  }
  if(kind === 'bongkar'){
    const lo = addDaysISO(x.date, -JADWAL_MAX_HARI);
    return acaras.filter(a => a.date <= x.date && a.date >= lo).sort((a, b) => b.date.localeCompare(a.date))[0] || null;
  }
  return null;
}
let editingRelated = { pasang: null, bongkar: null };

// Isi baris Pemasangan & Pembongkaran di Jadwal (tanggal, jam, status masing-masing).
// Baris kosong: status bawaan "Proses".
function setPbFields(pasang, bongkar){
  const set = (id, v) => { const el = document.getElementById(id); if(el) el.value = v || ''; };
  set('f-pasang-date', pasang && pasang.date); set('f-pasang-time', pasang && pasang.time);
  set('f-bongkar-date', bongkar && bongkar.date); set('f-bongkar-time', bongkar && bongkar.time);
  const st = (id, x) => { const el = document.getElementById(id); if(el) el.value = x ? statusOf(x) : ''; }; // kosong = Belum diproses
  st('f-pasang-status', pasang); st('f-bongkar-status', bongkar);
}
function getPbFields(){
  const v = id => { const el = document.getElementById(id); return el ? el.value : ''; };
  return { pDate: v('f-pasang-date'), pTime: v('f-pasang-time'), pStatus: v('f-pasang-status'),
           kDate: v('f-bongkar-date'), kTime: v('f-bongkar-time'), kStatus: v('f-bongkar-status') };
}

/* ---------- Placeholder untuk kolom tanggal & jam di Jadwal ----------
   Kolom tanggal/jam bawaan browser tidak punya placeholder, jadi saat kosong
   isinya disembunyikan dan diganti teks dari data-ph ("Pilih tanggal" dst). */
function refreshJadwalPlaceholders(){
  document.querySelectorAll('.jadwal .ph').forEach(w => {
    const inp = w.querySelector('input');
    w.classList.toggle('is-empty', !inp || !inp.value);
  });
  // Status baris yang tanggalnya kosong diredupkan
  [['f-date', 'f-status'], ['f-pasang-date', 'f-pasang-status'], ['f-bongkar-date', 'f-bongkar-status']].forEach(([d, st]) => {
    const dEl = document.getElementById(d), sEl = document.getElementById(st);
    if(dEl && sEl) sEl.classList.toggle('is-unused', !dEl.value);
  });
}
document.addEventListener('input', e => { if(e.target.closest && e.target.closest('.jadwal')) refreshJadwalPlaceholders(); });
document.addEventListener('change', e => { if(e.target.closest && e.target.closest('.jadwal')) refreshJadwalPlaceholders(); });

// Tombol x di tiap baris Jadwal: kosongkan tanggal & jam baris itu
function clearJadwalRow(row){
  const ids = { acara: ['f-date', 'f-time', 'f-status'], pasang: ['f-pasang-date', 'f-pasang-time', 'f-pasang-status'], bongkar: ['f-bongkar-date', 'f-bongkar-time', 'f-bongkar-status'] }[row];
  if(!ids) return;
  document.getElementById(ids[0]).value = '';
  document.getElementById(ids[1]).value = '';
  // Status hanya dikembalikan ke Proses kalau baris ini belum pernah tersimpan
  const saved = row === 'acara' ? editingId : (editingRelated[row] && editingRelated[row].id);
  if(!saved) document.getElementById(ids[2]).value = ''; // Belum diproses
  checkDateStatus();
}

// Tombol "Kosongkan Form" (hanya tampil saat mencatat baru)
async function clearForm(){
  const anyFilled = [...document.querySelectorAll('#view-catat input:not([type="file"])')].some(i => i.value);
  if(anyFilled && !(await appConfirm('Kosongkan semua isian form?', { title: 'Kosongkan Form', okText: 'Kosongkan' }))) return;
  resetForm();
  const pdf = document.getElementById('pdf-upload-status');
  if(pdf){ pdf.textContent = ''; pdf.className = 'pdf-upload-status'; }
}

const LIMIT_PER_DAY = 3;
let bookings = [];
let chartMode = 'harian';
let chartMonth = null; // 'YYYY-MM' bulan yang tampil di grafik Per Tanggal (null = bulan berjalan)

/* ============================================================
   FIREBASE: inisialisasi Auth (login) + Firestore (database)
   ============================================================ */
const firebaseConfig = {}; // DEMO: tidak memakai Firebase asli (lihat demo-db.js)
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const bookingsCol = db.collection('bookings');
const ditolakCol = db.collection('ditolak');

let bookingsUnsubscribe = null;
let ditolakUnsubscribe = null;
let ditolakList = [];
let migrationChecked = false;

function translateFirebaseAuthError(code){
  const map = {
    'auth/invalid-email': 'Format email tidak valid.',
    'auth/user-not-found': 'Email tidak terdaftar.',
    'auth/wrong-password': 'Password salah.',
    'auth/invalid-credential': 'Email atau password salah.',
    'auth/too-many-requests': 'Terlalu banyak percobaan gagal. Coba lagi beberapa saat.',
    'auth/network-request-failed': 'Koneksi internet bermasalah.',
    'auth/unauthorized-domain': 'Domain ini belum didaftarkan di Firebase (Authentication > Settings > Authorized domains).',
    'auth/operation-not-allowed': 'Login Email/Password belum diaktifkan di Firebase.',
    'auth/user-disabled': 'Akun ini dinonaktifkan.',
    'app/login-timeout': 'Server tidak merespons. Cek koneksi internet, matikan VPN/ad-blocker, lalu coba lagi.'
  };
  return map[code] || ('Terjadi kesalahan (' + code + ').');
}

function handleAdminLogin(){
  const email = document.getElementById('f-admin-user').value.trim();
  const pass = document.getElementById('f-admin-pass').value;
  const errEl = document.getElementById('login-error');
  const btn = document.getElementById('btn-admin-login');

  if(!email || !pass){
    errEl.textContent = 'Email dan password wajib diisi.';
    return;
  }

  errEl.textContent = '';
  btn.disabled = true;
  btn.textContent = 'Memproses...';

  // Batas waktu 15 detik: kalau Firebase tidak menjawab (jaringan/VPN/ad-blocker
  // memblokir), tampilkan pesan jelas dan lepaskan tombol, jangan macet di "Memproses...".
  const LOGIN_TIMEOUT_MS = 15000;
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject({ code: 'app/login-timeout' }), LOGIN_TIMEOUT_MS);
  });

  Promise.race([auth.signInWithEmailAndPassword(email, pass), timeout])
    .catch(err => {
      console.error(err);
      errEl.textContent = translateFirebaseAuthError(err && err.code);
    })
    .finally(() => {
      clearTimeout(timer);
      btn.disabled = false;
      btn.textContent = 'Login';
    });
}

function handleLogout(){
  auth.signOut();
}

// Satu-satunya sumber kebenaran soal status login: dipicu Firebase
// setiap kali status auth berubah (login, logout, atau sesi dipulihkan
// otomatis saat reload halaman).
auth.onAuthStateChanged(user => {
  if(user){
    document.getElementById('login-overlay').style.display = 'none';
    document.getElementById('main-shell').style.display = '';
    const hm = location.hash.match(/^#detail-(\w+)$/);
    if(hm && DETAIL_KINDS[hm[1]]) showDetail(hm[1]); else switchView('dashboard');
    startBookingsListener();
    startDitolakListener();
  }else{
    document.getElementById('login-overlay').style.display = '';
    document.getElementById('main-shell').style.display = 'none';
    if(bookingsUnsubscribe){ bookingsUnsubscribe(); bookingsUnsubscribe = null; }
    if(ditolakUnsubscribe){ ditolakUnsubscribe(); ditolakUnsubscribe = null; }
    bookings = [];
    ditolakList = [];
    disconnectGoogle(true); // logout aplikasi = putuskan juga akun Google (aman di komputer bersama)
  }
});

// Dengarkan data "Ditolak" (permohonan yang disetujui lalu batal TIDAK
// masuk sini -- ini khusus surat yang ditolak dari awal, misal karena
// jadwal sudah penuh). Disimpan terpisah dari koleksi "bookings" supaya
// tidak ikut muncul di tabel Rekap Peminjaman.
function startDitolakListener(){
  if(ditolakUnsubscribe) return;
  ditolakUnsubscribe = ditolakCol.onSnapshot(snapshot => {
    ditolakList = snapshot.docs.map(d => ({ ...d.data(), id: d.id }));
    renderDashboard();
    renderDetail();
  }, err => {
    console.error('Gagal memuat data ditolak:', err);
  });
}

// Simpan surat yang ditolak (misal jadwal penuh) memakai data yang sudah
// diisi di form Catat Peminjaman, tapi disimpan ke koleksi terpisah
// ("ditolak"), BUKAN ke "bookings" -- supaya tidak muncul di Rekap
// Peminjaman dan tidak dihitung sebagai kegiatan yang benar-benar berjalan.
async function markAsDitolak(){
  const date = document.getElementById('f-date').value;
  const acara = document.getElementById('f-acara').value.trim();
  const pemohon = document.getElementById('f-pemohon').value.trim();
  const tempat = document.getElementById('f-tempat').value.trim();
  const suratmasuk = document.getElementById('f-suratmasuk').value.trim();

  if(!date || !acara){
    appAlert('Isi minimal Tanggal Kegiatan dan Kegiatan/Acara sebelum menandai ditolak.');
    return;
  }

  const alasanInput = await appPrompt('Alasan ditolak (opsional, boleh dikosongkan):', '', { title: 'Tandai Ditolak', okText: 'Tandai Ditolak' });
  if(alasanInput === null) return; // dibatalkan
  const alasan = alasanInput.trim();

  const btn = document.getElementById('reject-btn');
  btn.disabled = true;
  btn.textContent = 'Menyimpan...';

  try{
    await ditolakCol.add({
      date, acara, pemohon, tempat, suratmasuk, alasan,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    cancelEdit();
    showToast('Surat ditandai Ditolak. Tidak masuk ke Rekap Peminjaman.', {
      type: 'info', actionText: 'Lihat', onAction: () => openDetail('ditolak')
    });
  }catch(err){
    appAlert('Gagal menyimpan data ditolak: ' + err.message);
  }finally{
    btn.disabled = false;
    btn.textContent = 'Tandai Ditolak';
  }
}

// Render panel "Laporan Pelayanan" di Dashboard: 5 angka ringkasan yang
// diminta untuk laporan (total, disetujui, selesai, proses, pemasangan
// hari ini & 7 hari ke depan).
function renderLaporanPelayanan(){
  const wrap = document.getElementById('laporan-pelayanan');
  if(!wrap) return;

  // Semua angka hanya untuk bulan berjalan (berdasarkan tanggal kegiatan),
  // sama persis dengan isi halaman detail tiap kartu.
  const ym = currentMonthKey();
  const inMonth = r => (r.date || '').slice(0, 7) === ym;
  // Pemasangan/acara/pembongkaran dengan surat, tempat & kegiatan yang sama dihitung 1 data.
  const bookingsBulanIni = mergeBookingsForExport(bookings).filter(inMonth);
  const ditolakBulanIni = ditolakList.filter(inMonth);

  const totalDisetujui = bookingsBulanIni.length; // semua yg tercatat = sudah disetujui (yg ditolak tidak pernah masuk sini)
  const totalSelesai = bookingsBulanIni.filter(b => b.status === 'Selesai').length;
  const totalProses = bookingsBulanIni.filter(b => b.status === 'Proses').length;

  const totalSemuaSurat = bookingsBulanIni.length + ditolakBulanIni.length; // diterima (bookings) + ditolak

  const bulanLabel = document.getElementById('laporan-bulan');
  if(bulanLabel) bulanLabel.textContent = '\u00B7 ' + currentMonthLabel();

  const cards = [
    { kind: 'permohonan', label: 'Jumlah Permohonan Pelayanan', value: totalSemuaSurat, cls: 'stat-blue' },
    { kind: 'disetujui', label: 'Jumlah Disetujui', value: totalDisetujui, cls: 'stat-blue' },
    { kind: 'selesai', label: 'Jumlah Selesai Dilayani', value: totalSelesai, cls: 'stat-green' },
    { kind: 'proses', label: 'Jumlah Masih Proses', value: totalProses, cls: 'stat-amber' },
    { kind: 'ditolak', label: 'Jumlah Ditolak', value: ditolakBulanIni.length, cls: 'stat-red' },
    { kind: 'penuh', label: 'Hari sudah penuh', value: getFullDays().length, cls: 'stat-red' }
  ];

  wrap.innerHTML = cards.map(c => `
    <div class="stat-card ${c.cls} kind-${c.kind} ${c.value === 0 ? 'is-zero' : ''} stat-clickable" role="button" tabindex="0" onclick="openDetail('${c.kind}')" onkeydown="if(event.key==='Enter') openDetail('${c.kind}')">
      <div class="stat-body">
        <div class="stat-value">${c.value}</div>
        <div class="stat-label">${c.label}</div>
      </div>
    </div>
  `).join('');

}

function openDitolakModal(){
  let rows = ditolakList.slice().sort((a,b) => (b.date||'').localeCompare(a.date||''));
  let listHtml = rows.length === 0
    ? '<p class="empty-note">Belum ada data ditolak.</p>'
    : rows.map(r => `
      <div class="ditolak-item">
        <div>
          <strong>${escapeHtml(r.acara || '-')}</strong>
          <div style="font-size:.8rem;color:var(--muted);">${r.date || '-'} &middot; ${escapeHtml(r.pemohon || '-')} &middot; ${escapeHtml(r.tempat || '-')}</div>
          ${r.alasan ? `<div style="font-size:.82rem;margin-top:4px;">Alasan: ${escapeHtml(r.alasan)}</div>` : ''}
        </div>
        <button type="button" class="del" style="border:none;cursor:pointer;" onclick="deleteDitolak('${r.id}')">Hapus</button>
      </div>
    `).join('');

  let overlay = document.getElementById('ditolak-modal-overlay');
  if(!overlay){
    overlay = document.createElement('div');
    overlay.id = 'ditolak-modal-overlay';
    overlay.className = 'modal-overlay';
    document.body.appendChild(overlay);
  }
  overlay.innerHTML = `
    <div class="modal-box">
      <h3>Data Ditolak</h3>
      <div style="max-height:360px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;margin:10px 0;">${listHtml}</div>
      <div class="modal-actions">
        <button type="button" class="clear-btn" onclick="document.getElementById('ditolak-modal-overlay').style.display='none';">Tutup</button>
      </div>
    </div>`;
  overlay.style.display = 'flex';
}

async function deleteDitolak(id){
  if(!(await appConfirm('Hapus data ditolak ini?', { title: 'Hapus Data Ditolak', okText: 'Hapus', danger: true }))) return;
  ditolakCol.doc(id).delete().then(openDitolakModal).catch(err => appAlert('Gagal hapus: ' + err.message));
}

// Dengarkan perubahan data booking secara real-time dari Firestore.
// Begitu ada perubahan (dari device mana pun), tabel/grafik/dashboard
// otomatis ke-render ulang tanpa perlu refresh halaman.
function startBookingsListener(){
  if(bookingsUnsubscribe) return; // sudah jalan, jangan dobel
  bookingsUnsubscribe = bookingsCol.onSnapshot(async snapshot => {
    bookings = snapshot.docs.map(d => ({ ...d.data(), id: d.id }));

    if(bookings.length === 0 && !migrationChecked){
      migrationChecked = true;
      await maybeMigrateOldLocalData();
    }

    // Cukup gambar ulang halaman yang sedang tampil. Halaman lain otomatis
    // digambar ulang oleh switchView() saat dibuka, jadi tidak perlu ikut
    // dirender di sini (ini yang bikin patah-patah tiap hapus/simpan data).
    renderVisibleView();
    checkDateStatus();
  }, err => {
    console.error(err);
    appAlert('Gagal memuat data dari database: ' + err.message);
  });
}

// Migrasi sekali jalan: kalau browser ini masih menyimpan data lama di
// localStorage (dari sebelum pindah ke database) dan Firestore-nya masih
// kosong, tawarkan untuk memindahkan datanya supaya tidak hilang.
const OLD_LOCAL_STORAGE_KEY = 'sound_system_bookings';
async function maybeMigrateOldLocalData(){
  let old = [];
  try{
    const raw = localStorage.getItem(OLD_LOCAL_STORAGE_KEY);
    old = raw ? JSON.parse(raw) : [];
  }catch(e){ old = []; }
  if(!old || old.length === 0) return;

  const ok = await appConfirm(`Ditemukan ${old.length} data peminjaman lama tersimpan di browser ini (dari sebelum pakai database). Mau dipindahkan otomatis ke database sekarang?`, { title: 'Pindahkan Data Lama', okText: 'Pindahkan', cancelText: 'Nanti' });
  if(!ok) return;

  const CHUNK = 400;
  try{
    for(let i = 0; i < old.length; i += CHUNK){
      const batch = db.batch();
      old.slice(i, i + CHUNK).forEach(b => {
        const { id, ...rest } = b;
        batch.set(bookingsCol.doc(), rest);
      });
      await batch.commit();
    }
    appAlert(`Berhasil memindahkan ${old.length} data lama ke database.`);
  }catch(err){
    console.error(err);
    appAlert('Gagal memindahkan data lama: ' + err.message);
  }
}

// Daftar view yang ada di sidebar, beserta fungsi render yang perlu dipanggil
// tiap kali view itu dibuka (biar datanya selalu fresh).
const VIEW_RENDERERS = {
  dashboard: () => renderDashboard(),
  catat: () => {},
  rekap: () => { renderTable(); },
  grafik: () => { renderChart(); },
  kalender: () => renderKalender(),
  detail: () => renderDetail(),
};

function renderVisibleView(){
  const name = Object.keys(VIEW_RENDERERS).find(n => {
    const el = document.getElementById('view-' + n);
    return el && el.style.display !== 'none' && el.offsetParent !== null;
  });
  if(name){ VIEW_RENDERERS[name](); return; }
  // Aplikasi belum tampil (mis. masih di layar login): siapkan semua halaman.
  renderTable(); renderChart(); renderDashboard(); renderDetail(); renderKalender();
}

function switchView(viewName){
  if(viewName !== 'detail' && currentDetail){ currentDetail = null; clearDetailHash(); }
  Object.keys(VIEW_RENDERERS).forEach(name => {
    const el = document.getElementById('view-' + name);
    if(el) el.style.display = (name === viewName) ? '' : 'none';
  });
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  if(VIEW_RENDERERS[viewName]) VIEW_RENDERERS[viewName]();
  // Scroll ke atas tiap pindah menu, biar nggak nyangkut di posisi scroll lama
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

/* ============================================================
   KONFIGURASI GOOGLE SHEETS
   Isi CLIENT_ID dan API_KEY dari Google Cloud Console kamu.
   Panduan lengkap ada di file SETUP_GOOGLE_SHEETS.md
   Login Google TIDAK dipicu di awal — baru muncul saat user
   klik tombol "Buka di Google Sheets".
   ============================================================ */
const GOOGLE_CONFIG = { CLIENT_ID: '', API_KEY: '' }; // DEMO: integrasi Google dimatikan
const GOOGLE_DISCOVERY_DOC = 'https://sheets.googleapis.com/$discovery/rest?version=v4';
// drive.file = izin TIDAK sensitif: aplikasi hanya bisa membuka file yang ia buat
// sendiri (hasil Ekspor) atau file yang dipilih pengguna lewat jendela Google Drive
// (Google Picker). Dengan izin ini layar "Google belum memverifikasi aplikasi ini"
// tidak muncul lagi.
const GOOGLE_SCOPES = 'https://www.googleapis.com/auth/drive.file openid https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email';
// Nomor project Google Cloud (angka di depan CLIENT_ID). Wajib untuk Google Picker,
// supaya file yang dipilih pengguna boleh dibaca dengan izin drive.file.
const GOOGLE_APP_ID = GOOGLE_CONFIG.CLIENT_ID.split('-')[0];
let googleProfile = null;        // {name, email, picture} akun Google yang sedang terhubung
let googleTokenExpiresAt = 0;    // waktu (ms) token Google habis

let gapiInited = false;
let gisInited = false;
let googleTokenClient = null;

// Token Google disimpan di sessionStorage (hilang saat tab/browser ditutup)
// supaya refresh halaman tidak perlu login Google lagi selama token masih berlaku.
const GOOGLE_TOKEN_KEY = 'google_token';
function saveGoogleToken(resp){
  try{ sessionStorage.setItem(GOOGLE_TOKEN_KEY, JSON.stringify({ access_token: resp.access_token, expiresAt: googleTokenExpiresAt })); }catch(e){}
}
function loadSavedGoogleToken(){
  try{
    const t = JSON.parse(sessionStorage.getItem(GOOGLE_TOKEN_KEY) || 'null');
    if(t && t.access_token && Date.now() < t.expiresAt) return t;
  }catch(e){}
  clearSavedGoogleToken();
  return null;
}
function clearSavedGoogleToken(){
  try{ sessionStorage.removeItem(GOOGLE_TOKEN_KEY); }catch(e){}
}

// Promise yang selesai begitu gapi (Sheets API) siap dipakai.
let gapiReadyResolve, gapiReadyReject;
const gapiReady = new Promise((res, rej) => { gapiReadyResolve = res; gapiReadyReject = rej; });
gapiReady.catch(() => {}); // cegah "unhandled rejection" kalau tidak ada yang menunggu

// Dipanggil otomatis begitu https://apis.google.com/js/api.js selesai load.
// Ini hanya menyiapkan koneksi di belakang layar, TIDAK menampilkan popup login apa pun.
function gapiLoaded(){
  gapi.load('client', initializeGapiClient);
}
async function initializeGapiClient(){
  try{
    await gapi.client.init({
      apiKey: GOOGLE_CONFIG.API_KEY,
      discoveryDocs: [GOOGLE_DISCOVERY_DOC],
    });
    gapiInited = true;
    // Pulihkan token dari sesi sebelumnya (setelah refresh halaman)
    const saved = loadSavedGoogleToken();
    if(saved){
      gapi.client.setToken({ access_token: saved.access_token });
      googleTokenExpiresAt = saved.expiresAt;
      loadGoogleProfile(saved.access_token);
    }
    gapiReadyResolve();
  }catch(err){
    console.error('Gagal menyiapkan Google API:', err);
    gapiReadyReject(new Error('Layanan Google gagal dimuat. Cek koneksi internet lalu muat ulang halaman.'));
  }
}

// Penerima hasil popup login Google (diisi ulang tiap kali minta token)
let googleTokenHandlers = null;

window.onload = function(){
  if(typeof gapi !== 'undefined') gapiLoaded();
  else gapiReadyReject(new Error('Script Google API tidak termuat. Matikan ad-blocker untuk situs ini lalu muat ulang halaman.'));
  if(typeof google !== 'undefined' && google.accounts){
    googleTokenClient = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CONFIG.CLIENT_ID,
      scope: GOOGLE_SCOPES,
      callback: (resp) => { if(googleTokenHandlers) googleTokenHandlers.onToken(resp); },
      // Dipanggil saat popup diblokir browser atau ditutup sebelum selesai login.
      // Tanpa ini, tombol akan tertahan di "Menghubungkan ke Google..." selamanya.
      error_callback: (err) => { if(googleTokenHandlers) googleTokenHandlers.onError(err); }
    });
    gisInited = true;
  }
  // Data booking sekarang dimuat lewat startBookingsListener(), yang
  // dipicu otomatis oleh auth.onAuthStateChanged() setelah user login.
};

let pendingGoogleAccess = null;

// Meminta login/izin Google HANYA saat dipanggil (misal saat klik "Google Sheets").
// Popup dibuka LANGSUNG (tanpa menunggu apa pun) supaya tidak diblokir browser.
// prompt '' = tidak minta persetujuan ulang kalau sudah pernah diizinkan.
function requestGoogleAccess(prompt = ''){
  if(GOOGLE_CONFIG.CLIENT_ID.startsWith('GANTI_') || GOOGLE_CONFIG.API_KEY.startsWith('GANTI_')){
    return Promise.reject(new Error('CLIENT_ID / API_KEY Google belum diisi di script.js.'));
  }
  // Token masih berlaku: tidak perlu popup
  if(gapiInited && gapi.client.getToken() && Date.now() < googleTokenExpiresAt){
    return Promise.resolve();
  }
  if(!gisInited || !googleTokenClient){
    return Promise.reject(new Error('Layanan login Google belum termuat. Matikan ad-blocker untuk situs ini lalu muat ulang halaman.'));
  }
  if(pendingGoogleAccess) return pendingGoogleAccess; // klik dobel: pakai permintaan yang sama

  pendingGoogleAccess = new Promise((resolve, reject) => {
    // Pengaman terakhir: kalau Google tidak memberi kabar sama sekali dalam 3 menit,
    // lepaskan tombolnya supaya tidak tertahan di "Menghubungkan ke Google...".
    const timer = setTimeout(() => {
      done();
      reject(new Error('Tidak ada respons dari login Google. Pastikan pop-up tidak diblokir, lalu coba lagi.'));
    }, 180000);
    const done = () => { clearTimeout(timer); googleTokenHandlers = null; pendingGoogleAccess = null; };
    googleTokenHandlers = {
      onToken: async (resp) => {
        done();
        if(resp.error){ reject(new Error('Login Google gagal atau dibatalkan.')); return; }
        googleTokenExpiresAt = Date.now() + ((Number(resp.expires_in) || 3600) - 60) * 1000;
        saveGoogleToken(resp);
        try{
          await gapiReady;
          gapi.client.setToken(resp);
          loadGoogleProfile(resp.access_token); // tampilkan avatar akun (tidak menunggu)
          resolve();
        }catch(e){ reject(e); }
      },
      onError: (err) => {
        done();
        const t = err && err.type;
        reject(new Error(
          t === 'popup_failed_to_open' ? 'Popup login Google diblokir browser. Izinkan pop-up untuk situs ini (ikon di ujung kanan kolom alamat), lalu coba lagi.'
          : t === 'popup_closed' ? 'Jendela login Google ditutup sebelum selesai. Silakan coba lagi.'
          : 'Login Google gagal. Silakan coba lagi.'
        ));
      }
    };
    const hint = googleProfile && googleProfile.email;
    googleTokenClient.requestAccessToken(hint ? { prompt, login_hint: hint } : { prompt });
  });
  return pendingGoogleAccess;
}

/* ------------------------------------------------------------
   JENDELA "PILIH DARI GOOGLE DRIVE" (Google Picker)
   Dengan izin drive.file, spreadsheet yang bukan buatan aplikasi
   hanya bisa dibaca setelah pengguna memilihnya sendiri di sini.
   ------------------------------------------------------------ */
let pickerApiLoading = null;
function loadPickerApi(){
  if(window.google && google.picker) return Promise.resolve();
  if(pickerApiLoading) return pickerApiLoading;
  pickerApiLoading = new Promise((resolve, reject) => {
    if(typeof gapi === 'undefined'){
      reject(new Error('Script Google API tidak termuat. Matikan ad-blocker untuk situs ini lalu muat ulang halaman.'));
      return;
    }
    gapi.load('picker', { callback: resolve, onerror: () => reject(new Error('Jendela Google Drive gagal dimuat. Coba lagi.')) });
  });
  pickerApiLoading.catch(() => { pickerApiLoading = null; });
  return pickerApiLoading;
}

// Membuka jendela Google Drive berisi spreadsheet milik/dibagikan ke pengguna.
// Hasil: { id, name, url } atau null kalau pengguna menutup jendela tanpa memilih.
// PENTING: panggil requestGoogleAccess() dulu (langsung dari klik tombol).
async function pickSpreadsheetFromDrive(title){
  await loadPickerApi();
  const token = gapi.client.getToken() && gapi.client.getToken().access_token;
  if(!token) throw new Error('Akun Google belum terhubung. Silakan coba lagi.');
  return new Promise(resolve => {
    const view = new google.picker.DocsView(google.picker.ViewId.SPREADSHEETS)
      .setIncludeFolders(true)
      .setMode(google.picker.DocsViewMode.LIST);
    const picker = new google.picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(token)
      .setDeveloperKey(GOOGLE_CONFIG.API_KEY)
      .setAppId(GOOGLE_APP_ID)
      .setLocale('id')
      .setTitle(title || 'Pilih Google Sheets')
      .setCallback(data => {
        const action = data[google.picker.Response.ACTION];
        if(action === google.picker.Action.PICKED){
          const doc = data[google.picker.Response.DOCUMENTS][0];
          resolve({ id: doc[google.picker.Document.ID], name: doc[google.picker.Document.NAME], url: doc[google.picker.Document.URL] });
        }else if(action === google.picker.Action.CANCEL){
          resolve(null);
        }
      })
      .build();
    picker.setVisible(true);
  });
}

function fmtDateID(iso){
  if(!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('id-ID', {weekday:'long', day:'numeric', month:'long', year:'numeric'});
}

function renderDashboard(){
  const statsWrap = document.getElementById('dashboard-stats');
  const upcomingWrap = document.getElementById('dash-upcoming-wrap');
  if(!statsWrap || !upcomingWrap) return;

  renderLaporanPelayanan();

  // Default pilihan bulan export ke bulan berjalan (cuma diisi sekali)
  const exportMonthInput = document.getElementById('export-bulanan-month');
  if(exportMonthInput && !exportMonthInput.value){
    exportMonthInput.value = new Date().toISOString().slice(0,7);
  }

  const todayStr = new Date().toISOString().slice(0,10);
  const currentYM = todayStr.slice(0,7);

  if(bookings.length === 0){
    statsWrap.innerHTML = '';
    upcomingWrap.innerHTML = `<p class="empty-note">Tidak ada kegiatan dalam 7 hari ke depan.</p>`;
    return;
  }

  statsWrap.innerHTML = ''; // kartu "Hari sudah penuh" sekarang ada di Laporan Pelayanan

  // Filter kegiatan 7 hari ke depan
  const in7Days = new Date();
  in7Days.setDate(in7Days.getDate() + 7);
  const in7DaysStr = in7Days.toISOString().slice(0,10);

  const upcomingRaw = bookings
    .filter(b => b.date >= todayStr && b.date <= in7DaysStr)
    .sort((a,b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));

  // Gabungkan kegiatan yang berada di tanggal yang sama
  const groupedByDate = {};
  upcomingRaw.forEach(b => {
    if(!groupedByDate[b.date]) groupedByDate[b.date] = [];
    groupedByDate[b.date].push(b);
  });

  const datesList = Object.keys(groupedByDate);

  if(datesList.length > 0){
    let upHtml = '<div class="upcoming-list">';
    datesList.forEach(date => {
      const items = groupedByDate[date];
      const d = new Date(date + 'T00:00:00');
      const dayNum = d.getDate();
      const monthShort = d.toLocaleDateString('id-ID', { month:'short' }).toUpperCase();
      const dayName = d.toLocaleDateString('id-ID', { weekday:'long' });
      const diffDays = Math.round((d - new Date(todayStr + 'T00:00:00')) / 86400000);
      const relChip = diffDays === 0 ? '<span class="upcoming-rel is-today">Hari ini</span>'
                    : diffDays === 1 ? '<span class="upcoming-rel is-besok">Besok</span>'
                    : '';

      // Buat daftar kegiatan dalam 1 tanggal tersebut, tiap kegiatan jadi box terpisah
      let subItemsHtml = items.map(b => `
        <div class="upcoming-subitem" title="Klik untuk lihat selengkapnya" onclick="this.classList.toggle('expanded')">
          <div class="upcoming-title" style="font-size:0.98rem;">${escapeHtml(b.acara)}${jenisBadge(b)}</div>
          <div class="upcoming-meta">${b.time ? 'Jam ' + b.time : ''}${b.tempat ? ' \u2022 ' + escapeHtml(b.tempat) : ''}${b.pemohon ? ' \u2022 ' + escapeHtml(b.pemohon) : ''}</div>
          <svg class="upcoming-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 9L12 15L18 9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </div>
      `).join('');

      upHtml += `<div class="upcoming-item" style="align-items:flex-start;">
        <div class="upcoming-badge">
          <span class="upcoming-badge-day">${dayNum}</span>
          <span class="upcoming-badge-month">${monthShort}</span>
        </div>
        <div class="upcoming-info" style="width:100%;">
          <div class="upcoming-day-label">${relChip}<span>${dayName}</span></div>
          ${subItemsHtml}
        </div>
      </div>`;
    });
    upHtml += '</div>';
    upcomingWrap.innerHTML = upHtml;
  }else{
    upcomingWrap.innerHTML = `<div class="dash-empty dash-empty-small">
      <div class="dash-empty-icon">${ICON_CHECK}</div>
      <p>Tidak ada kegiatan dalam 7 hari ke depan.</p>
    </div>`;
  }
}

const ICON_CALENDAR = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M3 9.5H21" stroke="currentColor" stroke-width="1.8"/><path d="M8 3V6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M16 3V6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
const ICON_ALERT = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 3.5L21.5 20H2.5L12 3.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10V14.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="17.3" r="0.9" fill="currentColor"/></svg>`;
const ICON_WRENCH = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M14.7 6.3a4 4 0 00-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 005.4-5.4l-2.5 2.5-2.6-.6-.6-2.6 2.6-2.6Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
const ICON_CHECK = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M8 12.5L10.8 15.3L16 9.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// Batas 3 kegiatan per hari hanya menghitung ACARA (yang memakai sound system).
// Entri khusus Pemasangan / Pembongkaran tidak dihitung.
function isAcaraEntry(b){ return jenisKind(b) === 'acara'; }

function countForDate(dateStr){
  return bookings.filter(b => b.date === dateStr && isAcaraEntry(b)).length;
}

let editingId = null; // null = mode tambah baru, ada isi = lagi edit acara ini
// Entri pemasangan/pembongkaran milik kegiatan yang sedang diedit (tidak dianggap bentrok)
function isOwnEntry(b){
  return (editingRelated.pasang && b.id === editingRelated.pasang.id) || (editingRelated.bongkar && b.id === editingRelated.bongkar.id);
}

function checkDateStatus(){
  refreshJadwalPlaceholders();
  const date = document.getElementById('f-date').value;
  const time = document.getElementById('f-time').value;
  const line = document.getElementById('status-line');
  const btn = document.getElementById('submit-btn');
  if(!date){
    line.className = '';
    btn.disabled = false;
    return;
  }
  // Saat mode edit, jangan hitung booking yang sedang diedit itu sendiri
  const relevantBookings = bookings.filter(b => b.date === date && b.id !== editingId);
  const count = relevantBookings.filter(isAcaraEntry).length; // hanya acara yang dihitung batas

  line.classList.add('show');

  // Cek bentrok jam (kalau waktu sudah diisi)
  const bentrok = time ? relevantBookings.find(b => b.time === time && !isOwnEntry(b)) : null;

  if(count >= LIMIT_PER_DAY){
    line.className = 'show full';
    line.textContent = `Tanggal ${fmtDateID(date)} sudah penuh (${count}/${LIMIT_PER_DAY} kegiatan). Pilih tanggal lain.`;
    btn.disabled = true;
  }else if(bentrok){
    line.className = 'show full';
    line.textContent = `\u26A0\uFE0F Jam ${time} di tanggal ini sudah dipakai kegiatan "${bentrok.acara}". Cek lagi jadwalnya.`;
    btn.disabled = false; // tetap boleh disimpan, cuma diperingatkan
  }else{
    line.className = 'show ok';
    line.textContent = `Tanggal ${fmtDateID(date)}: ${count}/${LIMIT_PER_DAY} acara terisi. Masih tersedia.`;
    btn.disabled = false;
  }
}

function resetForm(){
  editingId = null;
  document.getElementById('f-date').value = '';
  document.getElementById('f-time').value = '';
  document.getElementById('f-pemohon').value = '';
  document.getElementById('f-acara').value = '';
  document.getElementById('f-tempat').value = '';
  document.getElementById('f-surat').value = '';
  document.getElementById('f-suratmasuk').value = '';
  const kEl = document.getElementById('f-kontak'); if(kEl) kEl.value = '';
  document.getElementById('f-status').value = ''; // bawaan: Belum diproses
  editingRelated = { pasang: null, bongkar: null };
  setPbFields(null, null);
  document.getElementById('submit-btn').textContent = 'Simpan Peminjaman';
  const cancelBtn = document.getElementById('cancel-edit-btn');
  if(cancelBtn) cancelBtn.style.display = 'none';
  const clearBtn = document.getElementById('clear-form-btn');
  if(clearBtn) clearBtn.style.display = '';
  const catatTitle = document.querySelector('#view-catat .panel h2');
  if(catatTitle) catatTitle.textContent = 'Catat Peminjaman Baru';
  checkDateStatus();
}

// Edit satu KEGIATAN: acara + pemasangan + pembongkarannya sekaligus.
// Klik Edit pada entri pemasangan/pembongkaran membuka acara pemiliknya.
function startEditBooking(id){
  let b = bookings.find(x => x.id === id);
  if(!b) return;
  const kind = jenisKind(b);
  if(kind !== 'acara'){
    const parent = findParentAcara(b);
    if(parent) b = parent;
  }
  const isAcara = jenisKind(b) === 'acara';

  editingId = isAcara ? b.id : null;
  if(isAcara){
    editingRelated = findRelatedEntries(b);
    // Data lama: satu entri yang dicentang pemasangan/pembongkaran juga
    const legacyP = b.actPasang !== false && !editingRelated.pasang;
    const legacyK = b.actBongkar !== false && !editingRelated.bongkar;
    setPbFields(editingRelated.pasang || (legacyP ? b : null), editingRelated.bongkar || (legacyK ? b : null));
  }else{
    // Pemasangan/pembongkaran tanpa acara: hanya baris itu yang terisi
    editingRelated = { pasang: kind === 'pasang' ? b : null, bongkar: kind === 'bongkar' ? b : null };
    setPbFields(editingRelated.pasang, editingRelated.bongkar);
  }

  switchView('catat');

  document.getElementById('f-date').value = isAcara ? b.date : '';
  document.getElementById('f-time').value = isAcara ? (b.time || '') : '';
  document.getElementById('f-pemohon').value = b.pemohon || '';
  document.getElementById('f-acara').value = b.acara || '';
  document.getElementById('f-tempat').value = b.tempat || '';
  document.getElementById('f-surat').value = b.surat || '';
  document.getElementById('f-suratmasuk').value = b.suratmasuk || '';
  const kEl = document.getElementById('f-kontak'); if(kEl) kEl.value = b.kontak || '';
  document.getElementById('f-status').value = isAcara ? statusOf(b) : '';

  document.getElementById('submit-btn').textContent = 'Simpan Perubahan';
  const cancelBtn = document.getElementById('cancel-edit-btn');
  if(cancelBtn) cancelBtn.style.display = '';
  const clearBtn = document.getElementById('clear-form-btn');
  if(clearBtn) clearBtn.style.display = 'none'; // saat mengubah data pakai tombol Batal
  const catatTitle = document.querySelector('#view-catat .panel h2');
  if(catatTitle) catatTitle.textContent = 'Ubah Peminjaman';

  checkDateStatus();
}

/* ============================================================
   UPLOAD SURAT (PDF) -> ISI FORM OTOMATIS
   File PDF dikirim ke Vercel Function "api/extract-surat" (yang meneruskan
   ke Google Gemini API di server, supaya API key tidak pernah kelihatan di
   browser), lalu hasil ekstraksinya dipakai untuk mengisi form Catat
   Peminjaman. Data yang terisi HARUS tetap dicek manual oleh pengguna
   sebelum disimpan - fungsi ini tidak pernah langsung menyimpan ke
   database sendiri.
   ============================================================ */
function fileToBase64(file){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

function fillFormFromExtractedSurat(d){
  if(!d) return;
  if(d.tanggal) document.getElementById('f-date').value = d.tanggal;
  if(d.waktu) document.getElementById('f-time').value = d.waktu;
  document.getElementById('f-pemohon').value = 'Team Sound';
  if(d.acara) document.getElementById('f-acara').value = d.acara;
  if(d.tempat) document.getElementById('f-tempat').value = d.tempat;
  if(d.nomor_surat) document.getElementById('f-suratmasuk').value = d.nomor_surat;
  if(d.nomor_kontak) document.getElementById('f-kontak').value = d.nomor_kontak;
  checkDateStatus();
}

async function handleSuratPdfUpload(event){
  const file = event.target.files[0];
  const statusEl = document.getElementById('pdf-upload-status');
  if(!file) return;

  if(file.type !== 'application/pdf'){
    statusEl.className = 'pdf-upload-status full';
    statusEl.textContent = 'File harus berupa PDF.';
    event.target.value = '';
    return;
  }

  statusEl.className = 'pdf-upload-status';
  statusEl.textContent = `Membaca "${file.name}", mohon tunggu...`;

  try{
    const base64 = await fileToBase64(file);
    const resp = await fetch('/api/extract-surat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pdfBase64: base64 })
    });
    const result = await resp.json().catch(() => ({}));

    if(resp.status === 404 || resp.status === 405){
      throw new Error('Fitur baca surat otomatis hanya aktif bila demo ini di-host di Vercel (dengan GEMINI_API_KEY).');
    }
    if(!resp.ok || !result.ok){
      throw new Error(result.error || 'Gagal membaca surat.');
    }

    fillFormFromExtractedSurat(result.data);

    const kosong = Object.entries(result.data || {}).filter(([, v]) => !v).map(([k]) => k);
    statusEl.className = 'pdf-upload-status ok';
    statusEl.textContent = kosong.length > 0
      ? `Data terisi otomatis. Ada beberapa info yang tidak ditemukan di surat (${kosong.join(', ')}) - cek & lengkapi manual sebelum simpan.`
      : 'Data berhasil diisi otomatis. Tetap cek dulu sebelum klik "Simpan Peminjaman".';
  }catch(err){
    console.error(err);
    statusEl.className = 'pdf-upload-status full';
    statusEl.textContent = 'Gagal membaca surat: ' + err.message + ' Silakan isi form secara manual.';
  }finally{
    event.target.value = '';
  }
}

async function submitBooking(){
  const v = id => (document.getElementById(id) || { value: '' }).value;
  const date = v('f-date');
  const time = v('f-time');
  const pemohon = v('f-pemohon').trim();
  const acara = v('f-acara').trim();
  const tempat = v('f-tempat').trim();
  const surat = v('f-surat').trim();
  const suratmasuk = v('f-suratmasuk').trim();
  const kontak = v('f-kontak').trim();
  const status = v('f-status');
  const pb = getPbFields();
  const rel = editingRelated;

  if(!acara){ appAlert('Kegiatan/Acara wajib diisi.'); return; }
  if(!date && !pb.pDate && !pb.kDate){ appAlert('Isi minimal satu tanggal di Jadwal (Acara, Pemasangan, atau Pembongkaran).'); return; }
  if(!date && time){ appAlert('Isi juga tanggal Acara, atau kosongkan jam Acara.'); return; }
  if(!pb.pDate && pb.pTime){ appAlert('Isi juga tanggal Pemasangan, atau kosongkan jam Pemasangan.'); return; }
  if(!pb.kDate && pb.kTime){ appAlert('Isi juga tanggal Pembongkaran, atau kosongkan jam Pembongkaran.'); return; }
  if(editingId && !date){ appAlert('Tanggal Acara tidak boleh dikosongkan saat mengedit. Hapus kegiatan lewat Rekap bila perlu.'); return; }

  if(date){
    if(pb.pDate && pb.pDate > date){ appAlert('Tanggal Pemasangan tidak boleh sesudah tanggal Acara.'); return; }
    if(pb.kDate && pb.kDate < date){ appAlert('Tanggal Pembongkaran tidak boleh sebelum tanggal Acara.'); return; }
    if((pb.pDate && pb.pDate < addDaysISO(date, -JADWAL_MAX_HARI)) || (pb.kDate && pb.kDate > addDaysISO(date, JADWAL_MAX_HARI))){
      appAlert(`Pemasangan/pembongkaran maksimal ${JADWAL_MAX_HARI} hari dari tanggal Acara, supaya tetap tergabung dengan acaranya.`); return;
    }

    // Batas harian: hanya acara yang dihitung, tanpa acara yang sedang diedit
    const countExcludingSelf = bookings.filter(b => b.date === date && b.id !== editingId && isAcaraEntry(b)).length;
    if(countExcludingSelf >= LIMIT_PER_DAY){
      appAlert('Tanggal ini sudah mencapai batas 3 acara. Peminjaman ditolak otomatis.');
      return;
    }

    // Cek bentrok jam acara di tanggal yang sama
    if(time){
      const bentrok = bookings.find(b => b.date === date && b.time === time && b.id !== editingId && !isOwnEntry(b));
      if(bentrok){
        const konfirmasi1 = await appConfirm(`Jam ${time} di tanggal ${fmtDateID(date)} sudah dipakai kegiatan "${bentrok.acara}".\n\nYakin mau tetap simpan jadwal yang bentrok ini?`, { type: 'warning', title: 'Jadwal Bentrok', okText: 'Lanjut', cancelText: 'Batal' });
        if(!konfirmasi1) return;
        const konfirmasi2 = await appConfirm(`Benar-benar yakin ingin menyimpan meskipun jamnya bentrok?`, { type: 'warning', title: 'Konfirmasi Sekali Lagi', okText: 'Tetap Simpan', cancelText: 'Batal', danger: true });
        if(!konfirmasi2) return;
      }
    }
  }

  if(rel.pasang && !pb.pDate && !(await appConfirm('Tanggal Pemasangan dikosongkan. Entri pemasangan untuk kegiatan ini akan dihapus. Lanjutkan?', { title: 'Hapus Pemasangan', okText: 'Hapus', danger: true }))) return;
  if(rel.bongkar && !pb.kDate && !(await appConfirm('Tanggal Pembongkaran dikosongkan. Entri pembongkaran untuk kegiatan ini akan dihapus. Lanjutkan?', { title: 'Hapus Pembongkaran', okText: 'Hapus', danger: true }))) return;

  const btn = document.getElementById('submit-btn');
  btn.disabled = true;
  const wasEditing = !!(editingId || rel.pasang || rel.bongkar);

  try{
    // Satu kegiatan = acara + pemasangan + pembongkaran, disimpan sekaligus
    const batch = db.batch();
    // Data yang sama untuk ketiga entri; status diisi per baris Jadwal
    const shared = { pemohon, acara, tempat, surat, suratmasuk, kontak };
    if(date){
      const payload = { ...shared, date, time, status, actPasang: false, actAcara: true, actBongkar: false };
      if(editingId) batch.update(bookingsCol.doc(editingId), payload);
      else batch.set(bookingsCol.doc(), payload);
    }
    const apply = (existing, dateV, timeV, statusV, flags) => {
      if(dateV){
        const data = { ...shared, date: dateV, time: timeV || '', status: statusV, ...flags };
        if(existing && existing.id !== editingId) batch.update(bookingsCol.doc(existing.id), data);
        else batch.set(bookingsCol.doc(), data);   // baru, atau dipecah dari entri lama gabungan
      }else if(existing && existing.id !== editingId){
        batch.delete(bookingsCol.doc(existing.id));
      }
    };
    apply(rel.pasang, pb.pDate, pb.pTime, pb.pStatus, { actPasang: true, actAcara: false, actBongkar: false });
    apply(rel.bongkar, pb.kDate, pb.kTime, pb.kStatus, { actPasang: false, actAcara: false, actBongkar: true });
    await batch.commit();

    const goDate = date || pb.pDate || pb.kDate;
    resetForm();
    showToast(wasEditing ? 'Perubahan tersimpan.' : 'Peminjaman tersimpan.', {
      actionText: 'Lihat di Rekap', onAction: () => goToDateInRekap(goDate)
    });
    // Tidak perlu render manual -- listener Firestore (onSnapshot)
    // otomatis re-render begitu datanya berubah, dari device mana pun.
  }catch(err){
    console.error(err);
    appAlert('Gagal menyimpan ke database: ' + err.message);
  }finally{
    btn.disabled = false;
  }
}

function cancelEdit(){
  resetForm();
}

async function deleteBooking(id){
  const b = bookings.find(x => x.id === id);
  const nama = b && b.acara ? `"${b.acara}"` : 'peminjaman ini';
  if(!(await appConfirm(`Yakin ingin menghapus ${nama}?`, { title: 'Hapus Peminjaman', okText: 'Hapus', danger: true }))) return;
  // Acara yang punya entri pemasangan/pembongkaran: tawarkan hapus sekalian
  const rel = b && jenisKind(b) === 'acara' ? findRelatedEntries(b) : { pasang: null, bongkar: null };
  const extra = [rel.pasang, rel.bongkar].filter(Boolean);
  let ids = [id];
  if(extra.length){
    const label = extra.map(x => (jenisKind(x) === 'pasang' ? 'pemasangan ' : 'pembongkaran ') + fmtDateID(x.date)).join(' dan ');
    if(await appConfirm(`Kegiatan ini juga punya entri ${label}. Hapus sekalian?`, { title: 'Hapus Pemasangan/Pembongkaran', okText: 'Hapus semua', cancelText: 'Acara saja', danger: true })){
      ids = ids.concat(extra.map(x => x.id));
    }
  }
  const batch = db.batch();
  ids.forEach(x => batch.delete(bookingsCol.doc(x)));
  batch.commit().then(() => showToast(ids.length > 1 ? `${ids.length} entri dihapus.` : 'Data dihapus.', { type: 'info' })).catch(err => {
    console.error(err);
    appAlert('Gagal menghapus dari database: ' + err.message);
  });
  if(ids.includes(editingId)) resetForm(); // kalau yang lagi diedit dihapus, keluar dari mode edit
}

// Ganti status langsung dari dropdown di tabel Rekap, tanpa perlu masuk mode edit
function updateBookingStatus(id, newStatus){
  bookingsCol.doc(id).update({ status: newStatus }).catch(err => {
    console.error(err);
    appAlert('Gagal mengubah status: ' + err.message);
  });
}

function clearSearch(){
  document.getElementById('search-date').value = '';
  document.getElementById('search-text').value = '';
  renderTable();
}

const MONTH_NAMES_FULL_ID = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const DAY_NAMES_ID = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];

/* ============================================================
   IMPORT DATA HISTORIS DARI EXCEL
   Membaca file Excel format lama "AGENDA SOUND SYSTEM" (judul,
   BULAN <nama> <tahun>, header NO/WAKTU/PEMASANGAN/ACARA/
   PEMBONGKARAN/KEGIATAN/YANG MENGHADIRI/TEMPAT/NO SURAT, lalu
   pita tanggal per kelompok kegiatan) dan memasukkan datanya ke
   bookings, supaya histori tahun-tahun sebelumnya ikut masuk ke
   Rekap Peminjaman & Grafik.
   ============================================================ */
function handleImportHistorisFile(event){
  const file = event.target.files[0];
  event.target.value = ''; // reset supaya file yang sama bisa dipilih lagi nanti
  if(!file) return;

  const reader = new FileReader();
  reader.onload = function(e){
    try{
      const data = new Uint8Array(e.target.result);
      const wb = XLSX.read(data, { type: 'array' });
      const parsed = parseHistorisWorkbook(wb);
      if(parsed.length === 0){
        appAlert('Tidak ada data yang bisa dikenali dari file ini. Pastikan formatnya sesuai file AGENDA SOUND SYSTEM (ada header NO/WAKTU SESUAI SURAT/PEMASANGAN/ACARA/PEMBONGKARAN/KEGIATAN/YANG MENGHADIRI/TEMPAT/NO SURAT, dan baris tanggal per kelompok kegiatan).');
        return;
      }
      importParsedBookings(parsed);
    }catch(err){
      console.error(err);
      appAlert('Gagal membaca file: ' + (err.message || err));
    }
  };
  reader.readAsArrayBuffer(file);
}

function normalizeHeaderCell(v){
  return String(v == null ? '' : v).trim().toUpperCase();
}

function isRowBlank(row){
  return row.every(c => String(c == null ? '' : c).trim() === '');
}

// Cari kolom-kolom penting dari 1 baris header berdasarkan TEKS-nya
// (bukan posisi tetap), supaya toleran kalau urutan/posisi kolom
// beda-beda antar bulan di file lama.
function mapHeaderColumns(headerRow){
  const map = {};
  headerRow.forEach((cell, idx) => {
    const t = normalizeHeaderCell(cell);
    if(t === 'WAKTU SESUAI SURAT' || t === 'ACARA SESUAI SURAT') map.waktu = idx;
    else if(t === 'STATUS') map.status = idx;
    else if(t === 'PEMASANGAN' || t === 'TGL PEMASANGAN') map.pasang = idx;
    else if(t === 'ACARA') map.acara = idx;
    else if(t === 'PEMBONGKARAN' || t === 'TGL PEMBONGKARAN') map.bongkar = idx;
    else if(t === 'WAKTU PEMASANGAN' || t === 'JAM PEMASANGAN') map.waktuPasang = idx;
    else if(t === 'WAKTU PEMBONGKARAN' || t === 'JAM PEMBONGKARAN') map.waktuBongkar = idx;
    else if(t === 'NOMOR KONTAK') map.kontak = idx;
    else if(t.indexOf('KEGIATAN') !== -1) map.kegiatan = idx;
    else if(t.indexOf('MENGHADIRI') !== -1) map.pemohon = idx;
    else if(t === 'TEMPAT') map.tempat = idx;
    else if(t.indexOf('NO SURAT') !== -1 && t.indexOf('BALASAN') !== -1) map.surat = idx;       // No. Surat Balasan
    else if(t.indexOf('NO SURAT') !== -1) map.suratmasuk = idx;                                   // "NO SURAT" / "NO SURAT MASUK" = surat masuk
    else if(t === 'ID') map.id = idx;
  });
  return map;
}

// Normalisasi teks status dari spreadsheet ("selesai", "SELESAI ", dll)
// jadi salah satu nilai baku: Selesai / Proses / Batal, atau '' (belum dipilih)
// kalau sel dikosongkan. Teks lain yang tidak dikenali dianggap 'Proses'.
function normalizeStatusCell(v){
  const s = String(v == null ? '' : v).trim().toLowerCase();
  if(s === 'selesai') return 'Selesai';
  if(s === 'batal') return 'Batal';
  if(s === 'proses') return 'Proses';
  if(s === '') return '';       // sel dikosongkan = belum dipilih
  return 'Proses';
}

function looksLikeHeaderRow(row){
  const norm = row.map(normalizeHeaderCell);
  return norm.includes('NO') && norm.some(t => t.indexOf('KEGIATAN') !== -1) && norm.some(t => t === 'PEMASANGAN' || t === 'TGL PEMASANGAN' || t === 'ACARA' || t === 'ACARA SESUAI SURAT');
}

// Singkatan bulan yang umum dipakai di file agenda (mis. template baru
// pakai "Sept", "Ags", dst, bukan nama bulan lengkap). Dipetakan manual
// untuk kasus yang tidak sekadar "3 huruf pertama" (Mei tetap "Mei",
// Agustus punya beberapa varian singkatan, dst).
const MONTH_ABBR_ID = {
  jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, jun: 5,
  jul: 6, agu: 7, ags: 7, agt: 7, sep: 8, sept: 8,
  okt: 9, nov: 10, des: 11,
  // Ejaan lama / variasi lain yang sering dipakai di surat & agenda
  peb: 1, pebruari: 1, februari: 1, nop: 10, nopember: 10, nopemb: 10, nopr: 10, dec: 11, desemb: 11,
  // Nama bulan bahasa Inggris (berjaga-jaga kalau file dibuat dengan bahasa lain)
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6,
  august: 7, aug: 7, september: 8, october: 9, oct: 9, november: 10, december: 11
};

// Cari index bulan (0-11) dari teks nama bulan, toleran terhadap nama
// lengkap ("September"), singkatan umum ("Sept", "Ags"), atau singkatan
// 3-huruf generik lain yang belum ada di daftar manual di atas.
function monthIndexFromName(monthName){
  // Rapikan: huruf kecil, buang titik/spasi/tanda baca ("Nop." -> "nop")
  const s = String(monthName || '').trim().toLowerCase().replace(/[^a-z]/g, '');
  if(!s) return -1;
  let idx = MONTH_NAMES_FULL_ID.findIndex(mn => mn.toLowerCase() === s);
  if(idx !== -1) return idx;
  if(Object.prototype.hasOwnProperty.call(MONTH_ABBR_ID, s)) return MONTH_ABBR_ID[s];
  const s3 = s.slice(0, 3);
  idx = MONTH_NAMES_FULL_ID.findIndex(mn => mn.toLowerCase().slice(0, 3) === s3);
  if(idx !== -1) return idx;

  // Terakhir: toleransi salah ketik / ejaan lain (maks. 2 huruf beda),
  // misal "Novembr", "Nopembr", "Pebruary". Hanya dipakai untuk kata
  // yang cukup panjang supaya tidak salah tebak.
  if(s.length >= 5){
    const names = MONTH_NAMES_FULL_ID.map(mn => mn.toLowerCase()).concat(Object.keys(MONTH_ABBR_ID).filter(k => k.length >= 5));
    let best = -1, bestDist = 3;
    names.forEach(n => {
      const d = editDistance(s, n);
      if(d < bestDist){ bestDist = d; best = n; }
    });
    if(best !== -1){
      const f = MONTH_NAMES_FULL_ID.findIndex(mn => mn.toLowerCase() === best);
      return f !== -1 ? f : MONTH_ABBR_ID[best];
    }
  }
  return -1;
}

// Jarak edit (Levenshtein) sederhana antara dua kata pendek.
function editDistance(a, b){
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for(let j = 1; j <= b.length; j++) dp[0][j] = j;
  for(let i = 1; i <= a.length; i++){
    for(let j = 1; j <= b.length; j++){
      dp[i][j] = Math.min(
        dp[i-1][j] + 1,
        dp[i][j-1] + 1,
        dp[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1)
      );
    }
  }
  return dp[a.length][b.length];
}

// Parse baris pita tanggal, misal "Sabtu ,6 Juni 2026" atau "Selasa ,1 Sept 2026"
// jadi ISO YYYY-MM-DD. Toleran terhadap spasi/koma yang tidak konsisten dan
// nama bulan singkatan. Return null kalau tidak cocok pola sama sekali
// (dianggap bukan pita tanggal).
function parseDayBandLabel(cellValue){
  const s = String(cellValue == null ? '' : cellValue).trim();
  if(!s) return null;
  const m = s.match(/(\d{1,2})\s*([A-Za-z]+)\.?\s*(\d{4})/);
  if(!m) return null;
  const day = parseInt(m[1], 10);
  const year = parseInt(m[3], 10);
  const monthIdx = monthIndexFromName(m[2]);
  if(monthIdx === -1 || !day || !year) return null;
  const mm = String(monthIdx + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

// Simbol yang dianggap "centang" di kolom Pemasangan/Acara/Pembongkaran.
// '√' (U+221A, root sign) dipakai di file agenda; ✓/✔/☑ ditambahkan
// sebagai variasi visual yang mungkin dipakai di file lain. Isi sel selain
// simbol-simbol ini (kosong, "-", "x", catatan bebas, dll) TIDAK dianggap
// tercentang, supaya tidak salah kebaca kalau ada isian lain di kolom itu.
const CHECK_MARK_SYMBOLS = ['√', '✓', '✔', '☑'];
function cellHasMark(v){
  const s = String(v == null ? '' : v).trim();
  return CHECK_MARK_SYMBOLS.includes(s);
}

function normalizeWaktuCell(v){
  let s = String(v == null ? '' : v).trim();
  if(s.indexOf(':') === -1 && s.indexOf('.') !== -1){
    s = s.replace('.', ':');
  }
  return s;
}

// Waktu dari sel; "-" atau kosong = tidak ada waktu.
function cleanWaktuCell(v){
  const s = normalizeWaktuCell(v);
  return /^[-\u2013\u2014]*$/.test(s) ? '' : s;
}

// Baca tanggal di kolom TGL PEMASANGAN / TGL PEMBONGKARAN, misal "4 November",
// "5November", "31 Agu 2026" atau "2026-11-04". Kalau tahunnya tidak ditulis,
// diambil dari tanggal acara (refIso). dir -1 = pemasangan (tidak boleh sesudah
// acara, jadi mundur ke tahun sebelumnya bila perlu), dir +1 = pembongkaran.
// Hasil '' kalau sel kosong, "-", atau tanda centang.
function parseTglNearAcara(v, refIso, dir){
  const s = String(v == null ? '' : v).trim();
  if(!s || /^[-\u2013\u2014]+$/.test(s) || cellHasMark(s) || !refIso) return '';
  let d, m, y = null;
  let mt = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(mt){ y = +mt[1]; m = +mt[2] - 1; d = +mt[3]; }
  else{
    mt = s.match(/(\d{1,2})\s*([A-Za-z]+)\.?\s*(\d{4})?/);
    if(!mt) return '';
    d = +mt[1]; m = monthIndexFromName(mt[2]); if(mt[3]) y = +mt[3];
  }
  if(!(d >= 1 && d <= 31 && m >= 0 && m <= 11)) return '';
  const iso = yy => `${yy}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  if(y) return iso(y);
  const ry = +refIso.slice(0, 4);
  let out = iso(ry);
  if(dir < 0 && out > refIso) out = iso(ry - 1);
  if(dir > 0 && out < refIso) out = iso(ry + 1);
  return out;
}

function parseHistorisWorkbook(wb){
  const results = [];
  wb.SheetNames.forEach(sheetName => {
    const ws = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
    results.push(...parseHistorisRows(rows));
  });
  return results;
}

// Parser inti: menerima 1 sheet berupa array-of-array baris, dipakai baik
// untuk sheet dari file Excel (via XLSX.utils.sheet_to_json) maupun dari
// data mentah Google Sheets API (values.get -> resp.result.values).
function parseHistorisRows(rows){
  const results = [];
  let colMap = null;
  let currentDate = null;

  for(let i = 0; i < rows.length; i++){
    const row = rows[i] || [];
    if(isRowBlank(row)) continue;

    if(looksLikeHeaderRow(row)){
      colMap = mapHeaderColumns(row);
      continue;
    }

    const iso = parseDayBandLabel(row[0]);
    if(iso){
      currentDate = iso;
      continue;
    }

    if(!currentDate || !colMap) continue;

    const kegiatan = colMap.kegiatan !== undefined ? String(row[colMap.kegiatan] || '').trim() : '';
    if(!kegiatan) continue; // baris kosong/dekorasi di tengah blok, lewati

    results.push({
      date: currentDate,
      time: colMap.waktu !== undefined ? cleanWaktuCell(row[colMap.waktu]) : '',
      status: colMap.status !== undefined ? normalizeStatusCell(row[colMap.status]) : 'Proses',
      pemohon: colMap.pemohon !== undefined ? String(row[colMap.pemohon] || '').trim() : '',
      acara: kegiatan,
      tempat: colMap.tempat !== undefined ? String(row[colMap.tempat] || '').trim() : '',
      surat: colMap.surat !== undefined ? String(row[colMap.surat] || '').trim() : '',
      suratmasuk: colMap.suratmasuk !== undefined ? String(row[colMap.suratmasuk] || '').trim() : '',
      id: colMap.id !== undefined ? String(row[colMap.id] || '').trim() : '',
      kontak: colMap.kontak !== undefined ? String(row[colMap.kontak] == null ? '' : row[colMap.kontak]).trim() : '',
      actPasang: colMap.pasang !== undefined ? cellHasMark(row[colMap.pasang]) : false,
      actAcara: colMap.acara !== undefined ? cellHasMark(row[colMap.acara]) : false,
      actBongkar: colMap.bongkar !== undefined ? cellHasMark(row[colMap.bongkar]) : false,
      // Tanggal & waktu pemasangan/pembongkaran yang ditulis di kolomnya sendiri.
      // Dipecah jadi entri terpisah saat import (lihat importParsedBookings).
      pasangDate: colMap.pasang !== undefined ? parseTglNearAcara(row[colMap.pasang], currentDate, -1) : '',
      pasangTime: colMap.waktuPasang !== undefined ? cleanWaktuCell(row[colMap.waktuPasang]) : '',
      bongkarDate: colMap.bongkar !== undefined ? parseTglNearAcara(row[colMap.bongkar], currentDate, 1) : '',
      bongkarTime: colMap.waktuBongkar !== undefined ? cleanWaktuCell(row[colMap.waktuBongkar]) : ''
    });
  }
  return results;
}

/* ============================================================
   MODAL PILIHAN SUMBER IMPORT: file Excel atau link Google Sheets
   ============================================================ */
function openImportModal(){
  document.getElementById('import-source-file').checked = true;
  const statusLine = document.getElementById('import-status-line');
  statusLine.textContent = '';
  statusLine.style.color = 'var(--ink)';
  toggleImportSourceInputs();
  document.getElementById('import-modal-overlay').style.display = 'flex';
}

function closeImportModal(){
  document.getElementById('import-modal-overlay').style.display = 'none';
}

function toggleImportSourceInputs(){
  const isLink = document.getElementById('import-source-link').checked;
  document.getElementById('import-link-input-wrap').style.display = isLink ? '' : 'none';
}

function confirmImport(){
  const isLink = document.getElementById('import-source-link').checked;
  if(isLink){
    importFromGoogleDrive();
  }else{
    closeImportModal();
    document.getElementById('import-historis-file').click();
  }
}

function extractSpreadsheetId(url){
  const m = String(url || '').match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return m ? m[1] : null;
}

// Impor dari Google Sheets: pengguna memilih file lewat jendela Google Drive.
// (Dengan izin drive.file, menempel link saja tidak cukup untuk membaca file.)
async function importFromGoogleDrive(){
  const statusLine = document.getElementById('import-status-line');
  statusLine.style.color = 'var(--ink)';
  statusLine.textContent = 'Menghubungkan ke Google...';

  try{
    await requestGoogleAccess(); // popup login dibuka langsung dari klik tombol Impor
    statusLine.textContent = 'Membuka Google Drive...';
    const picked = await pickSpreadsheetFromDrive('Pilih spreadsheet agenda yang mau diimpor');
    if(!picked){
      statusLine.textContent = 'Belum ada file yang dipilih.';
      return;
    }
    const spreadsheetId = picked.id;
    statusLine.textContent = `Membaca isi "${picked.name}"...`;

    const meta = await gapi.client.sheets.spreadsheets.get({ spreadsheetId });
    const sheetTitles = meta.result.sheets.map(s => s.properties.title);

    let allParsed = [];
    for(const title of sheetTitles){
      const resp = await gapi.client.sheets.spreadsheets.values.get({
        spreadsheetId,
        range: `'${title.replace(/'/g, "''")}'`
      });
      allParsed = allParsed.concat(parseHistorisRows(resp.result.values || []));
    }

    if(allParsed.length === 0){
      statusLine.style.color = 'var(--full)';
      statusLine.textContent = 'Tidak ada data yang bisa dikenali dari spreadsheet ini. Pastikan formatnya sesuai file AGENDA SOUND SYSTEM.';
      return;
    }

    closeImportModal();
    importParsedBookings(allParsed);
  }catch(err){
    console.error(err);
    statusLine.style.color = 'var(--full)';
    statusLine.textContent = 'Gagal membaca Google Sheets: ' + (err.result?.error?.message || err.message || err);
  }
}


// Data histori tidak divalidasi terhadap limit 3/hari (itu aturan untuk
// input baru, bukan untuk memindahkan catatan lama apa adanya).
// Hanya dicek duplikat terhadap booking yang sudah ada, supaya file yang
// sama bisa diimpor ulang tanpa menggandakan data.
// Jenis entri untuk cek duplikat: entri lama tanpa centang dianggap acara.
function jenisKind(b){
  const p = b.actPasang === true, a = b.actAcara === true, k = b.actBongkar === true;
  if(p && !a && !k) return 'pasang';
  if(k && !a && !p) return 'bongkar';
  return 'acara';
}

async function importParsedBookings(parsedList){
  // Satu baris agenda = 1 entri acara, ditambah entri Pemasangan / Pembongkaran
  // kalau kolom TGL PEMASANGAN / TGL PEMBONGKARAN berisi tanggal. Entri tambahan
  // ini punya kegiatan, tempat & no. surat yang sama, jadi di Dashboard dan export
  // tetap dihitung 1 kegiatan, tapi tanggal & waktunya tampil di Rekap.
  const expanded = [];
  parsedList.forEach(p => {
    const { pasangDate, pasangTime, bongkarDate, bongkarTime, ...base } = p;
    expanded.push(base);
    const shared = { status: base.status, pemohon: base.pemohon, acara: base.acara, tempat: base.tempat,
      surat: base.surat, suratmasuk: base.suratmasuk, kontak: base.kontak, id: '' };
    if(pasangDate) expanded.push({ ...shared, date: pasangDate, time: pasangTime || '', actPasang: true, actAcara: false, actBongkar: false });
    if(bongkarDate) expanded.push({ ...shared, date: bongkarDate, time: bongkarTime || '', actPasang: false, actAcara: false, actBongkar: true });
  });

  const sameEntry = (b, p) =>
    b.date === p.date &&
    (b.time || '') === (p.time || '') &&
    String(b.acara || '').trim().toLowerCase() === String(p.acara || '').trim().toLowerCase() &&
    jenisKind(b) === jenisKind(p);

  let skipped = 0;
  const toAdd = [];
  expanded.forEach(p => {
    if(bookings.some(b => sameEntry(b, p)) || toAdd.some(b => sameEntry(b, p))){ skipped++; }else{ toAdd.push(p); }
  });

  const CHUNK = 400; // batas aman per batch Firestore (maksimal 500)
  try{
    for(let i = 0; i < toAdd.length; i += CHUNK){
      const batch = db.batch();
      toAdd.slice(i, i + CHUNK).forEach(p => {
        const { id: _ignore, ...data } = p; // kolom ID (hasil export) tidak disimpan sebagai field
        batch.set(bookingsCol.doc(), data);
      });
      await batch.commit();
    }
    const nPasang = toAdd.filter(p => jenisKind(p) === 'pasang').length;
    const nBongkar = toAdd.filter(p => jenisKind(p) === 'bongkar').length;
    appAlert(`Import selesai.\nBerhasil ditambahkan: ${toAdd.length} entri (${toAdd.length - nPasang - nBongkar} acara, ${nPasang} pemasangan, ${nBongkar} pembongkaran).\nDilewati (sudah ada/duplikat): ${skipped} entri.`);
  }catch(err){
    console.error(err);
    appAlert('Gagal mengimpor ke database: ' + err.message);
  }
}

function argb(hex){ return 'FF' + hex; } // ExcelJS pakai ARGB (8 digit), tambahkan alpha penuh

// Font default untuk seluruh export: Arial. Judul & sub-judul (bulan) pakai
// ukuran/berat sendiri, sisanya (header kolom, pita tanggal, isi sel, status,
// centang) seragam Arial 12 regular.
const EXPORT_FONT_NAME = 'Arial';

function styleTitle(){
  return { font: { name: EXPORT_FONT_NAME, bold: true, size: 19 }, alignment: { horizontal: 'center', vertical: 'middle' } };
}
function styleSubtitle(){
  return { font: { name: EXPORT_FONT_NAME, bold: true, size: 13 }, alignment: { horizontal: 'center', vertical: 'middle' } };
}
function styleDayBand(){
  return {
    font: { name: EXPORT_FONT_NAME, bold: false, size: 12, color: { argb: argb('000000') } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: argb('DD7E6B') } }, // Salmon
    alignment: { horizontal: 'left', vertical: 'middle' }
  };
}
function styleHeader(){
  return {
    font: { name: EXPORT_FONT_NAME, bold: false, size: 12, color: { argb: argb('000000') } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: argb('FBBC04') } }, // Gold
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    border: borderThin()
  };
}
function styleCell(align){
  return {
    font: { name: EXPORT_FONT_NAME, bold: false, size: 12 },
    alignment: { horizontal: align || 'left', vertical: 'middle', wrapText: true },
    border: borderThin()
  };
}
function styleCheck(){
  return {
    font: { name: EXPORT_FONT_NAME, size: 12, bold: false, color: { argb: argb('2E7D32') } }, // hijau buat centang
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: borderThin()
  };
}
function styleStatus(statusValue){
  const map = {
    'Selesai': { fill: '3A6B4A', font: 'FFFFFF' },
    'Proses':  { fill: 'C8862B', font: 'FFFFFF' },
    'Batal':   { fill: 'A5342A', font: 'FFFFFF' }
  };
  // Status belum dipilih: sel abu-abu netral, dropdown tetap ada
  const c = statusValue === '' ? { fill: 'E8EAEE', font: '3B4351' } : (map[statusValue] || map['Proses']);
  return {
    font: { name: EXPORT_FONT_NAME, size: 12, bold: false, color: { argb: argb(c.font) } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(c.fill) } },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: borderThin()
  };
}
function borderThin(){
  const b = { style: 'thin', color: { argb: argb('000000') } };
  return { top: b, bottom: b, left: b, right: b };
}

/* ============================================================
   Bangun struktur data agenda (baris, merge, tipe tiap baris).
   Dipakai bareng oleh exportToExcel() dan handleOpenGoogleSheets()
   supaya tata letaknya konsisten di kedua tempat.
   ============================================================ */
/* ============================================================
   GABUNG DATA UNTUK EXPORT
   Pemasangan / acara / pembongkaran dengan no. surat, tempat
   dan kegiatan yang sama dianggap 1 data. Yang tampil di tabel hanya
   baris pada TANGGAL ACARA; tanggal pemasangan & pembongkarannya masuk
   ke kolom TGL PEMASANGAN / TGL PEMBONGKARAN.
   ============================================================ */
// Kunci "1 kegiatan": no. surat + tempat + nama kegiatan ('Yang Menghadiri' sengaja tidak ikut menentukan)
function mergeKeyOf(b){
  const norm = v => String(v == null ? '' : v).toLowerCase().replace(/\s+/g, ' ').trim();
  return [norm(b.suratmasuk || b.surat), norm(b.tempat), norm(b.acara)].join('|');
}

// Export per tanggal/bulan: pemasangan atau pembongkaran milik acara di rentang
// ini bisa jatuh DI LUAR rentang (misal pasang 31 Okt untuk acara 1 Nov). Entri
// itu ikut diambil supaya kolom TGL/WAKTU PEMASANGAN tetap terisi. Yang diambil
// hanya pemasangan maks. JADWAL_MAX_HARI hari sebelum & tidak sesudah rentang, dan pembongkaran
// maks. JADWAL_MAX_HARI hari sesudah & tidak sebelum rentang (supaya acara berulang dengan
// surat yang sama di bulan lain tidak ikut tercampur).
// Hasilnya baris gabungan yang memuat minimal 1 entri dari subset.
function mergedRowsForExport(subset){
  if(!subset.length) return [];
  const ids = new Set(subset.map(b => b.id));
  const keys = new Set(subset.map(mergeKeyOf));
  const dates = subset.map(b => b.date || '').filter(Boolean).sort();
  const shift = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return localDateKey(d); };
  const minD = dates[0], maxD = dates[dates.length - 1];
  const related = bookings.filter(b => {
    if(ids.has(b.id) || !keys.has(mergeKeyOf(b))) return false;
    const k = jenisKind(b);
    if(k === 'pasang') return b.date >= shift(minD, -JADWAL_MAX_HARI) && b.date <= maxD;
    if(k === 'bongkar') return b.date >= minD && b.date <= shift(maxD, JADWAL_MAX_HARI);
    return false;
  });
  return mergeBookingsForExport(subset.concat(related)).filter(r => r.ids.some(id => ids.has(id)));
}

function mergeBookingsForExport(list){
  const keyOf = mergeKeyOf;
  const flag = b => ({ p: b.actPasang === true, a: b.actAcara === true, k: b.actBongkar === true });
  const isMain = b => { const f = flag(b); return f.a || (!f.p && !f.k); }; // tanpa centang = dianggap acara
  // Entri yang sekaligus dicentang pemasangan/pembongkaran memakai tanggal & jamnya sendiri.
  const mk = b => { const f = flag(b); return {
    date: b.date, time: b.time || '', status: statusOf(b),
    tglPasang: f.p ? b.date : '', jamPasang: f.p ? (b.time || '') : '',
    tglBongkar: f.k ? b.date : '', jamBongkar: f.k ? (b.time || '') : '',
    kontak: b.kontak || '',
    acara: b.acara || '', pemohon: b.pemohon || '', tempat: b.tempat || '',
    surat: b.surat || '', suratmasuk: b.suratmasuk || '', ids: b.id ? [b.id] : []
  }; };

  const groups = new Map();
  list.forEach(b => {
    const k = keyOf(b);
    if(!groups.has(k)) groups.set(k, []);
    groups.get(k).push(b);
  });

  const rows = [];
  groups.forEach(members => {
    members.sort((x, y) => (x.date || '').localeCompare(y.date || '') || (x.time || '').localeCompare(y.time || ''));
    const mains = members.filter(isMain);
    if(!mains.length){ members.forEach(b => rows.push(mk(b))); return; } // tidak ada acara: tampil apa adanya
    const mrows = mains.map(mk);
    members.filter(b => !isMain(b)).forEach(b => {
      const f = flag(b);
      if(f.p){
        const t = mrows.find(r => r.date >= b.date) || mrows[mrows.length - 1];
        // Pemasangan paling awal yang dipakai (tanggal yang sama dengan acara juga ditampilkan)
        const bt = b.time || '';
        if(!t.tglPasang || b.date < t.tglPasang || (b.date === t.tglPasang && bt < t.jamPasang)){
          t.tglPasang = b.date; t.jamPasang = bt;
        }
        if(b.id) t.ids.push(b.id);
      }
      if(f.k){
        const t = [...mrows].reverse().find(r => r.date <= b.date) || mrows[0];
        // Pembongkaran paling akhir yang dipakai
        const bt = b.time || '';
        if(!t.tglBongkar || b.date > t.tglBongkar || (b.date === t.tglBongkar && bt > t.jamBongkar)){
          t.tglBongkar = b.date; t.jamBongkar = bt;
        }
        if(b.id && !t.ids.includes(b.id)) t.ids.push(b.id);
      }
    });
    rows.push(...mrows);
  });
  return rows.sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || ''));
}

function fmtShortDateID(iso){
  if(!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return d + ' ' + MONTH_NAMES_FULL_ID[m - 1].slice(0, 3) + ' ' + y;
}

// Lebar kolom export (A-L). Satu sumber untuk Excel (satuan karakter) dan
// Google Sheets (piksel), sekaligus dipakai menghitung tinggi baris otomatis.
// A NO | B ACARA SESUAI SURAT | C STATUS | D TGL PEMASANGAN | E WAKTU PEMASANGAN |
// F TGL PEMBONGKARAN | G WAKTU PEMBONGKARAN | H NOMOR KONTAK | I KEGIATAN | J YANG MENGHADIRI | K TEMPAT | L NO SURAT
const EXPORT_COL_CHARS = [5, 14, 12, 15, 15, 17, 17, 24, 45, 22, 32, 30];
const EXPORT_COL_PX    = [40, 109, 125, 125, 147, 147, 147, 202, 440, 181, 271, 240];
// Perataan isi baris data per kolom (dipakai Excel & Google Sheets)
const EXPORT_COL_ALIGN = ['center','left','center','center','center','center','center','left','left','left','left','left'];

// "4 November" (tanpa tahun) untuk kolom TGL PEMASANGAN / PEMBONGKARAN
function fmtDayMonthID(iso){
  if(!iso) return '';
  const [, m, d] = iso.split('-').map(Number);
  return d + ' ' + MONTH_NAMES_FULL_ID[m - 1];
}
const fmtJam = t => t ? String(t).replace(':', '.') : '';

// Perkirakan berapa baris yang dipakai sebuah teks kalau dibungkus (wrap)
// pada kolom selebar `cap` karakter. Kata yang lebih panjang dari kolom
// (misal nomor surat tanpa spasi) dihitung terpotong per `cap` karakter.
function wrapLineCount(text, cap){
  const str = String(text == null ? '' : text);
  cap = Math.max(1, Math.floor(cap));
  let total = 0;
  str.split('\n').forEach(par => {
    let lines = 1, line = 0;
    par.split(/\s+/).filter(Boolean).forEach(w => {
      if(w.length > cap){
        const chunks = Math.ceil(w.length / cap);
        lines += (line > 0 ? 1 : 0) + (chunks - 1);
        line = w.length - (chunks - 1) * cap;
      }else if(line === 0){
        line = w.length;
      }else if(line + 1 + w.length <= cap){
        line += 1 + w.length;
      }else{
        lines++; line = w.length;
      }
    });
    total += lines;
  });
  return Math.max(1, total);
}

// Tinggi baris Excel (satuan point, font Arial 12) dari isi baris.
function excelRowHeightPt(rowArr, isHeader){
  let maxLines = 1;
  rowArr.forEach((v, c) => {
    if(c === 2 && !isHeader) return; // kolom STATUS satu baris saja
    const cap = EXPORT_COL_CHARS[c] * (isHeader ? 0.72 : 0.8);
    maxLines = Math.max(maxLines, wrapLineCount(v, cap));
  });
  return Math.max(isHeader ? 40 : 28, Math.ceil(maxLines * 16 + 12));
}

// Tinggi baris Google Sheets (piksel, font 10) dari isi baris.
function sheetsRowHeightPx(rowArr, isHeader){
  let maxLines = 1;
  rowArr.forEach((v, c) => {
    if(c === 2 && !isHeader) return;
    const cap = (EXPORT_COL_PX[c] - 14) / (isHeader ? 7.2 : 6.6);
    maxLines = Math.max(maxLines, wrapLineCount(v, cap));
  });
  return Math.max(isHeader ? 44 : 32, Math.ceil(maxLines * 15 + 14));
}

function buildAgendaData(bookingSubset, opts){
  opts = opts || {};
  const rawBookings = bookingSubset || bookings;
  // 1 baris = 1 data pada tanggal acara. opts.premerged: data sudah digabung sebelumnya
  // (dipakai export Google Sheets per bulan, supaya pemasangan di akhir bulan sebelumnya
  // tetap menempel ke acaranya).
  const sourceBookings = opts.premerged ? rawBookings.slice() : mergeBookingsForExport(rawBookings);
  const COLS = 12; // Kolom A sampai L
  const headerLabels = ['NO','ACARA SESUAI SURAT','STATUS','TGL PEMASANGAN','WAKTU PEMASANGAN','TGL PEMBONGKARAN','WAKTU PEMBONGKARAN','NOMOR KONTAK','KEGIATAN /  ACARA','YANG MENGHADIRI','TEMPAT','NO SURAT'];

  // Kelompokkan booking per tanggal
  const byDate = {};
  sourceBookings.forEach(b => {
    if(!byDate[b.date]) byDate[b.date] = [];
    byDate[b.date].push(b);
  });
  const dates = Object.keys(byDate).sort();

 // Cari semua bulan unik yang ada pada data saat ini untuk judul otomatis
  const uniqueMonths = [...new Set(dates.map(d => d.slice(0, 7)))].sort();
  
  let bulanLabel;
  if(opts.forcedYM){
    const [fy, fm] = opts.forcedYM.split('-');
    bulanLabel = `BULAN ${MONTH_NAMES_FULL_ID[parseInt(fm,10)-1].toUpperCase()} ${fy}`;
  } else if(uniqueMonths.length === 1){
    const [y, m] = uniqueMonths[0].split('-');
    bulanLabel = `BULAN ${MONTH_NAMES_FULL_ID[parseInt(m,10)-1].toUpperCase()} ${y}`;
  } else if(uniqueMonths.length > 1){
    const firstYM = uniqueMonths[0];
    const lastYM = uniqueMonths[uniqueMonths.length - 1];
    const [y1, m1] = firstYM.split('-');
    const [y2, m2] = lastYM.split('-');
    
    const name1 = MONTH_NAMES_FULL_ID[parseInt(m1,10)-1].toUpperCase();
    const name2 = MONTH_NAMES_FULL_ID[parseInt(m2,10)-1].toUpperCase();
    
    if(y1 === y2){
      bulanLabel = `BULAN ${name1} - ${name2} ${y1}`;
    } else {
      bulanLabel = `BULAN ${name1} ${y1} - ${name2} ${y2}`;
    }
  } else {
    bulanLabel = 'AGENDA SOUND SYSTEM';
  
  }

  const aoa = [];
  const merges = [];       // {s:{r,c}, e:{r,c}}
  const rowHeights = [];
  const rowTypes = [];     // 'title' | 'subtitle' | 'stat' | 'blank' | 'header' | 'dayband' | 'data'
  const dataRowAligns = []; // per-row array of 'center'/'left' per column (only for 'data' rows)
  // ID booking Firestore per baris (cuma diisi untuk baris 'data'; dipakai
  // sebagai kolom tersembunyi di Google Sheets supaya status yang diedit di
  // sana bisa disinkron balik ke booking yang tepat, bukan cuma dicocokkan
  // dari tanggal/waktu/nama acara yang bisa berubah/mirip).
  const rowIds = [];

  function pushRow(rowArr, type, heightOpts = {}){
    aoa.push(rowArr);
    const idx = aoa.length - 1;
    rowHeights[idx] = heightOpts;
    rowTypes[idx] = type;
    return idx;
  }

  // 1. Baris Judul
  let r = pushRow([opts.title || 'AGENDA SOUND SYSTEM', ...Array(COLS-1).fill('')], 'title', { hpt: 25 });
  merges.push({ s:{r, c:0}, e:{r, c:COLS-1} });

  // 2. Baris Subjudul (Bulan)
  r = pushRow([bulanLabel, ...Array(COLS-1).fill('')], 'subtitle', { hpt: 20 });
  merges.push({ s:{r, c:0}, e:{r, c:COLS-1} });

  // 2b. Ringkasan statistik (khusus laporan bulanan)
  if(opts.showStats){
    const totalKegiatan = sourceBookings.length;
    const totalHari = dates.length;
    const rawPerDay = {};
    rawBookings.forEach(x => { if(isAcaraEntry(x)) rawPerDay[x.date] = (rawPerDay[x.date] || 0) + 1; });
    const hariPenuh = Object.values(rawPerDay).filter(n => n >= LIMIT_PER_DAY).length;
    const rataRata = totalHari > 0 ? (totalKegiatan / totalHari).toFixed(1) : 0;

    r = pushRow([`Total kegiatan: ${totalKegiatan}   |   Hari terpakai: ${totalHari}   |   Hari penuh (${LIMIT_PER_DAY}/hari): ${hariPenuh}   |   Rata-rata/hari: ${rataRata}`, ...Array(COLS-1).fill('')], 'stat', { hpt: 20 });
    merges.push({ s:{r, c:0}, e:{r, c:COLS-1} });
  }

  // 3. Spasi Kosong Sebelum Mulai Data
  pushRow(Array(COLS).fill(''), 'blank', { hpt: 15 });

  // 4. Baris Header (Warna Gold) - CUMA SEKALI di atas, tidak diulang tiap hari
  const headerRowIdxForId = pushRow(headerLabels.slice(), 'header', { hpt: excelRowHeightPt(headerLabels, true) });
  rowIds[headerRowIdxForId] = 'ID';

  let no = 0; // nomor urut berlanjut sepanjang bulan (tidak mulai dari 1 tiap hari)
  dates.forEach((date) => {
    const items = byDate[date];
    const d = new Date(date + 'T00:00:00');
    // Format: "Rabu, 4 November 2026" (sesuai agenda bulan November)
    const dayLabel = `${DAY_NAMES_ID[d.getDay()]}, ${d.getDate()} ${MONTH_NAMES_FULL_ID[d.getMonth()]} ${d.getFullYear()}`;

    // 5. Pita Nama Hari (Warna Salmon) - langsung nempel, tanpa spasi/header ulang
    let br = pushRow([dayLabel, ...Array(COLS-1).fill('')], 'dayband', { hpt: 26 });
    merges.push({ s:{r:br, c:0}, e:{r:br, c:COLS-1} });

    // 6. Data Per Hari
    items.forEach((b) => {
      const row = [
        ++no,
        fmtJam(b.time),
        b.status == null ? 'Proses' : b.status,   // '' = belum dipilih -> sel kosong
        fmtDayMonthID(b.tglPasang) || '-',       // TGL PEMASANGAN
        fmtJam(b.jamPasang) || '-',              // WAKTU PEMASANGAN
        fmtDayMonthID(b.tglBongkar) || '-',      // TGL PEMBONGKARAN
        fmtJam(b.jamBongkar) || '-',             // WAKTU PEMBONGKARAN
        b.kontak || '',                          // NOMOR KONTAK
        b.acara || '',
        b.pemohon || '',
        b.tempat || '',
        b.suratmasuk || b.surat || ''
      ];
      const dr = pushRow(row, 'data', { hpt: excelRowHeightPt(row, false) });
      dataRowAligns[dr] = row.map((_, c) => EXPORT_COL_ALIGN[c] || 'left');
      rowIds[dr] = (b.ids || []).join(',');
    });
  });

  return { COLS, aoa, merges, rowHeights, rowTypes, dataRowAligns, rowIds, bulanLabel, dates };
}

function styleStat(){
  return {
    font: { name: EXPORT_FONT_NAME, size: 12, bold: false, color: { argb: argb('5A5348') } },
    alignment: { horizontal: 'center', vertical: 'middle' }
  };
}

function applyCellStyle(cell, style){
  if(style.font) cell.font = style.font;
  if(style.alignment) cell.alignment = style.alignment;
  if(style.fill) cell.fill = style.fill;
  if(style.border) cell.border = style.border;
}

async function writeAgendaWorkbook(data, filename, sheetName){
  const { COLS, aoa, merges, rowHeights, rowTypes, dataRowAligns } = data;

  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet(sheetName || 'Agenda Sound System');

  // Bekukan baris judul/bulan/(stat)/header supaya tetap kelihatan saat
  // scroll ke bawah. Dihitung dari posisi baris 'header' (bukan angka
  // tetap 4), karena laporan bulanan (showStats) punya 1 baris statistik
  // tambahan sebelum header, jadi headernya jatuh di baris 5, bukan 4.
  const headerRowIdx = rowTypes.indexOf('header'); // 0-based
  if(headerRowIdx !== -1){
    ws.views = [{ state: 'frozen', xSplit: 0, ySplit: headerRowIdx + 1 }];
  }

  ws.columns = EXPORT_COL_CHARS.map(w => ({ width: w })); // A-J, lihat EXPORT_COL_CHARS

  aoa.forEach((rowArr, r) => {
    const row = ws.addRow(rowArr);
    if(rowHeights[r] && rowHeights[r].hpt) row.height = rowHeights[r].hpt;

    const type = rowTypes[r];
    if(type === 'title'){
      applyCellStyle(row.getCell(1), styleTitle());
    }else if(type === 'subtitle'){
      applyCellStyle(row.getCell(1), styleSubtitle());
    }else if(type === 'stat'){
      applyCellStyle(row.getCell(1), styleStat());
    }else if(type === 'header'){
      for(let c = 1; c <= COLS; c++) applyCellStyle(row.getCell(c), styleHeader());
    }else if(type === 'dayband'){
      for(let c = 1; c <= COLS; c++) applyCellStyle(row.getCell(c), styleDayBand());
    }else if(type === 'data'){
      dataRowAligns[r].forEach((align, c0) => {
        const cell = row.getCell(c0 + 1);
        if(c0 === 2){
          applyCellStyle(cell, styleStatus(aoa[r][2]));
          // Dropdown Status asli di Excel (Selesai/Proses/Batal)
          cell.dataValidation = {
            type: 'list',
            allowBlank: true,
            formulae: ['"Selesai,Proses,Batal"']
          };
        }else{
          applyCellStyle(cell, styleCell(align));
        }
      });
    }
  });

  // Warna kolom Status ikut berubah otomatis saat dropdown diganti di Excel
  // (conditional formatting dari teks sel), bukan warna tetap saat export.
  const statusRows = [];
  rowTypes.forEach((t, r) => { if(t === 'data') statusRows.push(r + 1); });
  if(statusRows.length){
    const ref = `C${Math.min(...statusRows)}:C${Math.max(...statusRows)}`;
    const cfRule = (value, bg, priority) => ({
      type: 'cellIs', operator: 'equal', formulae: ['"' + value + '"'], priority,
      style: {
        font: { bold: false, color: { argb: 'FFFFFFFF' } },
        fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FF' + bg } }
      }
    });
    ws.addConditionalFormatting({
      ref,
      rules: [ cfRule('Proses', 'C8862B', 1), cfRule('Selesai', '3A6B4A', 2), cfRule('Batal', 'A5342A', 3) ]
    });
  }

  merges.forEach(m => {
    ws.mergeCells(m.s.r + 1, m.s.c + 1, m.e.r + 1, m.e.c + 1);
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ============================================================
   HAPUS DATA PER TANGGAL / PER BULAN (Rekap Peminjaman)
   Selalu minta konfirmasi dulu sebelum benar-benar menghapus.
   ============================================================ */
function openDeleteModal(){
  const searchDate = document.getElementById('search-date').value;
  const dateRadio = document.getElementById('del-scope-date');
  const dateLabel = document.getElementById('del-scope-date-label');

  if(searchDate){
    dateRadio.disabled = false;
    dateLabel.textContent = `(${fmtDateID(searchDate)})`;
    dateRadio.checked = true;
  }else{
    dateRadio.disabled = true;
    dateLabel.textContent = '(belum ada tanggal dipilih di pencarian)';
    document.getElementById('del-scope-month').checked = true;
  }
  document.getElementById('del-month').value = searchDate ? searchDate.slice(0, 7) : currentMonthKey();
  toggleDeleteInputs();
  document.getElementById('delete-modal-overlay').style.display = 'flex';
}

function closeDeleteModal(){
  document.getElementById('delete-modal-overlay').style.display = 'none';
}

function toggleDeleteInputs(){
  const isMonth = document.getElementById('del-scope-month').checked;
  document.getElementById('del-month-inputs').style.display = isMonth ? '' : 'none';
  updateDeleteSummary();
}

// Daftar data yang akan terhapus sesuai pilihan di modal, beserta label rentangnya.
function getDeleteTarget(){
  const scope = document.querySelector('input[name="delete-scope"]:checked').value;
  if(scope === 'date'){
    const d = document.getElementById('search-date').value;
    if(!d) return { list: [], label: '' };
    return { list: bookings.filter(b => b.date === d), label: fmtDateID(d) };
  }
  const ym = document.getElementById('del-month').value;
  if(!ym) return { list: [], label: '' };
  const { from, to } = monthToRange(ym);
  const [y, m] = ym.split('-').map(Number);
  return {
    list: bookings.filter(b => b.date >= from && b.date <= to),
    label: `${MONTH_NAMES_FULL_ID[m - 1]} ${y}`
  };
}

function updateDeleteSummary(){
  const el = document.getElementById('del-summary');
  const btn = document.getElementById('del-confirm-btn');
  if(!el) return;
  const t = getDeleteTarget();
  if(!t.label){
    el.textContent = 'Pilih bulan terlebih dahulu.';
    btn.disabled = true;
  }else if(t.list.length === 0){
    el.textContent = `Tidak ada data pada ${t.label}.`;
    btn.disabled = true;
  }else{
    el.textContent = `${t.list.length} data pada ${t.label} akan dihapus.`;
    btn.disabled = false;
  }
}

async function confirmDeleteData(){
  const t = getDeleteTarget();
  if(!t.label || t.list.length === 0) return;

  const ok = await appConfirm(
    `Yakin ingin menghapus ${t.list.length} data peminjaman pada ${t.label}?\n\nData yang sudah dihapus tidak bisa dikembalikan.`,
    { type: 'warning', title: 'Konfirmasi Hapus Data', okText: 'Ya, Hapus', cancelText: 'Batal', danger: true }
  );
  if(!ok) return;

  const btn = document.getElementById('del-confirm-btn');
  btn.disabled = true;
  btn.textContent = 'Menghapus...';
  const ids = t.list.map(b => b.id);
  try{
    const CHUNK = 400; // batas aman batch Firestore (maks. 500)
    for(let i = 0; i < ids.length; i += CHUNK){
      const batch = db.batch();
      ids.slice(i, i + CHUNK).forEach(id => batch.delete(bookingsCol.doc(id)));
      await batch.commit();
    }
    if(editingId && ids.includes(editingId)) resetForm();
    closeDeleteModal();
    appAlert(`Berhasil menghapus ${ids.length} data pada ${t.label}.`);
  }catch(err){
    console.error(err);
    appAlert('Gagal menghapus data: ' + err.message);
  }finally{
    btn.textContent = 'Hapus';
    updateDeleteSummary();
  }
}

let pendingExportType = null; // 'excel' atau 'gsheets', dipakai modal pilihan export

function openExportModal(type){
  pendingExportType = type;
  const searchDate = document.getElementById('search-date').value;
  const scopeDateRadio = document.getElementById('scope-date');
  const scopeDateLabel = document.getElementById('scope-date-label');

  if(searchDate){
    scopeDateRadio.disabled = false;
    scopeDateLabel.textContent = `(${fmtDateID(searchDate)})`;
    scopeDateRadio.checked = true;
  }else{
    scopeDateRadio.disabled = true;
    scopeDateLabel.textContent = '(belum ada tanggal dipilih di pencarian)';
    document.getElementById('scope-all').checked = true;
  }

  // Rentang = 1 bulan penuh; bulan awal otomatis mengikuti tanggal pencarian (kalau ada), kalau tidak bulan ini.
  document.getElementById('export-range-month').value = searchDate ? searchDate.slice(0, 7) : currentMonthKey();
  toggleRangeInputs();

  document.getElementById('export-modal-overlay').style.display = 'flex';
}

function closeExportModal(){
  document.getElementById('export-modal-overlay').style.display = 'none';
}

function toggleRangeInputs(){
  const isRange = document.getElementById('scope-range').checked;
  document.getElementById('range-inputs').style.display = isRange ? '' : 'none';
  if(isRange) updateExportRangeHint();
}

// Dari bulan (YYYY-MM) jadi tanggal awal & akhir bulan tersebut.
function monthToRange(ym){
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return { from: ym + '-01', to: ym + '-' + String(last).padStart(2, '0') };
}
function updateExportRangeHint(){
  const ym = document.getElementById('export-range-month').value;
  const hint = document.getElementById('export-range-hint');
  if(!hint) return;
  if(!ym){ hint.textContent = ''; return; }
  const r = monthToRange(ym);
  hint.textContent = fmtShortDateID(r.from) + ' s/d ' + fmtShortDateID(r.to);
}

function confirmExport(){
  const scope = document.querySelector('input[name="export-scope"]:checked').value;
  let subset;

  if(scope === 'date'){
    const d = document.getElementById('search-date').value;
    subset = bookings.filter(b => b.date === d);
  }else if(scope === 'range'){
    const ym = document.getElementById('export-range-month').value;
    if(!ym){
      appAlert('Pilih bulan dulu sebelum export.');
      return;
    }
    const { from, to } = monthToRange(ym); // otomatis tanggal 1 sampai akhir bulan
    subset = bookings.filter(b => b.date >= from && b.date <= to);
  }else{
    subset = bookings;
  }

  if(subset.length === 0){
    appAlert('Tidak ada data pada tanggal/rentang yang dipilih.');
    return;
  }

  closeExportModal();

  if(pendingExportType === 'excel'){
    exportToExcel(subset);
  }else if(pendingExportType === 'gsheets'){
    handleOpenGoogleSheets(subset);
  }
}

async function exportToExcel(subset){
  const source = subset || bookings;
  if(source.length === 0){
    appAlert('Belum ada data untuk di-export.');
    return;
  }
  const data = buildAgendaData(mergedRowsForExport(source), { premerged: true });
  const today = localDateKey();
  await writeAgendaWorkbook(data, `agenda-sound-system-${today}.xlsx`, 'Agenda Sound System');
}

// Dipanggil dari tombol "Export Laporan Bulanan" di Dashboard.
// Fungsi exportMonthReport(ym) sendiri sudah ada sebelumnya (dipakai juga
// dari halaman Rekap Peminjaman per baris bulan) -- di sini cuma ambil
// bulan yang dipilih user dari dropdown lalu panggil fungsi yang sama.
function handleExportBulananDashboard(format){
  const ym = document.getElementById('export-bulanan-month').value;
  if(!ym){
    appAlert('Pilih bulan dulu sebelum export.');
    return;
  }
  if(format === 'word') exportMonthReportWord(ym);
  else exportMonthReport(ym);
}

async function exportMonthReport(ym){
  const monthBookings = bookings.filter(b => b.date.slice(0,7) === ym);
  if(monthBookings.length === 0){
    appAlert('Tidak ada data di bulan ini untuk di-export.');
    return;
  }
  const [y, m] = ym.split('-');
  const monthLabel = `${MONTH_NAMES_FULL_ID[parseInt(m,10)-1]} ${y}`;

  const data = buildAgendaData(mergedRowsForExport(monthBookings), {
    premerged: true,
    forcedYM: ym,
    title: 'LAPORAN BULANAN SOUND SYSTEM',
    showStats: true
  });
  const filename = `laporan-bulanan-sound-system-${ym}.xlsx`;
  await writeAgendaWorkbook(data, filename, monthLabel);
}

/* ============================================================
   GOOGLE SHEETS: buat spreadsheet baru di akun Google user
   dan isi + format persis seperti hasil Export ke Excel.
   ============================================================ */
function rgbToGoogleColor(hex){
  const r = parseInt(hex.substring(0,2), 16) / 255;
  const g = parseInt(hex.substring(2,4), 16) / 255;
  const b = parseInt(hex.substring(4,6), 16) / 255;
  return { red: r, green: g, blue: b };
}

// Tombol toolbar punya ikon + <span class="rb-label">; ubah hanya teksnya
// supaya ikon tidak ikut terhapus.
function getRbLabel(btn){
  const l = btn.querySelector('.rb-label');
  return (l || btn).textContent;
}
function setRbLabel(btn, text){
  const l = btn.querySelector('.rb-label');
  (l || btn).textContent = text;
}

function handleOpenGoogleSheets(subset){
  const source = subset || bookings;
  if(source.length === 0){
    appAlert('Belum ada data untuk dikirim ke Google Sheets.');
    return;
  }
  const btn = document.getElementById('btn-export-menu');
  const originalLabel = getRbLabel(btn);
  btn.disabled = true;
  setRbLabel(btn, 'Menghubungkan ke Google...');

  requestGoogleAccess()
    .then(() => {
      setRbLabel(btn, originalLabel);
      btn.disabled = false;
      createAndFillGoogleSheet(source).catch(err => {
        console.error(err);
        appAlert('Gagal membuat Google Sheets: ' + (err.result?.error?.message || err.message || err));
      });
    })
    .catch(err => {
      btn.disabled = false;
      setRbLabel(btn, originalLabel);
      appAlert(err.message || 'Gagal login ke Google.');
    });
}

/* ============================================================
   FORMAT GOOGLE SHEETS = SAMA PERSIS DENGAN AGENDA SOUND SYSTEM
   - 1 tab per bulan (SEPTEMBER, OKTOBER, NOPEMBER, ...)
   - Judul Arial 18 tebal, sub judul "BULAN ... " tebal, header emas,
     pita tanggal salmon "Selasa ,1 Sept 2026", isi rata atas.
   - Dropdown STATUS berbentuk chip berwarna. Gaya chip & warnanya TIDAK
     bisa dibuat lewat Sheets API, jadi aturan dropdown disalin dari sel
     Status di spreadsheet template di bawah (copyPaste PASTE_DATA_VALIDATION).
     Kalau template tidak bisa dibaca (link dicabut, tidak ada akses), export
     tetap jalan dengan dropdown biasa + warna sel seperti sebelumnya.
   ============================================================ */
const GSHEETS_TEMPLATE = {
  spreadsheetId: '1j23WL9Vta9ddSuZYf_FH2McJSS27Chaqr8AjfMgW-Oo',
  sheetTitle: 'SEPTEMBER',
  statusCell: 'C6'   // sel STATUS yang dropdown chip-nya sudah diwarnai
};
const GS_MONTH_TAB   = ['JANUARI','FEBRUARI','MARET','APRIL','MEI','JUNI','JULI','AGUSTUS','SEPTEMBER','OKTOBER','NOPEMBER','DESEMBER'];

function localDateKey(d){
  d = d || new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// Kelompokkan indeks baris berurutan jadi rentang [awal, akhir) supaya request lebih sedikit.
function rowRuns(indices){
  const runs = [];
  indices.forEach(r => {
    const last = runs[runs.length - 1];
    if(last && last[1] === r) last[1] = r + 1; else runs.push([r, r + 1]);
  });
  return runs;
}

// Ambil sheetId template yang sudah disalin ke spreadsheet tujuan, atau null.
async function copyStatusTemplateSheet(destSpreadsheetId){
  try{
    const t = GSHEETS_TEMPLATE;
    const resp = await gapi.client.sheets.spreadsheets.get({
      spreadsheetId: t.spreadsheetId,
      ranges: [`'${t.sheetTitle}'!${t.statusCell}`],
      fields: 'sheets(properties(sheetId,title),data(rowData(values(dataValidation))))'
    });
    const src = (resp.result.sheets || [])[0];
    const dv = src && src.data && src.data[0] && src.data[0].rowData && src.data[0].rowData[0]
      && src.data[0].rowData[0].values && src.data[0].rowData[0].values[0] && src.data[0].rowData[0].values[0].dataValidation;
    if(!src || !dv) throw new Error('Sel ' + t.statusCell + ' di template tidak punya dropdown.');
    const cp = await gapi.client.sheets.spreadsheets.sheets.copyTo({
      spreadsheetId: t.spreadsheetId,
      sheetId: src.properties.sheetId,
      resource: { destinationSpreadsheetId: destSpreadsheetId }
    });
    return cp.result.sheetId;
  }catch(err){
    console.warn('Template dropdown Status tidak bisa disalin, pakai dropdown biasa:', err);
    return null;
  }
}

// Semua request format untuk 1 tab bulan.
function gsTabFormatRequests(sheetId, data, tplSheetId){
  const R = [];
  const COLS = data.COLS;
  const rng = (r1, r2, c1, c2) => ({ sheetId, startRowIndex: r1, endRowIndex: r2, startColumnIndex: c1, endColumnIndex: c2 });
  const fmt = (range, f, fields) => R.push({ repeatCell: { range, cell: { userEnteredFormat: f }, fields: 'userEnteredFormat(' + fields + ')' } });
  const font = (size, bold) => ({ fontFamily: 'Arial', fontSize: size, bold: !!bold });
  const black = { style: 'SOLID', color: { red: 0, green: 0, blue: 0 } };
  const box = { top: black, bottom: black, left: black, right: black };
  const gold = rgbToGoogleColor('FBBC04');
  const salmon = rgbToGoogleColor('DD7E6B');

  // Lebar kolom + kolom K (ID untuk Sync Status) disembunyikan
  EXPORT_COL_PX.forEach((w, c) => R.push({ updateDimensionProperties: {
    range: { sheetId, dimension: 'COLUMNS', startIndex: c, endIndex: c + 1 }, properties: { pixelSize: w }, fields: 'pixelSize' } }));
  R.push({ updateDimensionProperties: {
    range: { sheetId, dimension: 'COLUMNS', startIndex: COLS, endIndex: COLS + 1 }, properties: { hiddenByUser: true }, fields: 'hiddenByUser' } });

  const headerRow = data.rowTypes.indexOf('header');
  if(headerRow !== -1){
    R.push({ updateSheetProperties: {
      properties: { sheetId, gridProperties: { frozenRowCount: headerRow + 1 } }, fields: 'gridProperties.frozenRowCount' } });
  }

  data.merges.forEach(m => R.push({ mergeCells: { range: rng(m.s.r, m.e.r + 1, m.s.c, m.e.c + 1), mergeType: 'MERGE_ALL' } }));

  const dataRows = [];
  data.rowTypes.forEach((type, r) => {
    if(type === 'title'){
      fmt(rng(r, r + 1, 0, COLS), { textFormat: font(18, true), horizontalAlignment: 'CENTER', verticalAlignment: 'MIDDLE' },
        'textFormat,horizontalAlignment,verticalAlignment');
    }else if(type === 'subtitle'){
      fmt(rng(r, r + 1, 0, COLS), { textFormat: font(12, true), horizontalAlignment: 'CENTER', verticalAlignment: 'MIDDLE' },
        'textFormat,horizontalAlignment,verticalAlignment');
    }else if(type === 'header'){
      fmt(rng(r, r + 1, 0, COLS), { textFormat: font(11), backgroundColor: gold, horizontalAlignment: 'CENTER',
        verticalAlignment: 'MIDDLE', wrapStrategy: 'WRAP', borders: box },
        'textFormat,backgroundColor,horizontalAlignment,verticalAlignment,wrapStrategy,borders');
    }else if(type === 'dayband'){
      fmt(rng(r, r + 1, 0, COLS), { textFormat: font(11), backgroundColor: salmon, horizontalAlignment: 'LEFT',
        verticalAlignment: 'MIDDLE', borders: box },
        'textFormat,backgroundColor,horizontalAlignment,verticalAlignment,borders');
    }else if(type === 'data'){
      dataRows.push(r);
    }
  });

  // Baris data: rata atas; NO, STATUS, TGL & kontak di tengah; teks lain rata kiri.
  // NO SURAT dipotong (tidak dibungkus), sama seperti sheet asli.
  const COL_WRAP  = ['CLIP','CLIP','CLIP','WRAP','CLIP','WRAP','CLIP','WRAP','WRAP','WRAP','WRAP','CLIP'];
  const dataRuns = rowRuns(dataRows);
  dataRuns.forEach(([a, b]) => {
    for(let c = 0; c < COLS; c++){
      const COL_ALIGN = EXPORT_COL_ALIGN.map(x => x.toUpperCase());
      const size = (c === 3 || c === 5) ? 10 : 11; // tanggal pasang/bongkar sedikit lebih kecil, seperti agenda asli
      fmt(rng(a, b, c, c + 1), { textFormat: font(size), horizontalAlignment: COL_ALIGN[c], verticalAlignment: 'TOP',
        wrapStrategy: COL_WRAP[c], borders: box },
        'textFormat,horizontalAlignment,verticalAlignment,wrapStrategy,borders');
    }
  });

  // Dropdown STATUS (kolom C)
  if(dataRuns.length){
    if(tplSheetId != null){
      // Chip berwarna disalin dari template
      const cellMatch = GSHEETS_TEMPLATE.statusCell.match(/^([A-Z])(\d+)$/);
      const tplCol = cellMatch[1].charCodeAt(0) - 65;   // 'C' -> 2
      const tplRow = parseInt(cellMatch[2], 10) - 1;    // '6' -> 5
      dataRuns.forEach(([a, b]) => R.push({ copyPaste: {
        source: { sheetId: tplSheetId, startRowIndex: tplRow, endRowIndex: tplRow + 1, startColumnIndex: tplCol, endColumnIndex: tplCol + 1 },
        destination: rng(a, b, 2, 3),
        pasteType: 'PASTE_DATA_VALIDATION'
      } }));
    }else{
      // Cadangan: dropdown biasa + warna sel mengikuti isi
      dataRuns.forEach(([a, b]) => R.push({ setDataValidation: { range: rng(a, b, 2, 3), rule: {
        condition: { type: 'ONE_OF_LIST', values: ['Selesai', 'Proses', 'Batal'].map(v => ({ userEnteredValue: v })) },
        showCustomUi: true, strict: true } } }));
      [['Selesai', '3A6B4A'], ['Proses', 'C8862B'], ['Batal', 'A5342A']].forEach(([v, hex], i) => R.push({ addConditionalFormatRule: {
        rule: { ranges: dataRuns.map(([a, b]) => rng(a, b, 2, 3)), booleanRule: {
          condition: { type: 'TEXT_EQ', values: [{ userEnteredValue: v }] },
          format: { backgroundColor: rgbToGoogleColor(hex), textFormat: { foregroundColor: { red: 1, green: 1, blue: 1 } } } } },
        index: i } }));
    }
  }

  // Tinggi baris: judul & header tetap, sisanya menyesuaikan isi (teks yang dibungkus)
  const setH = (r, px) => R.push({ updateDimensionProperties: {
    range: { sheetId, dimension: 'ROWS', startIndex: r, endIndex: r + 1 }, properties: { pixelSize: px }, fields: 'pixelSize' } });
  data.rowTypes.forEach((type, r) => {
    if(type === 'title') setH(r, 30);
    else if(type === 'header') setH(r, 60);
  });
  if(headerRow !== -1 && data.aoa.length > headerRow + 1){
    R.push({ autoResizeDimensions: { dimensions: { sheetId, dimension: 'ROWS', startIndex: headerRow + 1, endIndex: data.aoa.length } } });
  }
  return R;
}

async function createAndFillGoogleSheet(subset){
  const btn = document.getElementById('btn-export-menu');
  const originalLabel = getRbLabel(btn);
  btn.disabled = true;
  setRbLabel(btn, 'Membuat Google Sheets...');

  try{
    const source = subset || bookings;

    // Gabung dulu (pemasangan/acara/pembongkaran = 1 data), baru dipecah per bulan
    const merged = mergedRowsForExport(source);
    const byMonth = {};
    merged.forEach(b => {
      const ym = (b.date || '').slice(0, 7);
      if(ym) (byMonth[ym] = byMonth[ym] || []).push(b);
    });
    const months = Object.keys(byMonth).sort();
    const multiYear = new Set(months.map(ym => ym.slice(0, 4))).size > 1;
    const tabs = months.map(ym => {
      const [y, m] = ym.split('-');
      return {
        title: GS_MONTH_TAB[parseInt(m, 10) - 1] + (multiYear ? ' ' + y : ''),
        data: buildAgendaData(byMonth[ym], { forcedYM: ym, premerged: true })
      };
    });

    // 1. Spreadsheet baru, 1 tab per bulan
    const createResp = await gapi.client.sheets.spreadsheets.create({
      properties: { title: `Agenda Sound System - ${localDateKey()}` },
      sheets: tabs.map((t, i) => ({ properties: { title: t.title, index: i,
        gridProperties: { rowCount: Math.max(100, t.data.aoa.length + 20), columnCount: t.data.COLS + 1 } } }))
    });
    const spreadsheetId = createResp.result.spreadsheetId;
    const sheetIdByTitle = {};
    createResp.result.sheets.forEach(s => { sheetIdByTitle[s.properties.title] = s.properties.sheetId; });

    // 2. Isi nilai (kolom A-L + kolom M berisi ID booking untuk Sync Status)
    await gapi.client.sheets.spreadsheets.values.batchUpdate({
      spreadsheetId,
      resource: {
        valueInputOption: 'RAW',
        data: tabs.map(t => ({
          range: `'${t.title.replace(/'/g, "''")}'!A1`,
          values: t.data.aoa.map((row, i) => [...row, (t.data.rowIds && t.data.rowIds[i]) || ''])
        }))
      }
    });

    // 3. Salin template (untuk chip Status), format semua tab, lalu hapus tab template
    // Dengan izin drive.file, spreadsheet template (bukan buatan aplikasi) tidak
    // boleh dibaca, jadi langsung pakai dropdown biasa + warna sel mengikuti status.
    const tplSheetId = GOOGLE_SCOPES.includes('/auth/spreadsheets') ? await copyStatusTemplateSheet(spreadsheetId) : null;
    const requests = [];
    tabs.forEach(t => requests.push(...gsTabFormatRequests(sheetIdByTitle[t.title], t.data, tplSheetId)));
    if(tplSheetId != null) requests.push({ deleteSheet: { sheetId: tplSheetId } });

    await gapi.client.sheets.spreadsheets.batchUpdate({ spreadsheetId, resource: { requests } });

    // 4. Buka spreadsheet hasil export di tab baru
    window.open(createResp.result.spreadsheetUrl, '_blank');
  }finally{
    btn.disabled = false;
    setRbLabel(btn, originalLabel);
  }
}

let expandedMonths = new Set(); // bulan yang sedang dibuka (format YYYY-MM)

function goToMonthInRekap(ym){
  switchView('rekap');
  expandedMonths.add(ym);
  renderTable();

  // Kasih jeda dikit biar DOM sempat ke-render dulu sebelum scroll
  setTimeout(() => {
    const target = document.getElementById('month-row-' + ym);
    if(target){
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, 50);
}

function toggleFullDaysPanel(){
  const panel = document.getElementById('full-days-panel');
  if(!panel) return;
  panel.classList.toggle('open');
}

function closeFullDaysPanel(){
  const panel = document.getElementById('full-days-panel');
  if(!panel) return;
  panel.classList.remove('open');
}

function goToDateInRekap(dateStr){
  switchView('rekap');
  const searchInput = document.getElementById('search-date');
  if(searchInput) searchInput.value = dateStr;
  expandedMonths.add(dateStr.slice(0,7));
  renderTable();
}

function handleSearchDateChange(){
  const searchDate = document.getElementById('search-date').value;
  if(searchDate){
    expandedMonths.add(searchDate.slice(0,7));
  }
  renderTable();
}

let searchTextDebounce = null;
function handleSearchTextChange(){
  clearTimeout(searchTextDebounce);
  searchTextDebounce = setTimeout(() => {
    const q = document.getElementById('search-text').value.trim().toLowerCase();
    if(q){
      // Buka otomatis semua bulan yang hasilnya cocok, biar langsung kelihatan
      bookings.forEach(b => {
        if(matchesSearch(b, q)) expandedMonths.add(b.date.slice(0,7));
      });
    }
    renderTable();
  }, 300);
}

// Filter status di Rekap: 'all' = semua, '' = Belum diproses, atau nama status
let statusFilter = 'all';

function setStatusFilter(st){
  statusFilter = st;
  document.querySelectorAll('#status-chips .st-chip').forEach(c => {
    const on = c.dataset.st === st;
    c.classList.toggle('active', on);
    c.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  // Buka otomatis bulan yang punya kegiatan dengan status ini
  if(st !== 'all') bookings.forEach(b => { if(statusOf(b) === st) expandedMonths.add(b.date.slice(0, 7)); });
  renderTable();
}

// Kosongkan semua filter Rekap (tanggal, kata kunci, status)
function resetRekapFilters(){
  document.getElementById('search-date').value = '';
  document.getElementById('search-text').value = '';
  setStatusFilter('all');
}

function toggleMonth(ym){
  if(expandedMonths.has(ym)){
    expandedMonths.delete(ym);
  }else{
    expandedMonths.add(ym);
  }
  renderTable();
}

// Pencarian Rekap: nama kegiatan, tempat, No. Surat Masuk, atau No. Surat Balasan
function matchesSearch(b, q){
  return [b.acara, b.tempat, b.suratmasuk, b.surat].some(v => String(v || '').toLowerCase().includes(q));
}

function renderTable(){
  const wrap = document.getElementById('table-wrap');
  const searchDate = document.getElementById('search-date').value;
  const searchText = document.getElementById('search-text').value.trim().toLowerCase();

  let filtered = bookings;
  if(searchDate){
    filtered = filtered.filter(b => b.date === searchDate);
  }
  if(searchText){
    filtered = filtered.filter(b => matchesSearch(b, searchText));
  }
  if(statusFilter !== 'all'){
    filtered = filtered.filter(b => statusOf(b) === statusFilter);
  }
  const resetBtn = document.getElementById('reset-filter');
  if(resetBtn) resetBtn.hidden = !(searchDate || searchText || statusFilter !== 'all');

  if(bookings.length === 0){
    wrap.innerHTML = '<p class="empty-note">Belum ada data peminjaman.</p>';
    renderMonthNav([]);
    return;
  }
  if(filtered.length === 0){
    let pesan = 'Tidak ada peminjaman';
    if(statusFilter !== 'all') pesan += ` berstatus "${statusLabel(statusFilter)}"`;
    if(searchDate) pesan += ` di tanggal ${fmtDateID(searchDate)}`;
    if(searchText) pesan += `${searchDate ? ' dan' : ' dengan'} kata kunci "${escapeHtml(document.getElementById('search-text').value.trim())}"`;
    wrap.innerHTML = `<p class="empty-note">${pesan}.</p>`;
    renderMonthNav([]);
    return;
  }

  // Kelompokkan: bulan -> tanggal -> item
  const byMonth = {};
  filtered.forEach(b => {
    const ym = b.date.slice(0,7);
    if(!byMonth[ym]) byMonth[ym] = {};
    if(!byMonth[ym][b.date]) byMonth[ym][b.date] = [];
    byMonth[ym][b.date].push(b);
  });
  const months = Object.keys(byMonth).sort().reverse(); // bulan terbaru di atas

  let html = '<div class="rekap-scroll"><table><thead><tr><th>Waktu</th><th>Status</th><th>Kegiatan</th><th>Yang Menghadiri</th><th>Tempat</th><th>No. Surat Masuk</th><th>No. Surat Balasan</th><th class="aksi-col">Aksi</th></tr></thead><tbody>';

  months.forEach(ym => {
    const [y, m] = ym.split('-');
    const monthLabel = `${MONTH_NAMES_FULL_ID[parseInt(m,10)-1]} ${y}`;
    const datesInMonth = Object.keys(byMonth[ym]).sort();
    const totalInMonth = datesInMonth.reduce((sum, d) => sum + byMonth[ym][d].length, 0);
    const isOpen = expandedMonths.has(ym);

    html += `<tr class="month-row ${isOpen ? 'month-row-open' : ''}" id="month-row-${ym}" onclick="toggleMonth('${ym}')">
      <td colspan="8">
        <span class="month-toggle-icon">${isOpen ? '\u25BC' : '\u25B6'}</span>
        <span class="month-label">${monthLabel}</span>
        <span class="month-count">${totalInMonth} kegiatan</span>
      </td>
    </tr>`;

    if(isOpen){
      datesInMonth.forEach(date => {
        const items = byMonth[ym][date];
        // Kuota harian dihitung dari semua data hari itu, bukan hanya yang lolos filter
        const nAcara = bookings.filter(x => x.date === date && isAcaraEntry(x)).length;
        const full = nAcara >= LIMIT_PER_DAY;
        html += `<tr class="date-row"><td colspan="8" style="background:var(--surface-alt);padding:8px 10px;">
          <span class="datebadge">${fmtDateID(date)}</span>
          <span class="${full ? 'count-full' : 'count-ok'}">${nAcara}/${LIMIT_PER_DAY} ${full ? '(PENUH)' : ''}</span>
        </td></tr>`;
        items.forEach(b => {
          const status = statusOf(b);
          html += `<tr>
            <td>${b.time || '-'}</td>
            <td>
              <select class="status-select status-${status || 'none'}" onchange="event.stopPropagation(); updateBookingStatus('${b.id}', this.value)" onclick="event.stopPropagation()">
                <option value="" ${status === '' ? 'selected' : ''}>Belum diproses</option>
                <option value="Proses" ${status === 'Proses' ? 'selected' : ''}>Proses</option>
                <option value="Selesai" ${status === 'Selesai' ? 'selected' : ''}>Selesai</option>
                <option value="Batal" ${status === 'Batal' ? 'selected' : ''}>Batal</option>
              </select>
            </td>
            <td class="kg-col">${escapeHtml(b.acara)}${jenisBadge(b)}</td>
            <td>${escapeHtml(b.pemohon) || '-'}</td>
            <td>${escapeHtml(b.tempat) || '-'}</td>
            <td>${escapeHtml(b.suratmasuk) || '-'}</td>
            <td>${escapeHtml(b.surat) || '-'}</td>
            <td class="aksi-col">
              <div class="aksi-btns">
                <button type="button" class="aksi-ic aksi-edit" title="Ubah" aria-label="Ubah" onclick="event.stopPropagation(); startEditBooking('${b.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg></button>
                <button type="button" class="aksi-ic aksi-del" title="Hapus" aria-label="Hapus" onclick="event.stopPropagation(); deleteBooking('${b.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4.5A1.5 1.5 0 0110.5 3h3A1.5 1.5 0 0115 4.5V7M6 7l1 12.5A1.5 1.5 0 008.5 21h7a1.5 1.5 0 001.5-1.5L18 7"/></svg></button>
              </div>
            </td>
          </tr>`;
        });
      });
    }
  });

  html += '</tbody></table></div>';
  // Simpan posisi gulir supaya tabel tidak loncat ke atas tiap kali digambar ulang
  const oldSc = wrap.querySelector('.rekap-scroll');
  const keepTop = oldSc ? oldSc.scrollTop : 0, keepLeft = oldSc ? oldSc.scrollLeft : 0;
  wrap.innerHTML = html;
  setupAutoHideScrollbar();
  renderMonthNav(months);
  fitRekapScroll();
  const newSc = wrap.querySelector('.rekap-scroll');
  if(newSc){
    newSc.scrollTop = keepTop; newSc.scrollLeft = keepLeft;
    // Baris bulan menempel tepat di bawah judul kolom saat digulir
    const th = newSc.querySelector('thead');
    if(th) newSc.style.setProperty('--thead-h', th.offsetHeight + 'px');
  }
  updateMonthNavActive();
}

/* ============================================================
   NAVIGASI BULAN DI REKAP
   Deretan "pil" bulan di bawah tabel. Klik = bulan itu dibuka lalu
   tabel discroll ke sana. Bulan yang sedang terlihat ditandai.
   ============================================================ */
const MONTH_SHORT_ID = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

/* Navigator bulan di toolbar Rekap:  ‹  Oktober 2026  ›
   Panah = pindah satu bulan (hanya bulan yang ada datanya).
   Klik nama bulan = menu kecil berisi bulan per tahun untuk lompat jauh.
   Saat tabel discroll, nama bulan ikut menunjukkan bulan yang sedang terlihat. */
let navMonths = [];         // ['YYYY-MM', ...] urut seperti tabel (terbaru dulu)
let monthNavActive = null;  // bulan yang sedang terlihat di tabel
let navLock = false;        // true selama tabel bergulir ke bulan yang dipilih
let navJumpTarget = null;   // bulan terakhir yang dipilih lewat panah / menu
let navLockTimer = null;

function renderMonthNav(months){
  const nav = document.getElementById('month-jump');
  if(!nav) return;
  navMonths = months || [];
  nav.hidden = navMonths.length < 2;
  if(nav.hidden) return;
  if(!navMonths.includes(monthNavActive)) monthNavActive = navMonths[0];

  // Menu: dikelompokkan per tahun, bulan sebagai tombol kecil
  const byYear = {};
  navMonths.forEach(ym => { (byYear[ym.slice(0, 4)] = byYear[ym.slice(0, 4)] || []).push(ym); });
  document.getElementById('menu-month').innerHTML = Object.keys(byYear).sort().reverse().map(y =>
    `<div class="mn-year">${y}</div><div class="mn-grid">` +
    byYear[y].slice().sort().map(ym =>
      `<button type="button" role="menuitem" data-ym="${ym}" onclick="closeTbMenus(); jumpToMonth('${ym}')">${MONTH_SHORT_ID[+ym.slice(5) - 1]}</button>`
    ).join('') + '</div>'
  ).join('');
  updateMonthNavLabel();

  const sc = document.querySelector('#table-wrap .rekap-scroll');
  if(sc) sc.addEventListener('scroll', updateMonthNavActive, { passive: true });
  updateMonthNavActive();
}

// Bulan yang barisnya sedang berada paling atas di tabel
function updateMonthNavActive(){
  const nav = document.getElementById('month-jump');
  const sc = document.querySelector('#table-wrap .rekap-scroll');
  if(!nav || nav.hidden || !sc) return;
  if(navLock) return;
  const thead = sc.querySelector('thead');
  const topLine = sc.getBoundingClientRect().top + (thead ? thead.offsetHeight : 0) + 8;
  let active = null;
  sc.querySelectorAll('tr.month-row').forEach(r => {
    if(r.getBoundingClientRect().top <= topLine) active = r.id.replace('month-row-', '');
  });
  if(!active) active = navMonths[0] || null;
  // Bulan-bulan terakhir tidak bisa digulir sampai ke atas tabel. Kalau tabel
  // sudah mentok bawah dan bulan yang dipilih masih terlihat, tetap pakai itu.
  const atBottom = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2;
  const pinned = navJumpTarget && document.getElementById('month-row-' + navJumpTarget);
  if(atBottom && pinned && pinned.getBoundingClientRect().top < sc.getBoundingClientRect().bottom) active = navJumpTarget;
  if(active === monthNavActive) return;
  monthNavActive = active;
  updateMonthNavLabel();
}

// Tulis nama bulan aktif, tandai di menu, pudarkan panah di ujung daftar
function updateMonthNavLabel(){
  const label = document.getElementById('mn-label');
  if(!label || !monthNavActive) return;
  const [y, m] = monthNavActive.split('-');
  label.textContent = `${MONTH_NAMES_FULL_ID[+m - 1]} ${y}`;
  const idx = navMonths.indexOf(monthNavActive);
  document.getElementById('mn-prev').disabled = idx >= navMonths.length - 1; // bulan terlama
  document.getElementById('mn-next').disabled = idx <= 0;                    // bulan terbaru
  document.querySelectorAll('#menu-month button').forEach(b => {
    const on = b.dataset.ym === monthNavActive;
    b.classList.toggle('active', on);
    if(on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
}

// Panah: dir +1 = bulan lebih lama, -1 = bulan lebih baru
function stepMonth(dir){
  const idx = navMonths.indexOf(monthNavActive);
  const next = navMonths[idx + dir];
  if(next) jumpToMonth(next);
}

/* Tinggi kotak tabel Rekap disesuaikan dengan layar: bagian bawah kotak
   (tempat scrollbar geser kanan-kiri) selalu ada di dalam layar, berapa pun
   banyaknya bulan yang dibuka. Baris tabel discroll di dalam kotak. */
function fitRekapScroll(){
  const sc = document.querySelector('#table-wrap .rekap-scroll');
  if(!sc || !sc.offsetParent) return;
  sc.style.maxHeight = '';
  const top = sc.getBoundingClientRect().top + window.scrollY;
  const bottomGap = Math.max(0, document.documentElement.scrollHeight - (top + sc.offsetHeight));
  const h = window.innerHeight - top - Math.min(bottomGap, 48);
  sc.style.maxHeight = Math.max(320, Math.floor(h)) + 'px';
}
window.addEventListener('resize', () => {
  clearTimeout(fitRekapScroll._t);
  fitRekapScroll._t = setTimeout(fitRekapScroll, 120);
});

function jumpToMonth(ym){
  if(!ym) return;
  closeTbMenus();
  expandedMonths.add(ym);
  monthNavActive = ym;
  navJumpTarget = ym;
  navLock = true; // selama tabel bergulir ke bulan ini, nama bulan jangan ikut berubah
  renderTable();
  const sc = document.querySelector('#table-wrap .rekap-scroll');
  const row = document.getElementById('month-row-' + ym);
  const unlock = () => { clearTimeout(navLockTimer); navLock = false; };
  clearTimeout(navLockTimer);
  navLockTimer = setTimeout(unlock, 1500); // cadangan bila 'scrollend' tidak muncul
  if(!sc || !row){ unlock(); return; }
  sc.addEventListener('scrollend', unlock, { once: true });
  const thead = sc.querySelector('thead');
  const top = row.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - (thead ? thead.offsetHeight : 0);
  sc.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  // Pastikan tabelnya sendiri kelihatan di layar
  const r = sc.getBoundingClientRect();
  if(r.top < 0 || r.top > window.innerHeight * 0.6) sc.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Scrollbar cuma muncul pas lagi discroll, abis itu fade lagi otomatis
function setupAutoHideScrollbar(){
  const scrollEl = document.querySelector('.rekap-scroll');
  if(!scrollEl) return;
  let hideTimer = null;
  scrollEl.addEventListener('scroll', () => {
    scrollEl.classList.add('is-scrolling');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      scrollEl.classList.remove('is-scrolling');
    }, 900);
  });
}

// Label kecil di Rekap/Kalender untuk entri pemasangan / pembongkaran
function jenisBadge(b){
  const k = jenisKind(b);
  if(k === 'pasang') return ' <span class="jenis-badge jenis-pasang">Pemasangan</span>';
  if(k === 'bongkar') return ' <span class="jenis-badge jenis-bongkar">Pembongkaran</span>';
  return '';
}

function escapeHtml(str){
  if(!str) return '';
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

function setChartMode(mode){
  chartMode = mode;
  document.getElementById('btn-harian').classList.toggle('active', mode === 'harian');
  document.getElementById('btn-bulanan').classList.toggle('active', mode === 'bulanan');
  renderChart();
}

function renderChart(){
  const wrap = document.getElementById('chart-wrap');
  if(bookings.length === 0){
    wrap.innerHTML = '<p class="empty-note">Belum ada data untuk ditampilkan.</p>';
    return;
  }
  if(chartMode === 'bulanan'){
    renderChartBulanan(wrap);
  }else{
    renderChartHarian(wrap);
  }
}

function shiftChartMonth(delta){
  const [y, m] = (chartMonth || currentMonthKey()).split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  chartMonth = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  renderChart();
}
function resetChartMonth(){
  chartMonth = null;
  renderChart();
}

// Grafik Per Tanggal: satu bulan penuh (semua tanggal tampil), pindah bulan dengan tombol panah.
function renderChartHarian(wrap){
  const ym = chartMonth || currentMonthKey();
  const [y, m] = ym.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const counts = {};
  bookings.forEach(b => { if((b.date || '').slice(0, 7) === ym && isAcaraEntry(b)) counts[b.date] = (counts[b.date] || 0) + 1; });

  const maxVal = Math.max(LIMIT_PER_DAY, ...Object.values(counts));
  const maxBarHeight = 150;
  const limitPx = Math.round((LIMIT_PER_DAY / maxVal) * maxBarHeight);
  const total = Object.values(counts).reduce((a, c) => a + c, 0);
  const isNow = ym === currentMonthKey();

  let html = `<div class="chart-nav">
    <button type="button" class="clear-btn chart-nav-btn" onclick="shiftChartMonth(-1)" aria-label="Bulan sebelumnya">&lsaquo;</button>
    <div class="chart-nav-title">${MONTH_NAMES_FULL_ID[m - 1]} ${y}<span>${total} kegiatan</span></div>
    <button type="button" class="clear-btn chart-nav-btn" onclick="shiftChartMonth(1)" aria-label="Bulan berikutnya">&rsaquo;</button>
    ${isNow ? '' : '<button type="button" class="clear-btn" onclick="resetChartMonth()">Bulan ini</button>'}
  </div>
  <div class="mchart-scroll"><div class="mchart">`;

  for(let day = 1; day <= daysInMonth; day++){
    const date = ym + '-' + String(day).padStart(2, '0');
    const count = counts[date] || 0;
    const full = count >= LIMIT_PER_DAY;
    const h = count ? Math.max(8, Math.round((count / maxVal) * maxBarHeight)) : 3;
    const tip = new Date(date + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }) + ': ' + count + ' kegiatan';
    html += `<div class="mcol ${count ? 'mcol-click' : ''}" title="${tip}" ${count ? `onclick="goToDateInRekap('${date}')"` : ''}>
      <div class="mval">${count || ''}</div>
      <div class="marea"><div class="mlimit" style="bottom:${limitPx}px"></div><div class="mbar ${full ? 'full' : ''} ${count ? '' : 'empty'}" style="height:${h}px"></div></div>
      <div class="mlabel">${day}</div>
    </div>`;
  }
  html += '</div></div>';
  html += `<div class="legend">
    <span><span class="swatch" style="background:var(--navy)"></span> Tersedia</span>
    <span><span class="swatch" style="background:var(--full)"></span> Sudah penuh (${LIMIT_PER_DAY}/hari)</span>
    <span><span class="swatch swatch-dash"></span> Batas per hari</span>
    <span class="legend-hint">Klik batang untuk membuka di Rekap</span>
  </div>`;
  wrap.innerHTML = html;
}
const MONTH_NAMES_ID = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

function renderChartBulanan(wrap){
  const byMonth = {};
  bookings.forEach(b => {
    if(!isAcaraEntry(b)) return; // pemasangan/pembongkaran bukan kegiatan tersendiri
    const ym = b.date.slice(0,7);
    byMonth[ym] = (byMonth[ym] || 0) + 1;
  });
  const months = Object.keys(byMonth).sort();
  const maxVal = Math.max(...Object.values(byMonth));
  const maxBarHeight = 150;

  let html = '<div class="chart">';
  months.forEach(ym => {
    const [y, m] = ym.split('-');
    const count = byMonth[ym];
    const h = Math.max(6, Math.round((count / maxVal) * maxBarHeight));
    const label = `${MONTH_NAMES_ID[parseInt(m,10)-1]}<br>${y}`;
    html += `<div class="chart-col">
      <div class="chart-value">${count}</div>
      <div class="chart-bar" style="height:${h}px"></div>
      <div class="chart-label">${label}</div>
    </div>`;
  });
  html += '</div>';

  const byMonthNumAllYears = {};
  Object.keys(byMonth).forEach(ym => {
    const m = ym.split('-')[1];
    if(!byMonthNumAllYears[m]) byMonthNumAllYears[m] = [];
    byMonthNumAllYears[m].push({year: ym.split('-')[0], count: byMonth[ym]});
  });
  const compareLines = Object.keys(byMonthNumAllYears)
    .filter(m => byMonthNumAllYears[m].length > 1)
    .sort()
    .map(m => {
      const entries = byMonthNumAllYears[m].sort((a,b)=>a.year-b.year)
        .map(e => `${e.year}: ${e.count}`).join(' &middot; ');
      return `<div>${MONTH_NAMES_ID[parseInt(m,10)-1]} &mdash; ${entries}</div>`;
    });
  if(compareLines.length){
    html += `<div class="legend" style="flex-direction:column;gap:4px;margin-top:18px;">${compareLines.join('')}</div>`;
  }

  wrap.innerHTML = html;
}

function setupUpcomingScrollbar(){
  const scrollEl = document.getElementById('dash-upcoming-wrap');
  if(!scrollEl) return;
  let hideTimer = null;
  scrollEl.addEventListener('scroll', () => {
    scrollEl.classList.add('is-scrolling');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      scrollEl.classList.remove('is-scrolling');
    }, 900);
  });
}

document.getElementById('f-date').addEventListener('change', checkDateStatus);
document.getElementById('f-time').addEventListener('change', checkDateStatus);

/* ============================================================
   HALAMAN DETAIL (dibuka dari kartu Laporan Pelayanan)
   Tiap kartu punya "halaman" sendiri dengan alamat #detail-<jenis>,
   jadi bisa di-refresh dan tombol Back browser tetap jalan.
   ============================================================ */
const DETAIL_KINDS = {
  permohonan: 'Jumlah Permohonan Pelayanan',
  disetujui: 'Jumlah Disetujui',
  selesai: 'Jumlah Selesai Dilayani',
  proses: 'Jumlah Masih Proses',
  ditolak: 'Jumlah Ditolak',
  penuh: 'Hari Sudah Penuh'
};
let currentDetail = null;

function clearDetailHash(){
  if(/^#detail-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
}
function openDetail(kind){
  if(location.hash !== '#detail-' + kind){ location.hash = 'detail-' + kind; return; } // hashchange yang lanjut
  showDetail(kind);
}
function showDetail(kind){
  currentDetail = kind;
  switchView('detail');
  const dash = document.querySelector('.nav-item[data-view="dashboard"]');
  if(dash) dash.classList.add('active');
}
function closeDetail(){
  currentDetail = null;
  clearDetailHash();
  switchView('dashboard');
}
window.addEventListener('hashchange', () => {
  const m = location.hash.match(/^#detail-(\w+)$/);
  if(m && DETAIL_KINDS[m[1]]) showDetail(m[1]);
  else if(currentDetail){ currentDetail = null; switchView('dashboard'); }
});

// Halaman detail hanya menampilkan data bulan berjalan (berdasarkan tanggal kegiatan).
function currentMonthKey(){
  const n = new Date();
  return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0');
}
function currentMonthLabel(){
  const n = new Date();
  return MONTH_NAMES_FULL_ID[n.getMonth()] + ' ' + n.getFullYear();
}

// Tanggal (bulan berjalan) yang jumlah kegiatannya sudah mencapai batas per hari.
function getFullDays(){
  const ym = currentMonthKey();
  const map = {};
  bookings.forEach(b => { if((b.date || '').slice(0, 7) === ym){ (map[b.date] = map[b.date] || []).push(b); } });
  const nAcara = d => map[d].filter(isAcaraEntry).length;
  return Object.keys(map).filter(d => nAcara(d) >= LIMIT_PER_DAY).sort()
    .map(d => ({ date: d, count: nAcara(d), items: map[d].filter(isAcaraEntry) }));
}

function getDetailRows(kind){
  if(kind === 'penuh') return getFullDays();
  const ym = currentMonthKey();
  const inMonth = r => (r.date || '').slice(0, 7) === ym;
  const byDate = (a, b) => (b.date || '').localeCompare(a.date || '') || (a.time || '').localeCompare(b.time || '');
  if(kind === 'ditolak') return ditolakList.filter(inMonth).sort(byDate);
  const merged = mergeBookingsForExport(bookings).filter(inMonth); // 1 data = 1 baris pada tanggal acara
  if(kind === 'permohonan'){
    return [...merged.map(b => ({ ...b, _ok: true })), ...ditolakList.filter(inMonth).map(d => ({ ...d, _ok: false }))].sort(byDate);
  }
  let list = merged;
  if(kind === 'selesai') list = list.filter(b => b.status === 'Selesai');
  if(kind === 'proses') list = list.filter(b => b.status === 'Proses');
  return list.sort(byDate);
}

async function deleteDitolakRow(id){
  if(!(await appConfirm('Hapus data ditolak ini?', { title: 'Hapus Data Ditolak', okText: 'Hapus', danger: true }))) return;
  ditolakCol.doc(id).delete().catch(err => appAlert('Gagal hapus: ' + err.message));
}

function renderDetail(){
  const wrap = document.getElementById('detail-wrap');
  if(!wrap || !currentDetail) return;
  const kind = currentDetail;
  document.getElementById('detail-title').textContent = DETAIL_KINDS[kind];
  const rows = getDetailRows(kind);
  document.getElementById('detail-count').textContent = currentMonthLabel() + ' \u00B7 ' + rows.length + (kind === 'penuh' ? ' hari' : ' data');
  // Data ditolak bulan lain tetap bisa dilihat & dihapus dari sini
  const allTolak = kind === 'ditolak'
    ? `<button type="button" class="clear-btn detail-all-btn" onclick="openDitolakModal()">Lihat semua data ditolak (${ditolakList.length})</button>`
    : '';
  if(rows.length === 0){
    wrap.innerHTML = '<p class="empty-note">' + (kind === 'penuh' ? 'Belum ada hari yang penuh bulan ini.' : 'Belum ada data bulan ini.') + '</p>' + allTolak;
    return;
  }
  const e = escapeHtml;
  let html;
  if(kind === 'penuh'){
    html = '<div class="rekap-scroll detail-scroll detail-penuh"><table><thead><tr><th>Tanggal</th><th>Terisi</th><th>Kegiatan</th><th>Aksi</th></tr></thead><tbody>' +
      rows.map(r => {
        const label = new Date(r.date + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        return `<tr>
        <td>${label}</td>
        <td><span class="detail-badge">${r.count}/${LIMIT_PER_DAY}</span></td>
        <td>${r.items.map(b => e(b.acara) || '-').join('<br>')}</td>
        <td><button type="button" class="edit-btn" onclick="goToDateInRekap('${r.date}')">Lihat di Rekap</button></td>
      </tr>`;
      }).join('') + '</tbody></table></div>';
  }else if(kind === 'ditolak'){
    html = '<div class="rekap-scroll detail-scroll detail-tolak"><table><thead><tr><th>Tanggal</th><th>Kegiatan</th><th>Yang Menghadiri</th><th>Tempat</th><th>No. Surat Masuk</th><th>Alasan</th><th>Aksi</th></tr></thead><tbody>' +
      rows.map(r => `<tr>
        <td>${r.date ? fmtDateID(r.date) : '-'}</td>
        <td>${e(r.acara) || '-'}</td>
        <td>${e(r.pemohon) || '-'}</td>
        <td>${e(r.tempat) || '-'}</td>
        <td>${e(r.suratmasuk) || '-'}</td>
        <td>${e(r.alasan) || '-'}</td>
        <td><button type="button" class="del" onclick="deleteDitolakRow('${r.id}')">Hapus</button></td>
      </tr>`).join('') + '</tbody></table></div>' + allTolak;
  }else{
    const showAksi = kind !== 'permohonan';
    html = '<div class="rekap-scroll detail-scroll detail-main"><table><thead><tr><th>Tanggal</th><th>Waktu</th><th>' + (kind === 'permohonan' ? 'Keputusan' : 'Status') + '</th><th>Tgl Pemasangan</th><th>Tgl Pembongkaran</th><th>Kegiatan</th><th>Yang Menghadiri</th><th>Tempat</th><th>No. Surat Masuk</th><th>No. Surat Balasan</th>' + (showAksi ? '<th>Aksi</th>' : '') + '</tr></thead><tbody>' +
      rows.map(r => {
        const status = r._ok === false ? 'Ditolak' : (kind === 'permohonan' ? 'Disetujui (' + statusLabel(statusOf(r)) + ')' : statusLabel(statusOf(r)));
        return `<tr>
        <td>${r.date ? fmtDateID(r.date) : '-'}</td>
        <td>${r.time || '-'}</td>
        <td><span class="detail-badge">${e(status)}</span></td>
        <td>${r.tglPasang ? fmtShortDateID(r.tglPasang) : '-'}</td>
        <td>${r.tglBongkar ? fmtShortDateID(r.tglBongkar) : '-'}</td>
        <td>${e(r.acara) || '-'}</td>
        <td>${e(r.pemohon) || '-'}</td>
        <td>${e(r.tempat) || '-'}</td>
        <td>${e(r.suratmasuk) || '-'}</td>
        <td>${e(r.surat) || '-'}</td>
        ${showAksi ? `<td><button type="button" class="edit-btn" onclick="startEditBooking('${(r.ids && r.ids[0]) || r.id}')">Ubah</button></td>` : ''}
      </tr>`;
      }).join('') + '</tbody></table></div>';
  }
  wrap.innerHTML = html;
}


/* ============================================================
   KALENDER PEMINJAMAN
   Satu bulan penuh: tiap tanggal menunjukkan kosong / terisi / penuh.
   Klik tanggal untuk melihat kegiatannya.
   ============================================================ */
let kalMonth = null;      // 'YYYY-MM' (null = bulan berjalan)
let kalSelected = null;   // 'YYYY-MM-DD' tanggal yang sedang dibuka

function shiftKalMonth(delta){
  const [y, m] = (kalMonth || currentMonthKey()).split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  kalMonth = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  kalSelected = null;
  renderKalender();
}
function resetKalMonth(){
  kalMonth = null;
  kalSelected = null;
  renderKalender();
}
function selectKalDay(date){
  kalSelected = (kalSelected === date) ? null : date;
  renderKalender();
  if(kalSelected) scrollToKalDetail();
}

/* Setelah tanggal diklik, gulir layar ke kotak rincian di bawah kalender
   dan beri kilatan singkat, supaya pengguna sadar rinciannya muncul. */
function scrollToKalDetail(){
  const detail = document.querySelector('#kal-wrap .kal-detail');
  if(!detail) return;
  // Di HP ada bilah atas yang menempel; jangan sampai rincian tertutup olehnya
  let topGap = 16;
  const bar = document.querySelector('.topbar');
  if(bar){
    const cs = getComputedStyle(bar);
    if(cs.display !== 'none' && (cs.position === 'fixed' || cs.position === 'sticky')) topGap += bar.offsetHeight;
  }
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const r = detail.getBoundingClientRect();
  // Hanya gulir bila judul rincian belum terlihat nyaman di layar
  if(r.top < topGap || r.top > window.innerHeight * 0.55){
    window.scrollTo({ top: Math.max(0, window.scrollY + r.top - topGap), behavior: reduce ? 'auto' : 'smooth' });
  }
  detail.classList.remove('kal-detail-flash');
  void detail.offsetWidth; // mulai ulang animasi
  detail.classList.add('kal-detail-flash');
}
function addBookingOnDate(date){
  switchView('catat');
  const f = document.getElementById('f-date');
  if(f){ f.value = date; f.dispatchEvent(new Event('change')); }
}

function renderKalender(){
  const wrap = document.getElementById('kal-wrap');
  if(!wrap) return;
  const e = escapeHtml;
  const ym = kalMonth || currentMonthKey();
  const [y, m] = ym.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7; // minggu dimulai Senin
  const byDate = {};
  bookings.forEach(b => { if((b.date || '').slice(0, 7) === ym){ (byDate[b.date] = byDate[b.date] || []).push(b); } });
  Object.values(byDate).forEach(list => list.sort((a, b) => (a.time || '').localeCompare(b.time || '')));

  const acaraCount = l => l.filter(isAcaraEntry).length; // hanya acara yang dihitung batas
  const total = Object.values(byDate).reduce((a, l) => a + acaraCount(l), 0);
  const fullDays = Object.values(byDate).filter(l => acaraCount(l) >= LIMIT_PER_DAY).length;
  const n = new Date();
  const todayKey = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');

  let html = `<div class="chart-nav">
    <button type="button" class="clear-btn chart-nav-btn" onclick="shiftKalMonth(-1)" aria-label="Bulan sebelumnya">&lsaquo;</button>
    <div class="chart-nav-title">${MONTH_NAMES_FULL_ID[m - 1]} ${y}<span>${total} kegiatan &middot; ${fullDays} hari penuh</span></div>
    <button type="button" class="clear-btn chart-nav-btn" onclick="shiftKalMonth(1)" aria-label="Bulan berikutnya">&rsaquo;</button>
    ${ym === currentMonthKey() ? '' : '<button type="button" class="clear-btn" onclick="resetKalMonth()">Bulan ini</button>'}
  </div>
  <div class="kal-grid">` + ['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(d => `<div class="kal-head">${d}</div>`).join('');

  for(let i = 0; i < offset; i++) html += '<div class="kal-blank"></div>';
  for(let day = 1; day <= daysInMonth; day++){
    const date = ym + '-' + String(day).padStart(2, '0');
    const list = byDate[date] || [];
    const count = acaraCount(list);
    const state = count >= LIMIT_PER_DAY ? 'kal-full' : (list.length ? 'kal-some' : 'kal-empty');
    const first = list.length ? `<div class="kal-first">${e(list[0].acara) || '-'}</div>${list.length > 1 ? `<div class="kal-more">+${list.length - 1} lagi</div>` : ''}` : '';
    html += `<div class="kal-day ${state} ${date === todayKey ? 'kal-today' : ''} ${date === kalSelected ? 'kal-sel' : ''}" role="button" tabindex="0" onclick="selectKalDay('${date}')" onkeydown="if(event.key==='Enter') selectKalDay('${date}')">
      <div class="kal-top"><span class="kal-num">${day}</span>${count ? `<span class="kal-count">${count}/${LIMIT_PER_DAY}</span>` : ''}</div>${first}
    </div>`;
  }
  html += '</div>';

  html += `<div class="legend">
    <span><span class="swatch" style="background:var(--surface);border:1px solid var(--line)"></span> Kosong</span>
    <span><span class="swatch" style="background:#c4d1e3"></span> Terisi</span>
    <span><span class="swatch" style="background:#e7b4ae"></span> Penuh (${LIMIT_PER_DAY}/hari)</span>
  </div>`;

  if(kalSelected && kalSelected.slice(0, 7) === ym){
    const list = byDate[kalSelected] || [];
    const label = new Date(kalSelected + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    html += `<div class="kal-detail">
      <div class="kal-detail-head">
        <div><div class="kal-detail-title">${label}</div><div class="kal-detail-sub">${acaraCount(list)}/${LIMIT_PER_DAY} acara${acaraCount(list) >= LIMIT_PER_DAY ? ' &middot; sudah penuh' : ''}${list.length > acaraCount(list) ? ` &middot; +${list.length - acaraCount(list)} pemasangan/pembongkaran` : ''}</div></div>
        <div class="kal-detail-actions">
          <button type="button" class="clear-btn" onclick="goToDateInRekap('${kalSelected}')">Lihat di Rekap</button>
          <button type="button" onclick="addBookingOnDate('${kalSelected}')">+ Tambah</button>
        </div>
      </div>
      ${list.length ? list.map(b => `<div class="kal-item">
        <div class="kal-item-time">${b.time || '-'}</div>
        <div class="kal-item-body"><div class="kal-item-title">${e(b.acara) || '-'}${jenisBadge(b)}</div>
          <div class="kal-item-meta">${e(b.tempat) || '-'} &bull; ${e(b.pemohon) || '-'} <span class="detail-badge">${e(statusLabel(statusOf(b)))}</span></div></div>
        <button type="button" class="edit-btn" onclick="startEditBooking('${b.id}')">Ubah</button>
      </div>`).join('') : '<p class="empty-note" style="text-align:left;">Belum ada kegiatan, tanggal ini masih kosong.</p>'}
    </div>`;
  }
  wrap.innerHTML = html;
}


/* ============================================================
   EXPORT LAPORAN BULANAN (WORD / .docx)
   Memakai library "docx" (dimuat di index.html).
   Isi: ringkasan 4 angka + daftar kegiatan + kolom tanda tangan.
   ============================================================ */
function getMonthReportStats(ym){
  const inM = r => (r.date || '').slice(0, 7) === ym;
  const md = ditolakList.filter(inM);
  // 1 data = 1 baris pada tanggal acara (pemasangan/pembongkaran yang sama digabung)
  const items = mergeBookingsForExport(bookings).filter(inM);
  return {
    items,
    permohonan: items.length + md.length,
    disetujui: items.length,
    selesai: items.filter(b => b.status === 'Selesai').length,
    proses: items.filter(b => b.status === 'Proses').length,
    ditolak: md.length
  };
}

function buildMonthReportDoc(ym, st, logoBytes){
  const D = docx;
  const [y, m] = ym.split('-');
  const monthLabel = MONTH_NAMES_FULL_ID[parseInt(m, 10) - 1] + ' ' + y;
  const FONT = 'Arial';
  const run = (text, o = {}) => new D.TextRun({ text: String(text), font: FONT, size: 22, ...o });
  const para = (text, o = {}, r = {}) => new D.Paragraph({ children: [run(text, r)], ...o });
  const border = { style: D.BorderStyle.SINGLE, size: 4, color: '999999' };
  const borders = { top: border, bottom: border, left: border, right: border };
  const cell = (text, w, o = {}) => new D.TableCell({
    width: { size: w, type: D.WidthType.DXA },
    borders,
    margins: { top: 70, bottom: 70, left: 110, right: 110 },
    verticalAlign: D.VerticalAlign.CENTER,
    shading: o.head ? { type: D.ShadingType.CLEAR, fill: '1C3552', color: 'auto' } : undefined,
    children: [new D.Paragraph({
      alignment: o.align || D.AlignmentType.LEFT,
      children: [run(text, { bold: !!o.head || !!o.bold, color: o.head ? 'FFFFFF' : undefined, size: o.size || 21 })]
    })]
  });

  const children = [];

  if(logoBytes){
    let w = 300, h = 60;
    try{ // ambil rasio asli dari header PNG
      const dv = new DataView(logoBytes.buffer, logoBytes.byteOffset, logoBytes.byteLength);
      const pw = dv.getUint32(16), ph = dv.getUint32(20);
      if(pw && ph) h = Math.round(w * ph / pw);
    }catch(e){}
    children.push(new D.Paragraph({
      alignment: D.AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [new D.ImageRun({ type: 'png', data: logoBytes, transformation: { width: w, height: h } })]
    }));
  }

  children.push(
    new D.Paragraph({
      alignment: D.AlignmentType.CENTER,
      border: { top: { style: D.BorderStyle.SINGLE, size: 12, color: '1C3552', space: 6 } },
      spacing: { before: 60, after: 40 },
      children: [run('LAPORAN PELAYANAN SOUND SYSTEM', { bold: true, size: 28 })]
    }),
    para('Dinas Komunikasi, Informatika dan Statistik Kota Denpasar', { alignment: D.AlignmentType.CENTER, spacing: { after: 40 } }),
    para('Periode: ' + monthLabel, { alignment: D.AlignmentType.CENTER, spacing: { after: 280 } }, { bold: true }),
    para('A. Ringkasan Pelayanan', { spacing: { after: 120 } }, { bold: true, size: 23 })
  );

  const sumW = [800, 6838, 2000];
  const rows = [
    ['1', 'Jumlah permohonan pelayanan sound system', st.permohonan],
    ['2', 'Jumlah permohonan yang disetujui', st.disetujui],
    ['3', 'Jumlah permohonan yang telah selesai dilayani', st.selesai],
    ['4', 'Jumlah permohonan yang masih dalam proses', st.proses]
  ];
  children.push(new D.Table({
    width: { size: 9638, type: D.WidthType.DXA },
    columnWidths: sumW,
    rows: [
      new D.TableRow({ tableHeader: true, children: [
        cell('No', sumW[0], { head: true, align: D.AlignmentType.CENTER }),
        cell('Uraian', sumW[1], { head: true }),
        cell('Jumlah', sumW[2], { head: true, align: D.AlignmentType.CENTER })
      ]}),
      ...rows.map(r => new D.TableRow({ children: [
        cell(r[0], sumW[0], { align: D.AlignmentType.CENTER }),
        cell(r[1], sumW[1]),
        cell(r[2], sumW[2], { align: D.AlignmentType.CENTER, bold: true })
      ]}))
    ]
  }));
  children.push(para(
    'Catatan: jumlah permohonan = ' + st.disetujui + ' disetujui + ' + st.ditolak + ' ditolak.',
    { spacing: { before: 100, after: 280 } }, { size: 18, italics: true, color: '555555' }
  ));

  children.push(para('B. Daftar Kegiatan', { spacing: { after: 120 } }, { bold: true, size: 23 }));
  const actW = [600, 1500, 900, 3238, 2000, 1400];
  const fmtD = d => { try{ return new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); }catch(e){ return d || '-'; } };
  if(st.items.length === 0){
    children.push(para('Tidak ada kegiatan yang disetujui pada periode ini.', { spacing: { after: 200 } }, { italics: true }));
  }else{
    children.push(new D.Table({
      width: { size: 9638, type: D.WidthType.DXA },
      columnWidths: actW,
      rows: [
        new D.TableRow({ tableHeader: true, children: ['No', 'Tanggal', 'Waktu', 'Kegiatan', 'Tempat', 'Status'].map((t, i) => cell(t, actW[i], { head: true, align: i === 0 || i === 2 ? D.AlignmentType.CENTER : D.AlignmentType.LEFT, size: 20 })) }),
        ...st.items.map((b, i) => new D.TableRow({ cantSplit: true, children: [
          cell(i + 1, actW[0], { align: D.AlignmentType.CENTER, size: 20 }),
          cell(fmtD(b.date), actW[1], { size: 20 }),
          cell(b.time || '-', actW[2], { align: D.AlignmentType.CENTER, size: 20 }),
          cell(b.acara || '-', actW[3], { size: 20 }),
          cell(b.tempat || '-', actW[4], { size: 20 }),
          cell(statusLabel(statusOf(b)), actW[5], { size: 20 })
        ]}))
      ]
    }));
  }

  const printed = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const sign = (t, o = {}) => para(t, { indent: { left: 5800 }, ...o });
  children.push(
    para('', { spacing: { before: 360 } }),
    sign('Denpasar, ' + printed, { keepNext: true }),
    sign('Mengetahui,', { keepNext: true }),
    sign('', { spacing: { before: 900 }, keepNext: true }),
    sign('(............................................)', { keepNext: true }),
    sign('NIP. ......................................')
  );

  return new D.Document({
    creator: 'Diskominfo Kota Denpasar',
    title: 'Laporan Bulanan Sound System ' + monthLabel,
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 } } },
      children
    }]
  });
}

async function exportMonthReportWord(ym){
  if(typeof docx === 'undefined'){
    appAlert('Library Word belum termuat. Periksa koneksi internet lalu muat ulang halaman.');
    return;
  }
  const st = getMonthReportStats(ym);
  if(st.permohonan === 0){
    appAlert('Tidak ada data di bulan ini untuk di-export.');
    return;
  }
  let logo = null;
  try{
    const r = await fetch('logo_diskominfo.png');
    if(r.ok) logo = new Uint8Array(await r.arrayBuffer());
  }catch(e){ /* tanpa logo bila gagal dimuat */ }
  const blob = await docx.Packer.toBlob(buildMonthReportDoc(ym, st, logo));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'laporan-bulanan-sound-system-' + ym + '.docx';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

/* ============================================================
   Dashboard (mobile): atur area pudar kartu Laporan Pelayanan
   saat digeser. Di desktop (grid, tidak bisa di-scroll) nilainya 0.
   ============================================================ */
(function initDashCarousel(){
  const el = document.getElementById('laporan-pelayanan');
  if(!el) return;
  const update = () => {
    const max = el.scrollWidth - el.clientWidth;
    const scrollable = max > 2;
    const atStart = el.scrollLeft <= 2;
    const atEnd = el.scrollLeft >= max - 2;
    el.style.setProperty('--fade-l', scrollable && !atStart ? '44px' : '0px');
    el.style.setProperty('--fade-r', scrollable && !atEnd ? '44px' : '0px');
  };
  el.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  new MutationObserver(update).observe(el, { childList: true });
  update();
})();

/* ============================================================
   Avatar akun Google di pojok kanan atas.
   Muncul setelah user menghubungkan Google (mis. lewat tombol
   Google Sheets) dan memakai foto profil akun tersebut. Kalau foto
   tidak ada/gagal dimuat, tampil huruf awal nama. Hanya berlaku
   selama sesi; hilang saat halaman dimuat ulang atau diputuskan.
   ============================================================ */
async function loadGoogleProfile(accessToken){
  try{
    const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: 'Bearer ' + accessToken }
    });
    if(!r.ok) throw new Error('HTTP ' + r.status);
    const p = await r.json();
    googleProfile = { name: p.name || '', email: p.email || '', picture: p.picture || '' };
  }catch(err){
    console.warn('Gagal memuat profil Google:', err);
    googleProfile = null;
  }
  renderGoogleAvatar();
}

function renderGoogleAvatar(){
  const p = googleProfile;
  const initial = p ? (p.name || p.email || 'G').trim().charAt(0).toUpperCase() : '';

  document.querySelectorAll('.user-avatar').forEach(btn => {
    const img = btn.querySelector('img');
    const ini = btn.querySelector('.avatar-initial');
    btn.classList.toggle('is-guest', !p);
    if(!p){
      // Belum login Google: ikon orang kosong; klik untuk login
      img.removeAttribute('src');
      img.style.display = 'none';
      btn.title = 'Login dengan Google';
      btn.setAttribute('aria-label', 'Login dengan Google');
      return;
    }
    btn.setAttribute('aria-label', 'Akun Google');
    ini.textContent = initial;
    const showInitial = () => { img.style.display = 'none'; ini.style.display = ''; };
    if(p.picture){
      img.onerror = showInitial;
      img.onload = () => { img.style.display = 'block'; ini.style.display = 'none'; };
      img.src = p.picture;
    }else{
      img.removeAttribute('src');
      showInitial();
    }
    btn.title = p.email ? 'Akun Google: ' + p.email : 'Akun Google';
  });

  const nameEl = document.getElementById('user-menu-name');
  const emailEl = document.getElementById('user-menu-email');
  if(nameEl) nameEl.textContent = p ? (p.name || 'Akun Google') : '';
  if(emailEl) emailEl.textContent = p ? p.email : '';
  closeUserMenu();
}

// Putuskan koneksi Google: cabut izin (revoke) dan hapus token & profil dari sesi.
function disconnectGoogle(revoke = true){
  try{
    const hasGapi = typeof gapi !== 'undefined' && gapi.client && gapi.client.getToken;
    const tok = hasGapi ? gapi.client.getToken() : null;
    if(revoke && tok && tok.access_token && typeof google !== 'undefined' && google.accounts){
      google.accounts.oauth2.revoke(tok.access_token, () => {});
    }
    if(hasGapi) gapi.client.setToken('');
  }catch(e){
    console.warn('Gagal memutus Google:', e);
  }
  googleTokenExpiresAt = 0;
  googleProfile = null;
  clearSavedGoogleToken();
  renderGoogleAvatar();
}

// Ganti ke akun Google lain (tampilkan pemilih akun).
function switchGoogleAccount(){
  closeUserMenu();
  disconnectGoogle(false);
  requestGoogleAccess('select_account consent').catch(err => {
    appAlert(err.message || 'Gagal login ke Google.');
  });
}

// Klik avatar saat belum login: langsung buka login Google.
function connectGoogle(){
  requestGoogleAccess('select_account').then(() => {
    const tok = gapi.client.getToken();
    if(!googleProfile && tok && tok.access_token) loadGoogleProfile(tok.access_token);
  }).catch(err => {
    if(err && err.message) appAlert(err.message);
  });
}

function toggleUserMenu(ev){
  ev.stopPropagation();
  if(!googleProfile){ closeUserMenu(); connectGoogle(); return; }
  const menu = document.getElementById('user-menu');
  if(!menu.hidden){ closeUserMenu(); return; }
  const r = ev.currentTarget.getBoundingClientRect();
  menu.style.top = (r.bottom + 8) + 'px';
  menu.style.right = Math.max(12, window.innerWidth - r.right) + 'px';
  menu.hidden = false;
}

function closeUserMenu(){
  const menu = document.getElementById('user-menu');
  if(menu) menu.hidden = true;
}

document.addEventListener('click', e => {
  const menu = document.getElementById('user-menu');
  if(menu && !menu.hidden && !menu.contains(e.target)) closeUserMenu();
});
document.addEventListener('keydown', e => { if(e.key === 'Escape') closeUserMenu(); });
window.addEventListener('resize', closeUserMenu);


/* ============================================================
   KHUSUS VERSI DEMO
   ============================================================ */
async function demoLoadSample(){
  if(!(await appConfirm('Data yang ada sekarang akan diganti dengan data contoh. Lanjutkan?', { title: 'Muat Data Contoh', okText: 'Muat', cancelText: 'Batal' }))) return;
  demoDb.seed();
  showToast('Data contoh dimuat.', { type: 'info' });
}
async function demoClearAll(){
  if(!(await appConfirm('Semua data demo di browser ini akan dihapus. Lanjutkan?', { title: 'Kosongkan Data', okText: 'Hapus semua', cancelText: 'Batal', danger: true }))) return;
  demoDb.reset();
  showToast('Semua data demo dihapus.', { type: 'info' });
}
(function(){
  const bar = document.getElementById('demo-bar');
  if(!bar) return;
  const sync = () => { bar.style.display = document.getElementById('main-shell').style.display === 'none' ? 'none' : 'flex'; };
  auth.onAuthStateChanged(sync);
})();
