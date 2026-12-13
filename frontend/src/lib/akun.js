import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from "firebase/auth";
import { clearIndexedDbPersistence, terminate } from "firebase/firestore";
import { auth, db, konfigurasiLengkap } from "./firebase";

export { konfigurasiLengkap };

// cb(null) = belum masuk, cb({uid, nama, email, foto}) = sudah masuk
export function pantauAkun(cb) {
  if (!auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (u) =>
    cb(u ? { uid: u.uid, nama: u.displayName || "", email: u.email || "", foto: u.photoURL || "" } : null)
  );
}

export function pesanGalat(e) {
  switch (e?.code) {
    case "auth/network-request-failed":
      return "Tidak ada koneksi internet. Coba lagi setelah online.";
    case "auth/unauthorized-domain":
      return "Alamat situs ini belum didaftarkan di Firebase (Authentication → Settings → Authorized domains).";
    case "auth/operation-not-allowed":
      return "Login Google belum diaktifkan di Firebase (Authentication → Sign-in method).";
    case "auth/popup-blocked":
      return "Jendela login diblokir browser. Izinkan pop-up untuk situs ini.";
    default:
      return e?.message || "Gagal masuk. Coba lagi.";
  }
}

export async function masukGoogle() {
  if (!auth) throw new Error("Konfigurasi Firebase belum diisi. Lihat berkas .env.example.");
  const penyedia = new GoogleAuthProvider();
  penyedia.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, penyedia);
  } catch (e) {
    if (e?.code === "auth/popup-closed-by-user" || e?.code === "auth/cancelled-popup-request") return;
    if (e?.code === "auth/popup-blocked" || e?.code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, penyedia);
      return;
    }
    throw e;
  }
}

export async function keluar() {
  if (!auth) return;
  await signOut(auth);
  // hapus salinan data akun di perangkat ini (penting di perangkat bersama)
  try {
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch {
    /* tidak fatal */
  }
}

// fetch ke backend dengan token login; mencoba sekali lagi dengan token baru kalau 401
export async function authFetch(url, init = {}) {
  const kirim = async (paksa) => {
    const token = auth?.currentUser ? await auth.currentUser.getIdToken(paksa) : null;
    return fetch(url, {
      ...init,
      headers: { ...(init.headers || {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
  };
  let res = await kirim(false);
  if (res.status === 401 && auth?.currentUser) res = await kirim(true);
  return res;
}
