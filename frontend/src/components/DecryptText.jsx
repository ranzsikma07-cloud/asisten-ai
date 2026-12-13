import { useEffect, useState } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+=<>?!";

export default function DecryptText({ text, duration = 1100, className = "" }) {
  const [out, setOut] = useState(text);

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setOut(text);
      return undefined;
    }
    const huruf = [...text];
    const mulai = performance.now();
    // Tiap huruf punya waktu "terbuka" sendiri: kira-kira kiri ke kanan, sedikit acak
    const buka = huruf.map(
      (_, i) => (i / huruf.length) * duration * 0.7 + Math.random() * duration * 0.3
    );
    let raf;
    const tick = (now) => {
      const t = now - mulai;
      let selesai = true;
      const hasil = huruf
        .map((ch, i) => {
          if (ch === " ") return " ";
          if (t >= buka[i]) return ch;
          selesai = false;
          return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        })
        .join("");
      setOut(hasil);
      if (!selesai) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, duration]);

  // Teks asli tak terlihat menjaga lebar; teks acak ditimpa di atasnya
  return (
    <span className={`decrypt ${className}`} aria-label={text}>
      <span className="decrypt-ghost" aria-hidden="true">{text}</span>
      <span className="decrypt-live" aria-hidden="true">{out}</span>
    </span>
  );
}