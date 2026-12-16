import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import type { CollectionData } from './types';
import { emptyCollection } from './types';

const LOCAL_KEY = 'gunpla_mg_collection_data';

export function loadLocal(): CollectionData {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return emptyCollection();
    return { ...emptyCollection(), ...JSON.parse(raw) };
  } catch {
    return emptyCollection();
  }
}

export function saveLocal(data: CollectionData) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
}

export async function pullFromCloud(): Promise<CollectionData | null> {
  const user = auth.currentUser;
  if (!user) return null;

  const ref = doc(db, 'users', user.uid, 'data', 'collection');
  const snap = await getDoc(ref);
  if (snap.exists()) return snap.data() as CollectionData;
  return null;
}

export async function pushToCloud(data: CollectionData): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const ref = doc(db, 'users', user.uid, 'data', 'collection');
  await setDoc(ref, { ...data, updatedAt: Date.now() }, { merge: true });
}

export function mergeCollections(local: CollectionData, cloud: CollectionData | null): CollectionData {
  if (!cloud) return local;
  const localTime = local.updatedAt || 0;
  const cloudTime = cloud.updatedAt || 0;
  return cloudTime > localTime ? cloud : local;
}

export async function syncOnLogin(): Promise<CollectionData> {
  const local = loadLocal();
  const cloud = await pullFromCloud();
  const merged = mergeCollections(local, cloud);
  saveLocal(merged);
  await pushToCloud(merged);
  return merged;
}

export async function saveAndSync(data: CollectionData): Promise<void> {
  const toSave = { ...data, updatedAt: Date.now() };
  saveLocal(toSave);
  if (auth.currentUser) {
    try {
      await pushToCloud(toSave);
    } catch (err) {
      console.warn('同步失敗', err);
    }
  }
}
