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
import { syncOnLogin } from './sync';

const googleProvider = new GoogleAuthProvider();

export async function loginWithEmail(email: string, password: string) {
  const result = await signInWithEmailAndPassword(auth, email, password);
  await syncOnLogin();
  return result.user;
}

export async function registerWithEmail(email: string, password: string) {
  const result = await createUserWithEmailAndPassword(auth, email, password);
  await syncOnLogin();
  return result.user;
}

export async function loginWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  await syncOnLogin();
  return result.user;
}

export async function logout() {
  await signOut(auth);
}

export function initAuthListener(onUserChange: (user: User | null) => void) {
  return onAuthStateChanged(auth, async (user) => {
    if (user) await syncOnLogin();
    onUserChange(user);
  });
}
