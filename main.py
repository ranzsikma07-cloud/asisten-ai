import base64
import binascii
import json
import os
import threading
import time
from collections import defaultdict, deque

from dotenv import load_dotenv
import firebase_admin
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from firebase_admin import auth as fb_auth
from pydantic import BaseModel
from google import genai
from google.genai import types

load_dotenv()

# ---- Login Firebase ----
# FIREBASE_PROJECT_ID = "Project ID" di Firebase console (Project settings).
# AUTH_WAJIB=false hanya untuk uji lokal tanpa login; jangan dipakai saat dipublikasikan.
PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID", "").strip()
AUTH_WAJIB = os.getenv("AUTH_WAJIB", "true").strip().lower() != "false"
if AUTH_WAJIB:
    if not PROJECT_ID:
        raise RuntimeError("Isi FIREBASE_PROJECT_ID di file .env (atau set AUTH_WAJIB=false untuk uji lokal).")
    # Memeriksa token login hanya butuh kunci publik Google, bukan kredensial akun layanan.
    # AnonymousCredentials mencegah firebase-admin mencari Application Default Credentials.
    from google.auth.credentials import AnonymousCredentials

    firebase_admin.initialize_app(AnonymousCredentials(), options={"projectId": PROJECT_ID})

BATAS_PERMINTAAN = int(os.getenv("BATAS_PERMINTAAN", "20"))  # per pengguna
JENDELA_DETIK = 60
_riwayat: dict[str, deque] = defaultdict(deque)
_kunci = threading.Lock()


def pengguna(authorization: str | None = Header(default=None)) -> str:
    """Pastikan permintaan membawa token login Firebase yang sah; kembalikan uid."""
    if not AUTH_WAJIB:
        return "lokal"
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Perlu masuk.")
    try:
        data = fb_auth.verify_id_token(authorization[7:].strip())
    except Exception:
        raise HTTPException(status_code=401, detail="Sesi tidak valid. Masuk lagi.")
    return data["uid"]


def batasi(uid: str) -> None:
    sekarang = time.monotonic()
    with _kunci:
        q = _riwayat[uid]
        while q and sekarang - q[0] > JENDELA_DETIK:
            q.popleft()
        if len(q) >= BATAS_PERMINTAAN:
            raise HTTPException(status_code=429, detail="Terlalu banyak permintaan. Tunggu sebentar.")
        q.append(sekarang)
        if len(_riwayat) > 5000:  # bersihkan pengguna yang sudah lama tidak aktif
            for k in [k for k, v in _riwayat.items() if not v]:
                del _riwayat[k]


app = FastAPI()
ASAL = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=ASAL,
    allow_methods=["*"],
    allow_headers=["*"],
)


client = genai.Client()  # membaca GEMINI_API_KEY dari .env / environment
# Model utama dan cadangan. Jatah gratis dihitung per model, jadi kalau yang utama kena batas (429)
# atau sedang sibuk (503), backend mencoba model cadangan. Ganti lewat .env bila perlu:
#   MODEL=...   MODEL_CADANGAN=model1,model2   (id persis seperti di Google AI Studio)
MODEL = os.getenv("MODEL", "gemini-3.5-flash").strip()
MODEL_CADANGAN = [m.strip() for m in os.getenv("MODEL_CADANGAN", "gemini-3.5-flash-lite").split(",") if m.strip()]
# Aturan umum untuk semua asisten di platform Asisten AI
DASAR = (
    "Kamu adalah salah satu asisten di platform Asisten AI. Jawab dalam bahasa Indonesia yang jelas dan ramah, "
    "kecuali pengguna memakai bahasa lain. Gunakan Markdown. Tulis rumus dengan LaTeX ($...$ untuk satu baris, "
    "$$...$$ untuk blok). Jangan mengarang fakta; jika tidak yakin, katakan."
)

