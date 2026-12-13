// Konfigurasi Firebase dibaca dari frontend/.env (lihat .env.example).
// Nilai-nilai ini memang tidak rahasia: keamanan data dijaga oleh aturan Firestore
// dan pemeriksaan token di backend, bukan dengan menyembunyikan konfigurasi.
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";

const env = import.meta.env;
const konfigurasi = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const konfigurasiLengkap = Object.values(konfigurasi).every(Boolean);

const app = konfigurasiLengkap ? initializeApp(konfigurasi) : null;
export const auth = app ? getAuth(app) : null;
// Cache lokal: aplikasi tetap bisa dibuka saat offline dan tulisan antre sampai online lagi
export const db = app
  ? initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
  : null;
