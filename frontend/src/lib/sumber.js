// Backend menaruh daftar sumber pencarian di ujung aliran, setelah karakter pemisah.
const PEMISAH = "\x1e";

const aman = (u) => {
  try {
    const x = new URL(u);
    return x.protocol === "https:" || x.protocol === "http:";
  } catch {
    return false;
  }
};

export function pisahJawaban(mentah) {
  const i = mentah.indexOf(PEMISAH);
  if (i < 0) return { text: mentah };
  const hasil = { text: mentah.slice(0, i) };
  try {
    const d = JSON.parse(mentah.slice(i + 1));
    const sumber = (Array.isArray(d.sumber) ? d.sumber : [])
      .filter((s) => s && typeof s.url === "string" && aman(s.url))
      .slice(0, 8)
      .map((s) => ({ judul: String(s.judul || s.url).slice(0, 120), url: s.url }));
    if (sumber.length) hasil.sumber = sumber;
    if (typeof d.sugesti === "string" && d.sugesti && d.sugesti.length <= 20000) hasil.sugesti = d.sugesti;
  } catch {
    /* data sumber belum lengkap atau rusak: abaikan, teks tetap tampil */
  }
  return hasil;
}

// Dokumen kecil untuk iframe "Saran penelusuran" milik Google (tanpa skrip, tautan buka di tab baru)
export const dokumenSugesti = (html) =>
  `<!doctype html><meta charset="utf-8"><base target="_blank"><meta name="color-scheme" content="light dark"><style>body{margin:0;background:transparent}</style>${html}`;
