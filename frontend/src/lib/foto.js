// Foto profil: dipotong persegi dari tengah, dikecilkan, lalu jadi data URL.
const BOLEH = /^image\/(png|jpe?g|webp|gif)$/;
const MAKS_BYTE = 8 * 1024 * 1024;

export async function kecilkanFoto(file, sisi = 256) {
  if (!file || !BOLEH.test(file.type)) {
    throw new Error("Pilih file gambar (PNG, JPG, WebP, atau GIF).");
  }
  if (file.size > MAKS_BYTE) {
    throw new Error("Ukuran foto maksimal 8 MB.");
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Gambar tidak bisa dibaca."));
      i.src = url;
    });

    const s = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - s) / 2;
    const sy = (img.naturalHeight - s) / 2;

    const canvas = document.createElement("canvas");
    canvas.width = sisi;
    canvas.height = sisi;
    canvas.getContext("2d").drawImage(img, sx, sy, s, s, 0, 0, sisi, sisi);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// TITIK PENGGANTIAN FIREBASE
// Sekarang: foto disimpan sebagai data URL di browser.
// Nanti: unggah ke Firebase Storage, lalu kembalikan URL unduhannya.
// Sketsa (belum dicoba):
//   import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
//   const blob = dataUrlKeBlob(await kecilkanFoto(file));
//   const r = ref(storage, `foto-profil/${uid}.jpg`);
//   await uploadBytes(r, blob);
//   return getDownloadURL(r);
export async function unggahFoto(file) {
  return kecilkanFoto(file);
}