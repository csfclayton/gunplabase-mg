import { useEffect, useState, useMemo, useRef } from 'react';
import type { User } from 'firebase/auth';
import {
  initAuthListener,
  logout,
  loginWithEmail,
  registerWithEmail,
  loginWithGoogle,
} from './auth';
import { loadLocal, normalizeCollection, saveAndSync } from './sync';
import type { CollectionData, CurrencyType, Kit, ReleaseChannel } from './types';
import { CHANNEL_META, RELEASE_CHANNELS, getReleaseChannel } from './data/releaseChannel';
import {
  ChannelBadge,
  GRADE_LABEL,
  GRADE_LOGO,
  GradeBadge,
  SeriesLogo,
} from './components/Badges';
import { KitModal } from './components/KitModal';
import { Dashboard } from './components/Dashboard';
import { TrimmedImage } from './components/TrimmedImage';
import { KitTable } from './components/KitTable';
import { fetchNewKitsFromGunplaFyi } from './data/gunplaFyiSync';
import './App.css';

type FilterType = 'all' | 'owned' | 'built' | 'backlog' | 'wishlist';
type GradeFilter =
  | 'all'
  | 'MG'
  | 'MGEX'
  | 'MGSD'
  | 'RG'
  | 'HG'
  | 'RE/100'
  | 'FM'
  | 'FRS'
  | 'METAL BUILD'
  | '超合金魂'
  | '超合金'
  | 'GUNDAM FIX FIGURATION METAL COMPOSITE';
const isFinishedFigure = (grade: string) =>
  grade === 'METAL BUILD' ||
  grade === '超合金魂' ||
  grade === '超合金' ||
  grade === 'GUNDAM FIX FIGURATION METAL COMPOSITE';
type SortType = 'year-desc' | 'year-asc' | 'name' | 'price-desc';
type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';
type ViewTab = 'catalog' | 'dashboard';
type DisplayMode = 'grid' | 'images' | 'list';

const CARD_SIZE_KEY = 'gunpla_card_size';
const PAGE_SIZE = 60;

const emptyNewKit = (): Kit => ({
  id: `custom-${Date.now()}`,
  code: '',
  nameEn: '',
  nameZh: '',
  nameJp: '',
  imgSrc: '',
  imgHigh: '',
  series: '',
  seriesZh: '',
  year: new Date().getFullYear(),
  priceYen: 0,
  tags: [],
  grade: 'MG',
  brand: 'MG',
  releaseDate: '',
  channel: 'regular',
});

