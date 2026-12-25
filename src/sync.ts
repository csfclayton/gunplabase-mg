import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import type { CollectionData } from './types';
import { emptyCollection } from './types';

const GUEST_KEY = 'gunpla_mg_collection_data';
const userKey = (uid: string) => `gunpla_mg_collection_data_${uid}`;

export interface SyncResult {
  data: CollectionData;
  ok: boolean;
  error?: string;
}

export function normalizeCollection(raw?: Partial<CollectionData> | null): CollectionData {
  const base = emptyCollection();
  if (!raw || typeof raw !== 'object') return base;
  return {
    owned: Array.isArray(raw.owned) ? Array.from(new Set(raw.owned)) : [],
    built: Array.isArray(raw.built) ? Array.from(new Set(raw.built)) : [],
    wishlist: Array.isArray(raw.wishlist) ? Array.from(new Set(raw.wishlist)) : [],
    notes: raw.notes && typeof raw.notes === 'object' ? { ...raw.notes } : {},
    ratings: raw.ratings && typeof raw.ratings === 'object' ? { ...raw.ratings } : {},
    builtDates: raw.builtDates && typeof raw.builtDates === 'object' ? { ...raw.builtDates } : {},
    builtImages: raw.builtImages && typeof raw.builtImages === 'object' ? { ...raw.builtImages } : {},
    purchaseDates: raw.purchaseDates && typeof raw.purchaseDates === 'object' ? { ...raw.purchaseDates } : {},
    purchasePlaces: raw.purchasePlaces && typeof raw.purchasePlaces === 'object' ? { ...raw.purchasePlaces } : {},
    purchasePrices: raw.purchasePrices && typeof raw.purchasePrices === 'object' ? { ...raw.purchasePrices } : {},
    purchaseCurrencies:
      raw.purchaseCurrencies && typeof raw.purchaseCurrencies === 'object'
        ? { ...raw.purchaseCurrencies }
        : {},
    hasDecals: raw.hasDecals && typeof raw.hasDecals === 'object' ? { ...raw.hasDecals } : {},
    kitOverrides: raw.kitOverrides && typeof raw.kitOverrides === 'object' ? { ...raw.kitOverrides } : {},
    customKits: Array.isArray(raw.customKits)
      ? Array.from(new Map(raw.customKits.map((k) => [k.id, k])).values())
      : [],
    hiddenKits: Array.isArray(raw.hiddenKits) ? Array.from(new Set(raw.hiddenKits)) : [],
    hkdPerRmb: typeof raw.hkdPerRmb === 'number' && raw.hkdPerRmb > 0 ? raw.hkdPerRmb : 1.08,
    updatedAt: typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0,
  };
}

export function hasCollectionContent(data: CollectionData): boolean {
  return (
    data.owned.length > 0 ||
    data.built.length > 0 ||
    data.wishlist.length > 0 ||
    Object.keys(data.notes).length > 0 ||
    Object.keys(data.ratings).length > 0 ||
    Object.keys(data.builtDates).length > 0 ||
    Object.keys(data.builtImages).length > 0 ||
    Object.keys(data.purchaseDates).length > 0 ||
    Object.keys(data.purchasePlaces).length > 0 ||
    Object.keys(data.purchasePrices).length > 0 ||
    Object.keys(data.purchaseCurrencies).length > 0 ||
    Object.keys(data.hasDecals).length > 0 ||
    Object.keys(data.kitOverrides).length > 0 ||
    data.customKits.length > 0 ||
    data.hiddenKits.length > 0
  );
}

export function loadLocal(uid?: string | null): CollectionData {
  const key = uid ? userKey(uid) : GUEST_KEY;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return emptyCollection();
    return normalizeCollection(JSON.parse(raw));
  } catch {
    return emptyCollection();
  }
}

export function saveLocal(data: CollectionData, uid?: string | null) {
  const key = uid ? userKey(uid) : GUEST_KEY;
  localStorage.setItem(key, JSON.stringify(normalizeCollection(data)));
}

export function clearGuestLocal() {
  localStorage.removeItem(GUEST_KEY);
}

export async function pullFromCloud(uid?: string): Promise<CollectionData | null> {
  const targetUid = uid || auth.currentUser?.uid;
  if (!targetUid) return null;

  const ref = doc(db, 'users', targetUid, 'data', 'collection');
  const snap = await getDoc(ref);
  if (snap.exists()) return normalizeCollection(snap.data() as Partial<CollectionData>);
  return null;
}

let cloudWriteChain: Promise<void> = Promise.resolve();

function enqueueCloudWrite(task: () => Promise<void>): Promise<void> {
  const next = cloudWriteChain.then(task, task);
  cloudWriteChain = next.catch(() => {});
  return next;
}

