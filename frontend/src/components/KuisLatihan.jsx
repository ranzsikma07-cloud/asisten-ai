import { authFetch } from "../lib/akun";
import { useEffect, useRef, useState } from "react";
import Tombol from "./Tombol";
import LatticeLoader from "./LatticeLoader";

// Kuis latihan dari satu jawaban. Soal dibuat oleh backend yang sama dengan chat:
// kita minta JSON, lalu memeriksa bentuknya sebelum dipakai.

const HURUF = ["A", "B", "C", "D", "E"];

function buatPermintaan(jawaban) {
  return `Buat kuis latihan dari materi di bawah. Balas HANYA dengan JSON valid, tanpa teks lain dan tanpa blok kode, dengan bentuk:
{"soal":[{"tanya":"...","pilihan":["...","...","...","..."],"benar":0,"penjelasan":"..."}]}

Aturan:
- Tepat 5 soal pilihan ganda, masing-masing 4 pilihan.
- "benar" adalah nomor pilihan yang benar, dimulai dari 0.
- "penjelasan" cukup satu atau dua kalimat.
- Soal hanya menanyakan hal yang ada di materi.
- Gunakan bahasa Indonesia.

Materi:
"""
${jawaban}
"""`;
}

// Ambil JSON dari balasan, walau dibungkus blok kode atau teks pembuka
function ambilJson(teks) {
  const awal = teks.indexOf("{");
  const akhir = teks.lastIndexOf("}");
  if (awal < 0 || akhir <= awal) throw new Error("Balasan bukan JSON");
  return JSON.parse(teks.slice(awal, akhir + 1));
}

