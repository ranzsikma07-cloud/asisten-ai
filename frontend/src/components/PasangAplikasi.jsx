import { useEffect, useRef, useState } from "react";

// Tombol "Pasang aplikasi" di samping foto profil.
// Di Android (Chrome), browser memberi izin lewat peristiwa beforeinstallprompt:
// kalau ada, tombol langsung memunculkan dialog pasang bawaan browser.
// Kalau tidak ada (iPhone, Firefox, atau alamat belum https), tombol menampilkan petunjuk manual.

function sudahTerpasang() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    window.navigator.standalone === true
  );
}

function perangkatApple() {
  const ua = navigator.userAgent || "";
  return /iphone|ipad|ipod/i.test(ua) || (/mac/i.test(ua) && navigator.maxTouchPoints > 1);
}

const IkonPasang = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="6.5" y="2.5" width="11" height="19" rx="2.6" />
    <path d="M12 8v6" />
    <path d="M9.4 11.6L12 14.2l2.6-2.6" />
    <path d="M10.6 18.4h2.8" />
  </svg>
);

export default function PasangAplikasi() {
  const [tawaran, setTawaran] = useState(null); // peristiwa beforeinstallprompt
  const [terpasang, setTerpasang] = useState(sudahTerpasang);
  const [buka, setBuka] = useState(false);
  const akar = useRef(null);

  useEffect(() => {
    const siap = (e) => {
      e.preventDefault();
      setTawaran(e);
    };
    const selesai = () => {
      setTerpasang(true);
      setTawaran(null);
      setBuka(false);
    };
    window.addEventListener("beforeinstallprompt", siap);
    window.addEventListener("appinstalled", selesai);
    return () => {
      window.removeEventListener("beforeinstallprompt", siap);
      window.removeEventListener("appinstalled", selesai);
    };
  }, []);

  // Tutup petunjuk saat klik di luar atau tekan Esc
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

  if (terpasang) return null;

  async function klik() {
    if (!tawaran) {
      setBuka((v) => !v);
      return;
    }
    try {
      tawaran.prompt();
      await tawaran.userChoice;
    } catch {
      /* dialog ditutup: abaikan */
    }
    setTawaran(null); // peristiwa ini hanya bisa dipakai sekali
  }

  const apple = perangkatApple();
  const aman = window.isSecureContext;

  return (
    <div className="pasang" ref={akar}>
      <button
        type="button"
        className={`pasang-btn${tawaran ? " siap" : ""}`}
        onClick={klik}
        aria-label="Pasang sebagai aplikasi"
        aria-expanded={buka}
        title="Pasang sebagai aplikasi"
      >
        <IkonPasang />
      </button>

      {buka && (
        <div className="pasang-panel" role="dialog" aria-label="Cara memasang aplikasi">
          <h3 className="pasang-judul">Pasang sebagai aplikasi</h3>
          {!aman ? (
            <p className="pasang-teks">
              Aplikasi hanya bisa dipasang lewat alamat https. Buka situs ini lewat alamat https, lalu coba lagi.
            </p>
          ) : apple ? (
            <ol className="pasang-langkah">
              <li>Ketuk tombol Bagikan di Safari.</li>
              <li>Pilih Tambahkan ke Layar Utama.</li>
              <li>Ketuk Tambah.</li>
            </ol>
          ) : (
            <ol className="pasang-langkah">
              <li>Buka menu titik tiga di Chrome.</li>
              <li>Pilih Pasang aplikasi, atau Tambahkan ke layar utama.</li>
              <li>Ketuk Pasang.</li>
            </ol>
          )}
          <p className="pasang-teks">Setelah terpasang, Asisten Belajar terbuka layar penuh seperti aplikasi biasa.</p>
        </div>
      )}
    </div>
  );
}
