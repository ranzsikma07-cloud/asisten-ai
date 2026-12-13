import { useState } from "react";
import Tombol from "./Tombol";
import LatticeLoader from "./LatticeLoader";
import { masukGoogle, pesanGalat } from "../lib/akun";

// Halaman login: tampil setelah layar pemuat, sebelum atur profil.
export default function Masuk() {
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState("");

  async function masuk() {
    if (sibuk) return;
    setSibuk(true);
    setGalat("");
    try {
      await masukGoogle();
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="ob">
      <div className="ob-card masuk-kartu">
        <h1 className="ob-title">Masuk dulu, ya</h1>
        <p className="ob-sub">
          Dengan akun Google, profil, riwayat chat, catatan, dan api belajarmu
          tersimpan dan bisa dibuka dari HP atau laptop mana pun.
        </p>
        <Tombol onClick={masuk} disabled={sibuk} size="lg">
          {sibuk ? "Membuka Google…" : "Masuk dengan Google"}
        </Tombol>
        {galat && (
          <p className="masuk-galat" role="alert">
            {galat}
          </p>
        )}
        <p className="masuk-catatan">
          Kami hanya memakai akunmu untuk mengenali kamu dan menyimpan data belajar.
        </p>
      </div>
    </div>
  );
}

export function LayarMemuat({ teks }) {
  return (
    <div className="layar-tengah" role="status">
      <LatticeLoader label={teks} status="working" pattern="orbit" grid={3} cellSize={7} fontSize={14} />
    </div>
  );
}

export function LayarGalat({ pesan, onUlang, onKeluar }) {
  return (
    <div className="ob">
      <div className="ob-card masuk-kartu">
        <h1 className="ob-title">Data belum bisa dimuat</h1>
        <p className="ob-sub">{pesan}</p>
        <div className="masuk-baris">
          <Tombol onClick={onUlang}>Coba lagi</Tombol>
          <button className="ob-ghost" onClick={onKeluar}>
            Keluar
          </button>
        </div>
      </div>
    </div>
  );
}
