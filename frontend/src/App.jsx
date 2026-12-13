import { useState, useRef, useEffect, useMemo, memo } from "react";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import rehypeKatex from "rehype-katex";
import "highlight.js/styles/github-dark.css";
import "katex/dist/katex.min.css";
import { HugeiconsIcon } from "@hugeicons/react";
import { Home01Icon } from "@hugeicons/core-free-icons";
import Splash from "./components/Splash";
import Onboarding from "./components/Onboarding";
import TrueFocus from "./components/TrueFocus";
import StatusMark from "./components/StatusMark";
import LatticeLoader from "./components/LatticeLoader";
import PromptBar from "./components/PromptBar";
import TimerFokus from "./components/TimerFokus";
import ApiBelajar, { Api, Salju } from "./components/ApiBelajar";
import KuisLatihan from "./components/KuisLatihan";
import PasangAplikasi from "./components/PasangAplikasi";
import Beranda from "./components/Beranda";
import Masuk, { LayarGalat, LayarMemuat } from "./components/Masuk";
import { authFetch, keluar as keluarAkun, pantauAkun } from "./lib/akun";
import { muatAwan, simpanProfilAwan, simpanStreakAwan, tulisCatatan, tulisChats } from "./lib/awan";
import {
  dasarDari, gabungCatatan, gabungChat, gabungStreak, pilihProfil, selisih,
} from "./lib/gabung";
import { AKSI_TUTOR, ASISTEN, asistenChat, cariAsisten, sumberUntuk } from "./lib/asisten";
import { pilihBerkasPdf, siapkanPdf, ukuranTeks } from "./lib/berkas";
import { dokumenSugesti, pisahJawaban } from "./lib/sumber";
import { hapusLampiran, hapusSemuaLampiran, hapusYatim, muatLampiran, simpanLampiran } from "./lib/lampiran";
import { MAKS_FOTO, pilihBerkasFoto, siapkanFoto } from "./lib/gambar";
import { STREAK_KEY, hitung, muat as muatStreak, simpan as simpanStreak, sinkronkan, tambahHariIni } from "./lib/streak";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000") + "/chat";
const STORAGE_KEY = "asisten-belajar:chats:v1";
const PROFIL_KEY = "asisten-belajar:profil:v1";
const TEMA_KEY = "asisten-belajar:tema:v1";
const CATATAN_KEY = "asisten-belajar:catatan:v1";
const ASISTEN_KEY = "asisten-belajar:asisten:v1"; // asisten yang terakhir dipakai
const TUTOR_KEY = "asisten-belajar:tutor:v1";     // mode Tutor menyala atau tidak
const UID_KEY = "asisten-belajar:uid:v1";       // akun yang memiliki data lokal ini
const SINKRON_KEY = "asisten-belajar:sinkron:v1"; // waktu sinkron terakhir yang berhasil
const MAKS_CHAT = 50;
const MAKS_CATATAN = 100;
const KUIS_MIN = 120; // jawaban yang lebih pendek dari ini tidak cukup untuk dijadikan kuis

const STATUS_LABEL = {
  pending: "Siap",
  running: "Menjawab",
  done: "Selesai",
  failed: "Gagal",
};

const NAMA_LEVEL = {
  pemula: "Pemula",
  menengah: "Menengah",
  mahir: "Mahir",
};

const NAMA_GAYA = {
  singkat: "Singkat & padat",
  detail: "Detail & lengkap",
  analogi: "Santai dengan analogi",
  langkah: "Langkah demi langkah",
};

function dikte() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return Promise.reject(new Error("Dikte tidak didukung browser ini"));
  return new Promise((resolve, reject) => {
    const r = new SR();
    r.lang = "id-ID";
    r.interimResults = false;
    r.onresult = (e) => resolve(e.results[0][0].transcript);
    r.onerror = reject;
    r.onend = () => resolve("");
    r.start();
  });
}

// ---------- Penyimpanan ----------
function muatChat() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { chats: [], activeId: null };
    const data = JSON.parse(raw);
    if (!Array.isArray(data.chats)) return { chats: [], activeId: null };
    return data;
  } catch {
    return { chats: [], activeId: null };
  }
}

function muatProfil() {
  try {
    const raw = localStorage.getItem(PROFIL_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p && typeof p.nama === "string" && p.nama ? p : null;
  } catch {
    return null;
  }
}

// Data lokal milik akun lain dihapus; data lama (sebelum ada login) diklaim akun ini
function siapkanLokal(uid) {
  let tersimpan = null;
  let sejak = 0;
  try {
    tersimpan = localStorage.getItem(UID_KEY);
    if (tersimpan && tersimpan !== uid) {
      [STORAGE_KEY, PROFIL_KEY, CATATAN_KEY, STREAK_KEY, "asisten-belajar:streak:v1", SINKRON_KEY].forEach((k) =>
        localStorage.removeItem(k)
      );
      hapusSemuaLampiran();
      tersimpan = null;
    }
    localStorage.setItem(UID_KEY, uid);
    sejak = Number(localStorage.getItem(SINKRON_KEY)) || 0;
  } catch {
    /* penyimpanan diblokir: anggap data lokal kosong */
  }
  return { akunSama: tersimpan === uid, sejak };
}

function catatSinkron() {
  try {
    localStorage.setItem(SINKRON_KEY, String(Date.now()));
  } catch {
    /* abaikan */
  }
}

function pesanGalatServer(err) {
  if (err?.status === 401) return "Sesimu sudah berakhir. Muat ulang halaman dan masuk lagi.";
  if (err?.status === 429) return "Terlalu banyak pertanyaan dalam waktu singkat. Tunggu sebentar, lalu coba lagi.";
  if (err?.status === 413) return "Fotonya terlalu besar. Coba foto yang lebih kecil.";
  return "Maaf, terjadi kesalahan. Coba lagi.";
}

function bacaPilihan(kunci, awal) {
  try {
    const v = localStorage.getItem(kunci);
    return v === null ? awal : v;
  } catch {
    return awal;
  }
}

// Foto/PDF hanya hidup di memori; setelah halaman dimuat ulang tinggal penandanya
// Terpulihkan dari IndexedDB perangkat ini; "hilang" bila tidak ada di sana (perangkat lain, atau data dibersihkan)
const lampiranHilang = (pesan) =>
  pesan.some((m) => (m.thumbs || m.berkas || m.jumlahFoto) && !m.images && (!m.lampiran?.length || m.cek));

function buatId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function judulDari(teks) {
  const bersih = teks.replace(/\s+/g, " ").trim();
  return bersih.length > 40 ? bersih.slice(0, 40) + "…" : bersih;
}

// ---------- Tema ----------
function awalTema() {
  try {
    const t = localStorage.getItem(TEMA_KEY);
    if (t === "gelap" || t === "terang") return t;
  } catch {
    /* abaikan */
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "gelap" : "terang";
}

// Pasang tema sebelum React tampil supaya layar tidak berkedip
if (typeof document !== "undefined") {
  document.documentElement.dataset.tema = awalTema();
}

// ---------- Catatan ----------
function muatCatatan() {
  try {
    const arr = JSON.parse(localStorage.getItem(CATATAN_KEY));
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

// ---------- Ekspor percakapan ----------
function namaBerkas(judul) {
  const bersih = (judul || "")
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N} ._-]/gu, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 50);
  return bersih || "percakapan";
}

// Hanya pesan yang perlu dikirim ke server; foto penuh dibatasi pada 4 yang terbaru
function untukServer(pesan) {
  let sisa = 4;
  const hasil = [];
  for (let i = pesan.length - 1; i >= 0; i--) {
    const m = pesan[i];
    let images = [];
    if (m.images?.length && sisa > 0) {
      images = m.images.slice(0, sisa);
      sisa -= images.length;
    }
    hasil.unshift({ role: m.role, text: m.text, images });
  }
  return hasil;
}

function jadiMarkdown(chat, nama) {
  const bagian = chat.messages.map((m) =>
    m.role === "user"
      ? `**${nama || "Kamu"}:** ${m.text}${m.thumbs?.length ? `\n\n_(melampirkan ${m.thumbs.length} foto)_` : ""}`
      : m.text
  );
  return `# ${chat.title}\n\n${bagian.join("\n\n---\n\n")}\n`;
}

function unduhTeks(namaFile, isi) {
  const url = URL.createObjectURL(new Blob([isi], { type: "text/markdown;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = namaFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Ikon kecil ----------
const IkonSalin = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V6a2 2 0 0 1 2-2h9" />
  </svg>
);
const IkonCentang = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const IkonUlang = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 11a8 8 0 1 0-2.3 5.7" />
    <path d="M20 4v7h-7" />
  </svg>
);

const IkonBintang = ({ isi = false }) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill={isi ? "var(--stabilo)" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" />
  </svg>
);
const IkonKuis = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
    <path d="M8.5 9.5l1.6 1.6 3-3" />
    <path d="M8.5 15.5h7" />
  </svg>
);
const IkonUnduh = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 4v11" />
    <path d="M7 11l5 5 5-5" />
    <path d="M5 20h14" />
  </svg>
);
const IkonBulan = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </svg>
);
const IkonMatahari = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
  </svg>
);

