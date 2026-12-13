import { HugeiconsIcon } from "@hugeicons/react";
import { ASISTEN, asistenChat, cariAsisten } from "../lib/asisten";

// Beranda platform: daftar isi seperti buku catatan, lalu percakapan terakhir.
export default function Beranda({ nama, chats, onPilih, onLanjut }) {
  const jumlah = {};
  for (const c of chats) {
    const id = asistenChat(c);
    jumlah[id] = (jumlah[id] || 0) + 1;
  }
  const terakhir = [...chats].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3);

  return (
    <main className="chat beranda">
      <header className="beranda-kop">
        <p className="beranda-salam">Halo, {nama}</p>
        <h1 className="beranda-judul">Asisten AI</h1>
        <p className="beranda-sub">Pilih asisten sesuai yang sedang kamu kerjakan.</p>
      </header>

      <h2 className="beranda-bagian">Daftar isi</h2>
      <ol className="isi-daftar">
        {ASISTEN.map((a, i) => (
          <li key={a.id}>
            <button className="isi-baris" style={{ "--warna": a.warna }} onClick={() => onPilih(a.id)}>
              <span className="isi-no" aria-hidden="true">{i + 1}</span>
              <span className="isi-ikon" aria-hidden="true">
                <HugeiconsIcon icon={a.ikon} size={22} strokeWidth={1.8} />
              </span>
              <span className="isi-teks">
                <span className="isi-nama">{a.nama}</span>
                <span className="isi-ket">{a.ringkas}</span>
              </span>
              <span className="isi-titik" aria-hidden="true" />
              <span className="isi-hal">{jumlah[a.id] ? `${jumlah[a.id]} chat` : "baru"}</span>
            </button>
          </li>
        ))}
      </ol>

      {terakhir.length > 0 && (
        <>
          <h2 className="beranda-bagian">Lanjutkan</h2>
          <ul className="lanjut-daftar">
            {terakhir.map((c) => {
              const a = cariAsisten(asistenChat(c));
              return (
                <li key={c.id}>
                  <button className="lanjut-baris" style={{ "--warna": a.warna }} onClick={() => onLanjut(c)}>
                    <span className="lanjut-tanda" aria-hidden="true" />
                    <span className="lanjut-judul">{c.title}</span>
                    <span className="lanjut-asisten">{a.kata}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </main>
  );
}
