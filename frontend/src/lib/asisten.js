// Daftar asisten di platform Asisten AI. `id` harus sama dengan kunci ASISTEN di backend (main.py).
// Persona/prompt tiap asisten ada di backend; di sini hanya hal yang tampil di layar.
import {
  BookOpen01Icon,
  CalculatorIcon,
  CheckListIcon,
  CodeIcon,
  File02Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";

const FOTO = "Kamera atau galeri";

export const ASISTEN = [
  {
    id: "belajar",
    nama: "Asisten Belajar",
    kata: "Belajar",
    ringkas: "Pahami konsep dari dasar, latihan soal, dan mode Tutor",
    ikon: BookOpen01Icon,
    warna: "#ffe45e",
    label: "Buku catatan belajar",
    judul: "Mau belajar apa hari ini?",
    judulTutor: "Mau dibimbing belajar apa?",
    placeholder: (n) => `Tanya apa saja, ${n}...`,
    foto: { nama: "Foto soal", teks: "Tolong baca dan bantu jawab soal pada foto ini." },
    pdf: "Tolong ringkas dokumen PDF ini dan jelaskan poin-poin utamanya.",
    saran: [
      { judul: "Jelaskan RAG", ket: "Dengan contoh sederhana", prompt: "Jelaskan apa itu RAG dengan contoh sederhana" },
      { judul: "Belajar Python", ket: "Mulai dari nol", prompt: "Bantu aku belajar Python dari nol" },
      { judul: "Jadwal belajar", ket: "Rencana 1 minggu", prompt: "Buat jadwal belajar 1 minggu untuk pemula" },
      { judul: "Latihan soal", ket: "Uji pemahamanmu", prompt: "Buat 5 soal latihan pilihan ganda tentang dasar-dasar Python beserta kunci jawabannya" },
    ],
    saranTutor: [
      { judul: "Pahami pecahan", ket: "Dibimbing dari dasar", prompt: "Bimbing aku memahami pecahan, mulai dari yang paling dasar" },
      { judul: "Belajar Python", ket: "Satu langkah setiap kali", prompt: "Bimbing aku belajar Python dari nol, satu langkah setiap kali" },
      { judul: "Uji pemahamanku", ket: "Tentang fotosintesis", prompt: "Uji pemahamanku tentang fotosintesis dengan pertanyaan bertahap" },
      { judul: "Soal dari foto", ket: "Dibimbing, tidak langsung dijawab", prompt: "Aku mau mengerjakan sebuah soal. Bimbing aku, jangan langsung memberi jawabannya." },
    ],
    topik: ["Python", "Matematika", "Bahasa Inggris", "AI"],
    perintah: [
      { key: "jelaskan", name: "/jelaskan", description: "Penjelasan sederhana" },
      { key: "ringkas", name: "/ringkas", description: "Ringkas topik ini" },
      { key: "kuis", name: "/kuis", description: "Buat soal latihan" },
      { key: "contoh", name: "/contoh", description: "Beri contoh nyata" },
      { key: "rencana", name: "/rencana", description: "Rencana belajar bertahap" },
    ],
  },
  {
    id: "coding",
    nama: "Asisten Coding",
    kata: "Coding",
    ringkas: "Tulis, jelaskan, dan perbaiki kode di berbagai bahasa",
    ikon: CodeIcon,
    warna: "#9be7a8",
    label: "Buku kode",
    judul: "Kode apa yang mau dikerjakan?",
    placeholder: (n) => `Tempel kode atau ceritakan masalahmu, ${n}...`,
    foto: { nama: "Foto kode atau error", teks: "Tolong baca kode atau pesan error pada foto ini, lalu bantu perbaiki." },
    saran: [
      { judul: "Cari bug", ket: "Tempel kode dan errornya", prompt: "Aku punya kode yang error. Tolong bantu cari penyebabnya. Aku akan tempel kode dan pesan errornya." },
      { judul: "Jelaskan kode", ket: "Baris demi baris", prompt: "Jelaskan kode berikut baris demi baris dengan bahasa sederhana:\n\n" },
      { judul: "Buat fungsi", ket: "Dengan contoh pemakaian", prompt: "Buatkan fungsi Python untuk memeriksa apakah sebuah kata adalah palindrom, lengkap dengan contoh pemakaian dan unit test." },
      { judul: "Rapikan kode", ket: "Lebih singkat dan jelas", prompt: "Rapikan dan sederhanakan kode berikut tanpa mengubah perilakunya:\n\n" },
    ],
    topik: ["Python", "JavaScript", "SQL", "Git"],
    perintah: [
      { key: "debug", name: "/debug", description: "Cari penyebab error" },
      { key: "jelaskan", name: "/jelaskan", description: "Jelaskan kode ini" },
      { key: "refactor", name: "/refactor", description: "Rapikan dan sederhanakan" },
      { key: "tes", name: "/tes", description: "Buat unit test" },
      { key: "optimalkan", name: "/optimalkan", description: "Percepat atau hemat memori" },
    ],
  },
  {
    id: "matematika",
    nama: "Asisten Matematika",
    kata: "Matematika",
    ringkas: "Selesaikan soal langkah demi langkah, lengkap dengan pengecekan",
    ikon: CalculatorIcon,
    warna: "#ffa8c5",
    label: "Buku hitungan",
    judul: "Soal apa yang mau dihitung?",
    placeholder: (n) => `Ketik soal atau kirim fotonya, ${n}...`,
    foto: { nama: "Foto soal", teks: "Tolong baca soal matematika pada foto ini dan selesaikan langkah demi langkah." },
    saran: [
      { judul: "Persamaan kuadrat", ket: "Selesaikan dengan langkah", prompt: "Selesaikan x² − 5x + 6 = 0 langkah demi langkah" },
      { judul: "Turunan", ket: "Dengan penjelasan aturan", prompt: "Tentukan turunan dari f(x) = x³ sin x dan jelaskan aturan yang dipakai" },
      { judul: "Peluang", ket: "Soal cerita", prompt: "Dua dadu dilempar bersamaan. Berapa peluang jumlah mata dadu 8? Jelaskan langkahnya." },
      { judul: "Periksa jawabanku", ket: "Cari letak salahnya", prompt: "Tolong periksa pekerjaanku dan tunjukkan di mana letak salahnya. Aku akan kirim soal dan langkahku." },
    ],
    topik: ["Aljabar", "Geometri", "Kalkulus", "Statistika"],
    perintah: [
      { key: "langkah", name: "/langkah", description: "Selesaikan langkah demi langkah" },
      { key: "periksa", name: "/periksa", description: "Periksa jawabanku" },
      { key: "rumus", name: "/rumus", description: "Rumus yang dipakai" },
      { key: "soal", name: "/soal", description: "Buat soal latihan serupa" },
    ],
  },
  {
    id: "produktivitas",
    nama: "Asisten Produktivitas",
    kata: "Produktivitas",
    ringkas: "Susun jadwal, prioritas, dan langkah kecil yang bisa dikerjakan",
    ikon: CheckListIcon,
    warna: "#ffc27a",
    label: "Buku rencana",
    judul: "Apa yang mau diatur hari ini?",
    placeholder: (n) => `Ceritakan tujuan atau tugasmu, ${n}...`,
    foto: { nama: "Foto catatan atau jadwal", teks: "Tolong baca catatan atau jadwal pada foto ini dan bantu merapikannya." },
    saran: [
      { judul: "Atur hariku", ket: "Jadwal dengan blok waktu", prompt: "Bantu aku menyusun jadwal hari ini. Aku akan sebutkan tugas dan waktu luangku." },
      { judul: "Tentukan prioritas", ket: "Mana yang dikerjakan dulu", prompt: "Aku punya banyak tugas dan bingung mulai dari mana. Bantu aku menentukan prioritas." },
      { judul: "Pecah proyek besar", ket: "Jadi langkah kecil", prompt: "Bantu aku memecah proyek besar menjadi langkah-langkah kecil dengan perkiraan waktu." },
      { judul: "Bangun kebiasaan", ket: "Rencana 2 minggu", prompt: "Buat rencana 2 minggu untuk membangun kebiasaan belajar 30 menit setiap hari." },
    ],
    topik: ["Jadwal harian", "Belajar", "Pekerjaan", "Kebiasaan"],
    perintah: [
      { key: "jadwal", name: "/jadwal", description: "Susun jadwal" },
      { key: "prioritas", name: "/prioritas", description: "Tentukan prioritas" },
      { key: "rencana", name: "/rencana", description: "Pecah jadi langkah kecil" },
      { key: "tinjau", name: "/tinjau", description: "Tinjau hariku" },
    ],
  },
  {
    id: "riset",
    nama: "Asisten Riset",
    kata: "Riset",
    ringkas: "Cari di web dengan sumber, petakan topik, susun kerangka laporan",
    ikon: Search01Icon,
    warna: "#8fd3ff",
    label: "Buku riset",
    judul: "Apa yang mau diriset?",
    placeholder: (n) => `Topik atau pertanyaan risetmu, ${n}...`,
    foto: { nama: "Foto halaman atau grafik", teks: "Tolong baca isi foto ini dan jelaskan poin pentingnya." },
    pdf: "Tolong ringkas makalah atau laporan PDF ini: tujuan, metode, temuan utama, dan keterbatasannya.",
    saran: [
      { judul: "Pertajam pertanyaan", ket: "Dari topik yang masih luas", prompt: "Bantu aku mempertajam pertanyaan riset dari topik: dampak media sosial pada kebiasaan belajar siswa SMA." },
      { judul: "Cari di web", ket: "Fakta terkini dengan sumber", prompt: "Cari perkembangan terbaru energi terbarukan di Indonesia dan sebutkan sumbernya." },
      { judul: "Petakan topik", ket: "Subtopik dan kata kunci", prompt: "Petakan subtopik dan kata kunci pencarian untuk riset tentang energi terbarukan di Indonesia." },
      { judul: "Susun kerangka", ket: "Untuk makalah atau laporan", prompt: "Susun kerangka makalah tentang kecerdasan buatan di bidang pendidikan." },
    ],
    topik: ["Skripsi", "Artikel ilmiah", "Analisis pasar", "Studi kasus"],
    perintah: [
      { key: "pertanyaan", name: "/pertanyaan", description: "Pertajam pertanyaan riset" },
      { key: "katakunci", name: "/katakunci", description: "Kata kunci pencarian" },
      { key: "kerangka", name: "/kerangka", description: "Susun kerangka laporan" },
      { key: "bandingkan", name: "/bandingkan", description: "Bandingkan sudut pandang" },
    ],
  },
  {
    id: "dokumen",
    nama: "Asisten Dokumen",
    kata: "Dokumen",
    ringkas: "Ringkas PDF, sunting tulisan, susun surat, laporan, atau email",
    ikon: File02Icon,
    warna: "#c9b6ff",
    label: "Buku tulis",
    judul: "Dokumen apa yang mau digarap?",
    placeholder: (n) => `Tempel teks atau ceritakan dokumenmu, ${n}...`,
    foto: { nama: "Foto dokumen", teks: "Tolong baca dokumen pada foto ini dan ringkas isinya." },
    pdf: "Tolong ringkas dokumen PDF ini menjadi poin-poin penting beserta kesimpulannya.",
    saran: [
      { judul: "Ringkas PDF", ket: "Lewat menu + lalu Unggah PDF", prompt: "Aku akan mengunggah sebuah PDF. Tolong ringkas menjadi poin-poin penting dan beri kesimpulan." },
      { judul: "Perbaiki tulisan", ket: "Tata bahasa dan ejaan", prompt: "Perbaiki tata bahasa dan ejaan teks berikut tanpa mengubah maknanya:\n\n" },
      { judul: "Surat resmi", ket: "Format yang lazim", prompt: "Buatkan surat permohonan izin tidak masuk kerja selama 2 hari karena sakit. Aku akan sebutkan data diriku." },
      { judul: "Email profesional", ket: "Sopan dan jelas", prompt: "Bantu aku menulis email profesional untuk menanyakan kabar lamaran kerja yang sudah dikirim dua minggu lalu." },
    ],
    topik: ["Surat resmi", "Email", "Laporan", "CV"],
    perintah: [
      { key: "ringkas", name: "/ringkas", description: "Ringkas teks" },
      { key: "perbaiki", name: "/perbaiki", description: "Perbaiki tata bahasa" },
      { key: "formalkan", name: "/formalkan", description: "Ubah jadi lebih formal" },
      { key: "surat", name: "/surat", description: "Susun surat" },
    ],
  },
];

export const ID_ASISTEN = ASISTEN.map((a) => a.id);
export const cariAsisten = (id) => ASISTEN.find((a) => a.id === id) || ASISTEN[0];
// chat lama (sebelum ada platform) tidak punya `asisten`: anggap Asisten Belajar
export const asistenChat = (c) => (ID_ASISTEN.includes(c?.asisten) ? c.asisten : "belajar");

// Daftar sumber untuk menu "+" di kolom ketik: foto dulu, lalu topik
export function sumberUntuk(a) {
  return [
    { key: "foto", name: a.foto.nama, description: FOTO, icon: a.ikon, attach: true },
    ...(a.pdf ? [{ key: "pdf", name: "Unggah PDF", description: "Maks 7 MB, satu per pesan", icon: a.ikon, attach: true }] : []),
    ...a.topik.map((t) => ({ key: t, name: t, description: a.nama, icon: a.ikon })),
  ];
}

// Tombol jawaban cepat untuk mode Tutor
export const AKSI_TUTOR = [
  { label: "Beri petunjuk", teks: "Beri aku petunjuk kecil saja, jangan langsung jawabannya." },
  { label: "Aku belum paham", teks: "Aku belum paham. Tolong jelaskan dengan cara yang lebih sederhana." },
  { label: "Jelaskan jawabannya", teks: "Aku menyerah. Tolong jelaskan jawabannya lengkap." },
];