export async function pushToCloud(data: CollectionData, uid?: string): Promise<void> {
  const targetUid = uid || auth.currentUser?.uid;
  if (!targetUid) return;

  const ref = doc(db, 'users', targetUid, 'data', 'collection');
  const payload = normalizeCollection({
    ...data,
    updatedAt: data.updatedAt && data.updatedAt > 0 ? data.updatedAt : Date.now(),
  });
  await enqueueCloudWrite(() => setDoc(ref, payload));
}

function unionIds(a: string[], b: string[]): string[] {
  return Array.from(new Set([...a, ...b]));
}

export function mergeWithGuest(base: CollectionData, guest: CollectionData): CollectionData {
  if (!hasCollectionContent(guest)) return base;
  return {
    owned: unionIds(base.owned, guest.owned),
    built: unionIds(base.built, guest.built),
    wishlist: unionIds(base.wishlist, guest.wishlist),
    notes: { ...base.notes, ...guest.notes },
    ratings: { ...base.ratings, ...guest.ratings },
    builtDates: { ...base.builtDates, ...guest.builtDates },
    builtImages: { ...base.builtImages, ...guest.builtImages },
    purchaseDates: { ...base.purchaseDates, ...guest.purchaseDates },
    purchasePlaces: { ...base.purchasePlaces, ...guest.purchasePlaces },
    purchasePrices: { ...base.purchasePrices, ...guest.purchasePrices },
    purchaseCurrencies: { ...base.purchaseCurrencies, ...guest.purchaseCurrencies },
    hasDecals: { ...base.hasDecals, ...guest.hasDecals },
    kitOverrides: { ...base.kitOverrides, ...guest.kitOverrides },
    customKits: [
      ...base.customKits,
      ...guest.customKits.filter((gk) => !base.customKits.some((bk) => bk.id === gk.id)),
    ],
    hiddenKits: unionIds(base.hiddenKits, guest.hiddenKits),
    hkdPerRmb: base.hkdPerRmb || guest.hkdPerRmb || 1.08,
    updatedAt: Math.max(base.updatedAt || 0, guest.updatedAt || 0, Date.now()),
  };
}

export function mergeCollections(local: CollectionData, cloud: CollectionData | null): CollectionData {
  const normLocal = normalizeCollection(local);
  if (!cloud) return normLocal;
  const normCloud = normalizeCollection(cloud);

  const localTime = normLocal.updatedAt || 0;
  const cloudTime = normCloud.updatedAt || 0;

  if (localTime === 0 && hasCollectionContent(normCloud)) return normCloud;
  if (cloudTime === 0 && hasCollectionContent(normLocal)) return normLocal;
  if (!hasCollectionContent(normLocal) && localTime === 0) return normCloud;

  return cloudTime >= localTime ? normCloud : normLocal;
}

export async function syncOnLogin(uid?: string): Promise<SyncResult> {
  const targetUid = uid || auth.currentUser?.uid;
  const userLocal = loadLocal(targetUid);
  const guestLocal = loadLocal();

  if (!targetUid) {
    return { data: guestLocal, ok: true };
  }

  try {
    const cloud = await pullFromCloud(targetUid);
    let merged = mergeCollections(userLocal, cloud);

    const hasGuestEdits = hasCollectionContent(guestLocal);
    if (hasGuestEdits) {
      merged = mergeWithGuest(merged, guestLocal);
    }

    saveLocal(merged, targetUid);

    const cloudTime = cloud?.updatedAt || 0;
    const shouldPush =
      hasGuestEdits ||
      (!cloud && hasCollectionContent(merged)) ||
      (merged.updatedAt || 0) > cloudTime;

    if (shouldPush) {
      if (!merged.updatedAt) {
        merged = { ...merged, updatedAt: Date.now() };
        saveLocal(merged, targetUid);
      }
      await pushToCloud(merged, targetUid);
    }

    if (hasGuestEdits) {
      clearGuestLocal();
    }

    return { data: merged, ok: true };
  } catch (err) {
    const fallback = hasCollectionContent(guestLocal)
      ? mergeWithGuest(userLocal, guestLocal)
      : userLocal;
    saveLocal(fallback, targetUid);
    const message = err instanceof Error ? err.message : '同步失敗';
    console.warn('登入同步失敗', err);
    return { data: fallback, ok: false, error: message };
  }
}

export async function saveAndSync(data: CollectionData, uid?: string | null): Promise<SyncResult> {
  const targetUid = uid ?? auth.currentUser?.uid ?? null;
  const toSave = normalizeCollection({
    ...data,
    updatedAt: Date.now(),
  });
  saveLocal(toSave, targetUid);

  if (targetUid) {
    try {
      await pushToCloud(toSave, targetUid);
      return { data: toSave, ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : '同步失敗';
      console.warn('同步失敗', err);
      return { data: toSave, ok: false, error: message };
    }
  }

  return { data: toSave, ok: true };
}
