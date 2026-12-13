// Service worker Asisten Belajar: membuat aplikasi bisa dipasang dan terbuka cepat.
// Hanya menyimpan berkas milik situs ini. Permintaan ke server AI (alamat lain,
// atau /chat) tidak pernah disimpan, jadi jawaban selalu segar.

const VERSI = "asisten-belajar-v1";
const AWAL = ["/", "/manifest.webmanifest", "/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(VERSI)
      .then((c) => c.addAll(AWAL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((nama) => Promise.all(nama.filter((n) => n !== VERSI).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/chat")) return;

  // Halaman: ambil dari jaringan dulu, cadangannya halaman tersimpan (saat offline)
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const salinan = res.clone();
          caches.open(VERSI).then((c) => c.put("/", salinan));
          return res;
        })
        .catch(() => caches.match("/"))
    );
    return;
  }

  // Berkas lain: tampilkan yang tersimpan, sambil memperbaruinya di belakang
  e.respondWith(
    caches.match(req).then((tersimpan) => {
      const baru = fetch(req)
        .then((res) => {
          if (res.ok) {
            const salinan = res.clone();
            caches.open(VERSI).then((c) => c.put(req, salinan));
          }
          return res;
        })
        .catch(() => tersimpan);
      return tersimpan || baru;
    })
  );
});
