// Vercel Serverless Function: /api/extract-surat
//
// Menerima PDF surat (base64) dari browser, mengirimkannya ke Google Gemini
// API untuk dibaca, lalu mengembalikan data terstruktur (tanggal, waktu,
// acara, dst) sebagai JSON. API key disimpan sebagai Environment Variable
// di Vercel (GEMINI_API_KEY), sehingga tidak pernah terlihat oleh
// browser/pengguna.
//
// Cara dapat API key gratis: buka https://aistudio.google.com/apikey,
// login pakai akun Google, klik "Create API key". Tidak perlu kartu kredit.
//
// Endpoint otomatis tersedia di: /api/extract-surat
// (nama file ini menentukan URL-nya, karena berada di folder /api)

// Daftar model, dicoba berurutan. Kalau model pertama kena limit kuota (429)
// atau lagi sibuk (503 / "high demand"), otomatis pindah ke model berikutnya.
// Kuota gratis Gemini dihitung PER MODEL, jadi model kedua punya jatah sendiri.
const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];

const MAX_ATTEMPTS_PER_MODEL = 2;      // percobaan per model untuk error sementara (500/503/504)
const RETRY_DELAY_MS = 1500;           // jeda antar percobaan
const REQUEST_TIMEOUT_MS = 25000;      // batas waktu satu panggilan ke Gemini

const SYSTEM_PROMPT = `Kamu adalah asisten admin Diskominfo yang bertugas membaca surat masuk terkait permohonan peminjaman sound system, lalu mengekstrak informasi pentingnya. Surat bisa datang dari instansi, warga, sekolah, atau pihak lain, dengan format dan tata letak yang BERBEDA-BEDA - baca isinya secara menyeluruh, jangan berasumsi dari posisi/layout tertentu saja.

Kembalikan HANYA sebuah objek JSON (tanpa teks lain, tanpa markdown code fence, tanpa penjelasan) dengan struktur PERSIS seperti ini:

{
  "tanggal": "YYYY-MM-DD atau null",
  "waktu": "HH:MM dalam format 24 jam, atau null",
  "acara": "nama kegiatan/acara, atau null",
  "tempat": "lokasi kegiatan, atau null",
  "nomor_surat": "nomor surat resmi (jika ada), atau null",
  "nomor_kontak": "nomor telepon/HP/WhatsApp yang bisa dihubungi, atau null"
}

Aturan penting:
- Kalau suatu informasi tidak ditemukan atau kamu tidak yakin, isi dengan null. JANGAN mengarang atau menebak-nebak data.
- "tanggal" adalah tanggal PELAKSANAAN KEGIATAN (bukan tanggal surat dibuat/dikirim), kecuali surat tidak menyebutkan tanggal kegiatan sama sekali.
- "waktu" adalah jam mulai kegiatan atau jam pemasangan sound system, kalau disebutkan.
- "nomor_kontak" adalah nomor telepon/HP/WhatsApp narahubung (contact person / CP) atau pemohon. Utamakan nomor narahubung kalau ada. Tulis angka apa adanya seperti di surat (boleh ada spasi atau tanda hubung), dan kalau ada beberapa nomor, pisahkan dengan koma. Jangan isi dengan nomor fax, nomor surat, atau nomor rekening.
- Balas HANYA dengan objek JSON tersebut, tidak ada teks lain sebelum atau sesudahnya.`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Satu panggilan ke Gemini untuk satu model. Mengembalikan { ok, status, data }.
async function callGemini(model, apiKey, pdfBase64) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [
          {
            role: 'user',
            parts: [
              { inline_data: { mime_type: 'application/pdf', data: pdfBase64 } },
              { text: 'Ekstrak data dari surat ini sesuai instruksi di system prompt. Balas hanya dengan JSON.' }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0
        }
      })
    });
    const data = await resp.json().catch(() => ({}));
    return { ok: resp.ok, status: resp.status, data };
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return { ok: false, status: 504, data: { error: { message: 'Gemini terlalu lama merespons.' } } };
    }
    return { ok: false, status: 500, data: { error: { message: (err && err.message) || 'Gagal menghubungi Gemini API.' } } };
  } finally {
    clearTimeout(timer);
  }
}

// Ambil teks hasil dari respons Gemini lalu ubah jadi objek JSON. Mengembalikan null kalau tidak valid.
function parseExtracted(data) {
  const rawText =
    (data &&
      data.candidates &&
      data.candidates[0] &&
      data.candidates[0].content &&
      data.candidates[0].content.parts &&
      data.candidates[0].content.parts[0] &&
      data.candidates[0].content.parts[0].text) ||
    '';
  const cleaned = String(rawText).replace(/```json|```/g, '').trim();
  if (!cleaned) return null;
  try {
    const obj = JSON.parse(cleaned);
    return obj && typeof obj === 'object' ? obj : null;
  } catch (e) {
    return null;
  }
}

// Pesan error yang ramah untuk ditampilkan ke pengguna.
function friendlyError(status, rawMessage) {
  if (status === 429) {
    return 'Kuota pembacaan surat otomatis hari ini sudah habis. Coba lagi besok atau isi form secara manual.';
  }
  if (status === 503) {
    return 'Server AI sedang sibuk (high demand). Coba lagi beberapa saat lagi.';
  }
  if (status === 504) {
    return 'Pembacaan surat terlalu lama. Coba lagi atau gunakan PDF yang ukurannya lebih kecil.';
  }
  return rawMessage || 'Gagal menghubungi Gemini API.';
}

module.exports = async function handler(req, res) {
  // CORS dasar
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const pdfBase64 = req.body && req.body.pdfBase64;
  if (!pdfBase64) {
    res.status(400).json({ error: 'File PDF tidak ditemukan di request.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({
      error: 'GEMINI_API_KEY belum diset di Environment Variables Vercel. Lihat panduan setup.'
    });
    return;
  }

  let lastStatus = 500;
  let lastMessage = '';

  try {
    for (const model of GEMINI_MODELS) {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_MODEL; attempt++) {
        const r = await callGemini(model, apiKey, pdfBase64);

        if (r.ok) {
          const extracted = parseExtracted(r.data);
          if (extracted) {
            res.status(200).json({ ok: true, data: extracted, model });
            return;
          }
          // Respons kosong / bukan JSON valid: coba model berikutnya.
          lastStatus = 502;
          lastMessage = 'Hasil ekstraksi tidak berupa JSON yang valid. Coba lagi atau isi manual.';
          break;
        }

        lastStatus = r.status;
        lastMessage = (r.data && r.data.error && r.data.error.message) || '';
        console.error(`[extract-surat] ${model} gagal (status ${r.status}, percobaan ${attempt}): ${lastMessage}`);

        // Kuota habis (429) atau permintaan salah (4xx lain): mengulang model yang sama percuma.
        // Langsung pindah ke model berikutnya.
        if (r.status === 429 || (r.status >= 400 && r.status < 500)) break;

        // Error sementara (500/503/504): ulangi model yang sama setelah jeda singkat.
        if (attempt < MAX_ATTEMPTS_PER_MODEL) await sleep(RETRY_DELAY_MS);
      }
    }

    // Semua model gagal.
    res.status(lastStatus).json({ error: friendlyError(lastStatus, lastMessage) });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Terjadi kesalahan tak terduga.' });
  }
};
