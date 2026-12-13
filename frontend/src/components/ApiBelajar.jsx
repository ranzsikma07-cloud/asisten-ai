import { useEffect, useId, useRef, useState } from "react";
import { STOK_MAKS, mingguIni } from "../lib/streak";

// Lencana api belajar di header: angka hari beruntun, klik untuk lihat minggu ini.

const JALUR_API =
  "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z";

export function Api({ nyala, ukuran = 22 }) {
  const id = useId();
  return (
    <svg
      className={`api-ikon${nyala ? " nyala" : ""}`}
      width={ukuran}
      height={ukuran}
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e5484d" />
          <stop offset="0.55" stopColor="#ff9a3c" />
          <stop offset="1" stopColor="#ffe45c" />
        </linearGradient>
      </defs>
      <path
        d={JALUR_API}
        fill={nyala ? `url(#${id})` : "none"}
        stroke={nyala ? "var(--ink-tetap)" : "currentColor"}
        strokeWidth={nyala ? 1.5 : 2}
      />
    </svg>
  );
}

// Kepingan salju: ikon pembeku api
export function Salju({ ukuran = 18, penuh = true }) {
  const lengan = (
    <>
      <path d="M12 3v18" />
      <path d="M9.4 5.6L12 8l2.6-2.4" />
      <path d="M9.4 18.4L12 16l2.6 2.4" />
    </>
  );
  return (
    <svg
      className={`salju-ikon${penuh ? " penuh" : ""}`}
      width={ukuran}
      height={ukuran}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <g>{lengan}</g>
      <g transform="rotate(60 12 12)">{lengan}</g>
      <g transform="rotate(120 12 12)">{lengan}</g>
    </svg>
  );
}

function kalimat({ streak, hariIniAktif, pernah }) {
  if (hariIniAktif) return "Api menyala hari ini. Datang lagi besok supaya terus menyala.";
  if (streak > 0) return "Belajar hari ini supaya apinya tidak padam.";
  if (pernah) return "Apinya padam. Mulai lagi hari ini.";
  return "Belum ada api. Tanya sesuatu hari ini untuk menyalakannya.";
}

export default function ApiBelajar({ st, info }) {
  const [buka, setBuka] = useState(false);
  const akar = useRef(null);
  const judulId = useId();
  const minggu = mingguIni(st);
  const nyala = info.hariIniAktif;

  // Tutup saat klik di luar atau tekan Esc
  useEffect(() => {
    if (!buka) return;
    const luar = (e) => {
      if (akar.current && !akar.current.contains(e.target)) setBuka(false);
    };
    const esc = (e) => e.key === "Escape" && setBuka(false);
    document.addEventListener("pointerdown", luar);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", luar);
      document.removeEventListener("keydown", esc);
    };
  }, [buka]);

  return (
    <div className="api" ref={akar}>
      <button
        type="button"
        className={`api-btn${nyala ? " nyala" : info.streak > 0 ? " hidup" : ""}`}
        onClick={() => setBuka((v) => !v)}
        aria-expanded={buka}
        aria-label={`Api belajar: ${info.streak} hari beruntun`}
      >
        <Api nyala={nyala} />
        <span className="api-angka">{info.streak}</span>
      </button>

      {buka && (
        <div className="api-panel" role="dialog" aria-labelledby={judulId}>
          <div className="api-atas">
            <Api nyala={nyala} ukuran={44} />
            <div>
              <div className="api-besar" id={judulId}>
                {info.streak} hari
              </div>
              <div className="api-ket">beruntun</div>
            </div>
          </div>

          <p className="api-kabar">{kalimat(info)}</p>

          <ol className="api-minggu" aria-label="Tujuh hari terakhir">
            {minggu.map((h) => (
              <li
                key={h.kunci}
                className={`api-hari${h.aktif ? " aktif" : ""}${h.beku ? " beku" : ""}${h.hariIni ? " ini" : ""}`}
              >
                <span
                  className="api-bulat"
                  aria-label={`${h.panjang}: ${h.aktif ? "belajar" : h.beku ? "dijaga pembeku api" : "belum belajar"}`}
                >
                  {h.aktif && <Api nyala ukuran={16} />}
                  {h.beku && <Salju ukuran={16} />}
                </span>
                <span className="api-nama" aria-hidden="true">{h.singkat}</span>
              </li>
            ))}
          </ol>

          <div className="api-rekor">
            Rekor terbaik <strong>{info.terbaik} hari</strong>
          </div>

          <div className="beku-baris">
            <div className="beku-slot" role="img" aria-label={`Pembeku api: ${info.stok} dari ${STOK_MAKS}`}>
              {Array.from({ length: STOK_MAKS }, (_, i) => (
                <span key={i} className={`beku-kotak${i < info.stok ? " isi" : ""}`}>
                  <Salju ukuran={18} penuh={i < info.stok} />
                </span>
              ))}
            </div>
            <div>
              <div className="beku-judul">Pembeku api: {info.stok}</div>
              <div className="beku-ket">
                {info.stok > 0
                  ? "Dipakai otomatis kalau kamu melewatkan satu hari."
                  : "Habis. Dapat satu lagi setiap kelipatan 7 hari beruntun."}
              </div>
            </div>
          </div>

          <p className="api-aturan">
            Satu hari dihitung kalau kamu mengirim pertanyaan, menyelesaikan kuis, atau menamatkan satu sesi fokus.
            {info.stok < STOK_MAKS && info.streak > 0
              ? ` ${info.hariKeHadiah} hari lagi untuk dapat pembeku api.`
              : ""}
          </p>
        </div>
      )}
    </div>
  );
}
