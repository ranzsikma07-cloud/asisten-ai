// Foto dan PDF yang dilampirkan disimpan di IndexedDB perangkat ini (gratis, tanpa Firebase Storage),
// supaya tetap bisa dibaca asisten setelah halaman dimuat ulang. Tidak ikut ke akun/perangkat lain.
const NAMA_DB = "asisten-belajar";
const TOKO = "lampiran";
let dbSiap = null;

function buka() {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB tidak tersedia"));
  if (!dbSiap) {
    dbSiap = new Promise((ok, gagal) => {
      const r = indexedDB.open(NAMA_DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(TOKO, { keyPath: "id" });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => {
        dbSiap = null;
        gagal(r.error);
      };
    });
  }
  return dbSiap;
}

const selesai = (tx) =>
  new Promise((ok, gagal) => {
    tx.oncomplete = () => ok();
    tx.onerror = () => gagal(tx.error);
    tx.onabort = () => gagal(tx.error);
  });

// Semua fungsi menelan galat: penyimpanan lampiran hanya pelengkap (mode privat bisa memblokirnya).
export async function simpanLampiran(daftar) {
  try {
    const db = await buka();
    const tx = db.transaction(TOKO, "readwrite");
    const waktu = Date.now();
    daftar.forEach((x) => tx.objectStore(TOKO).put({ ...x, waktu }));
    await selesai(tx);
    return true;
  } catch (e) {
    console.warn("Lampiran tidak bisa disimpan di perangkat:", e);
    return false;
  }
}

export async function muatLampiran(ids) {
  const peta = new Map();
  if (!ids.length) return peta;
  try {
    const db = await buka();
    const tx = db.transaction(TOKO, "readonly");
    await Promise.all(
      ids.map(
        (id) =>
          new Promise((ok) => {
            const r = tx.objectStore(TOKO).get(id);
            r.onsuccess = () => {
              if (r.result) peta.set(id, r.result);
              ok();
            };
            r.onerror = () => ok();
          })
      )
    );
  } catch (e) {
    console.warn("Lampiran tidak bisa dibaca:", e);
  }
  return peta;
}

// Hapus lampiran milik chat yang baru saja dihapus
export async function hapusLampiran(ids) {
  if (!ids.length) return;
  try {
    const db = await buka();
    const tx = db.transaction(TOKO, "readwrite");
    ids.forEach((id) => tx.objectStore(TOKO).delete(id));
    await selesai(tx);
  } catch {
    /* abaikan */
  }
}

// Jaring pengaman: buang lampiran yang tidak dirujuk pesan mana pun (mis. terpotong batas riwayat).
// Hanya yang lebih tua dari `umurMs`, supaya tidak menghapus lampiran yang baru disimpan
// (tab lain, atau chat yang belum sempat tersimpan).
export async function hapusYatim(dipakai, umurMs = 24 * 3600 * 1000) {
  try {
    const db = await buka();
    const tx = db.transaction(TOKO, "readwrite");
    const batas = Date.now() - umurMs;
    const kursor = tx.objectStore(TOKO).openCursor();
    kursor.onsuccess = () => {
      const c = kursor.result;
      if (!c) return;
      if (!dipakai.has(c.key) && (c.value.waktu || 0) < batas) c.delete();
      c.continue();
    };
    await selesai(tx);
  } catch (e) {
    console.warn("Gagal merapikan lampiran:", e);
  }
}

export async function hapusSemuaLampiran() {
  try {
    const db = await buka();
    const tx = db.transaction(TOKO, "readwrite");
    tx.objectStore(TOKO).clear();
    await selesai(tx);
  } catch {
    /* abaikan */
  }
}
