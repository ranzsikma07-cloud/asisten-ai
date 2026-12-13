// Api belajar: hitung hari belajar beruntun, lengkap dengan pembeku api.
//
// - Satu hari dihitung "belajar" kalau ada aktivitas belajar di hari itu
//   (kirim pertanyaan, selesaikan kuis, atau selesaikan satu sesi fokus).
// - Pembeku api menjaga streak saat kamu melewatkan satu hari: dipakai otomatis,
//   satu pembeku untuk satu hari yang terlewat. Hari beku tidak menambah hitungan
//   streak, tetapi juga tidak memutusnya.
// - Kamu mulai dengan 1 pembeku, dan dapat 1 lagi setiap kelipatan 7 hari beruntun
//   (simpanan maksimal 2).
//
// Tanggal memakai zona waktu perangkat, jadi pergantian hari mengikuti jam lokal.

export const STREAK_KEY = "asisten-belajar:streak:v2";
const KUNCI_LAMA = "asisten-belajar:streak:v1"; // versi tanpa pembeku: hanya daftar hari
export const STOK_AWAL = 1;
export const STOK_MAKS = 2;
export const HADIAH_SETIAP = 7;
const MAKS_HARI = 400;

const dua = (n) => String(n).padStart(2, "0");

export function kunciHari(tgl = new Date()) {
  return `${tgl.getFullYear()}-${dua(tgl.getMonth() + 1)}-${dua(tgl.getDate())}`;
}

export function geserHari(tgl, delta) {
  return new Date(tgl.getFullYear(), tgl.getMonth(), tgl.getDate() + delta);
}

function dariKunci(k) {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// Selisih hari antara dua kunci "YYYY-MM-DD" (aman terhadap pergantian jam musim)
function selisih(a, b) {
  const [ya, ma, da] = a.split("-").map(Number);
  const [yb, mb, db] = b.split("-").map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
}

export function kosong() {
  return { hari: [], beku: [], stok: STOK_AWAL, hadiah: [] };
}

const daftarTeks = (x) => (Array.isArray(x) ? x.filter((v) => typeof v === "string") : []);

function rapikan(obj) {
  const stok = Number.isInteger(obj?.stok) ? Math.min(STOK_MAKS, Math.max(0, obj.stok)) : STOK_AWAL;
  return { hari: daftarTeks(obj?.hari), beku: daftarTeks(obj?.beku), stok, hadiah: daftarTeks(obj?.hadiah) };
}

export function muat() {
  try {
    const mentah = JSON.parse(localStorage.getItem(STREAK_KEY));
    if (mentah && typeof mentah === "object" && !Array.isArray(mentah)) return rapikan(mentah);
  } catch {
    /* data rusak: coba versi lama */
  }
  try {
    const lama = JSON.parse(localStorage.getItem(KUNCI_LAMA));
    if (Array.isArray(lama)) return { ...kosong(), hari: daftarTeks(lama) };
  } catch {
    /* abaikan */
  }
  return kosong();
}

export function simpan(st) {
  try {
    localStorage.setItem(STREAK_KEY, JSON.stringify(st));
  } catch {
    /* penyimpanan penuh atau diblokir: abaikan */
  }
}

// Pakai pembeku otomatis untuk hari-hari yang terlewat sebelum hari ini.
// Semua atau tidak sama sekali: kalau pembekunya kurang, streak memang putus.
export function sinkronkan(st, sekarang = new Date()) {
  const ini = kunciHari(sekarang);
  const aktif = new Set(st.hari);
  if (aktif.has(ini)) return st;

  const terakhir = [...aktif].filter((h) => h < ini).sort().pop();
  if (!terakhir) return st;

  const beku = new Set(st.beku);
  const hilang = [];
  for (let k = geserHari(dariKunci(terakhir), 1); kunciHari(k) < ini; k = geserHari(k, 1)) {
    const kunci = kunciHari(k);
    if (!beku.has(kunci)) hilang.push(kunci);
  }
  if (hilang.length === 0 || hilang.length > st.stok) return st;

  return {
    ...st,
    beku: [...st.beku, ...hilang].sort().slice(-MAKS_HARI),
    stok: st.stok - hilang.length,
  };
}

// Tandai hari ini sebagai hari belajar; kelipatan 7 hari beruntun memberi 1 pembeku
export function tambahHariIni(st, sekarang = new Date()) {
  const awal = sinkronkan(st, sekarang);
  const ini = kunciHari(sekarang);
  if (awal.hari.includes(ini)) return awal;

  const baru = { ...awal, hari: [...awal.hari, ini].sort().slice(-MAKS_HARI) };
  const { streak } = hitung(baru, sekarang);
  if (streak > 0 && streak % HADIAH_SETIAP === 0 && !baru.hadiah.includes(ini)) {
    baru.hadiah = [...baru.hadiah, ini].slice(-60);
    baru.stok = Math.min(STOK_MAKS, baru.stok + 1);
  }
  return baru;
}

export function hitung(st, sekarang = new Date()) {
  const aktif = new Set(st.hari);
  const beku = new Set(st.beku);
  const ada = (k) => aktif.has(k) || beku.has(k);
  const ini = kunciHari(sekarang);
  const kemarin = kunciHari(geserHari(sekarang, -1));

  // Api tetap hidup kalau kemarin belajar (atau dibekukan), walau hari ini belum
  let kursor = aktif.has(ini) ? sekarang : ada(kemarin) ? geserHari(sekarang, -1) : null;
  let streak = 0;
  while (kursor && ada(kunciHari(kursor))) {
    if (aktif.has(kunciHari(kursor))) streak++;
    kursor = geserHari(kursor, -1);
  }

  let terbaik = 0;
  let lari = 0;
  let sebelum = null;
  for (const h of [...new Set([...aktif, ...beku])].sort()) {
    const tambah = aktif.has(h) ? 1 : 0;
    lari = sebelum && selisih(sebelum, h) === 1 ? lari + tambah : tambah;
    terbaik = Math.max(terbaik, lari);
    sebelum = h;
  }

  return {
    streak,
    terbaik,
    hariIniAktif: aktif.has(ini),
    pernah: aktif.size > 0,
    stok: st.stok,
    hariKeHadiah: HADIAH_SETIAP - (streak % HADIAH_SETIAP),
  };
}

// Tujuh hari terakhir (paling lama dulu, hari ini di ujung kanan)
export function mingguIni(st, sekarang = new Date()) {
  const aktif = new Set(st.hari);
  const beku = new Set(st.beku);
  return Array.from({ length: 7 }, (_, i) => {
    const tgl = geserHari(sekarang, i - 6);
    const kunci = kunciHari(tgl);
    return {
      kunci,
      aktif: aktif.has(kunci),
      beku: !aktif.has(kunci) && beku.has(kunci),
      hariIni: i === 6,
      singkat: tgl.toLocaleDateString("id-ID", { weekday: "narrow" }),
      panjang: tgl.toLocaleDateString("id-ID", { weekday: "long" }),
    };
  });
}
