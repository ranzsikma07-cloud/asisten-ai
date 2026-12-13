// Penyimpanan di Firestore. Struktur (semuanya di bawah pengguna sendiri):
//   users/{uid}/data/profil
//   users/{uid}/data/streak
//   users/{uid}/chats/{id}
//   users/{uid}/catatan/{id}
import {
  collection, doc, getDoc, getDocs, limit, orderBy, query, setDoc, writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import { catatanUntukAwan, chatUntukAwan, profilUntukAwan } from "./gabung";

const MAKS_OPERASI = 400; // batas Firestore 500 per batch

export async function muatAwan(uid, { maksChat, maksCatatan }) {
  const [p, s, c, n] = await Promise.all([
    getDoc(doc(db, "users", uid, "data", "profil")),
    getDoc(doc(db, "users", uid, "data", "streak")),
    getDocs(query(collection(db, "users", uid, "chats"), orderBy("updatedAt", "desc"), limit(maksChat))),
    getDocs(query(collection(db, "users", uid, "catatan"), orderBy("waktu", "desc"), limit(maksCatatan))),
  ]);
  return {
    profil: p.exists() ? p.data() : null,
    streak: s.exists() ? s.data() : null,
    chats: c.docs.map((d) => d.data()),
    catatan: n.docs.map((d) => d.data()),
  };
}

export const simpanProfilAwan = (uid, profil) =>
  setDoc(doc(db, "users", uid, "data", "profil"), profilUntukAwan(profil));

export const simpanStreakAwan = (uid, st) =>
  setDoc(doc(db, "users", uid, "data", "streak"), JSON.parse(JSON.stringify(st)));

async function tulisKoleksi(uid, nama, tulis, hapus, ubah) {
  const ops = [
    ...tulis.map((x) => (b) => b.set(doc(db, "users", uid, nama, x.id), ubah(x))),
    ...hapus.map((id) => (b) => b.delete(doc(db, "users", uid, nama, id))),
  ];
  for (let i = 0; i < ops.length; i += MAKS_OPERASI) {
    const b = writeBatch(db);
    ops.slice(i, i + MAKS_OPERASI).forEach((op) => op(b));
    await b.commit();
  }
}

export const tulisChats = (uid, tulis, hapus) => tulisKoleksi(uid, "chats", tulis, hapus, chatUntukAwan);
export const tulisCatatan = (uid, tulis, hapus) => tulisKoleksi(uid, "catatan", tulis, hapus, catatanUntukAwan);