function App() {
  const [user, setUser] = useState<User | null>(null);
  const currentUidRef = useRef<string | null>(null);
  const [collection, setCollection] = useState<CollectionData>(() => loadLocal(null));
  const collectionRef = useRef<CollectionData>(collection);
  const saveSeqRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState('');
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [baseKits, setBaseKits] = useState<Kit[]>([]);
  const [kitsLoading, setKitsLoading] = useState(true);
  const [viewTab, setViewTab] = useState<ViewTab>('catalog');
  const [displayMode, setDisplayMode] = useState<DisplayMode>('grid');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [cardSize, setCardSize] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(CARD_SIZE_KEY));
      return Number.isFinite(saved) && saved >= 120 && saved <= 280 ? saved : 168;
    } catch {
      return 168;
    }
  });
  const [editMode, setEditMode] = useState(false);
  const [syncingRemote, setSyncingRemote] = useState(false);
  const [remoteSyncMsg, setRemoteSyncMsg] = useState('');
  const [newlySyncedIds, setNewlySyncedIds] = useState<string[] | null>(null);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Exclude<FilterType, 'all'>[]>([]);
  const [gradeFilter, setGradeFilter] = useState<Exclude<GradeFilter, 'all'>[]>([]);
  const [channelFilter, setChannelFilter] = useState<ReleaseChannel[]>([]);
  const [seriesFilter, setSeriesFilter] = useState('all');
  const [sort, setSort] = useState<SortType>('year-desc');

  const toggleMulti = <T,>(arr: T[], value: T): T[] =>
    arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];

  const [selectedKit, setSelectedKit] = useState<Kit | null>(null);
  const [creatingCustomKit, setCreatingCustomKit] = useState<Kit | null>(null);
  const [showHiddenModal, setShowHiddenModal] = useState(false);

  useEffect(() => {
    let active = true;
    import('./data/kits')
      .then((mod) => {
        if (active) {
          setBaseKits(mod.kits);
          setKitsLoading(false);
        }
      })
      .catch(() => {
        if (active) setKitsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = initAuthListener((u, syncResult) => {
      currentUidRef.current = u?.uid ?? null;
      setUser(u);
      setLoading(false);
      collectionRef.current = syncResult.data;
      setCollection(syncResult.data);
      if (u) {
        setShowAuth(false);
        if (syncResult.ok) {
          setSyncStatus('synced');
          setSyncError('');
        } else {
          setSyncStatus('error');
          setSyncError(syncResult.error || '雲端同步失敗');
        }
      } else {
        setSyncStatus('idle');
        setSyncError('');
      }
    });
    return () => unsubscribe();
  }, []);

  const kits = useMemo(() => {
    const hiddenSet = new Set(collection.hiddenKits || []);
    const baseIds = new Set(baseKits.map((k) => k.id));
    const overriddenBase = baseKits
      .filter((k) => !hiddenSet.has(k.id))
      .map((k) => {
        const ov = collection.kitOverrides[k.id];
        if (!ov) return k;
        const merged: Kit = { ...k, ...ov };
        if (!ov.channel) {
          merged.channel = getReleaseChannel({ ...merged, channel: undefined });
        }
        return merged;
      });
    const seenCustom = new Set<string>();
    const custom = (collection.customKits || [])
      .filter((k) => {
        if (hiddenSet.has(k.id) || baseIds.has(k.id) || seenCustom.has(k.id)) return false;
        seenCustom.add(k.id);
        return true;
      })
      .map((k) => ({
        ...k,
        channel: k.channel || getReleaseChannel(k),
      }));
    return [...custom, ...overriddenBase];
  }, [baseKits, collection.kitOverrides, collection.customKits, collection.hiddenKits]);

  const handleLogout = async () => {
    await logout();
    const guestData = loadLocal(null);
    currentUidRef.current = null;
    collectionRef.current = guestData;
    setCollection(guestData);
    setUser(null);
    setSyncStatus('idle');
    setSyncError('');
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (authMode === 'login') await loginWithEmail(email, password);
      else await registerWithEmail(email, password);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : '登入失敗');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogle = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      await loginWithGoogle();
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Google 登入失敗');
    } finally {
      setAuthLoading(false);
    }
  };

  const commitCollection = async (updater: (prev: CollectionData) => CollectionData) => {
    const next = normalizeCollection({
      ...updater(collectionRef.current),
      updatedAt: Date.now(),
    });
    collectionRef.current = next;
    setCollection(next);

    const targetUid = currentUidRef.current;
    const seq = ++saveSeqRef.current;
    if (targetUid) {
      setSyncStatus('syncing');
    }
    const res = await saveAndSync(next, targetUid);
    if (seq !== saveSeqRef.current || currentUidRef.current !== targetUid) return;

    if (!targetUid) {
      setSyncStatus('idle');
      setSyncError('');
      return;
    }

    if (res.ok) {
      setSyncStatus('synced');
      setSyncError('');
    } else {
      setSyncStatus('error');
      setSyncError(res.error || '雲端同步失敗');
    }
  };

  const retrySync = async () => {
    if (!user) return;
    await commitCollection((prev) => prev);
  };

  const handleSyncGunplaFyi = async () => {
    if (syncingRemote) return;
    setSyncingRemote(true);
    setRemoteSyncMsg('');
    try {
      const { added } = await fetchNewKitsFromGunplaFyi(kits);
      if (added.length === 0) {
        setNewlySyncedIds(null);
        setRemoteSyncMsg('gunpla.fyi 已係最新（METAL BUILD／超合金由逢星期日自動同步更新）');
      } else {
        await commitCollection((prev) => ({
          ...prev,
          customKits: [...added, ...(prev.customKits || [])],
        }));
        setNewlySyncedIds(added.map((k) => k.id));
        setViewTab('catalog');
        setVisibleCount((c) => Math.max(c, added.length));
        setRemoteSyncMsg(`已新增 ${added.length} 套新模型，目前僅顯示本次新增項目`);
      }
    } catch (err: unknown) {
      setRemoteSyncMsg(err instanceof Error ? err.message : '同步 gunpla.fyi 失敗');
    } finally {
      setSyncingRemote(false);
    }
  };

  const handleQuickUpdateKit = async (kit: Kit, patch: Partial<Kit>) => {
    const updated: Kit = { ...kit, ...patch };
    await commitCollection((prev) => {
      const isExistingCustom = (prev.customKits || []).some((k) => k.id === kit.id);
      if (isExistingCustom) {
        return {
          ...prev,
          customKits: (prev.customKits || []).map((k) => (k.id === kit.id ? updated : k)),
        };
      }
      return {
        ...prev,
        kitOverrides: {
          ...prev.kitOverrides,
          [kit.id]: updated,
        },
      };
    });
  };

  const toggleStatus = async (kitId: string, field: 'owned' | 'built' | 'wishlist') => {
    await commitCollection((prev) => {
      const owned = [...(prev.owned || [])];
      const built = [...(prev.built || [])];
      const wishlist = [...(prev.wishlist || [])];

      if (field === 'built') {
        const idx = built.indexOf(kitId);
        if (idx >= 0) {
          built.splice(idx, 1);
        } else {
          built.push(kitId);
          // Choosing "完成" automatically checks "擁有"
          if (!owned.includes(kitId)) owned.push(kitId);
        }
        return { ...prev, owned, built };
      }

      if (field === 'owned') {
        const idx = owned.indexOf(kitId);
        if (idx >= 0) {
          owned.splice(idx, 1);
          const bIdx = built.indexOf(kitId);
          if (bIdx >= 0) built.splice(bIdx, 1);
        } else {
          owned.push(kitId);
        }
        return { ...prev, owned, built };
      }

      const idx = wishlist.indexOf(kitId);
      if (idx >= 0) wishlist.splice(idx, 1);
      else wishlist.push(kitId);
      return { ...prev, wishlist };
    });
  };

  const handleSavePersonalRecord = async (
    kitId: string,
    record: {
      note: string;
      rating: number;
      purchaseDate: string;
      purchasePlace: string;
      purchasePrice: number | null;
      purchaseCurrency: CurrencyType;
      builtDate: string;
      hasDecals: boolean;
    },
  ) => {
    await commitCollection((prev) => {
      const notes = { ...prev.notes };
      const ratings = { ...prev.ratings };
      const purchaseDates = { ...prev.purchaseDates };
      const purchasePlaces = { ...prev.purchasePlaces };
      const purchasePrices = { ...prev.purchasePrices };
      const purchaseCurrencies = { ...prev.purchaseCurrencies };
      const builtDates = { ...prev.builtDates };
      const hasDecals = { ...prev.hasDecals };

      if (record.note.trim()) notes[kitId] = record.note.trim();
      else delete notes[kitId];

      if (record.rating > 0) ratings[kitId] = record.rating;
      else delete ratings[kitId];

      if (record.purchaseDate) purchaseDates[kitId] = record.purchaseDate;
      else delete purchaseDates[kitId];

      if (record.purchasePlace) purchasePlaces[kitId] = record.purchasePlace;
      else delete purchasePlaces[kitId];

      if (record.purchasePrice !== null) {
        purchasePrices[kitId] = record.purchasePrice;
        purchaseCurrencies[kitId] = record.purchaseCurrency;
      } else {
        delete purchasePrices[kitId];
        delete purchaseCurrencies[kitId];
      }

      if (record.builtDate) builtDates[kitId] = record.builtDate;
      else delete builtDates[kitId];

      if (record.hasDecals) hasDecals[kitId] = true;
      else delete hasDecals[kitId];

      return {
        ...prev,
        notes,
        ratings,
        purchaseDates,
        purchasePlaces,
        purchasePrices,
        purchaseCurrencies,
        builtDates,
        hasDecals,
      };
    });
  };

  const handleSaveKitParams = async (kitId: string, updated: Kit, isNewCustom: boolean) => {
    await commitCollection((prev) => {
      if (isNewCustom) {
        return {
          ...prev,
          customKits: [updated, ...(prev.customKits || [])],
        };
      }
      const isExistingCustom = (prev.customKits || []).some((k) => k.id === kitId);
      if (isExistingCustom) {
        return {
          ...prev,
          customKits: (prev.customKits || []).map((k) => (k.id === kitId ? updated : k)),
        };
      }
      return {
        ...prev,
        kitOverrides: {
          ...prev.kitOverrides,
          [kitId]: updated,
        },
      };
    });
    if (!isNewCustom) {
      setSelectedKit(updated);
    }
  };

  const hiddenKitItems = useMemo(() => {
    const hiddenSet = new Set(collection.hiddenKits || []);
    if (hiddenSet.size === 0) return [];
    return baseKits.filter((k) => hiddenSet.has(k.id));
  }, [baseKits, collection.hiddenKits]);

  const handleRestoreHiddenKit = async (kitId: string) => {
    await commitCollection((prev) => ({
      ...prev,
      hiddenKits: (prev.hiddenKits || []).filter((id) => id !== kitId),
    }));
  };

  const handleRestoreAllHidden = async () => {
    await commitCollection((prev) => ({
      ...prev,
      hiddenKits: [],
    }));
    setShowHiddenModal(false);
  };

  const handleResetKitParams = async (kitId: string) => {
    const base = baseKits.find((k) => k.id === kitId) || null;
    await commitCollection((prev) => {
      const nextOverrides = { ...prev.kitOverrides };
      delete nextOverrides[kitId];
      return { ...prev, kitOverrides: nextOverrides };
    });
    if (base) setSelectedKit(base);
  };

  const handleDeleteOrHideKit = async (kitId: string) => {
    await commitCollection((prev) => {
      const isCustom = (prev.customKits || []).some((k) => k.id === kitId);
      const customKits = isCustom
        ? (prev.customKits || []).filter((k) => k.id !== kitId)
        : prev.customKits;
      const hiddenKits = isCustom
        ? prev.hiddenKits
        : Array.from(new Set([...(prev.hiddenKits || []), kitId]));
      const kitOverrides = { ...prev.kitOverrides };
      delete kitOverrides[kitId];
      return {
        ...prev,
        customKits,
        hiddenKits,
        kitOverrides,
        owned: prev.owned.filter((id) => id !== kitId),
        built: prev.built.filter((id) => id !== kitId),
        wishlist: prev.wishlist.filter((id) => id !== kitId),
      };
    });
  };

  const seriesList = useMemo(() => {
    const set = new Set(kits.map((k) => k.seriesZh || k.series).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ja'));
  }, [kits]);

  const selectedSeriesRaw = useMemo(() => {
    if (seriesFilter === 'all') return undefined;
    return kits.find((k) => (k.seriesZh || k.series) === seriesFilter)?.series;
  }, [kits, seriesFilter]);

  const gradeCounts = useMemo(() => {
    const c: Record<string, number> = {
      MG: 0,
      MGEX: 0,
      MGSD: 0,
      RG: 0,
      HG: 0,
      'RE/100': 0,
      FM: 0,
      FRS: 0,
      'METAL BUILD': 0,
      '超合金魂': 0,
      '超合金': 0,
      'GUNDAM FIX FIGURATION METAL COMPOSITE': 0,
    };
    kits.forEach((k) => {
      if (c[k.grade] !== undefined) c[k.grade]++;
    });
    return c;
  }, [kits]);

  const channelCounts = useMemo(() => {
    const c: Record<ReleaseChannel, number> = {
      regular: 0,
      pb: 0,
      gundam_base: 0,
      other_limited: 0,
    };
    kits.forEach((k) => {
      c[getReleaseChannel(k)]++;
    });
    return c;
  }, [kits]);

  const statusCounts = useMemo(() => {
    const validIds = new Set(kits.map((k) => k.id));
    const ownedSet = new Set(collection.owned.filter((id) => validIds.has(id)));
    const builtSet = new Set(collection.built.filter((id) => validIds.has(id)));
    const wishlistSet = new Set(collection.wishlist.filter((id) => validIds.has(id)));
    let backlog = 0;
    const kitById = new Map(kits.map((k) => [k.id, k]));
    ownedSet.forEach((id) => {
      const k = kitById.get(id);
      if (k && !isFinishedFigure(k.grade) && !builtSet.has(id)) backlog++;
    });
    return {
      owned: ownedSet.size,
      built: builtSet.size,
      backlog,
      wishlist: wishlistSet.size,
    };
  }, [kits, collection.owned, collection.built, collection.wishlist]);

  const filteredKits = useMemo(() => {
    let result = kits.filter((kit) => {
      if (newlySyncedIds !== null && !newlySyncedIds.includes(kit.id)) {
        return false;
      }
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        (kit.nameZh || '').toLowerCase().includes(q) ||
        (kit.nameEn || '').toLowerCase().includes(q) ||
        (kit.nameJp || '').toLowerCase().includes(q) ||
        (kit.code || '').toLowerCase().includes(q) ||
        (kit.series || '').toLowerCase().includes(q) ||
        (kit.seriesZh || '').toLowerCase().includes(q) ||
        (kit.tags || []).some((t) => t.toLowerCase().includes(q));

      if (!matchSearch) return false;
      if (gradeFilter.length > 0 && !gradeFilter.includes(kit.grade as Exclude<GradeFilter, 'all'>)) {
        return false;
      }
      if (channelFilter.length > 0 && !channelFilter.includes(getReleaseChannel(kit))) return false;
      if (seriesFilter !== 'all' && (kit.seriesZh || kit.series) !== seriesFilter) return false;
      if (filter.length > 0) {
        const isOwned = collection.owned.includes(kit.id);
        const isBuilt = collection.built.includes(kit.id);
        const isBacklog = !isFinishedFigure(kit.grade) && isOwned && !isBuilt;
        const isWishlist = collection.wishlist.includes(kit.id);
        const matchedStatus =
          (filter.includes('owned') && isOwned) ||
          (filter.includes('built') && isBuilt) ||
          (filter.includes('backlog') && isBacklog) ||
          (filter.includes('wishlist') && isWishlist);
        if (!matchedStatus) return false;
      }
      return true;
    });

    result = [...result].sort((a, b) => {
      if (sort === 'year-desc') return (b.year || 0) - (a.year || 0);
      if (sort === 'year-asc') return (a.year || 0) - (b.year || 0);
      if (sort === 'price-desc') return (b.priceYen || 0) - (a.priceYen || 0);
      if (sort === 'name') return (a.nameZh || a.nameEn).localeCompare(b.nameZh || b.nameEn, 'ja');
      return 0;
    });

    return result;
  }, [kits, newlySyncedIds, search, filter, gradeFilter, channelFilter, seriesFilter, sort, collection]);

  const visibleKits = useMemo(
    () => filteredKits.slice(0, visibleCount),
    [filteredKits, visibleCount],
  );

  if (loading || kitsLoading) {
    return (
      <div style={{ minHeight: '100vh', background: '#020617', color: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p>載入中...</p>
      </div>
    );
  }

  const activeModalKit = creatingCustomKit || selectedKit;

  return (
    <div style={{ minHeight: '100vh', background: '#020617', color: '#f1f5f9' }}>
      {/* Header */}
      <header style={{ borderBottom: '1px solid #1e293b', background: 'rgba(15,23,42,0.92)', position: 'sticky', top: 0, zIndex: 50, backdropFilter: 'blur(10px)' }}>
        <div className="gb-header-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(6,182,212,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#22d3ee', fontWeight: 700, fontSize: 14 }}>GB</div>
            <div>
              <h1 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>GunplaBase</h1>
              <p style={{ margin: 0, fontSize: 11, color: '#94a3b8' }}>MG · MGEX · MGSD · RG · HG · RE/100 · FM · FRS</p>
            </div>
          </div>

          {/* Center nav & Edit Mode */}
          <div className="gb-nav-group">
            <button
              type="button"
              onClick={() => setViewTab('catalog')}
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                border: 'none',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
                background: viewTab === 'catalog' ? '#0891b2' : '#1e293b',
                color: viewTab === 'catalog' ? 'white' : '#94a3b8',
              }}
            >
              模型圖鑑
            </button>
            <button
              type="button"
              onClick={() => setViewTab('dashboard')}
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                border: 'none',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
                background: viewTab === 'dashboard' ? '#0891b2' : '#1e293b',
                color: viewTab === 'dashboard' ? 'white' : '#94a3b8',
              }}
            >
              入手分析 Dashboard
            </button>

            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                border: editMode ? '1px solid #fbbf24' : '1px solid #334155',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
                background: editMode ? 'rgba(245,158,11,0.2)' : '#1e293b',
                color: editMode ? '#fde68a' : '#cbd5e1',
              }}
            >
              {editMode ? '✎ 編輯模式：開' : '✎ 編輯模式'}
            </button>

            {editMode && (
              <button
                type="button"
                onClick={() => setCreatingCustomKit(emptyNewKit())}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: '1px solid #22d3ee',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 600,
                  background: 'rgba(6,182,212,0.18)',
                  color: '#67e8f9',
                }}
              >
                + 新增模型
              </button>
            )}

            <button
              type="button"
              onClick={handleSyncGunplaFyi}
              disabled={syncingRemote}
              title="從 gunpla.fyi 檢查並加入新模型（唔會覆蓋已有或已編輯模型）"
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                border: '1px solid #334155',
                cursor: syncingRemote ? 'wait' : 'pointer',
                fontSize: 12,
                fontWeight: 600,
                background: '#0f172a',
                color: '#38bdf8',
                opacity: syncingRemote ? 0.7 : 1,
              }}
            >
              {syncingRemote ? '↻ 同步中...' : '↻ 同步新模型'}
            </button>

            {(collection.hiddenKits || []).length > 0 && (
              <button
                type="button"
                onClick={() => setShowHiddenModal(true)}
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px solid rgba(239,68,68,0.45)',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 600,
                  background: 'rgba(239,68,68,0.14)',
                  color: '#fca5a5',
                }}
              >
                已隱藏 ({(collection.hiddenKits || []).length})
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {user ? (
              <>
                {syncStatus === 'syncing' && (
                  <span style={{ fontSize: 12, color: '#38bdf8' }}>同步中...</span>
                )}
                {syncStatus === 'synced' && (
                  <span style={{ fontSize: 12, color: '#34d399' }}>✓ 已同步</span>
                )}
                {syncStatus === 'error' && (
                  <button
                    onClick={retrySync}
                    title={syncError}
                    style={{ padding: '4px 8px', fontSize: 12, borderRadius: 6, background: 'rgba(239,68,68,0.18)', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.4)', cursor: 'pointer' }}
                  >
                    同步失敗・重試
                  </button>
                )}
                <span style={{ fontSize: 13, color: '#cbd5e1' }}>{user.email || user.displayName}</span>
                <button onClick={handleLogout} style={{ padding: '6px 12px', fontSize: 13, borderRadius: 8, background: '#1e293b', color: '#f1f5f9', border: 'none', cursor: 'pointer' }}>登出</button>
              </>
            ) : (
              <button onClick={() => setShowAuth(true)} style={{ padding: '6px 14px', fontSize: 13, borderRadius: 8, background: '#0891b2', color: 'white', border: 'none', cursor: 'pointer', fontWeight: 500 }}>登入 / 註冊</button>
            )}
          </div>
        </div>
        {editMode && (
          <div style={{ background: 'rgba(245,158,11,0.14)', borderTop: '1px solid rgba(245,158,11,0.35)', padding: '5px 16px', fontSize: 12, color: '#fde68a', textAlign: 'center' }}>
            編輯模式已開啟：點擊任何模型卡可直接修改該模型所有參數，亦可按「+ 新增模型」自行加入。
          </div>
        )}
        {remoteSyncMsg && (
          <div style={{ background: 'rgba(8,145,178,0.18)', borderTop: '1px solid rgba(34,211,238,0.3)', padding: '6px 16px', fontSize: 12, color: '#a5f3fc', textAlign: 'center', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span>{remoteSyncMsg}</span>
            {newlySyncedIds !== null && (
              <button
                type="button"
                onClick={() => {
                  setNewlySyncedIds(null);
                  setRemoteSyncMsg('');
                }}
                style={{
                  padding: '3px 10px',
                  borderRadius: 6,
                  border: '1px solid #22d3ee',
                  background: 'rgba(6,182,212,0.2)',
                  color: '#67e8f9',
                  cursor: 'pointer',
                  fontSize: 11,
                  fontWeight: 600,
                }}
              >
                顯示全部模型
              </button>
            )}
            <button type="button" onClick={() => setRemoteSyncMsg('')} style={{ background: 'none', border: 'none', color: '#a5f3fc', cursor: 'pointer', fontSize: 14 }}>×</button>
          </div>
        )}
        {user && syncStatus === 'error' && syncError && (
          <div style={{ background: 'rgba(127,29,29,0.55)', borderTop: '1px solid rgba(239,68,68,0.35)', padding: '6px 16px', fontSize: 12, color: '#fecaca', textAlign: 'center' }}>
            雲端儲存失敗（已暫存於本機）：{syncError}
          </div>
        )}
      </header>

      {/* Auth Modal */}
      {showAuth && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 16 }}>
          <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 16, padding: 28, width: '100%', maxWidth: 400, position: 'relative' }}>
            <button onClick={() => { setShowAuth(false); setAuthError(''); }} style={{ position: 'absolute', top: 12, right: 12, background: 'transparent', border: 'none', color: '#94a3b8', fontSize: 22, cursor: 'pointer' }}>×</button>
            <h2 style={{ margin: '0 0 20px', fontSize: 20, fontWeight: 600 }}>{authMode === 'login' ? '登入' : '註冊帳號'}</h2>
            <form onSubmit={handleEmailAuth} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#f1f5f9', fontSize: 14 }} />
              <input type="password" placeholder="密碼（至少 6 位）" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#f1f5f9', fontSize: 14 }} />
              {authError && <p style={{ margin: 0, fontSize: 13, color: '#f87171' }}>{authError}</p>}
              <button type="submit" disabled={authLoading} style={{ padding: '10px', borderRadius: 8, background: '#0891b2', color: 'white', border: 'none', cursor: 'pointer', fontWeight: 500, fontSize: 14, opacity: authLoading ? 0.7 : 1 }}>
                {authLoading ? '處理中...' : authMode === 'login' ? '登入' : '註冊'}
              </button>
            </form>
            <div style={{ margin: '16px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ flex: 1, height: 1, background: '#334155' }} />
              <span style={{ fontSize: 12, color: '#64748b' }}>或</span>
              <div style={{ flex: 1, height: 1, background: '#334155' }} />
            </div>
            <button onClick={handleGoogle} disabled={authLoading} style={{ width: '100%', padding: '10px', borderRadius: 8, background: '#1e293b', color: '#f1f5f9', border: '1px solid #334155', cursor: 'pointer', fontSize: 14 }}>使用 Google 登入</button>
            <p style={{ marginTop: 16, textAlign: 'center', fontSize: 13, color: '#94a3b8' }}>
              {authMode === 'login' ? (
                <>還沒有帳號？ <button type="button" onClick={() => setAuthMode('register')} style={{ background: 'none', border: 'none', color: '#22d3ee', cursor: 'pointer', fontSize: 13 }}>註冊</button></>
              ) : (
                <>已有帳號？ <button type="button" onClick={() => setAuthMode('login')} style={{ background: 'none', border: 'none', color: '#22d3ee', cursor: 'pointer', fontSize: 13 }}>登入</button></>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Hidden Kits Modal */}
      {showHiddenModal && (
        <div
          onClick={() => setShowHiddenModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: 16,
              padding: 20,
              width: '100%',
              maxWidth: 500,
              maxHeight: '85vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>
                已隱藏模型（{hiddenKitItems.length}）
              </h2>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {hiddenKitItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => { void handleRestoreAllHidden(); }}
                    style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #22d3ee', background: 'rgba(6,182,212,0.18)', color: '#67e8f9', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}
                  >
                    全部還原
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowHiddenModal(false)}
                  style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: 22, cursor: 'pointer' }}
                >
                  ×
                </button>
              </div>
            </div>
            {hiddenKitItems.length === 0 ? (
              <p style={{ color: '#64748b', fontSize: 13 }}>目前沒有已隱藏的模型</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {hiddenKitItems.map((k) => (
                  <div
                    key={k.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid #1e293b',
                      background: 'rgba(30,41,59,0.5)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {k.nameZh || k.nameJp || k.nameEn}
                      </p>
                      <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
                        {k.grade} · {k.id}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => { void handleRestoreHiddenKit(k.id); }}
                      style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #10b981', background: 'rgba(16,185,129,0.18)', color: '#6ee7b7', cursor: 'pointer', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}
                    >
                      還原
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Detail / Edit Modal */}
      {activeModalKit && (
        <KitModal
          key={`${activeModalKit.id}-${editMode ? 'edit' : 'view'}`}
          kit={activeModalKit}
          isNewCustom={Boolean(creatingCustomKit)}
          initialEditMode={editMode}
          hasOverride={Boolean(collection.kitOverrides[activeModalKit.id])}
          collection={collection}
          onClose={() => {
            setSelectedKit(null);
            setCreatingCustomKit(null);
          }}
          onToggleStatus={toggleStatus}
          onSavePersonalRecord={handleSavePersonalRecord}
          onSaveKitParams={handleSaveKitParams}
          onResetKitParams={handleResetKitParams}
          onDeleteOrHideKit={handleDeleteOrHideKit}
        />
      )}

      <main style={{ maxWidth: '90rem', margin: '0 auto', padding: '20px 16px' }}>
        {viewTab === 'dashboard' ? (
          <Dashboard
            kits={kits}
            collection={collection}
            onUpdateExchangeRate={(rate) => {
              void commitCollection((prev) => ({ ...prev, hkdPerRmb: rate }));
            }}
            onSelectKit={(kit) => setSelectedKit(kit)}
          />
        ) : (
          <>
            {/* Stats (clickable to filter) */}
            <div className="gb-stats-grid">
              {[
                { label: '全部', value: kits.length, color: '#22d3ee', onClick: () => { setGradeFilter([]); setFilter([]); setChannelFilter([]); setSeriesFilter('all'); } },
                { label: 'MG', value: gradeCounts.MG, color: '#22d3ee', onClick: () => { setGradeFilter(['MG']); setFilter([]); } },
                { label: 'MGEX', value: gradeCounts.MGEX, color: '#fbbf24', onClick: () => { setGradeFilter(['MGEX']); setFilter([]); } },
                { label: 'MGSD', value: gradeCounts.MGSD, color: '#38bdf8', onClick: () => { setGradeFilter(['MGSD']); setFilter([]); } },
                { label: 'RG', value: gradeCounts.RG, color: '#22d3ee', onClick: () => { setGradeFilter(['RG']); setFilter([]); } },
                { label: 'HG', value: gradeCounts.HG, color: '#22d3ee', onClick: () => { setGradeFilter(['HG']); setFilter([]); } },
                { label: 'RE/100', value: gradeCounts['RE/100'], color: '#22d3ee', onClick: () => { setGradeFilter(['RE/100']); setFilter([]); } },
                { label: 'FM', value: gradeCounts.FM, color: '#22d3ee', onClick: () => { setGradeFilter(['FM']); setFilter([]); } },
                { label: 'FRS', value: gradeCounts.FRS, color: '#22d3ee', onClick: () => { setGradeFilter(['FRS']); setFilter([]); } },
                { label: 'METAL BUILD', value: gradeCounts['METAL BUILD'], color: '#f59e0b', onClick: () => { setGradeFilter(['METAL BUILD']); setFilter([]); } },
                { label: '超合金魂', value: gradeCounts['超合金魂'], color: '#ef4444', onClick: () => { setGradeFilter(['超合金魂']); setFilter([]); } },
                { label: '超合金', value: gradeCounts['超合金'], color: '#eab308', onClick: () => { setGradeFilter(['超合金']); setFilter([]); } },
                { label: 'GFFMC', value: gradeCounts['GUNDAM FIX FIGURATION METAL COMPOSITE'], color: '#cbd5e1', onClick: () => { setGradeFilter(['GUNDAM FIX FIGURATION METAL COMPOSITE']); setFilter([]); } },
                { label: '已擁有', value: statusCounts.owned, color: '#38bdf8', onClick: () => { setGradeFilter([]); setFilter(['owned']); } },
                { label: '已完成', value: statusCounts.built, color: '#34d399', onClick: () => { setGradeFilter([]); setFilter(['built']); } },
                { label: '山積', value: statusCounts.backlog, color: '#fb7185', onClick: () => { setGradeFilter([]); setFilter(['backlog']); } },
                { label: '願望', value: statusCounts.wishlist, color: '#fbbf24', onClick: () => { setGradeFilter([]); setFilter(['wishlist']); } },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={s.onClick}
                  style={{
                    background: 'rgba(15,23,42,0.6)',
                    border: '1px solid #1e293b',
                    borderRadius: 10,
                    padding: 10,
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <p style={{ fontSize: 10, color: '#94a3b8', margin: '0 0 2px' }}>{s.label}</p>
                  <p style={{ fontSize: 16, fontWeight: 700, color: s.color, margin: 0 }}>{s.value}</p>
                </button>
              ))}
            </div>

            <button
              type="button"
              className="gb-filter-toggle"
              onClick={() => setFiltersOpen((v) => !v)}
            >
              {filtersOpen ? '▲ 收起篩選條件' : '▼ 展開篩選條件（Grade / 途徑 / 系列）'}
            </button>

            <div className={`gb-filters-panel${filtersOpen ? '' : ' collapsed'}`}>
            {/* Search / series / sort */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              <input
                type="text"
                placeholder="搜尋名稱、系列、編號..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ flex: 1, minWidth: 160, padding: '8px 12px', borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#f1f5f9', fontSize: 13 }}
              />
              <select value={seriesFilter} onChange={(e) => setSeriesFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#f1f5f9', fontSize: 13, maxWidth: 200 }}>
                <option value="all">全部系列</option>
                {seriesList.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value as SortType)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#f1f5f9', fontSize: 13 }}>
                <option value="year-desc">年份新→舊</option>
                <option value="year-asc">年份舊→新</option>
                <option value="price-desc">官方價高→低</option>
                <option value="name">名稱</option>
              </select>
            </div>

            {/* Selected Series Logo Banner */}
            {seriesFilter !== 'all' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, padding: '10px 14px', borderRadius: 10, background: 'rgba(15,23,42,0.7)', border: '1px solid #1e293b' }}>
                <SeriesLogo series={selectedSeriesRaw} seriesZh={seriesFilter} height={36} />
                <div>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{seriesFilter}</p>
                  <p style={{ margin: 0, fontSize: 11, color: '#94a3b8' }}>系列篩選中 · 顯示 {filteredKits.length} 套</p>
                </div>
              </div>
            )}

            {/* Grade filter (multi-select) */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
              {(['all', 'MG', 'MGEX', 'MGSD', 'RG', 'HG', 'RE/100', 'FM', 'FRS', 'METAL BUILD', '超合金魂', '超合金', 'GUNDAM FIX FIGURATION METAL COMPOSITE'] as const).map((g) => {
                const active = g === 'all' ? gradeFilter.length === 0 : gradeFilter.includes(g);
                return (
                  <button
                    key={g}
                    onClick={() =>
                      setGradeFilter((prev) => (g === 'all' ? [] : toggleMulti(prev, g)))
                    }
                    style={{
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: active ? '1px solid #22d3ee' : '1px solid transparent',
                      cursor: 'pointer',
                      fontSize: 12,
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      background: active ? '#1e293b' : '#0f172a',
                      color: active ? '#f1f5f9' : '#94a3b8',
                    }}
                  >
                    {g !== 'all' && GRADE_LOGO[g] && (
                      <img src={GRADE_LOGO[g]} alt={g} style={{ height: 14, width: 'auto', maxWidth: 56, objectFit: 'contain' }} />
                    )}
                    {g === 'all' ? '全部' : GRADE_LABEL[g] || g}
                  </button>
                );
              })}
            </div>

            {/* Channel filter (multi-select) */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
              <button
                onClick={() => setChannelFilter([])}
                style={{
                  padding: '5px 10px',
                  borderRadius: 8,
                  border: channelFilter.length === 0 ? '1px solid #22d3ee' : '1px solid transparent',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 600,
                  background: channelFilter.length === 0 ? '#1e293b' : '#0f172a',
                  color: channelFilter.length === 0 ? '#f1f5f9' : '#94a3b8',
                }}
              >
                全部途徑
              </button>
              {RELEASE_CHANNELS.map((ch) => {
                const meta = CHANNEL_META[ch];
                const active = channelFilter.includes(ch);
                return (
                  <button
                    key={ch}
                    onClick={() => setChannelFilter((prev) => toggleMulti(prev, ch))}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: active ? `1px solid ${meta.border}` : '1px solid transparent',
                      cursor: 'pointer',
                      fontSize: 12,
                      fontWeight: 600,
                      background: active ? meta.bg : '#0f172a',
                      color: active ? meta.color : '#94a3b8',
                    }}
                  >
                    {meta.label} ({channelCounts[ch]})
                  </button>
                );
              })}
            </div>

            {/* Status filter (multi-select) */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
              {([
                ['all', '全部', '#0891b2'],
                ['owned', '已擁有', '#0891b2'],
                ['built', '已完成', '#10b981'],
                ['backlog', '山積', '#e11d48'],
                ['wishlist', '願望', '#f59e0b'],
              ] as const).map(([key, label, activeBg]) => {
                const active = key === 'all' ? filter.length === 0 : filter.includes(key);
                return (
                  <button
                    key={key}
                    onClick={() =>
                      setFilter((prev) => (key === 'all' ? [] : toggleMulti(prev, key)))
                    }
                    style={{
                      padding: '6px 12px',
                      borderRadius: 8,
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: 12,
                      fontWeight: 500,
                      background: active ? activeBg : '#1e293b',
                      color: active ? 'white' : '#94a3b8',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
              <span style={{ marginLeft: 'auto', fontSize: 12, color: '#64748b' }}>
                顯示 {visibleKits.length} / {filteredKits.length} 套
              </span>
            </div>
            </div>

            {/* Display mode & Image size controls */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14, alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderRadius: 10, background: 'rgba(15,23,42,0.55)', border: '1px solid #1e293b' }}>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: '#94a3b8' }}>顯示模式：</span>
                {([
                  ['grid', '標準卡片'],
                  ['images', '只顯示模型圖'],
                  ['list', '可編輯列表'],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setDisplayMode(mode)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 6,
                      border: displayMode === mode ? '1px solid #22d3ee' : '1px solid #334155',
                      cursor: 'pointer',
                      fontSize: 12,
                      fontWeight: 600,
                      background: displayMode === mode ? 'rgba(6,182,212,0.2)' : '#0f172a',
                      color: displayMode === mode ? '#67e8f9' : '#94a3b8',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {displayMode !== 'list' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12, color: '#94a3b8' }}>圖片大小：</span>
                  <input
                    type="range"
                    min={120}
                    max={280}
                    step={8}
                    value={cardSize}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setCardSize(val);
                      localStorage.setItem(CARD_SIZE_KEY, String(val));
                    }}
                    style={{ width: 110, accentColor: '#22d3ee', cursor: 'pointer' }}
                  />
                  <span style={{ fontSize: 11, color: '#cbd5e1', minWidth: 42 }}>{cardSize}px</span>
                </div>
              )}
            </div>

            {/* Kit view */}
            {displayMode === 'list' ? (
              <KitTable
                kits={visibleKits}
                collection={collection}
                onSelectKit={(kit) => setSelectedKit(kit)}
                onToggleStatus={toggleStatus}
                onQuickUpdateKit={(kit, patch) => {
                  void handleQuickUpdateKit(kit, patch);
                }}
                onDeleteOrHideKit={(kitId) => {
                  void handleDeleteOrHideKit(kitId);
                }}
              />
            ) : (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${cardSize}px, 1fr))`, gap: displayMode === 'images' ? 8 : 12 }}>
              {visibleKits.map((kit) => {
                const isOwned = collection.owned.includes(kit.id);
                const isBuilt = collection.built.includes(kit.id);
                const finishedFig = isFinishedFigure(kit.grade);
                const isBacklog = !finishedFig && isOwned && !isBuilt;
                const isWishlist = collection.wishlist.includes(kit.id);
                const kitRating = collection.ratings[kit.id];
                const boughtPrice = collection.purchasePrices[kit.id];
                const boughtCur = collection.purchaseCurrencies[kit.id] || 'HKD';

                if (displayMode === 'images') {
                  return (
                    <div
                      key={kit.id}
                      title={kit.nameZh || kit.nameJp || kit.nameEn}
                      onClick={() => setSelectedKit(kit)}
                      style={{
                        aspectRatio: '1',
                        background: '#0f172a',
                        border: editMode ? '1px solid rgba(251,191,36,0.45)' : '1px solid #1e293b',
                        borderRadius: 10,
                        overflow: 'hidden',
                        position: 'relative',
                        cursor: 'pointer',
                      }}
                    >
                      <TrimmedImage
                        src={kit.imgSrc}
                        alt={kit.nameZh || kit.nameEn}
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        loading="lazy"
                      />
                    </div>
                  );
                }

                return (
                  <div
                    key={kit.id}
                    style={{
                      background: 'rgba(15,23,42,0.75)',
                      border: editMode ? '1px solid rgba(251,191,36,0.45)' : '1px solid #1e293b',
                      borderRadius: 12,
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      cursor: 'pointer',
                    }}
                    onClick={() => setSelectedKit(kit)}
                  >
                    <div style={{ aspectRatio: '1', background: '#0f172a', overflow: 'hidden', position: 'relative' }}>
                      <TrimmedImage
                        src={kit.imgSrc}
                        alt={kit.nameZh || kit.nameEn}
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        loading="lazy"
                      />
                      <div style={{ position: 'absolute', top: 6, left: 6 }}>
                        <GradeBadge grade={kit.grade} height={18} />
                      </div>
                      <div style={{ position: 'absolute', top: 6, right: 6 }}>
                        <ChannelBadge channel={getReleaseChannel(kit)} />
                      </div>
                      {isBacklog && (
                        <div
                          style={{
                            position: 'absolute',
                            bottom: 6,
                            left: 6,
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '2px 6px',
                            borderRadius: 4,
                            background: 'rgba(225, 29, 72, 0.9)',
                            color: '#ffe4e6',
                          }}
                        >
                          山積
                        </div>
                      )}
                      {editMode && (
                        <div
                          style={{
                            position: 'absolute',
                            bottom: 6,
                            right: 6,
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '2px 6px',
                            borderRadius: 4,
                            background: 'rgba(245, 158, 11, 0.92)',
                            color: '#0f172a',
                          }}
                        >
                          ✎ 編輯
                        </div>
                      )}
                    </div>
                    <div style={{ padding: 10, flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10, color: '#64748b' }}>
                        <span>{kit.year || '—'}</span>
                        <span>{kit.priceYen > 0 ? `¥${kit.priceYen.toLocaleString()}` : ''}</span>
                      </div>
                      <h3 style={{ margin: 0, fontSize: 12, fontWeight: 600, lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const, overflow: 'hidden' }}>
                        {kit.nameZh || kit.nameJp || kit.nameEn}
                      </h3>
                      {(kit.series || kit.seriesZh) && (
                        <div style={{ marginTop: 2 }}>
                          <SeriesLogo series={kit.series} seriesZh={kit.seriesZh} height={14} />
                        </div>
                      )}
                      {boughtPrice !== undefined && (
                        <p style={{ margin: 0, fontSize: 10, color: '#38bdf8' }}>
                          入手：{boughtCur} {boughtPrice.toLocaleString()}
                        </p>
                      )}
                      {kitRating > 0 && (
                        <p style={{ margin: 0, fontSize: 11, color: '#fbbf24' }}>{'★'.repeat(kitRating)}</p>
                      )}
                      <div style={{ marginTop: 'auto', paddingTop: 4, display: 'flex', gap: 4 }} onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => toggleStatus(kit.id, 'owned')} style={{ flex: 1, padding: '4px 0', borderRadius: 5, border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 500, background: isOwned ? '#0891b2' : '#1e293b', color: isOwned ? 'white' : '#94a3b8' }}>{isOwned ? '✓' : '擁有'}</button>
                        {!finishedFig && (
                          <button onClick={() => toggleStatus(kit.id, 'built')} style={{ flex: 1, padding: '4px 0', borderRadius: 5, border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 500, background: isBuilt ? '#10b981' : '#1e293b', color: isBuilt ? 'white' : '#94a3b8' }}>{isBuilt ? '✓' : '完成'}</button>
                        )}
                        <button onClick={() => toggleStatus(kit.id, 'wishlist')} style={{ flex: 1, padding: '4px 0', borderRadius: 5, border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 500, background: isWishlist ? '#f59e0b' : '#1e293b', color: isWishlist ? 'white' : '#94a3b8' }}>{isWishlist ? '✓' : '想要'}</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            )}

            {filteredKits.length > visibleKits.length && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 24, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  style={{
                    padding: '10px 20px',
                    borderRadius: 10,
                    border: '1px solid #0891b2',
                    background: 'rgba(8,145,178,0.18)',
                    color: '#67e8f9',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  載入更多（剩餘 {filteredKits.length - visibleKits.length} 套）
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleCount(filteredKits.length)}
                  style={{
                    padding: '10px 16px',
                    borderRadius: 10,
                    border: '1px solid #334155',
                    background: '#0f172a',
                    color: '#94a3b8',
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  顯示全部
                </button>
              </div>
            )}

            {filteredKits.length === 0 && (
              <p style={{ textAlign: 'center', color: '#64748b', marginTop: 48 }}>沒有符合條件的套件</p>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