function acak(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Pilihan seperti "Semua benar" harus tetap di tempatnya, jadi tidak diacak
const BERGANTUNG_URUTAN = /semua (jawaban )?(di atas|benar|salah)|tidak ada (jawaban|yang benar)|kecuali/i;

function rapikan(data) {
  const daftar = Array.isArray(data?.soal) ? data.soal : [];
  const sah = [];
  for (const s of daftar) {
    if (typeof s?.tanya !== "string" || !s.tanya.trim()) continue;
    if (!Array.isArray(s.pilihan) || s.pilihan.length < 2 || s.pilihan.length > 5) continue;
    if (!s.pilihan.every((p) => typeof p === "string" && p.trim())) continue;
    if (!Number.isInteger(s.benar) || s.benar < 0 || s.benar >= s.pilihan.length) continue;

    let pilihan = s.pilihan.map((teks, i) => ({ teks: teks.trim(), benar: i === s.benar }));
    if (!pilihan.some((p) => BERGANTUNG_URUTAN.test(p.teks))) pilihan = acak(pilihan);
    sah.push({
      tanya: s.tanya.trim(),
      pilihan,
      penjelasan: typeof s.penjelasan === "string" ? s.penjelasan.trim() : "",
    });
  }
  if (sah.length < 3) throw new Error("Soal terlalu sedikit");
  return sah.slice(0, 8);
}

function komentar(skor, total) {
  const r = skor / total;
  if (r >= 0.8) return "Kamu sudah paham materi ini.";
  if (r >= 0.5) return "Sebagian besar sudah benar. Ulangi bagian yang masih salah.";
  return "Baca lagi jawabannya, lalu coba kuis ini sekali lagi.";
}

const IkonCentang = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const IkonSilang = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export default function KuisLatihan({ jawaban, judul, profil, apiUrl, onSelesai, onTutup }) {
  const [fase, setFase] = useState("memuat"); // memuat | main | hasil | gagal
  const [soal, setSoal] = useState([]);
  const [no, setNo] = useState(0);
  const [pilih, setPilih] = useState(null); // indeks pilihan yang diklik
  const [hasil, setHasil] = useState([]);   // true/false per soal
  const [percobaan, setPercobaan] = useState(0);
  const panelRef = useRef(null);
  const sudahLapor = useRef(false);

  // Minta soal ke backend
  useEffect(() => {
    const kontrol = new AbortController();
    let batal = false;
    setFase("memuat");
    (async () => {
      try {
        const res = await authFetch(apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [{ role: "user", text: buatPermintaan(jawaban) }],
            profile: profil
              ? { nama: profil.nama, level: profil.level, gaya: profil.gaya, minat: profil.minat }
              : null,
          }),
          signal: kontrol.signal,
        });
        if (!res.ok || !res.body) throw new Error("Server error");
        const pembaca = res.body.getReader();
        const dekoder = new TextDecoder();
        let teks = "";
        while (true) {
          const { done, value } = await pembaca.read();
          if (done) break;
          teks += dekoder.decode(value, { stream: true });
        }
        const daftar = rapikan(ambilJson(teks));
        if (batal) return;
        setSoal(daftar);
        setNo(0);
        setPilih(null);
        setHasil([]);
        sudahLapor.current = false;
        setFase("main");
      } catch (err) {
        if (err.name === "AbortError" || batal) return;
        setFase("gagal");
      }
    })();
    return () => {
      batal = true;
      kontrol.abort();
    };
  }, [apiUrl, jawaban, profil, percobaan]);

  // Fokus ke panel dan tutup dengan Esc
  useEffect(() => {
    panelRef.current?.focus();
    const esc = (e) => e.key === "Escape" && onTutup();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onTutup]);

  const skor = hasil.filter(Boolean).length;

  // Lapor sekali saat kuis selesai (dipakai untuk api belajar)
  useEffect(() => {
    if (fase === "hasil" && !sudahLapor.current) {
      sudahLapor.current = true;
      onSelesai?.(skor, soal.length);
    }
  }, [fase, skor, soal.length, onSelesai]);

  function jawab(i) {
    if (pilih !== null) return;
    setPilih(i);
    setHasil((h) => [...h, soal[no].pilihan[i].benar]);
  }

  function lanjut() {
    if (no + 1 >= soal.length) {
      setFase("hasil");
    } else {
      setNo(no + 1);
      setPilih(null);
    }
  }

  function ulangi() {
    setNo(0);
    setPilih(null);
    setHasil([]);
    sudahLapor.current = false;
    // acak ulang urutan pilihan
    setSoal((s) => s.map((x) => ({ ...x, pilihan: BERGANTUNG_URUTAN.test(x.pilihan.map((p) => p.teks).join(" ")) ? x.pilihan : acak(x.pilihan) })));
    setFase("main");
  }

  const s = soal[no];
  const salahSemua = soal
    .map((x, i) => ({ x, i }))
    .filter(({ i }) => hasil[i] === false);

  return (
    <div className="kuis-lapis" onMouseDown={(e) => e.target === e.currentTarget && onTutup()}>
      <section
        className="kuis"
        role="dialog"
        aria-modal="true"
        aria-labelledby="kuis-judul"
        tabIndex={-1}
        ref={panelRef}
      >
        <header className="kuis-kepala">
          <div>
            <h2 className="kuis-judul" id="kuis-judul">Kuis latihan</h2>
            {judul && <p className="kuis-sumber">{judul}</p>}
          </div>
          <button className="kuis-tutup" onClick={onTutup} aria-label="Tutup kuis">
            <IkonSilang />
          </button>
        </header>

        {fase === "memuat" && (
          <div className="kuis-tengah">
            <LatticeLoader label="Menyusun soal" status="working" pattern="orbit" grid={3} cellSize={7} fontSize={15} />
            <p className="kuis-ket">Soal dibuat dari jawaban ini, biasanya butuh beberapa detik.</p>
            <button className="kuis-link" onClick={onTutup}>Batal</button>
          </div>
        )}

        {fase === "gagal" && (
          <div className="kuis-tengah">
            <p className="kuis-gagal">Soal belum bisa dibuat.</p>
            <p className="kuis-ket">Periksa koneksi ke server, lalu coba lagi. Kalau terus gagal, coba kuis dari jawaban lain.</p>
            <div className="kuis-aksi">
              <Tombol onClick={() => setPercobaan((n) => n + 1)}>Coba lagi</Tombol>
              <button className="kuis-link" onClick={onTutup}>Tutup</button>
            </div>
          </div>
        )}

        {fase === "main" && s && (
          <div className="kuis-isi">
            <div className="kuis-progres" role="progressbar" aria-valuemin={1} aria-valuemax={soal.length} aria-valuenow={no + 1} aria-label={`Soal ${no + 1} dari ${soal.length}`}>
              {soal.map((_, i) => (
                <span
                  key={i}
                  className={`kuis-dot${i < no || (i === no && pilih !== null) ? (hasil[i] ? " benar" : " salah") : i === no ? " kini" : ""}`}
                />
              ))}
            </div>
            <p className="kuis-no">Soal {no + 1} dari {soal.length}</p>
            <h3 className="kuis-tanya" key={no}>{s.tanya}</h3>

            <div className="kuis-opsi-daftar">
              {s.pilihan.map((p, i) => {
                const terpilih = pilih === i;
                const kelas =
                  pilih === null ? "" : p.benar ? " benar" : terpilih ? " salah" : " pudar";
                return (
                  <button
                    key={i}
                    className={`kuis-opsi${kelas}`}
                    onClick={() => jawab(i)}
                    disabled={pilih !== null}
                    aria-pressed={terpilih}
                  >
                    <span className="kuis-huruf">{HURUF[i]}</span>
                    <span className="kuis-opsi-teks">{p.teks}</span>
                    {pilih !== null && p.benar && <span className="kuis-tanda"><IkonCentang /></span>}
                    {terpilih && !p.benar && <span className="kuis-tanda"><IkonSilang /></span>}
                  </button>
                );
              })}
            </div>

            <div aria-live="polite">
              {pilih !== null && (
                <div className={`kuis-umpan ${s.pilihan[pilih].benar ? "benar" : "salah"}`}>
                  <strong>{s.pilihan[pilih].benar ? "Benar." : "Belum tepat."}</strong>{" "}
                  {s.penjelasan || (s.pilihan[pilih].benar ? "" : `Jawaban yang benar: ${s.pilihan.find((p) => p.benar).teks}`)}
                </div>
              )}
            </div>

            <div className="kuis-aksi">
              {pilih !== null && (
                <Tombol onClick={lanjut}>{no + 1 >= soal.length ? "Lihat hasil" : "Soal berikutnya"}</Tombol>
              )}
            </div>
          </div>
        )}

        {fase === "hasil" && (
          <div className="kuis-isi">
            <div className="kuis-skor">
              <span className="kuis-skor-angka">{skor}</span>
              <span className="kuis-skor-dari">dari {soal.length} benar</span>
            </div>
            <p className="kuis-komentar">{komentar(skor, soal.length)}</p>

            {salahSemua.length > 0 && (
              <div className="kuis-ulas">
                <h3 className="kuis-ulas-judul">Yang perlu diulang</h3>
                <ul>
                  {salahSemua.map(({ x, i }) => (
                    <li key={i}>
                      <span className="kuis-ulas-tanya">{x.tanya}</span>
                      <span className="kuis-ulas-benar">Jawaban: {x.pilihan.find((p) => p.benar).teks}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="kuis-aksi">
              <Tombol onClick={ulangi}>Ulangi kuis</Tombol>
              <button className="kuis-link" onClick={onTutup}>Tutup</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