// Ikon AI: pena di kolom margin, bergerak menulis saat sedang bekerja
const Avatar = ({ kerja = false }) => (
  <div className={`avatar${kerja ? " kerja" : ""}`} aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  </div>
);

// Latar kertas kotak-kotak (memo: tidak dirender ulang saat jawaban mengalir)
const Latar = memo(function Latar() {
  return <div className="bg" aria-hidden="true" />;
});

// ---------- Salin ke clipboard ----------
function useSalin(teks) {
  const [ok, setOk] = useState(false);
  async function salin() {
    try {
      await navigator.clipboard.writeText(teks);
      setOk(true);
      setTimeout(() => setOk(false), 1500);
    } catch {
      /* clipboard diblokir: abaikan */
    }
  }
  return [ok, salin];
}

function TombolSalin({ teks }) {
  const [ok, salin] = useSalin(teks);
  return (
    <button className="aksi-btn" onClick={salin} aria-label="Salin jawaban">
      {ok ? <IkonCentang /> : <IkonSalin />}
      <span>{ok ? "Tersalin" : "Salin"}</span>
    </button>
  );
}

function TombolKuis({ onKlik, mati }) {
  return (
    <button className="aksi-btn" onClick={onKlik} disabled={mati} title="Buat kuis latihan dari jawaban ini">
      <IkonKuis />
      <span>Kuis</span>
    </button>
  );
}

function TombolCatatan({ tersimpan, onKlik }) {
  return (
    <button className={`aksi-btn${tersimpan ? " tersimpan" : ""}`} onClick={onKlik} aria-pressed={tersimpan}>
      <IkonBintang isi={tersimpan} />
      <span>{tersimpan ? "Tersimpan" : "Simpan"}</span>
    </button>
  );
}

// ---------- Markdown dengan blok kode ----------
function ambilTeks(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(ambilTeks).join("");
  if (node.props) return ambilTeks(node.props.children);
  return "";
}

function BlokKode({ children }) {
  const kode = children?.props;
  const bahasa = /language-([\w-]+)/.exec(kode?.className || "")?.[1] || "kode";
  const teks = ambilTeks(kode?.children).replace(/\n$/, "");
  const [ok, salin] = useSalin(teks);
  return (
    <div className="codeblock">
      <div className="codeblock-head">
        <span>{bahasa}</span>
        <button onClick={salin}>{ok ? "Tersalin ✓" : "Salin kode"}</button>
      </div>
      <pre>{children}</pre>
    </div>
  );
}

const REMARK = [remarkGfm, remarkMath];
const REHYPE = [
  [rehypeHighlight, { detect: false, ignoreMissing: true }],
  rehypeKatex,
];
const KOMPONEN = { pre: BlokKode };

const IsiMarkdown = memo(function IsiMarkdown({ text }) {
  return (
    <ReactMarkdown
      remarkPlugins={REMARK}
      rehypePlugins={REHYPE}
      components={KOMPONEN}
    >
      {text}
    </ReactMarkdown>
  );
});

function ItemCatatan({ c, adaChat, onHapus, onBuka, onKuis }) {
  const isiRef = useRef(null);
  const [panjang, setPanjang] = useState(false);
  const [buka, setBuka] = useState(false);

  useEffect(() => {
    setPanjang((isiRef.current?.scrollHeight || 0) > 340);
  }, [c.text]);

  return (
    <article className="catatan-item">
      {c.tanya && (
        <div className="catatan-tanya">
          <span className="user-text">
            {c.tanya.length > 160 ? c.tanya.slice(0, 160) + "…" : c.tanya}
          </span>
        </div>
      )}
      <div
        ref={isiRef}
        className={`bubble model catatan-isi${panjang && !buka ? " ringkas" : ""}`}
      >
        <IsiMarkdown text={c.text} />
      </div>
      <div className="aksi">
        {panjang && (
          <button className="aksi-btn" onClick={() => setBuka((v) => !v)}>
            <span>{buka ? "Ciutkan" : "Lihat selengkapnya"}</span>
          </button>
        )}
        <TombolSalin teks={c.text} />
        {c.text.length >= KUIS_MIN && <TombolKuis onKlik={onKuis} />}
        {adaChat && (
          <button className="aksi-btn" onClick={onBuka}>
            <span>Buka percakapan</span>
          </button>
        )}
        <button className="aksi-btn" onClick={onHapus}>
          <span>Hapus</span>
        </button>
      </div>
    </article>
  );
}

