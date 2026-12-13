// Logika murni untuk sinkronisasi data lokal <-> akun (tanpa Firebase di sini,
// supaya mudah diuji). Aturan utamanya:
//
// - Login pertama di perangkat ini (data lokal belum pernah diklaim akun mana pun):
//   semua data lokal digabung ke akun.
// - Perangkat yang sama dengan akun yang sama: data akun jadi acuan. Data lokal yang
//   hanya ada di perangkat ini dipertahankan HANYA kalau dibuat setelah sinkron terakhir
//   (kalau lebih lama, berarti sudah dihapus di perangkat lain).

const MAKS_HARI = 400;
const MAKS_BYTE_DOKUMEN = 800_000; // batas Firestore 1 MiB, sisakan ruang

const adalah = (x) => x && typeof x === "object" && !Array.isArray(x);
const teks = (x) => (Array.isArray(x) ? x.filter((v) => typeof v === "string") : []);
const urut = (arr, kunci) => [...arr].sort((a, b) => (b[kunci] || 0) - (a[kunci] || 0));

function gabungDaftar({ lokal, awan, akunSama, sejak, kunci, maks, warisi }) {
  const dariAwan = new Map(awan.map((x) => [x.id, x]));
  const dariLokal = new Map(lokal.map((x) => [x.id, x]));
  const hasil = [];
  for (const a of awan) {
    const l = dariLokal.get(a.id);
    // sama atau lebih baru di lokal -> pakai lokal (membawa gambar kecil yang tidak ikut ke akun)
    if (!l) hasil.push(a);
    else if ((l[kunci] || 0) >= (a[kunci] || 0)) hasil.push(l);
    else hasil.push(warisi ? warisi(a, l) : a);
  }
  for (const l of lokal) {
    if (dariAwan.has(l.id)) continue;
    if (!akunSama || (l[kunci] || 0) > sejak) hasil.push(l);
  }
  return urut(hasil, kunci).slice(0, maks);
}

// Versi akun menang (lebih baru dari perangkat lain): pesan yang sama di perangkat ini
// tetap membawa foto/PDF-nya, karena itu tidak pernah ikut ke akun.
function warisiLampiran(a, l) {
  const pesan = a.messages.map((m, i) => {
    const lm = l.messages[i];
    if (!lm || lm.role !== m.role || lm.text !== m.text) return m;
    const o = { ...m };
    if (lm.thumbs) o.thumbs = lm.thumbs;
    if (lm.lampiran) o.lampiran = lm.lampiran;
    return o;
  });
  return { ...a, messages: pesan };
}

export function gabungChat({ lokal, awan, akunSama, sejak, maks }) {
  return gabungDaftar({
    lokal,
    awan: awan.filter(chatSah),
    akunSama,
    sejak,
    kunci: "updatedAt",
    maks,
    warisi: warisiLampiran,
  });
}

export function gabungCatatan({ lokal, awan, akunSama, sejak, maks }) {
  return gabungDaftar({
    lokal,
    awan: awan.filter((c) => adalah(c) && typeof c.id === "string" && typeof c.text === "string"),
    akunSama,
    sejak,
    kunci: "waktu",
    maks,
  });
}

export const chatSah = (c) =>
  adalah(c) && typeof c.id === "string" && typeof c.title === "string" && Array.isArray(c.messages);

// Streak: gabungan (union) selalu aman karena hanya menambah hari; stok diambil yang terkecil
export function gabungStreak(a, b) {
  if (!adalah(a)) return adalah(b) ? b : a;
  if (!adalah(b)) return a;
  const union = (x, y) => [...new Set([...teks(x), ...teks(y)])].sort();
  return {
    hari: union(a.hari, b.hari).slice(-MAKS_HARI),
    beku: union(a.beku, b.beku).slice(-MAKS_HARI),
    hadiah: union(a.hadiah, b.hadiah).slice(-MAKS_HARI),
    stok: Math.min(Number.isInteger(a.stok) ? a.stok : 99, Number.isInteger(b.stok) ? b.stok : 99),
  };
}

export function pilihProfil(lokal, awan) {
  if (adalah(awan) && typeof awan.nama === "string" && awan.nama) {
    return { ...awan, foto: awan.foto || lokal?.foto || "" };
  }
  return lokal;
}

// Foto profil hanya ikut ke akun kalau berupa data kecil atau alamat https
// (alamat blob: hanya hidup di satu browser)
export function profilUntukAwan(p) {
  const foto = typeof p?.foto === "string" ? p.foto : "";
  const bolehFoto =
    (foto.startsWith("data:") && foto.length <= 200_000) || foto.startsWith("https://");
  return JSON.parse(JSON.stringify({ ...p, foto: bolehFoto ? foto : "" }));
}

export function chatUntukAwan(chat) {
  // foto/PDF (images/thumbs) tidak dikirim ke akun; hanya nama berkas dan sumber pencarian
  const pesan = chat.messages.map((m) => {
    const o = { role: m.role, text: String(m.text ?? "") };
    if (Array.isArray(m.thumbs) && m.thumbs.length) o.jumlahFoto = m.thumbs.length;
    else if (Number.isInteger(m.jumlahFoto) && m.jumlahFoto > 0) o.jumlahFoto = m.jumlahFoto;
    if (Array.isArray(m.berkas) && m.berkas.length) {
      o.berkas = m.berkas.slice(0, 3).map((b) => ({ nama: String(b.nama).slice(0, 80), ukuran: Number(b.ukuran) || 0 }));
    }
    if (Array.isArray(m.sumber) && m.sumber.length) {
      o.sumber = m.sumber.slice(0, 8).map((s) => ({ judul: String(s.judul).slice(0, 120), url: String(s.url) }));
    }
    if (typeof m.sugesti === "string" && m.sugesti) o.sugesti = m.sugesti;
    return o;
  });
  const ukuran = (x) => new TextEncoder().encode(JSON.stringify(x)).length;
  while (pesan.length > 2 && ukuran(pesan) > MAKS_BYTE_DOKUMEN) pesan.shift();
  return { id: chat.id, title: chat.title, asisten: chat.asisten || "belajar", updatedAt: chat.updatedAt || 0, messages: pesan };
}

export function catatanUntukAwan(c) {
  return JSON.parse(JSON.stringify({
    id: c.id, chatId: c.chatId ?? null, tanya: c.tanya ?? "", text: String(c.text).slice(0, 60_000), waktu: c.waktu || 0,
  }));
}

// Bandingkan daftar sekarang dengan yang sudah ada di akun.
// dasar: Map id -> versi (updatedAt / waktu). Hasil: apa yang perlu ditulis dan dihapus.
export function selisih(dasar, daftar, kunci) {
  const tulis = daftar.filter((x) => dasar.get(x.id) !== (x[kunci] || 0));
  const ada = new Set(daftar.map((x) => x.id));
  const hapus = [...dasar.keys()].filter((id) => !ada.has(id));
  return { tulis, hapus };
}

export const dasarDari = (daftar, kunci) => new Map(daftar.map((x) => [x.id, x[kunci] || 0]));
