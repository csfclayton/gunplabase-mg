import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// ========== 請填入你的 Firebase 設定 ==========
const firebaseConfig = {
  apiKey: "AIzaSyAEHIIthzOjKigvC99Jsca3Pwz5GAA9aQo",
  authDomain: "gunplabase-mg.firebaseapp.com",
  projectId: "gunplabase-mg",
  storageBucket: "gunplabase-mg.firebasestorage.app",
  messagingSenderId: "748673094382",
  appId: "1:748673094382:web:d1cfb3520191ca7d66d9ff"
};
// =============================================

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
