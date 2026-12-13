import { useRef, useState } from "react";
import Tombol from "./Tombol";
import { unggahFoto } from "../lib/foto";

const LEVEL = [
  { key: "pemula", judul: "Pemula", ket: "Baru mulai, butuh penjelasan dasar" },
  { key: "menengah", judul: "Menengah", ket: "Paham dasar, ingin lebih dalam" },
  { key: "mahir", judul: "Mahir", ket: "Ingin pembahasan teknis dan ringkas" },
];

const GAYA = [
  { key: "singkat", judul: "Singkat & padat", ket: "Langsung ke inti" },
  { key: "detail", judul: "Detail & lengkap", ket: "Penjelasan menyeluruh" },
  { key: "analogi", judul: "Santai dengan analogi", ket: "Perumpamaan sehari-hari" },
  { key: "langkah", judul: "Langkah demi langkah", ket: "Berurutan dan terstruktur" },
];

const MINAT = [
  "Python", "Matematika", "Bahasa Inggris", "AI",
  "Sains", "Desain", "Bisnis", "Sejarah",
];

const JUDUL = [
  "Selamat datang!",
  "Seberapa jauh belajarmu?",
  "Gaya belajar favoritmu?",
  "Topik yang kamu minati?",
];
const SUB = [
  "Siapa namamu? Foto profil boleh ditambahkan (opsional).",
  "Ini membantu AI menyesuaikan tingkat penjelasan.",
  "Pilih cara penjelasan yang paling nyaman buatmu.",
  "Boleh pilih beberapa, atau lewati saja.",
];

const TOTAL = 4;

export default function Onboarding({ awal, onSelesai, onBatal }) {
  const [langkah, setLangkah] = useState(0);
  const [nama, setNama] = useState(awal?.nama || "");
  const [foto, setFoto] = useState(awal?.foto || "");
  const [level, setLevel] = useState(awal?.level || "");
  const [gaya, setGaya] = useState(awal?.gaya || "");
  const [minat, setMinat] = useState(awal?.minat || []);
  const [sibukFoto, setSibukFoto] = useState(false);
  const [errFoto, setErrFoto] = useState("");
  const fileRef = useRef(null);

  const bisaLanjut = langkah === 0 ? nama.trim().length > 0 && !sibukFoto : true;
  const terakhir = langkah === TOTAL - 1;
  const inisial = (nama.trim().charAt(0) || "?").toUpperCase();

  function lanjut() {
    if (!bisaLanjut) return;
    if (terakhir) {
      onSelesai({ nama: nama.trim().slice(0, 40), foto, level, gaya, minat });
    } else {
      setLangkah(langkah + 1);
    }
  }

  function toggleMinat(m) {
    setMinat((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  }

  async function pilihFoto(e) {
    const berkas = e.target.files?.[0];
    e.target.value = "";
    if (!berkas) return;
    setErrFoto("");
    setSibukFoto(true);
    try {
      setFoto(await unggahFoto(berkas));
    } catch (err) {
      setErrFoto(err.message || "Foto gagal diproses.");
    } finally {
      setSibukFoto(false);
    }
  }

  return (
    <div className="ob">
      <div className="ob-card">
        <div className="ob-progress" aria-hidden="true">
          {Array.from({ length: TOTAL }).map((_, i) => (
            <span key={i} className={`ob-dot${i <= langkah ? " on" : ""}`} />
          ))}
        </div>

        <div className="ob-step" key={langkah}>
          <h1 className="ob-title">{JUDUL[langkah]}</h1>
          <p className="ob-sub">{SUB[langkah]}</p>

          {langkah === 0 && (
            <>
              <div className="ob-foto">
                <button
                  type="button"
                  className="ob-foto-btn"
                  onClick={() => fileRef.current?.click()}
                  disabled={sibukFoto}
                  aria-label="Pilih foto profil"
                >
                  {foto ? (
                    <img src={foto} alt="Foto profil" />
                  ) : (
                    <span className="ob-foto-inisial">{inisial}</span>
                  )}
                  <span className="ob-foto-kamera" aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 8h3l2-2.5h6L17 8h3v11H4z" />
                      <circle cx="12" cy="13" r="3.2" />
                    </svg>
                  </span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  hidden
                  onChange={pilihFoto}
                />
                <div className="ob-foto-aksi">
                  <button
                    type="button"
                    className="ob-link"
                    onClick={() => fileRef.current?.click()}
                    disabled={sibukFoto}
                  >
                    {sibukFoto ? "Memproses..." : foto ? "Ganti foto" : "Tambah foto"}
                  </button>
                  {foto && !sibukFoto && (
                    <button type="button" className="ob-link" onClick={() => setFoto("")}>
                      Hapus
                    </button>
                  )}
                </div>
                {errFoto && <div className="ob-err">{errFoto}</div>}
              </div>

              <input
                className="ob-input"
                autoFocus
                maxLength={40}
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && lanjut()}
                placeholder="Contoh: Ranz"
              />
            </>
          )}

          {langkah === 1 && (
            <div className="ob-grid">
              {LEVEL.map((o) => (
                <button
                  key={o.key}
                  className={`ob-opt${level === o.key ? " sel" : ""}`}
                  onClick={() => setLevel(o.key)}
                >
                  <span className="ob-opt-judul">{o.judul}</span>
                  <span className="ob-opt-ket">{o.ket}</span>
                </button>
              ))}
            </div>
          )}

          {langkah === 2 && (
            <div className="ob-grid">
              {GAYA.map((o) => (
                <button
                  key={o.key}
                  className={`ob-opt${gaya === o.key ? " sel" : ""}`}
                  onClick={() => setGaya(o.key)}
                >
                  <span className="ob-opt-judul">{o.judul}</span>
                  <span className="ob-opt-ket">{o.ket}</span>
                </button>
              ))}
            </div>
          )}

          {langkah === 3 && (
            <div className="ob-chips">
              {MINAT.map((m) => (
                <button
                  key={m}
                  className={`ob-chip${minat.includes(m) ? " sel" : ""}`}
                  onClick={() => toggleMinat(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="ob-actions">
          <div className="ob-left">
            {langkah > 0 ? (
              <button className="ob-ghost" onClick={() => setLangkah(langkah - 1)}>
                Kembali
              </button>
            ) : onBatal ? (
              <button className="ob-ghost" onClick={onBatal}>Batal</button>
            ) : null}
          </div>
          <Tombol size="md" onClick={lanjut} disabled={!bisaLanjut}>
            {terakhir ? "Mulai belajar" : "Lanjut"}
          </Tombol>
        </div>
      </div>
    </div>
  );
}