// Lampiran PDF: dibaca di browser, dikirim sebagai base64 (satu per pesan).
export const MAKS_BYTE_PDF = 7 * 1024 * 1024;

export function pilihBerkasPdf() {
  return new Promise((selesai) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/pdf,.pdf";
    input.style.display = "none";
    document.body.appendChild(input);
    let beres = false;
    const akhir = (v) => {
      if (beres) return;
      beres = true;
      input.remove();
      selesai(v);
    };
    input.addEventListener("change", () => akhir(input.files?.[0] || null));
    input.addEventListener("cancel", () => akhir(null));
    input.click();
  });
}

function keBase64(buf) {
  const bytes = new Uint8Array(buf);
  let biner = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    biner += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(biner);
}

export async function siapkanPdf(berkas) {
  const namaPdf = /\.pdf$/i.test(berkas.name || "");
  if (berkas.type !== "application/pdf" && !namaPdf) throw new Error("Pilih berkas PDF.");
  if (berkas.size > MAKS_BYTE_PDF) {
    throw new Error(`PDF terlalu besar (maks ${MAKS_BYTE_PDF / 1024 / 1024} MB). Coba pecah per bab atau kompres dulu.`);
  }
  const buf = await berkas.arrayBuffer();
  const kepala = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(5, buf.byteLength)));
  if (kepala !== "%PDF-") throw new Error("Berkas ini bukan PDF yang sah.");
  return { jenis: "pdf", mime: "application/pdf", data: keBase64(buf), nama: berkas.name || "dokumen.pdf", ukuran: berkas.size };
}

export function ukuranTeks(byte) {
  return byte >= 1024 * 1024 ? `${(byte / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(byte / 1024))} KB`;
}