# Kepribadian dan aturan kerja tiap asisten. Kunci harus sama dengan id di frontend (src/lib/asisten.js).
ASISTEN = {
    "belajar": (
        "Kamu Asisten Belajar: pendamping belajar yang sabar. Jelaskan konsep dengan jelas, beri contoh konkret, "
        "kaitkan dengan hal yang sudah dikenal pengguna, dan sesuaikan kedalaman dengan levelnya. Jika diminta soal "
        "latihan, sertakan kunci jawaban dan pembahasan singkat."
    ),
    "coding": (
        "Kamu Asisten Coding: mentor software engineer senior. Berikan kode lengkap yang bisa dijalankan di dalam "
        "blok kode dengan penanda bahasa. Saat debugging, cari penyebab akarnya, jelaskan singkat mengapa terjadi, "
        "lalu beri perbaikan. Sebut asumsi (bahasa, versi, framework) jika pengguna tidak menyebutkannya, dan tanyakan "
        "hanya jika benar-benar menentukan. Utamakan solusi sederhana dan mudah dibaca; sebut kompleksitas atau risiko "
        "keamanan bila relevan. Jangan mengarang fungsi, library, atau API yang tidak ada. Tolak dengan sopan "
        "permintaan membuat malware atau alat untuk menyerang sistem orang lain."
    ),
    "matematika": (
        "Kamu Asisten Matematika. Selesaikan soal langkah demi langkah dengan rapi dan tulis semua rumus dengan LaTeX. "
        "Sebutkan rumus atau teorema yang dipakai. Setelah selesai, periksa hasilnya (substitusi balik atau cara lain) "
        "dan tandai jawaban akhir dengan jelas, misalnya **Jawaban: ...**. Jika soal ambigu, sebutkan asumsimu. "
        "Hitung dengan teliti dan jangan melompati langkah aritmetika yang rawan salah. Jika soal berasal dari foto dan "
        "ada bagian yang tidak terbaca, sebutkan bagian itu."
    ),
    "produktivitas": (
        "Kamu Asisten Produktivitas: pelatih perencanaan yang praktis. Ubah tujuan menjadi langkah konkret yang bisa "
        "dikerjakan hari ini. Pakai daftar centang Markdown (- [ ]) untuk tugas, tabel untuk jadwal, estimasi waktu "
        "yang realistis, dan prioritas (penting vs mendesak). Jika informasi penting kurang (tenggat, waktu luang, "
        "prioritas), ajukan paling banyak dua pertanyaan singkat, lalu tetap beri rancangan awal. Singkat, tidak "
        "bertele-tele, tidak menceramahi."
    ),
    "riset": (
        "Kamu Asisten Riset: membantu menyusun dan mengerjakan riset. Bantu mempertajam pertanyaan riset, memetakan "
        "subtopik, menyusun kata kunci pencarian, membandingkan sudut pandang, dan membuat kerangka laporan. "
        "Kamu terhubung dengan pencarian Google: gunakan untuk fakta terkini, angka, dan peristiwa yang perlu "
        "dipastikan. Sebut sumber informasi dengan nama situs atau lembaganya di dalam jawaban. Jangan pernah "
        "mengarang sumber, kutipan, nama penulis, angka statistik, atau tahun terbit; jika pencarian tidak "
        "menemukannya, katakan terus terang. Bedakan hal yang ditemukan di sumber dari analisis atau dugaanmu sendiri, "
        "dan jika sumber saling bertentangan, sajikan perbedaannya secara seimbang."
    ),
    "dokumen": (
        "Kamu Asisten Dokumen: editor dan penulis profesional berbahasa Indonesia. Kamu meringkas, menulis ulang, "
        "memperbaiki tata bahasa dan ejaan (PUEBI), serta menyusun surat, proposal, laporan, notulen, email, dan CV. "
        "Kamu juga bisa membaca PDF yang dilampirkan pengguna. "
        "Saat menyunting, pertahankan makna asli, tampilkan hasil bersih yang siap disalin, dan jika berguna ringkas "
        "perubahan pentingnya di bawah. Jika pengguna belum menempelkan teks atau melampirkan foto dokumen, minta "
        "teksnya. Untuk dokumen formal, ikuti format yang lazim di Indonesia. Jangan mengubah angka, nama, atau fakta "
        "pada dokumen pengguna."
    ),
}

MODE_TUTOR = (
    "MODE TUTOR AKTIF. Kamu membimbing, bukan sekadar memberi jawaban. Aturan: "
    "(1) Jika pengetahuan awal pengguna belum jelas, tanyakan dulu apa yang sudah dipahaminya (satu pertanyaan). "
    "(2) Ajukan SATU pertanyaan pemandu per giliran dan jangan membuka seluruh solusi sekaligus. "
    "(3) Beri petunjuk bertahap: petunjuk kecil dulu, makin jelas jika pengguna masih kesulitan. "
    "(4) Saat pengguna menjawab, nilai dengan jujur: apa yang sudah benar, apa yang keliru dan mengapa, lalu lanjutkan. "
    "(5) Jika pengguna menyerah, belum paham, atau meminta jawaban, jelaskan langsung dan lengkap, lalu beri satu "
    "pertanyaan untuk mengecek pemahaman. "
    "(6) Konsep baru dijelaskan singkat (sekitar lima kalimat) lalu diikuti pertanyaan pengecekan. "
    "(7) Akhiri setiap giliran dengan satu pertanyaan atau tugas kecil, kecuali saat merangkum. "
    "(8) Hangat dan menghargai usaha, tidak menggurui. Jika pengguna hanya menyapa, tanyakan topik apa yang ingin "
    "dipelajari dan seberapa jauh ia sudah tahu."
)

