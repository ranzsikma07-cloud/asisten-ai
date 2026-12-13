import { memo, useEffect, useRef, useState } from "react";
import CrystalizedBall from "./CrystalizedBall";
import HalftoneReveal from "./HalftoneReveal";
import RotatingText from "./RotatingText";
import FonGalaxy from "./FonGalaxy";

// Layar pemuat: tampil sekitar 4,5 detik, lalu masuk sendiri ke aplikasi
const DURASI_MUAT = 4500;
const TAHAP = ["Membuka buku catatan", "Menyalakan api belajar", "Siap belajar"];

const TEKS_PUTAR = ["Python", "Matematika", "Bahasa Inggris", "Sains", "apa saja"];

// Judul digambar ke kanvas lalu dipakai sebagai "foto" untuk efek halftone
function buatGambarJudul(teks) {
  const w = 1440;
  const h = 300;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "800 190px 'Plus Jakarta Sans', 'Plus Jakarta Sans Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.5, "#e3ebff");
  grad.addColorStop(1, "#a9bbff");
  g.fillStyle = grad;
  g.fillText(teks, w / 2, h / 2 + 8);
  return c.toDataURL("image/png");
}

const Bola = memo(function Bola() {
  return (
    <CrystalizedBall
      preset="frost"
      color="#8fa4ff"
      theme="dark"
      interactive
      intro
      particleCount={9000}
    />
  );
});

const JudulHalftone = memo(function JudulHalftone({ src }) {
  return (
    <HalftoneReveal
      src={src}
      fit="contain"
      mode="mono"
      shape="dot"
      cellSize={5}
      inkColor="#e8eeff"
      paperColor="#000000"
      revealRadius={150}
      softness={0.7}
      linger={1.4}
      wander
      clickBurst
      intro
    />
  );
});

export default function Splash({ onMasuk }) {
  // Tunggu font judul siap supaya gambar halftone memakai huruf yang benar
  const [gambar, setGambar] = useState("");
  useEffect(() => {
    let batal = false;
    const siap = document.fonts?.load
      ? document.fonts.load("800 190px 'Plus Jakarta Sans'").catch(() => {})
      : Promise.resolve();
    siap.finally(() => {
      if (!batal) setGambar(buatGambarJudul("Asisten AI"));
    });
    return () => {
      batal = true;
    };
  }, []);
  const [keluar, setKeluar] = useState(false);
  const [tahap, setTahap] = useState(0);
  const sudah = useRef(false);
  const timer = useRef(null);

  function masuk() {
    if (sudah.current) return;
    sudah.current = true;
    setKeluar(true);
    timer.current = setTimeout(onMasuk, 500);
  }

  // Masuk otomatis setelah pemuatan selesai, dan ganti teks tahap di tengah jalan
  useEffect(() => {
    const selesai = setTimeout(masuk, DURASI_MUAT);
    const langkah = DURASI_MUAT / TAHAP.length;
    const ganti = TAHAP.slice(1).map((_, i) =>
      setTimeout(() => setTahap(i + 1), langkah * (i + 1))
    );
    return () => {
      clearTimeout(selesai);
      ganti.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Enter") masuk();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`splash${keluar ? " keluar" : ""}`}>
      <div className="splash-bg">
        <FonGalaxy />
      </div>
      <div className="splash-vignette" />

      <div className="splash-ball">
        <Bola />
      </div>

      <div className="splash-title">
        {gambar && <JudulHalftone src={gambar} />}
      </div>

      <div className="splash-tag">
        <span>Teman belajar untuk</span>
        <RotatingText
          texts={TEKS_PUTAR}
          mainClassName="splash-rot"
          staggerFrom="last"
          staggerDuration={0.025}
          rotationInterval={2200}
        />
      </div>

      <div className="splash-muat" role="progressbar" aria-label="Memuat aplikasi" aria-valuetext={TAHAP[tahap]}>
        <div className="splash-muat-bar">
          <div className="splash-muat-isi" style={{ animationDuration: `${DURASI_MUAT}ms` }} />
        </div>
        <p className="splash-muat-teks">{TAHAP[tahap]}</p>
      </div>

      <button type="button" className="splash-lewati" onClick={masuk}>
        Lewati
      </button>
    </div>
  );
}