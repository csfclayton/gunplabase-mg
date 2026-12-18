import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import { auth } from './firebase';
import { loadLocal, syncOnLogin, type SyncResult } from './sync';

const googleProvider = new GoogleAuthProvider();

export async function loginWithEmail(email: string, password: string) {
  const result = await signInWithEmailAndPassword(auth, email, password);
  return result.user;
}

export async function registerWithEmail(email: string, password: string) {
  const result = await createUserWithEmailAndPassword(auth, email, password);
  return result.user;
}

export async function loginWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function logout() {
  await signOut(auth);
}

export function initAuthListener(
  onUserChange: (user: User | null, syncResult: SyncResult) => void,
) {
  let activeUid: string | null = null;
  let cancelled = false;

  const unsubscribe = onAuthStateChanged(auth, async (user) => {
    const uid = user?.uid ?? null;
    activeUid = uid;

    if (!user) {
      if (!cancelled) {
        onUserChange(null, { data: loadLocal(null), ok: true });
      }
      return;
    }

    const syncResult = await syncOnLogin(user.uid);
    if (cancelled || activeUid !== user.uid) return;
    onUserChange(user, syncResult);
  });

  return () => {
    cancelled = true;
    unsubscribe();
  };
}