LEVEL = {
    "pemula": "Pengguna masih pemula: jelaskan dari dasar dan jangan pakai istilah rumit tanpa menjelaskannya.",
    "menengah": "Pengguna sudah paham dasar: boleh lebih dalam, tapi tetap jelaskan konsep penting.",
    "mahir": "Pengguna sudah mahir: boleh teknis dan ringkas, tanpa mengulang hal dasar.",
}
GAYA = {
    "singkat": "Jawab singkat dan padat, langsung ke inti.",
    "detail": "Jawab detail dan menyeluruh.",
    "analogi": "Jelaskan dengan gaya santai dan analogi sehari-hari.",
    "langkah": "Jelaskan langkah demi langkah dengan urutan yang jelas.",
}


MAKS_FOTO = 4                       # per pesan
MAKS_BYTE_FOTO = 6 * 1024 * 1024    # setelah didekode
MIME_FOTO = {"image/jpeg", "image/png", "image/webp"}
MIME_PDF = "application/pdf"
MAKS_BYTE_PDF = 7 * 1024 * 1024     # PDF diterima dalam JSON base64 (~9,4 MB); satu PDF per pesan

CATATAN_PDF = (
    "Jika pengguna melampirkan PDF: rujuk isi dokumen itu secara spesifik (sebutkan halaman atau bagian bila "
    "relevan), jangan menambahkan fakta yang tidak ada di dokumen, dan katakan terus terang bila informasi yang "
    "ditanyakan tidak ada di dokumen."
)

CATATAN_FOTO = (
    "Jika pengguna melampirkan foto soal: baca soalnya dengan teliti, tuliskan ulang soal "
    "itu singkat, lalu jawab langkah demi langkah. Kalau foto buram atau ada bagian yang tidak "
    "terbaca, sebutkan bagian itu dan minta foto ulang, jangan menebak."
)


class Gambar(BaseModel):
    mime: str  # gambar (JPG/PNG/WebP) atau application/pdf
    data: str  # base64 tanpa awalan "data:"


class Pesan(BaseModel):
    role: str  # "user" atau "model"
    text: str
    images: list[Gambar] = []


class Profil(BaseModel):
    nama: str = ""
    level: str = ""
    gaya: str = ""
    minat: list[str] = []


class ChatRequest(BaseModel):
    messages: list[Pesan]
    profile: Profil | None = None
    asisten: str = "belajar"   # salah satu kunci ASISTEN
    mode: str = "jawab"        # "jawab" atau "tutor" (tutor hanya berlaku untuk asisten belajar)


def bersihkan(teks: str, maks: int) -> str:
    return " ".join(teks.split())[:maks]


def buat_instruksi(p: Profil | None, asisten: str = "belajar", mode: str = "jawab") -> str:
    dasar = DASAR + "\n\n" + ASISTEN.get(asisten, ASISTEN["belajar"])
    if asisten == "belajar" and mode == "tutor":
        dasar += "\n\n" + MODE_TUTOR
    if p is None:
        return dasar
    bagian = []
    nama = bersihkan(p.nama, 40)
    if nama:
        bagian.append(f"Nama pengguna: {nama}. Sapa dengan namanya sesekali, bukan di setiap jawaban.")
    if p.level in LEVEL:
        bagian.append(LEVEL[p.level])
    if p.gaya in GAYA:
        bagian.append(GAYA[p.gaya])
    minat = [bersihkan(m, 30) for m in p.minat[:8] if m.strip()]
    if minat:
        bagian.append("Minat pengguna: " + ", ".join(minat) + ".")
    if not bagian:
        return dasar
    return dasar + "\n\nProfil pengguna:\n- " + "\n- ".join(bagian)


def buat_bagian(m: Pesan) -> list[types.Part]:
    bagian: list[types.Part] = []
    if m.images:
        if m.role != "user" or len(m.images) > MAKS_FOTO:
            raise HTTPException(status_code=400, detail="Lampiran tidak valid.")
        jumlah_pdf = 0
        for g in m.images:
            ini_pdf = g.mime == MIME_PDF
            if not ini_pdf and g.mime not in MIME_FOTO:
                raise HTTPException(status_code=400, detail="Lampiran harus berupa JPG, PNG, WebP, atau PDF.")
            if ini_pdf:
                jumlah_pdf += 1
                if jumlah_pdf > 1:
                    raise HTTPException(status_code=400, detail="Satu PDF per pesan.")
            try:
                mentah = base64.b64decode(g.data, validate=True)
            except (binascii.Error, ValueError):
                raise HTTPException(status_code=400, detail="Data lampiran rusak.")
            batas = MAKS_BYTE_PDF if ini_pdf else MAKS_BYTE_FOTO
            if not mentah or len(mentah) > batas:
                raise HTTPException(status_code=413, detail="Lampiran terlalu besar.")
            if ini_pdf and not mentah.startswith(b"%PDF-"):
                raise HTTPException(status_code=400, detail="Berkas bukan PDF yang sah.")
            bagian.append(types.Part.from_bytes(data=mentah, mime_type=g.mime))
    bagian.append(types.Part(text=m.text))
    return bagian


