// Foto soal: dipilih dari kamera/galeri, dikecilkan di browser, lalu dikirim
// ke backend sebagai base64. Foto penuh hanya hidup di memori; yang disimpan
// ke riwayat hanya gambar kecil (thumbnail).

export const MAKS_FOTO = 3;          // per pesan
const SISI_KIRIM = 1280;             // sisi terpanjang untuk dikirim ke AI
const SISI_THUMB = 240;              // sisi terpanjang untuk riwayat
const BATAS_BERKAS = 20 * 1024 * 1024;

function bukaGambar(berkas) {
  if (window.createImageBitmap) {
    return createImageBitmap(berkas, { imageOrientation: "from-image" }).catch(() => lewatTag(berkas));
  }
  return lewatTag(berkas);
}

function lewatTag(berkas) {
  return new Promise((ok, gagal) => {
    const url = URL.createObjectURL(berkas);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error("Gambar tidak bisa dibuka")); };
    img.src = url;
  });
}

function gambarKe(img, sisi, kualitas) {
  const w0 = img.width, h0 = img.height;
  const skala = Math.min(1, sisi / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * skala));
  const h = Math.max(1, Math.round(h0 * skala));
  const kanvas = document.createElement("canvas");
  kanvas.width = w;
  kanvas.height = h;
  const c = kanvas.getContext("2d");
  c.fillStyle = "#fff"; // PNG transparan -> latar putih agar tulisan tetap terbaca
  c.fillRect(0, 0, w, h);
  c.drawImage(img, 0, 0, w, h);
  return kanvas.toDataURL("image/jpeg", kualitas);
}

/** @returns {{mime:string,data:string,thumb:string}} data = base64 tanpa awalan */
export async function siapkanFoto(berkas) {
  if (!berkas || !berkas.type.startsWith("image/")) throw new Error("Pilih berkas gambar (JPG/PNG).");
  if (berkas.size > BATAS_BERKAS) throw new Error("Foto terlalu besar (maks 20 MB).");
  const img = await bukaGambar(berkas);
  const penuh = gambarKe(img, SISI_KIRIM, 0.85);
  const thumb = gambarKe(img, SISI_THUMB, 0.6);
  if (img.close) img.close();
  return { mime: "image/jpeg", data: penuh.slice(penuh.indexOf(",") + 1), thumb };
}

/** Buka pemilih foto (di HP: kamera atau galeri). Resolve [] jika dibatalkan. */
export function pilihBerkasFoto() {
  return new Promise((selesai) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.multiple = true;
    input.style.display = "none";
    document.body.appendChild(input);
    let beres = false;
    const akhir = (v) => {
      if (beres) return;
      beres = true;
      input.remove();
      selesai(v);
    };
    input.addEventListener("change", () => akhir(Array.from(input.files || [])));
    input.addEventListener("cancel", () => akhir([]));
    input.click();
  });
}
