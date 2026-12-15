/* ============================================================
   DEMO-DB.JS  --  Pengganti Firebase (Auth + Firestore) untuk VERSI DEMO
   ------------------------------------------------------------
   Semua data disimpan di localStorage browser pengunjung sendiri,
   jadi tidak ada server/database bersama: tiap orang punya data
   demo sendiri dan tidak bisa saling melihat/mengubah.

   File ini meniru bagian kecil dari API Firebase yang dipakai
   script.js (collection, doc, add, set, update, delete, onSnapshot,
   batch, serverTimestamp, signInWithEmailAndPassword, dst.), sehingga
   script.js hampir tidak perlu diubah.
   ============================================================ */
(function(){
  'use strict';

  var DEMO_EMAIL = 'demo123@gmail.com';
  var DEMO_PASS  = 'demo123';
  var PREFIX     = 'demo_ss_';           // awalan kunci localStorage
  var SESSION_KEY = PREFIX + 'session';

  /* ---------- penyimpanan ---------- */
  var memoryFallback = {};
  function lsGet(k){
    try{ return localStorage.getItem(k); }catch(e){ return memoryFallback[k] || null; }
  }
  function lsSet(k, v){
    try{ localStorage.setItem(k, v); }catch(e){ memoryFallback[k] = v; }
  }
  function lsDel(k){
    try{ localStorage.removeItem(k); }catch(e){ delete memoryFallback[k]; }
  }
  function loadCol(name){
    try{ return JSON.parse(lsGet(PREFIX + name) || '{}') || {}; }catch(e){ return {}; }
  }
  function saveCol(name, obj){
    lsSet(PREFIX + name, JSON.stringify(obj));
  }
  function newId(){
    return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ---------- Firestore tiruan ---------- */
  var listeners = {};   // nama koleksi -> array callback
  function notify(name){
    (listeners[name] || []).slice().forEach(function(fn){ fn(); });
  }
  function snapshotOf(name){
    var data = loadCol(name);
    var docs = Object.keys(data).map(function(id){
      var copy = JSON.parse(JSON.stringify(data[id]));
      return { id: id, data: function(){ return copy; } };
    });
    return { docs: docs, size: docs.length, empty: docs.length === 0 };
  }

  var SERVER_TS = { __serverTimestamp: true };
  function resolveValues(obj){
    var out = {};
    Object.keys(obj).forEach(function(k){
      out[k] = (obj[k] && obj[k].__serverTimestamp) ? Date.now() : obj[k];
    });
    return out;
  }

  function DocRef(col, id){ this.col = col; this.id = id || newId(); }
  DocRef.prototype.set = function(data){
    var all = loadCol(this.col);
    all[this.id] = resolveValues(data);
    saveCol(this.col, all); notify(this.col);
    return Promise.resolve();
  };
  DocRef.prototype.update = function(data){
    var all = loadCol(this.col);
    if(!all[this.id]) return Promise.reject(new Error('Dokumen tidak ditemukan.'));
    all[this.id] = Object.assign({}, all[this.id], resolveValues(data));
    saveCol(this.col, all); notify(this.col);
    return Promise.resolve();
  };
  DocRef.prototype.delete = function(){
    var all = loadCol(this.col);
    delete all[this.id];
    saveCol(this.col, all); notify(this.col);
    return Promise.resolve();
  };

  function ColRef(name){ this.name = name; }
  ColRef.prototype.doc = function(id){ return new DocRef(this.name, id); };
  ColRef.prototype.add = function(data){
    var ref = new DocRef(this.name);
    return ref.set(data).then(function(){ return ref; });
  };
  ColRef.prototype.get = function(){ return Promise.resolve(snapshotOf(this.name)); };
  ColRef.prototype.onSnapshot = function(onNext){
    var name = this.name;
    var fn = function(){ onNext(snapshotOf(name)); };
    (listeners[name] = listeners[name] || []).push(fn);
    setTimeout(fn, 0);                       // kirim data awal
    return function(){
      listeners[name] = (listeners[name] || []).filter(function(f){ return f !== fn; });
    };
  };

  function Batch(){ this.ops = []; }
  Batch.prototype.set = function(ref, data){ this.ops.push(['set', ref, data]); return this; };
  Batch.prototype.update = function(ref, data){ this.ops.push(['update', ref, data]); return this; };
  Batch.prototype.delete = function(ref){ this.ops.push(['delete', ref]); return this; };
  Batch.prototype.commit = function(){
    var cache = {}, touched = {};
    this.ops.forEach(function(op){
      var ref = op[1];
      if(!cache[ref.col]) cache[ref.col] = loadCol(ref.col);
      var all = cache[ref.col];
      touched[ref.col] = true;
      if(op[0] === 'set') all[ref.id] = resolveValues(op[2]);
      else if(op[0] === 'update'){
        if(all[ref.id]) all[ref.id] = Object.assign({}, all[ref.id], resolveValues(op[2]));
      }else if(op[0] === 'delete') delete all[ref.id];
    });
    Object.keys(touched).forEach(function(c){ saveCol(c, cache[c]); });
    Object.keys(touched).forEach(notify);    // satu kali notifikasi per koleksi
    return Promise.resolve();
  };

  var firestoreApi = function(){
    return {
      collection: function(name){ return new ColRef(name); },
      batch: function(){ return new Batch(); }
    };
  };
  firestoreApi.FieldValue = { serverTimestamp: function(){ return SERVER_TS; } };

  /* ---------- Auth tiruan ---------- */
  var authCallbacks = [];
  function currentUser(){
    return lsGet(SESSION_KEY) === '1' ? { email: DEMO_EMAIL, displayName: 'Demo' } : null;
  }
  function fireAuth(){
    var u = currentUser();
    authCallbacks.slice().forEach(function(cb){ cb(u); });
  }
  var authApi = function(){
    return {
      signInWithEmailAndPassword: function(email, pass){
        return new Promise(function(resolve, reject){
          setTimeout(function(){
            email = String(email || '').trim().toLowerCase();
            if(email === DEMO_EMAIL && pass === DEMO_PASS){
              lsSet(SESSION_KEY, '1');
              fireAuth();
              resolve({ user: currentUser() });
            }else{
              reject({ code: 'auth/invalid-credential' });
            }
          }, 250);
        });
      },
      signOut: function(){
        lsDel(SESSION_KEY);
        fireAuth();
        return Promise.resolve();
      },
      onAuthStateChanged: function(cb){
        authCallbacks.push(cb);
        setTimeout(function(){ cb(currentUser()); }, 0);
        return function(){ authCallbacks = authCallbacks.filter(function(f){ return f !== cb; }); };
      }
    };
  };

  /* ---------- objek global "firebase" yang dipakai script.js ---------- */
  window.firebase = {
    initializeApp: function(){},
    auth: authApi,
    firestore: firestoreApi
  };

  /* Sinkron antar tab: kalau tab lain mengubah data, tab ini ikut update */
  window.addEventListener('storage', function(e){
    if(!e.key || e.key.indexOf(PREFIX) !== 0) return;
    if(e.key === PREFIX + 'bookings') notify('bookings');
    else if(e.key === PREFIX + 'ditolak') notify('ditolak');
    else if(e.key === SESSION_KEY) fireAuth();
  });

  /* ---------- DATA CONTOH ---------- */
  function iso(d){
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function offset(n){ var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); }

  function sampleData(){
    var events = [
      { off: -6, acara: 'Upacara Peringatan Hari Guru',     pemohon: 'SMP Negeri 3 Denpasar',  tempat: 'Lapangan Sekolah',        surat: '800/112/Demo',  suratmasuk: '421/045/SMPN3/2026', kontak: '081234560001', st: 'Selesai', pasang: -6, bongkar: -6 },
      { off: -2, acara: 'Rapat Koordinasi Desa',            pemohon: 'Kelurahan Sumerta',      tempat: 'Aula Kelurahan Sumerta',  surat: '800/113/Demo',  suratmasuk: '005/021/Kel-Sumerta', kontak: '081234560002', st: 'Selesai', pasang: -2, bongkar: -2 },
      { off: 1,  acara: 'Pentas Seni Pelajar',              pemohon: 'SMA Negeri 1 Denpasar',  tempat: 'Gedung Serbaguna',        surat: '800/114/Demo',  suratmasuk: '421/301/SMAN1/2026', kontak: '081234560003', st: 'Proses',  pasang: 0,  bongkar: 2,  time: '09:00' },
      { off: 3,  acara: 'Festival Budaya Banjar',           pemohon: 'Banjar Dinas Kaja',      tempat: 'Wantilan Banjar',         surat: '800/115/Demo',  suratmasuk: '003/BDK/2026',        kontak: '081234560004', st: 'Proses',  pasang: 2,  bongkar: 4,  time: '16:00' },
      { off: 3,  acara: 'Sosialisasi Pajak Daerah',         pemohon: 'Bapenda Kota Denpasar',  tempat: 'Ruang Rapat Lt. 2',       surat: '800/116/Demo',  suratmasuk: '973/078/Bapenda/2026', kontak: '081234560005', st: 'Proses', pasang: 3,  bongkar: 3,  time: '10:00' },
      { off: 8,  acara: 'Lomba Kebersihan Lingkungan',      pemohon: 'Kecamatan Denpasar Timur', tempat: 'Lapangan Puputan',      surat: '800/117/Demo',  suratmasuk: '050/190/Kec-DenTim',  kontak: '081234560006', st: 'Proses',  pasang: 7,  bongkar: 9,  time: '07:30' }
    ];
    var bookings = [];
    events.forEach(function(e){
      var shared = { pemohon: e.pemohon, acara: e.acara, tempat: e.tempat, surat: e.surat, suratmasuk: e.suratmasuk, kontak: e.kontak };
      var tm = e.time || '08:00';
      bookings.push(Object.assign({}, shared, { date: offset(e.off), time: tm, status: e.st, actPasang: false, actAcara: true, actBongkar: false }));
      if(e.pasang !== e.off)
        bookings.push(Object.assign({}, shared, { date: offset(e.pasang), time: '14:00', status: e.st, actPasang: true, actAcara: false, actBongkar: false }));
      if(e.bongkar !== e.off)
        bookings.push(Object.assign({}, shared, { date: offset(e.bongkar), time: '17:00', status: e.st, actPasang: false, actAcara: false, actBongkar: true }));
    });
    var ditolak = [
      { date: offset(3), acara: 'Pesta Ulang Tahun Perusahaan', pemohon: 'PT Contoh Abadi', tempat: 'Hotel Contoh', suratmasuk: '012/PTCA/2026', alasan: 'Jadwal sudah penuh pada tanggal tersebut.' }
    ];
    return { bookings: bookings, ditolak: ditolak };
  }

  function seedSample(){
    var s = sampleData(), b = {}, d = {};
    s.bookings.forEach(function(x){ b[newId()] = x; });
    s.ditolak.forEach(function(x){ d[newId()] = Object.assign({ createdAt: Date.now() }, x); });
    saveCol('bookings', b); saveCol('ditolak', d);
    notify('bookings'); notify('ditolak');
  }
  function resetAll(){
    saveCol('bookings', {}); saveCol('ditolak', {});
    notify('bookings'); notify('ditolak');
  }

  // Pengunjung baru: langsung terisi data contoh supaya aplikasinya tidak kosong
  if(lsGet(PREFIX + 'seeded') !== '1'){
    seedSample();
    lsSet(PREFIX + 'seeded', '1');
  }

  window.demoDb = {
    seed: function(){ seedSample(); },
    reset: resetAll,
    EMAIL: DEMO_EMAIL, PASS: DEMO_PASS
  };
})();