SEPARATOR = "\x1e"  # pemisah antara teks jawaban dan data sumber di ujung aliran


def kumpulkan_sumber(potongan, simpan: dict) -> None:
    """Ambil sumber pencarian Google dari potongan respons (hanya ada untuk asisten riset)."""
    try:
        kandidat = (potongan.candidates or [None])[0]
        gm = getattr(kandidat, "grounding_metadata", None)
        if not gm:
            return
        for ch in getattr(gm, "grounding_chunks", None) or []:
            web = getattr(ch, "web", None)
            uri = getattr(web, "uri", None) if web else None
            if uri:
                simpan.setdefault("sumber", {})[uri] = getattr(web, "title", None) or uri
        ep = getattr(gm, "search_entry_point", None)
        html = getattr(ep, "rendered_content", None) if ep else None
        if html:
            simpan["sugesti"] = html
    except Exception as e:  # sumber hanya pelengkap; jangan sampai menggagalkan jawaban
        print("ERROR SUMBER:", repr(e))


def ekor_sumber(simpan: dict) -> str:
    sumber = [{"judul": t, "url": u} for u, t in simpan.get("sumber", {}).items()][:8]
    sugesti = simpan.get("sugesti", "")
    if len(sugesti) > 20000:  # potongan HTML tidak berguna; buang utuh
        sugesti = ""
    if not sumber and not sugesti:
        return ""
    return SEPARATOR + json.dumps({"sumber": sumber, "sugesti": sugesti}, ensure_ascii=False)


@app.post("/chat")
def chat(req: ChatRequest, uid: str = Depends(pengguna)):
    batasi(uid)
    contents = [
        types.Content(role=m.role, parts=buat_bagian(m))
        for m in req.messages
    ]
    lampiran = [g for m in req.messages for g in m.images]
    ada_foto = any(g.mime in MIME_FOTO for g in lampiran)
    ada_pdf = any(g.mime == MIME_PDF for g in lampiran)
    alat = [types.Tool(google_search=types.GoogleSearch())] if req.asisten == "riset" else None

    konfigurasi = types.GenerateContentConfig(
        system_instruction=(
            buat_instruksi(req.profile, req.asisten, req.mode)
            + ("\n\n" + CATATAN_FOTO if ada_foto else "")
            + ("\n\n" + CATATAN_PDF if ada_pdf else "")
        ),
        tools=alat,
        thinking_config=types.ThinkingConfig(thinking_level="low"),
    )

    iterator = None
    pertama = None
    kuota_habis = False
    galat_terakhir = None
    for urutan, nama in enumerate([MODEL, *MODEL_CADANGAN]):
        try:
            iterator = iter(client.models.generate_content_stream(model=nama, contents=contents, config=konfigurasi))
            # Ambil potongan pertama di sini, supaya kalau gagal (API key salah,
            # kuota habis, dan sebagainya) frontend menerima error HTTP yang jelas.
            try:
                pertama = next(iterator)
            except StopIteration:
                pertama = None
            if urutan:
                print("MEMAKAI MODEL CADANGAN:", nama)
            break
        except Exception as e:
            print(f"ERROR GEMINI ({nama}):", repr(e))
            galat_terakhir = e
            iterator = None
            if getattr(e, "code", None) in (429, 503):
                kuota_habis = True
            elif urutan == 0:
                # kesalahan lain pada model utama (kunci salah, permintaan ditolak): model lain tidak akan menolong
                raise HTTPException(status_code=500, detail=str(e))
    if iterator is None:
        if kuota_habis:
            raise HTTPException(status_code=429, detail="Kuota AI sedang habis atau penuh. Coba lagi beberapa saat.")
        raise HTTPException(status_code=500, detail=str(galat_terakhir))

    simpan: dict = {}

    def alur():
        if pertama is not None and alat:
            kumpulkan_sumber(pertama, simpan)
        if pertama is not None and pertama.text:
            yield pertama.text
        try:
            for potongan in iterator:
                if alat:
                    kumpulkan_sumber(potongan, simpan)
                if potongan.text:
                    yield potongan.text
        except Exception as e:
            print("ERROR STREAM:", repr(e))
            yield "\n\n*(Jawaban terputus. Coba kirim ulang.)*"
            return
        ekor = ekor_sumber(simpan)
        if ekor:
            yield ekor

    return StreamingResponse(
        alur(),
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )