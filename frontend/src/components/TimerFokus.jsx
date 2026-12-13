import { useEffect, useRef, useState } from "react";

// Timer belajar: fokus 25 menit, lalu istirahat 5 menit.
// Waktu dihitung dari jam sungguhan (bukan menghitung detik), jadi tetap
// akurat walau tab di latar belakang dan browser menahan timer.

const DURASI = { fokus: 25 * 60, istirahat: 5 * 60 };
const NAMA = { fokus: "Fokus", istirahat: "Istirahat" };

function format(detik) {
  const m = String(Math.floor(detik / 60)).padStart(2, "0");
  const s = String(detik % 60).padStart(2, "0");
  return `${m}:${s}`;
}

// Dua nada pendek tanda sesi selesai
function bunyi() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    [660, 880].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * 0.22;
      osc.type = "sine";
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
    setTimeout(() => ctx.close().catch(() => {}), 900);
  } catch {
    /* audio diblokir: abaikan */
  }
}

const IkonMain = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
  </svg>
);
const IkonJeda = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);
const IkonUlang = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 11a8 8 0 1 0-2.3 5.7" />
    <path d="M20 4v7h-7" />
  </svg>
);

export default function TimerFokus({ onFokusSelesai }) {
  const [mode, setMode] = useState("fokus");
  const [tampil, setTampil] = useState(DURASI.fokus); // detik yang terlihat
  const [berakhir, setBerakhir] = useState(null);     // jam selesai (ms) saat berjalan
  const [kilat, setKilat] = useState(false);          // sorotan singkat saat selesai
  const [kabar, setKabar] = useState("");             // untuk pembaca layar
  const judulAsli = useRef(null);
  const lapor = useRef(onFokusSelesai);
  lapor.current = onFokusSelesai;

  const jalan = berakhir !== null;
  const total = DURASI[mode];
  const progres = 1 - tampil / total;

  // Hitung mundur dari jam sungguhan
  useEffect(() => {
    if (!jalan) return;
    const id = setInterval(() => {
      const sisa = Math.ceil((berakhir - Date.now()) / 1000);
      if (sisa > 0) {
        setTampil(sisa);
        return;
      }
      const berikut = mode === "fokus" ? "istirahat" : "fokus";
      bunyi();
      if (mode === "fokus") lapor.current?.();
      setBerakhir(null);
      setMode(berikut);
      setTampil(DURASI[berikut]);
      setKilat(true);
      setKabar(
        mode === "fokus"
          ? "Sesi fokus selesai. Waktunya istirahat."
          : "Istirahat selesai. Siap fokus lagi."
      );
    }, 250);
    return () => clearInterval(id);
  }, [jalan, berakhir, mode]);

  useEffect(() => {
    if (!kilat) return;
    const id = setTimeout(() => setKilat(false), 1400);
    return () => clearTimeout(id);
  }, [kilat]);

  // Sisa waktu juga tampil di judul tab
  useEffect(() => {
    if (judulAsli.current === null) judulAsli.current = document.title;
    document.title = jalan ? `${format(tampil)} · ${NAMA[mode]}` : judulAsli.current;
  }, [jalan, tampil, mode]);
  useEffect(() => () => {
    if (judulAsli.current !== null) document.title = judulAsli.current;
  }, []);

  function mulaiJeda() {
    setKabar("");
    if (jalan) {
      setBerakhir(null);
    } else {
      setBerakhir(Date.now() + tampil * 1000);
    }
  }

  function ulang() {
    setBerakhir(null);
    setTampil(DURASI[mode]);
    setKabar("");
  }

  function gantiMode() {
    const berikut = mode === "fokus" ? "istirahat" : "fokus";
    setBerakhir(null);
    setMode(berikut);
    setTampil(DURASI[berikut]);
    setKabar("");
  }

  const bisaUlang = jalan || tampil !== total;

  return (
    <div
      className={`timer${jalan ? " jalan" : ""}${kilat ? " kilat" : ""}`}
      data-mode={mode}
      style={{ "--p": progres }}
      role="group"
      aria-label="Timer fokus"
    >
      <button
        type="button"
        className="timer-mode"
        onClick={gantiMode}
        title={`Ganti ke ${NAMA[mode === "fokus" ? "istirahat" : "fokus"]}`}
      >
        {NAMA[mode]}
      </button>
      <span className="timer-waktu" role="timer" aria-label={`Sisa waktu ${format(tampil)}`}>
        {format(tampil)}
      </span>
      <button
        type="button"
        className="timer-btn"
        onClick={mulaiJeda}
        aria-label={jalan ? "Jeda timer" : "Mulai timer"}
      >
        {jalan ? <IkonJeda /> : <IkonMain />}
      </button>
      {bisaUlang && (
        <button type="button" className="timer-btn" onClick={ulang} aria-label="Ulangi timer">
          <IkonUlang />
        </button>
      )}
      <span className="sr-only" aria-live="polite">{kabar}</span>
    </div>
  );
}