function HalamanCatatan({ catatan, adaChat, onHapus, onBuka, onKuis }) {
  return (
    <main className="chat">
      {catatan.length === 0 ? (
        <div className="empty">
          <h2 className="empty-title">Belum ada catatan</h2>
          <p className="catatan-ket">
            Tekan Simpan di bawah sebuah jawaban, dan jawaban itu akan muncul di sini.
          </p>
        </div>
      ) : (
        <>
          <h2 className="catatan-judul">Catatan ({catatan.length})</h2>
          {catatan.map((c) => (
            <ItemCatatan
              key={c.id}
              c={c}
              adaChat={adaChat(c.chatId)}
              onHapus={() => onHapus(c.id)}
              onBuka={() => onBuka(c.chatId)}
              onKuis={() => onKuis(c.text, c.tanya)}
            />
          ))}
        </>
      )}
    </main>
  );
}

export default function App() {
  const [masuk, setMasuk] = useState(false); // false = tampilkan splash dulu
  const [chats, setChats] = useState(() => muatChat().chats);
  const [activeId, setActiveId] = useState(() => {
    const d = muatChat();
    return d.activeId && d.chats.some((c) => c.id === d.activeId) ? d.activeId : null;
  });
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 800);
  const [profil, setProfil] = useState(() => muatProfil());
  const [ubahProfil, setUbahProfil] = useState(false);

  const [loading, setLoading] = useState(false);   // ada permintaan berjalan
  const [menunggu, setMenunggu] = useState(false); // belum ada kata pertama
  const [status, setStatus] = useState("pending");

  const [tema, setTema] = useState(awalTema);
  const [kueri, setKueri] = useState("");
  const [catatan, setCatatan] = useState(muatCatatan);
  const [lihat, setLihat] = useState("beranda"); // "beranda", "chat", atau "catatan"
  const [asisten, setAsisten] = useState(() => cariAsisten(bacaPilihan(ASISTEN_KEY, "belajar")).id);
  const [modeTutor, setModeTutor] = useState(() => bacaPilihan(TUTOR_KEY, "0") === "1");
  const [menuAsisten, setMenuAsisten] = useState(false);
  const [sempit, setSempit] = useState(() => window.matchMedia("(max-width: 430px)").matches);
  const [kuis, setKuis] = useState(null);       // { teks, judul } saat kuis terbuka
  const mentahApi = useRef(null);               // data api sebelum pembeku dipakai saat dibuka
  const [st, setSt] = useState(() => {          // data api belajar: hari, pembeku, simpanan
    const mentah = muatStreak();
    mentahApi.current = mentah;
    return sinkronkan(mentah);
  });
  const [kabarApi, setKabarApi] = useState(""); // toast saat api menyala atau pembeku berubah
  const [akun, setAkun] = useState(undefined);   // undefined = memeriksa, null = belum masuk
  const [dataSiap, setDataSiap] = useState(false); // data akun sudah dimuat dan digabung
  const [galatMuat, setGalatMuat] = useState("");
  const [percobaan, setPercobaan] = useState(0);
  const [kabarAwan, setKabarAwan] = useState("");
  const dasarChat = useRef(new Map());     // versi chat yang sudah ada di akun
  const dasarCatatan = useRef(new Map());
  const apiSebelum = useRef(null);

  const bottomRef = useRef(null);
  const resetTimer = useRef(null);
  const abortRef = useRef(null);
  const fotoDraft = useRef(new Map()); // label chip -> foto/PDF yang sudah disiapkan
  const sudahDiperingatkan = useRef(new Set()); // chat yang lampirannya hilang dan sudah dikonfirmasi

  const aktif = chats.find((c) => c.id === activeId);
  const messages = aktif ? aktif.messages : [];
  const modul = cariAsisten(asisten);
  const tutorAktif = asisten === "belajar" && modeTutor;
  const sumber = useMemo(() => sumberUntuk(modul), [asisten]);
  // riwayat dipisah per asisten; chat lama (tanpa penanda) milik Asisten Belajar
  const daftar = [...chats]
    .filter((c) => asistenChat(c) === asisten)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const inisial = (profil?.nama || "?").trim().charAt(0).toUpperCase();

  const q = kueri.trim().toLowerCase();
  const tampilDaftar = q
    ? daftar.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.messages.some((m) => m.text.toLowerCase().includes(q))
      )
    : daftar;

  // Simpan riwayat (ditunda selama jawaban masih mengalir)
  useEffect(() => {
    if (loading) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
          chats: chats.map((c) => ({
            ...c,
            // foto penuh tidak disimpan (batas localStorage); thumbnail saja
            messages: c.messages.map(({ images, cek, ...sisa }) => sisa),
          })),
          activeId,
        }));
    } catch {
      /* penyimpanan penuh atau diblokir: abaikan */
    }
  }, [chats, activeId, loading]);

  useEffect(() => {
    if (messages.length === 0) return; // layar awal tidak perlu digulir
    bottomRef.current?.scrollIntoView({ behavior: loading ? "auto" : "smooth" });
  }, [messages, menunggu, loading, activeId]);

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  useEffect(() => {
    try {
      localStorage.setItem(ASISTEN_KEY, asisten);
      localStorage.setItem(TUTOR_KEY, modeTutor ? "1" : "0");
    } catch {
      /* abaikan */
    }
  }, [asisten, modeTutor]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 430px)");
    const ubah = () => setSempit(mq.matches);
    mq.addEventListener("change", ubah);
    return () => mq.removeEventListener("change", ubah);
  }, []);

  // Pulihkan foto/PDF percakapan yang dibuka dari IndexedDB perangkat ini
  const perluPulih = (m) => m.lampiran?.length && !m.images && !m.cek;
  const menungguLampiran = aktif ? aktif.messages.filter(perluPulih).length : 0;
  useEffect(() => {
    if (!aktif || !dataSiap || !menungguLampiran) return;
    const perlu = perluPulih;
    let batal = false;
    const idChat = aktif.id;
    muatLampiran(aktif.messages.filter(perlu).flatMap((m) => m.lampiran)).then((peta) => {
      if (batal) return;
      setChats((prev) =>
        prev.map((c) =>
          c.id !== idChat
            ? c
            : {
                ...c,
                messages: c.messages.map((m) => {
                  if (!perlu(m)) return m;
                  const imgs = m.lampiran.map((i) => peta.get(i)).filter(Boolean).map(({ mime, data }) => ({ mime, data }));
                  return imgs.length === m.lampiran.length ? { ...m, images: imgs } : { ...m, cek: true };
                }),
              }
        )
      );
    });
    return () => {
      batal = true;
    };
  }, [aktif?.id, menungguLampiran, dataSiap]);

  // Buang lampiran yatim (chat dihapus atau terpotong batas riwayat)
  useEffect(() => {
    if (!dataSiap || loading) return;
    const id = setTimeout(() => {
      hapusYatim(new Set(chats.flatMap((c) => c.messages.flatMap((m) => m.lampiran || []))));
    }, 3000);
    return () => clearTimeout(id);
  }, [chats, dataSiap, loading]);

  useEffect(() => {
    if (!menuAsisten) return;
    const tutup = (e) => {
      if (e.key === "Escape" || (e.type === "pointerdown" && !e.target.closest?.(".asisten-wrap"))) {
        setMenuAsisten(false);
      }
    };
    document.addEventListener("keydown", tutup);
    document.addEventListener("pointerdown", tutup);
    return () => {
      document.removeEventListener("keydown", tutup);
      document.removeEventListener("pointerdown", tutup);
    };
  }, [menuAsisten]);

  useEffect(() => {
    document.documentElement.dataset.tema = tema;
  }, [tema]);

  useEffect(() => {
    try {
      localStorage.setItem(CATATAN_KEY, JSON.stringify(catatan));
    } catch {
      /* penyimpanan penuh atau diblokir: abaikan */
    }
  }, [catatan]);

  // Api belajar: simpan, dan beri kabar saat api menyala atau pembeku berubah
  const infoApi = hitung(st);
  useEffect(() => {
    simpanStreak(st);
    if (!masuk) return; // kabar baru muncul setelah layar pemuat selesai
    const sekarang = hitung(st);
    const sebelum = apiSebelum.current ?? {
      info: hitung(mentahApi.current),
      stok: mentahApi.current.stok,
      beku: mentahApi.current.beku.length,
    };
    apiSebelum.current = { info: sekarang, stok: st.stok, beku: st.beku.length };

    if (st.stok > sebelum.stok) {
      setKabarApi(`${sekarang.streak} hari beruntun! Kamu dapat 1 pembeku api.`);
    } else if (st.beku.length > sebelum.beku) {
      setKabarApi("Pembeku api dipakai untuk menjaga apimu tetap menyala.");
    } else if (!sebelum.info.hariIniAktif && sekarang.hariIniAktif) {
      setKabarApi(
        sekarang.streak > 1
          ? `Api belajar menyala: ${sekarang.streak} hari beruntun.`
          : "Api belajar menyala. Datang lagi besok untuk melanjutkan."
      );
    }
  }, [st, masuk]);

  useEffect(() => {
    if (!kabarApi) return;
    const id = setTimeout(() => setKabarApi(""), 4000);
    return () => clearTimeout(id);
  }, [kabarApi]);

  // ---- Akun & sinkronisasi ----
  useEffect(() => pantauAkun(setAkun), []);

  const galatAwan = (e) => {
    console.warn("Sinkron gagal:", e);
    setKabarAwan(
      e?.code === "permission-denied"
        ? "Gagal menyimpan ke akun: aturan Firestore belum dipasang."
        : "Gagal menyimpan ke akun. Data tetap aman di perangkat ini."
    );
  };

  // Setelah login: muat data akun, gabungkan dengan data lokal, lalu unggah yang belum ada
  useEffect(() => {
    if (!akun) {
      setDataSiap(false);
      return;
    }
    let batal = false;
    setGalatMuat("");
    (async () => {
      try {
        const { akunSama, sejak } = siapkanLokal(akun.uid);
        const awan = await muatAwan(akun.uid, { maksChat: MAKS_CHAT, maksCatatan: MAKS_CATATAN });
        if (batal) return;

        const lokalChat = muatChat();
        const chatGabung = gabungChat({ lokal: lokalChat.chats, awan: awan.chats, akunSama, sejak, maks: MAKS_CHAT });
        const catatanGabung = gabungCatatan({ lokal: muatCatatan(), awan: awan.catatan, akunSama, sejak, maks: MAKS_CATATAN });
        const profilGabung = pilihProfil(muatProfil(), awan.profil);
        const streakGabung = gabungStreak(muatStreak(), awan.streak);

        // unggah yang hanya ada di perangkat ini (migrasi data lama, atau kerja luring)
        const sc = selisih(dasarDari(awan.chats, "updatedAt"), chatGabung, "updatedAt");
        const sn = selisih(dasarDari(awan.catatan, "waktu"), catatanGabung, "waktu");
        const tugas = [];
        if (sc.tulis.length || sc.hapus.length) tugas.push(tulisChats(akun.uid, sc.tulis, sc.hapus));
        if (sn.tulis.length || sn.hapus.length) tugas.push(tulisCatatan(akun.uid, sn.tulis, sn.hapus));
        if (profilGabung && !awan.profil) tugas.push(simpanProfilAwan(akun.uid, profilGabung));
        await Promise.all(tugas);
        if (batal) return;

        dasarChat.current = dasarDari(chatGabung, "updatedAt");
        dasarCatatan.current = dasarDari(catatanGabung, "waktu");
        catatSinkron();

        setChats(chatGabung);
        setActiveId(
          lokalChat.activeId && chatGabung.some((c) => c.id === lokalChat.activeId) ? lokalChat.activeId : null
        );
        setCatatan(catatanGabung);
        setProfil(profilGabung);
        mentahApi.current = streakGabung;
        apiSebelum.current = null;
        setSt(sinkronkan(streakGabung));
        setDataSiap(true);
      } catch (e) {
        if (batal) return;
        console.warn("Gagal memuat data akun:", e);
        setGalatMuat(
          e?.code === "permission-denied"
            ? "Aturan keamanan Firestore belum dipasang atau menolak akses. Pasang berkas firestore.rules di Firebase console."
            : "Periksa koneksi internet, lalu coba lagi."
        );
      }
    })();
    return () => {
      batal = true;
    };
  }, [akun?.uid, percobaan]);

  // Simpan perubahan chat ke akun (ditunda sebentar, dan tidak saat jawaban mengalir)
  useEffect(() => {
    if (!akun || !dataSiap || loading) return;
    const id = setTimeout(async () => {
      const { tulis, hapus } = selisih(dasarChat.current, chats, "updatedAt");
      if (!tulis.length && !hapus.length) return;
      try {
        await tulisChats(akun.uid, tulis, hapus);
        tulis.forEach((c) => dasarChat.current.set(c.id, c.updatedAt || 0));
        hapus.forEach((h) => dasarChat.current.delete(h));
        catatSinkron();
      } catch (e) {
        galatAwan(e);
      }
    }, 1200);
    return () => clearTimeout(id);
  }, [chats, akun, dataSiap, loading]);

  useEffect(() => {
    if (!akun || !dataSiap) return;
    const id = setTimeout(async () => {
      const { tulis, hapus } = selisih(dasarCatatan.current, catatan, "waktu");
      if (!tulis.length && !hapus.length) return;
      try {
        await tulisCatatan(akun.uid, tulis, hapus);
        tulis.forEach((c) => dasarCatatan.current.set(c.id, c.waktu || 0));
        hapus.forEach((h) => dasarCatatan.current.delete(h));
        catatSinkron();
      } catch (e) {
        galatAwan(e);
      }
    }, 800);
    return () => clearTimeout(id);
  }, [catatan, akun, dataSiap]);

  useEffect(() => {
    if (!akun || !dataSiap) return;
    const id = setTimeout(() => {
      simpanStreakAwan(akun.uid, st).then(catatSinkron, galatAwan);
    }, 800);
    return () => clearTimeout(id);
  }, [st, akun, dataSiap]);

  useEffect(() => {
    if (!kabarAwan) return;
    const id = setTimeout(() => setKabarAwan(""), 6000);
    return () => clearTimeout(id);
  }, [kabarAwan]);

  async function keluarDariAkun() {
    if (loading) return;
    if (!window.confirm("Keluar dari akun? Datamu tetap tersimpan di akun dan muncul lagi saat masuk.")) return;
    try {
      await keluarAkun();
      await hapusSemuaLampiran();
    } finally {
      [STORAGE_KEY, PROFIL_KEY, CATATAN_KEY, STREAK_KEY, "asisten-belajar:streak:v1", SINKRON_KEY, UID_KEY].forEach(
        (k) => {
          try {
            localStorage.removeItem(k);
          } catch {
            /* abaikan */
          }
        }
      );
      window.location.reload();
    }
  }

  function catatBelajar() {
    setSt((x) => tambahHariIni(x));
  }

  function bukaKuis(teks, judul) {
    if (loading) return;
    setKuis({ teks, judul });
  }

  function gantiTema() {
    const baru = tema === "gelap" ? "terang" : "gelap";
    setTema(baru);
    try {
      localStorage.setItem(TEMA_KEY, baru);
    } catch {
      /* abaikan */
    }
  }

  function unduhChat() {
    if (!aktif || aktif.messages.length === 0) return;
    unduhTeks(`${namaBerkas(aktif.title)}.md`, jadiMarkdown(aktif, profil?.nama));
  }

  function pertanyaanSebelum(i) {
    for (let k = i - 1; k >= 0; k--) {
      if (messages[k].role === "user") return messages[k].text;
    }
    return "";
  }

  function simpanCatatan(i) {
    const m = messages[i];
    setCatatan((prev) =>
      prev.some((c) => c.text === m.text)
        ? prev.filter((c) => c.text !== m.text)
        : [
            { id: buatId(), chatId: activeId, tanya: pertanyaanSebelum(i), text: m.text, waktu: Date.now() },
            ...prev,
          ].slice(0, MAKS_CATATAN)
    );
  }

  function hapusCatatan(id) {
    if (!window.confirm("Hapus catatan ini?")) return;
    setCatatan((prev) => prev.filter((c) => c.id !== id));
  }

  function bukaCatatan() {
    setLihat("catatan");
    tutupSidebarDiHP();
  }

  function bukaDariCatatan(chatId) {
    if (loading) return;
    const c = chats.find((x) => x.id === chatId);
    if (c) setAsisten(asistenChat(c));
    setActiveId(chatId);
    setLihat("chat");
  }

  function bukaBeranda() {
    setMenuAsisten(false);
    setLihat("beranda");
    tutupSidebarDiHP();
  }

  function pilihAsisten(id) {
    if (loading) return;
    setAsisten(id);
    setActiveId(null);
    setKueri("");
    setMenuAsisten(false);
    setLihat("chat");
    tutupSidebarDiHP();
  }

  function lanjutkanChat(c) {
    if (loading) return;
    setAsisten(asistenChat(c));
    setActiveId(c.id);
    setKueri("");
    setLihat("chat");
  }

  function simpanProfil(p) {
    setProfil(p);
    setUbahProfil(false);
    try {
      localStorage.setItem(PROFIL_KEY, JSON.stringify(p));
    } catch {
      /* abaikan */
    }
    if (akun && dataSiap) simpanProfilAwan(akun.uid, p).then(catatSinkron, galatAwan);
  }

  function statusSementara(next, ms) {
    setStatus(next);
    resetTimer.current = setTimeout(() => setStatus("pending"), ms);
  }

  function setPesan(id, pesan) {
    setChats((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, messages: pesan, updatedAt: Date.now() } : c
      )
    );
  }

  function tutupSidebarDiHP() {
    if (window.innerWidth <= 800) setSidebarOpen(false);
  }

  function mulaiBaru() {
    if (loading) return;
    setActiveId(null);
    setLihat("chat");
    tutupSidebarDiHP();
  }

  function pilihChat(id) {
    if (loading) return;
    setActiveId(id);
    setLihat("chat");
    tutupSidebarDiHP();
  }

  function hapusChat(id) {
    if (loading) return;
    if (!window.confirm("Hapus percakapan ini?")) return;
    hapusLampiran(chats.find((c) => c.id === id)?.messages.flatMap((m) => m.lampiran || []) || []);
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (id === activeId) setActiveId(null);
  }

  // Inti: minta jawaban untuk daftar pesan `baru` (berakhir pada pesan user)
  // `sebelum` = isi percakapan sebelum aksi ini, dipakai kalau dibatalkan
  async function jalankan(id, baru, sebelum) {
    clearTimeout(resetTimer.current);
    setLoading(true);
    setMenunggu(true);
    setStatus("running");

    const controller = new AbortController();
    abortRef.current = controller;
    let jawaban = "";

    // Foto tidak ikut dikirim ke backend (besar dan tidak diperlukan)
    const profilKirim = profil
      ? { nama: profil.nama, level: profil.level, gaya: profil.gaya, minat: profil.minat }
      : null;

    try {
      const res = await authFetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: untukServer(baru),
          profile: profilKirim,
          asisten,
          mode: tutorAktif ? "tutor" : "jawab",
        }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw Object.assign(new Error("Server error"), { status: res.status });

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      let terakhirUpdate = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        jawaban += decoder.decode(value, { stream: true });
        setMenunggu(false);
        const sekarang = performance.now();
        if (sekarang - terakhirUpdate > 80) {
          terakhirUpdate = sekarang;
          setPesan(id, [...baru, { role: "model", text: pisahJawaban(jawaban).text }]);
        }
      }

      // Pembaruan terakhir: seluruh teks, plus sumber pencarian bila ada
      const akhir = pisahJawaban(jawaban);
      setPesan(id, [
        ...baru,
        {
          role: "model",
          text: akhir.text.trim() ? akhir.text : "Maaf, tidak ada jawaban. Coba lagi.",
          ...(akhir.sumber ? { sumber: akhir.sumber } : {}),
          ...(akhir.sugesti ? { sugesti: akhir.sugesti } : {}),
        },
      ]);
      statusSementara("done", 2500);
    } catch (err) {
      if (err.name === "AbortError") {
        if (jawaban) {
          setPesan(id, [...baru, { role: "model", text: pisahJawaban(jawaban).text }]);
        } else if (sebelum.length === 0) {
          setChats((prev) => prev.filter((c) => c.id !== id));
          setActiveId(null);
        } else {
          setPesan(id, sebelum);
        }
        setStatus("pending");
        return;
      }
      setPesan(id, [
        ...baru,
        { role: "model", text: pisahJawaban(jawaban).text || pesanGalatServer(err) },
      ]);
      statusSementara("failed", 4000);
    } finally {
      setLoading(false);
      setMenunggu(false);
      abortRef.current = null;
    }
  }

  // Dipanggil PromptBar saat pengguna memilih "Foto ..." atau "Unggah PDF"; mengembalikan label chip
  function namaUnik(asli) {
    const dasar = (asli || "berkas").slice(0, 28);
    let nama = dasar;
    for (let n = 2; fotoDraft.current.has(nama); n++) nama = `${dasar.slice(0, 24)} (${n})`;
    return nama;
  }

  async function lampirkanPdf() {
    const berkas = await pilihBerkasPdf();
    if (!berkas) return null;
    if ([...fotoDraft.current.values()].some((f) => f.jenis === "pdf")) {
      window.alert("Satu PDF per pesan.");
      return null;
    }
    try {
      const pdf = await siapkanPdf(berkas);
      const nama = namaUnik(pdf.nama);
      fotoDraft.current.set(nama, pdf);
      return [nama];
    } catch (e) {
      window.alert(e.message || "PDF tidak bisa diproses.");
      return null;
    }
  }

  async function lampirkan(baris) {
    if (baris?.key === "pdf") return lampirkanPdf();
    const berkas = await pilihBerkasFoto();
    const label = [];
    for (const b of berkas) {
      if ([...fotoDraft.current.values()].filter((f) => f.jenis !== "pdf").length >= MAKS_FOTO) {
        window.alert(`Maksimal ${MAKS_FOTO} foto per pesan.`);
        break;
      }
      try {
        const foto = await siapkanFoto(b);
        const nama = namaUnik(b.name || "foto");
        fotoDraft.current.set(nama, foto);
        label.push(nama);
      } catch (e) {
        window.alert(e.message || "Foto tidak bisa diproses.");
      }
    }
    return label.length ? label : null;
  }

  // Setelah muat ulang, foto/PDF di percakapan lama sudah tidak ada; tanyakan sekali per chat
  function bolehLanjutTanpaLampiran() {
    if (!aktif || !lampiranHilang(aktif.messages) || sudahDiperingatkan.current.has(aktif.id)) return true;
    const lanjut = window.confirm(
      "Foto atau PDF di percakapan ini tidak ada di perangkat ini (dibuat di perangkat lain, atau data browser dibersihkan), jadi asisten tidak bisa melihatnya. Lanjut tanpa lampiran? Jawabannya bisa kurang tepat. Pilih Batal lalu unggah ulang jika perlu."
    );
    if (lanjut) sudahDiperingatkan.current.add(aktif.id);
    return lanjut;
  }

  function kirim(teksMasuk, opsi) {
    const lampir = ((opsi && opsi.attachments) || []).map((l) => fotoDraft.current.get(l)).filter(Boolean);
    fotoDraft.current.clear();
    const fotos = lampir.filter((f) => f.jenis !== "pdf").slice(0, MAKS_FOTO);
    const pdfs = lampir.filter((f) => f.jenis === "pdf").slice(0, 1);
    const teks =
      (teksMasuk || "").trim() ||
      (pdfs.length ? modul.pdf || "Tolong ringkas dokumen PDF ini." : fotos.length ? modul.foto.teks : "");
    if (!teks || loading) return;
    if (!bolehLanjutTanpaLampiran()) return;

    const pesanUser = { role: "user", text: teks };
    if (fotos.length || pdfs.length) {
      pesanUser.images = [...fotos, ...pdfs].map((f) => ({ mime: f.mime, data: f.data }));
    }
    if (fotos.length) pesanUser.thumbs = fotos.map((f) => f.thumb);
    if (pesanUser.images) {
      pesanUser.lampiran = pesanUser.images.map(() => buatId());
      simpanLampiran(pesanUser.images.map((x, i) => ({ id: pesanUser.lampiran[i], mime: x.mime, data: x.data })));
    }
    if (pdfs.length) pesanUser.berkas = pdfs.map((f) => ({ nama: f.nama, ukuran: f.ukuran }));
    const baru = [...messages, pesanUser];
    catatBelajar();

    let id = activeId;
    if (!id) {
      id = buatId();
      const obrolan = {
        id,
        title: judulDari(teks),
        asisten,
        messages: baru,
        updatedAt: Date.now(),
      };
      setChats((prev) => [obrolan, ...prev].slice(0, MAKS_CHAT));
      setActiveId(id);
    } else {
      setPesan(id, baru);
    }

    jalankan(id, baru, messages);
  }

  function buatUlang() {
    if (loading || !aktif) return;
    const semua = aktif.messages;
    let idx = semua.length - 1;
    while (idx >= 0 && semua[idx].role !== "user") idx--;
    if (idx < 0) return;
    if (!bolehLanjutTanpaLampiran()) return;
    const baru = semua.slice(0, idx + 1);
    setPesan(aktif.id, baru);
    jalankan(aktif.id, baru, semua);
  }

  const lastIndex = messages.length - 1;

  // Isi label sampul: hanya baris yang sudah diisi di profil
  const baris = profil
    ? [
        ["Nama", profil.nama, "nama"],
        ["Level", NAMA_LEVEL[profil.level], ""],
        ["Gaya", NAMA_GAYA[profil.gaya], ""],
        ["Minat", profil.minat?.length ? profil.minat.join(", ") : "", ""],
      ].filter(([, nilai]) => nilai)
    : [];

  // 1) Splash "Asisten AI" dulu
  if (!masuk) {
    return <Splash onMasuk={() => setMasuk(true)} />;
  }

  // 2) Login Google, lalu muat data akun
  if (akun === undefined) return (<><Latar /><LayarMemuat teks="Memeriksa akun" /></>);
  if (akun === null) return (<><Latar /><Masuk /></>);
  if (galatMuat) {
    return (
      <>
        <Latar />
        <LayarGalat
          pesan={galatMuat}
          onUlang={() => setPercobaan((n) => n + 1)}
          onKeluar={keluarDariAkun}
        />
      </>
    );
  }
  if (!dataSiap) return (<><Latar /><LayarMemuat teks="Memuat datamu" /></>);

  // 3) Layar atur profil (pertama kali, atau saat "Ubah profil")
  if (!profil || ubahProfil) {
    return (
      <>
        <Latar />
        <Onboarding
          awal={profil}
          onSelesai={simpanProfil}
          onBatal={profil ? () => setUbahProfil(false) : undefined}
        />
      </>
    );
  }

  // 4) Chat
  return (
    <>
      <Latar />

      <div className="layout">
        {sidebarOpen && (
          <div className="scrim" onClick={() => setSidebarOpen(false)} />
        )}

        <aside className={`sidebar${sidebarOpen ? " open" : ""}`}>
          <div className="asisten-wrap">
            <button
              className="asisten-pilih"
              style={{ "--warna": modul.warna }}
              onClick={() => setMenuAsisten((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={menuAsisten}
              title="Ganti asisten"
            >
              <span className="asisten-ikon">
                <HugeiconsIcon icon={modul.ikon} size={18} strokeWidth={1.9} />
              </span>
              <span className="asisten-nama">{modul.nama}</span>
              <svg className="asisten-panah" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            {menuAsisten && (
              <ul className="asisten-menu" role="listbox" aria-label="Pilih asisten">
                {ASISTEN.map((a) => (
                  <li key={a.id}>
                    <button
                      role="option"
                      aria-selected={a.id === asisten}
                      className={`asisten-opsi${a.id === asisten ? " aktif" : ""}`}
                      style={{ "--warna": a.warna }}
                      onClick={() => pilihAsisten(a.id)}
                      disabled={loading}
                    >
                      <span className="asisten-ikon kecil">
                        <HugeiconsIcon icon={a.ikon} size={16} strokeWidth={1.9} />
                      </span>
                      <span>{a.nama}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button className="new-chat" onClick={mulaiBaru} disabled={loading}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Chat baru
          </button>

          <button
            className={`nav-catatan${lihat === "beranda" ? " active" : ""}`}
            onClick={bukaBeranda}
          >
            <HugeiconsIcon icon={Home01Icon} size={18} strokeWidth={1.8} />
            <span>Beranda</span>
          </button>

          <button
            className={`nav-catatan${lihat === "catatan" ? " active" : ""}`}
            onClick={bukaCatatan}
          >
            <IkonBintang />
            <span>Catatan</span>
            {catatan.length > 0 && <span className="nav-hitung">{catatan.length}</span>}
          </button>

          {daftar.length > 0 && (
            <input
              className="cari"
              type="search"
              value={kueri}
              onChange={(e) => setKueri(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setKueri("")}
              placeholder="Cari percakapan"
              aria-label="Cari percakapan"
            />
          )}

          <div className="chat-list">
            {daftar.length === 0 && (
              <div className="side-empty">Belum ada percakapan</div>
            )}
            {daftar.length > 0 && tampilDaftar.length === 0 && (
              <div className="side-empty">Tidak ada hasil untuk “{kueri.trim()}”</div>
            )}
            {tampilDaftar.map((c) => (
              <div
                key={c.id}
                className={`chat-item${lihat === "chat" && c.id === activeId ? " active" : ""}`}
              >
                <button
                  className="chat-item-main"
                  onClick={() => pilihChat(c.id)}
                  disabled={loading}
                  title={c.title}
                >
                  {c.title}
                </button>
                <button
                  className="chat-item-del"
                  onClick={() => hapusChat(c.id)}
                  disabled={loading}
                  aria-label="Hapus percakapan"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="side-aksi">
            <button
              className="side-btn"
              onClick={unduhChat}
              disabled={!aktif || messages.length === 0}
              title="Unduh percakapan ini sebagai berkas Markdown"
            >
              <IkonUnduh />
              <span>Unduh chat</span>
            </button>
            <button
              className="side-btn"
              onClick={gantiTema}
              aria-label={tema === "gelap" ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
            >
              {tema === "gelap" ? <IkonMatahari /> : <IkonBulan />}
              <span>{tema === "gelap" ? "Terang" : "Gelap"}</span>
            </button>
          </div>

          <div className="profil-baris">
            <button
              className="profil-btn"
              onClick={() => setUbahProfil(true)}
              disabled={loading}
            >
              <span className="profil-avatar">
                {profil.foto ? <img src={profil.foto} alt="" /> : inisial}
              </span>
              <span className="profil-teks">
                <span className="profil-nama">{profil.nama}</span>
                <span className="profil-ket">Ubah profil</span>
              </span>
            </button>
            <PasangAplikasi />
          </div>
          <button
            className="side-btn side-keluar"
            onClick={keluarDariAkun}
            disabled={loading}
            title={akun.email || akun.nama}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 4.5H6.5A2 2 0 0 0 4.5 6.5v11a2 2 0 0 0 2 2H9" />
              <path d="M15 8l4 4-4 4" />
              <path d="M19 12H9.5" />
            </svg>
            <span>Keluar</span>
          </button>
        </aside>

        <div className="app">
          <header className="header">
            <div className="header-left">
              <button
                className="icon-btn"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-label="Buka atau tutup daftar percakapan"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>
              <div className="logo">
                <TrueFocus
                  key={lihat === "chat" ? `${modul.kata}${sempit}` : "AI"}
                  sentence={
                    lihat === "chat" ? (sempit ? modul.kata : `Asisten ${modul.kata}`) : "Asisten AI"
                  }
                  borderColor="#d9363e"
                  glowColor="transparent"
                  blurAmount={4}
                  animationDuration={0.6}
                  pauseBetweenAnimations={1.2}
                />
              </div>
            </div>
            <div className="header-kanan">
              <ApiBelajar st={st} info={infoApi} />
              <TimerFokus onFokusSelesai={catatBelajar} />
              <StatusMark
                status={status}
                label={STATUS_LABEL[status]}
                strike={false}
                size={22}
                fontSize={14}
              />
            </div>
          </header>

          {lihat === "beranda" ? (
            <Beranda
              nama={profil.nama}
              chats={chats}
              onPilih={pilihAsisten}
              onLanjut={lanjutkanChat}
            />
          ) : lihat === "catatan" ? (
            <HalamanCatatan
              catatan={catatan}
              adaChat={(id) => chats.some((c) => c.id === id)}
              onHapus={hapusCatatan}
              onBuka={bukaDariCatatan}
              onKuis={bukaKuis}
            />
          ) : (
          <main className="chat">
            {messages.length === 0 && (
              <div className="empty">
                <div className="label">
                  <div className="label-judul">{modul.label}</div>
                  <div className="label-isi">
                    {baris.map(([kunci, nilai, kelas], i) => (
                      <div className="label-baris" key={kunci}>
                        <span className="label-kunci">{kunci}</span>
                        <span
                          className={`label-nilai${kelas ? ` ${kelas}` : ""}`}
                          style={{ "--i": i }}
                        >
                          {nilai}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <h2 className="empty-title">{tutorAktif ? modul.judulTutor : modul.judul}</h2>
                <ul className="saran-daftar">
                  {(tutorAktif ? modul.saranTutor : modul.saran).map((s) => (
                    <li key={s.judul}>
                      <button className="saran-baris" onClick={() => kirim(s.prompt)}>
                        <span className="saran-judul">{s.judul}</span>
                        <span className="saran-ket">{s.ket}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {messages.map((m, i) => {
              const mengalir =
                loading && !menunggu && i === lastIndex && m.role === "model";
              const terakhirModel = i === lastIndex && m.role === "model";

              if (m.role === "user") {
                return (
                  <div key={i} className="msg user">
                    <div className="bubble user">
                      {m.thumbs?.length > 0 && (
                        <div className="foto-baris">
                          {m.thumbs.map((t, k) => (
                            <img key={k} src={t} alt={`Foto soal ${k + 1}`} />
                          ))}
                        </div>
                      )}
                      {m.jumlahFoto > 0 && !m.thumbs && (
                        <div className="berkas-baris">
                          <span className="berkas-chip" title="Foto hanya tersimpan di perangkat tempat chat ini dibuat">
                            <span className="berkas-nama">{m.jumlahFoto} foto</span>
                            <span className="berkas-ukuran">di perangkat lain</span>
                          </span>
                        </div>
                      )}
                      {m.berkas?.length > 0 && (
                        <div className="berkas-baris">
                          {m.berkas.map((b, k) => (
                            <span key={k} className="berkas-chip" title={b.nama}>
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                                <path d="M14 3v5h5" />
                              </svg>
                              <span className="berkas-nama">{b.nama}</span>
                              <span className="berkas-ukuran">{ukuranTeks(b.ukuran)}</span>
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="user-text">{m.text}</div>
                    </div>
                  </div>
                );
              }

              return (
                <div key={i} className="msg model">
                  <Avatar kerja={mengalir} />
                  <div className="msg-body">
                    <div className={`bubble model${mengalir ? " streaming" : ""}`}>
                      <IsiMarkdown text={m.text} />
                    </div>
                    {!mengalir && m.sumber?.length > 0 && (
                      <div className="sumber">
                        <span className="sumber-judul">Sumber</span>
                        <ol className="sumber-daftar">
                          {m.sumber.map((sm, k) => (
                            <li key={k}>
                              <a href={sm.url} target="_blank" rel="noopener noreferrer" title={sm.judul}>
                                <span className="sumber-no">{k + 1}</span>
                                <span className="sumber-teks">{sm.judul}</span>
                              </a>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                    {!mengalir && m.sugesti && (
                      <iframe
                        className="sugesti"
                        title="Saran penelusuran Google"
                        sandbox="allow-popups allow-popups-to-escape-sandbox"
                        srcDoc={dokumenSugesti(m.sugesti)}
                      />
                    )}
                    {!mengalir && (
                      <>
                      <div className="aksi">
                        <TombolSalin teks={m.text} />
                        <TombolCatatan
                          tersimpan={catatan.some((c) => c.text === m.text)}
                          onKlik={() => simpanCatatan(i)}
                        />
                        {m.text.length >= KUIS_MIN && (
                          <TombolKuis
                            mati={loading}
                            onKlik={() => bukaKuis(m.text, pertanyaanSebelum(i))}
                          />
                        )}
                        {terakhirModel && !loading && (
                          <button className="aksi-btn" onClick={buatUlang}>
                            <IkonUlang />
                            <span>Buat ulang</span>
                          </button>
                        )}
                      </div>
                      {terakhirModel && !loading && tutorAktif && (
                        <div className="aksi-cepat" role="group" aria-label="Balasan cepat">
                          {AKSI_TUTOR.map((a) => (
                            <button key={a.label} className="cepat-btn" onClick={() => kirim(a.teks)}>
                              {a.label}
                            </button>
                          ))}
                        </div>
                      )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {menunggu && (
              <div className="msg model">
                <Avatar kerja />
                <div className="msg-body">
                  <div className="bubble model">
                    <LatticeLoader
                      label="Berpikir"
                      status="working"
                      pattern="orbit"
                      grid={3}
                      cellSize={7}
                      fontSize={14}
                    />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </main>
          )}

          <footer className="composer-wrap" hidden={lihat !== "chat"}>
            {asisten === "belajar" && (
              <div className="mode-baris" role="group" aria-label="Mode belajar">
                <button
                  className={`mode-pil${!modeTutor ? " aktif" : ""}`}
                  aria-pressed={!modeTutor}
                  onClick={() => setModeTutor(false)}
                >
                  Jawab langsung
                </button>
                <button
                  className={`mode-pil${modeTutor ? " aktif" : ""}`}
                  aria-pressed={modeTutor}
                  onClick={() => setModeTutor(true)}
                >
                  Tutor
                </button>
                {modeTutor && (
                  <span className="mode-ket">Dibimbing lewat pertanyaan. Pilih “Jelaskan jawabannya” kapan saja.</span>
                )}
              </div>
            )}
            <PromptBar
              placeholder={modul.placeholder(profil.nama)}
              sources={sumber}
              commands={modul.perintah}
              models={[]}
              efforts={[]}
              busy={loading}
              onSend={(teks, o) => kirim(teks, o)}
              onAttach={lampirkan}
              onStop={() => abortRef.current?.abort()}
              onDictate={dikte}
              width={780}
              radius={16}
              background={tema === "gelap" ? "#181f42" : "#ffffff"}
              menuBackground={tema === "gelap" ? "#222a55" : "#ffffff"}
              color={tema === "gelap" ? "#e8ecff" : "#1c2352"}
              sparkColor={tema === "gelap" ? "#8ea0ff" : "#2b3fd0"}
            />
          </footer>
        </div>
      </div>

      {kuis && (
        <KuisLatihan
          jawaban={kuis.teks}
          judul={kuis.judul}
          profil={profil}
          apiUrl={API_URL}
          onSelesai={catatBelajar}
          onTutup={() => setKuis(null)}
        />
      )}

      {kabarAwan && (
        <div className="toast" role="alert">
          <span>{kabarAwan}</span>
        </div>
      )}

      {kabarApi && (
        <div className="toast" role="status">
          {kabarApi.startsWith("Pembeku") ? <Salju ukuran={20} /> : <Api nyala ukuran={20} />}
          <span>{kabarApi}</span>
        </div>
      )}
    </>
  );
}