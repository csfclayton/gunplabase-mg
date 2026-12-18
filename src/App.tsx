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
import type { CollectionData, Kit, ReleaseChannel } from './types';
import { kits } from './data/kits';
import { CHANNEL_META, RELEASE_CHANNELS, getReleaseChannel } from './data/releaseChannel';
import './App.css';

type FilterType = 'all' | 'owned' | 'built' | 'wishlist';
type GradeFilter = 'all' | 'MG' | 'RG' | 'HG' | 'RE/100' | 'FM' | 'FRS';
type ChannelFilter = 'all' | ReleaseChannel;
type SortType = 'year-desc' | 'year-asc' | 'name';
type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

const GRADE_LOGO: Record<string, string> = {
  MG: `${import.meta.env.BASE_URL}grades/mg.jpg`,
  HG: `${import.meta.env.BASE_URL}grades/hg.jpg`,
  RG: `${import.meta.env.BASE_URL}grades/rg.jpg`,
  'RE/100': `${import.meta.env.BASE_URL}grades/re.jpg`,
  FM: `${import.meta.env.BASE_URL}grades/fm.jpg`,
  FRS: `${import.meta.env.BASE_URL}grades/frs.jpg`,
};

const GRADE_LABEL: Record<string, string> = {
  MG: 'MG',
  RG: 'RG',
  HG: 'HG',
  'RE/100': 'RE/100',
  FM: 'Full Mech',
  FRS: 'Figure-rise',
};

function GradeBadge({ grade, height = 20 }: { grade: string; height?: number }) {
  const src = GRADE_LOGO[grade];
  if (src) {
    return (
      <img
        src={src}
        alt={grade}
        style={{
          height,
          width: 'auto',
          maxWidth: 90,
          objectFit: 'contain',
          display: 'block',
          borderRadius: 3,
          background: 'rgba(0,0,0,0.35)',
          padding: '2px 4px',
        }}
      />
    );
  }
  return (
    <span
      style={{
        fontSize: 10,
        fontWeight: 700,
        padding: '2px 6px',
        borderRadius: 4,
        background: '#475569',
        color: 'white',
      }}
    >
      {GRADE_LABEL[grade] || grade}
    </span>
  );
}

function ChannelBadge({ channel, full = false }: { channel: ReleaseChannel; full?: boolean }) {
  const meta = CHANNEL_META[channel];
  return (
    <span
      style={{
        fontSize: 10,
        fontWeight: 700,
        lineHeight: 1.2,
        padding: '2px 6px',
        borderRadius: 4,
        background: meta.bg,
        color: meta.color,
        border: `1px solid ${meta.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      {full ? meta.label : meta.shortLabel}
    </span>
  );
}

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

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all');
  const [seriesFilter, setSeriesFilter] = useState('all');
  const [sort, setSort] = useState<SortType>('year-desc');

  const [selectedKit, setSelectedKit] = useState<Kit | null>(null);
  const [noteText, setNoteText] = useState('');
  const [rating, setRating] = useState(0);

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

  const openKitModal = (kit: Kit) => {
    setSelectedKit(kit);
    setNoteText(collectionRef.current.notes[kit.id] || '');
    setRating(collectionRef.current.ratings[kit.id] || 0);
  };

  const toggleStatus = async (kitId: string, field: 'owned' | 'built' | 'wishlist') => {
    await commitCollection((prev) => {
      const arr = [...(prev[field] || [])];
      const idx = arr.indexOf(kitId);
      if (idx >= 0) arr.splice(idx, 1);
      else arr.push(kitId);
      return { ...prev, [field]: arr };
    });
  };

  const saveNoteAndRating = async () => {
    if (!selectedKit) return;
    const kitId = selectedKit.id;
    const trimmedNote = noteText.trim();
    const nextRating = rating;
    setSelectedKit(null);
    await commitCollection((prev) => {
      const notes = { ...prev.notes };
      const ratings = { ...prev.ratings };
      if (trimmedNote) notes[kitId] = trimmedNote;
      else delete notes[kitId];
      if (nextRating > 0) ratings[kitId] = nextRating;
      else delete ratings[kitId];
      return { ...prev, notes, ratings };
    });
  };

  const seriesList = useMemo(() => {
    const set = new Set(kits.map((k) => k.seriesZh || k.series).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ja'));
  }, []);

  const gradeCounts = useMemo(() => {
    const c: Record<string, number> = { MG: 0, RG: 0, HG: 0, 'RE/100': 0, FM: 0, FRS: 0 };
    kits.forEach((k) => {
      if (c[k.grade] !== undefined) c[k.grade]++;
    });
    return c;
  }, []);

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
  }, []);

  const filteredKits = useMemo(() => {
    let result = kits.filter((kit) => {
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
      if (gradeFilter !== 'all' && kit.grade !== gradeFilter) return false;
      if (channelFilter !== 'all' && getReleaseChannel(kit) !== channelFilter) return false;
      if (seriesFilter !== 'all' && (kit.seriesZh || kit.series) !== seriesFilter) return false;
      if (filter === 'owned') return collection.owned.includes(kit.id);
      if (filter === 'built') return collection.built.includes(kit.id);
      if (filter === 'wishlist') return collection.wishlist.includes(kit.id);
      return true;
    });

    result = [...result].sort((a, b) => {
      if (sort === 'year-desc') return (b.year || 0) - (a.year || 0);
      if (sort === 'year-asc') return (a.year || 0) - (b.year || 0);
      if (sort === 'name') return (a.nameZh || a.nameEn).localeCompare(b.nameZh || b.nameEn, 'ja');
      return 0;
    });

    return result;
  }, [search, filter, gradeFilter, channelFilter, seriesFilter, sort, collection]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#020617', color: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p>載入中...</p>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#020617', color: '#f1f5f9' }}>
      {/* Header */}
      <header style={{ borderBottom: '1px solid #1e293b', background: 'rgba(15,23,42,0.92)', position: 'sticky', top: 0, zIndex: 50, backdropFilter: 'blur(10px)' }}>
        <div style={{ maxWidth: '90rem', margin: '0 auto', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(6,182,212,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#22d3ee', fontWeight: 700, fontSize: 14 }}>GB</div>
            <div>
              <h1 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>GunplaBase</h1>
              <p style={{ margin: 0, fontSize: 12, color: '#94a3b8' }}>MG · RG · HG · RE/100 · FM · FRS</p>
            </div>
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

      {/* Detail Modal */}
      {selectedKit && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 16 }} onClick={() => setSelectedKit(null)}>
          <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 16, padding: 24, width: '100%', maxWidth: 480, maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
              <img src={selectedKit.imgHigh || selectedKit.imgSrc} alt={selectedKit.nameZh} style={{ width: 120, height: 120, objectFit: 'contain', borderRadius: 10, background: '#1e293b' }} />
              <div style={{ flex: 1 }}>
                <div style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <GradeBadge grade={selectedKit.grade} height={28} />
                  <ChannelBadge channel={getReleaseChannel(selectedKit)} full />
                </div>
                <p style={{ margin: '0 0 4px', fontSize: 12, color: '#64748b' }}>
                  {selectedKit.code} · {selectedKit.releaseDate || selectedKit.year || '—'}
                </p>
                <h2 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 600 }}>{selectedKit.nameZh || selectedKit.nameJp}</h2>
                <p style={{ margin: '0 0 4px', fontSize: 13, color: '#94a3b8' }}>{selectedKit.nameEn}</p>
                <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>{selectedKit.seriesZh || selectedKit.series}</p>
              </div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <p style={{ margin: '0 0 8px', fontSize: 13, color: '#94a3b8' }}>評分</p>
              <div style={{ display: 'flex', gap: 6 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button key={star} onClick={() => setRating(star === rating ? 0 : star)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 24, color: star <= rating ? '#fbbf24' : '#334155' }}>★</button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <p style={{ margin: '0 0 8px', fontSize: 13, color: '#94a3b8' }}>備註</p>
              <textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="組裝心得、購買資訊..." rows={3} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#f1f5f9', fontSize: 14, resize: 'vertical', boxSizing: 'border-box' }} />
            </div>

            <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
              <button onClick={() => toggleStatus(selectedKit.id, 'owned')} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, background: collection.owned.includes(selectedKit.id) ? '#0891b2' : '#1e293b', color: collection.owned.includes(selectedKit.id) ? 'white' : '#94a3b8' }}>
                {collection.owned.includes(selectedKit.id) ? '✓ 已擁有' : '擁有'}
              </button>
              <button onClick={() => toggleStatus(selectedKit.id, 'built')} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, background: collection.built.includes(selectedKit.id) ? '#10b981' : '#1e293b', color: collection.built.includes(selectedKit.id) ? 'white' : '#94a3b8' }}>
                {collection.built.includes(selectedKit.id) ? '✓ 已完成' : '完成'}
              </button>
              <button onClick={() => toggleStatus(selectedKit.id, 'wishlist')} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, background: collection.wishlist.includes(selectedKit.id) ? '#f59e0b' : '#1e293b', color: collection.wishlist.includes(selectedKit.id) ? 'white' : '#94a3b8' }}>
                {collection.wishlist.includes(selectedKit.id) ? '✓ 想要' : '想要'}
              </button>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={saveNoteAndRating} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 500, background: '#0891b2', color: 'white' }}>儲存</button>
              <button onClick={() => setSelectedKit(null)} style={{ padding: '12px 20px', borderRadius: 8, border: '1px solid #334155', cursor: 'pointer', fontSize: 14, background: 'transparent', color: '#94a3b8' }}>關閉</button>
            </div>
          </div>
        </div>
      )}

      <main style={{ maxWidth: '90rem', margin: '0 auto', padding: '20px 16px' }}>
        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: 8, marginBottom: 16 }}>
          {[
            { label: '全部', value: kits.length },
            { label: 'MG', value: gradeCounts.MG },
            { label: 'RG', value: gradeCounts.RG },
            { label: 'HG', value: gradeCounts.HG },
            { label: 'RE/100', value: gradeCounts['RE/100'] },
            { label: 'FM', value: gradeCounts.FM },
            { label: 'FRS', value: gradeCounts.FRS },
            { label: '已擁有', value: collection.owned.length },
            { label: '已完成', value: collection.built.length },
            { label: '願望', value: collection.wishlist.length },
          ].map((s) => (
            <div key={s.label} style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid #1e293b', borderRadius: 10, padding: 10 }}>
              <p style={{ fontSize: 10, color: '#94a3b8', margin: '0 0 2px' }}>{s.label}</p>
              <p style={{ fontSize: 16, fontWeight: 700, color: '#22d3ee', margin: 0 }}>{s.value}</p>
            </div>
          ))}
        </div>

        {/* Search / series / sort */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <input
            type="text"
            placeholder="搜尋名稱、系列、編號..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, minWidth: 160, padding: '8px 12px', borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#f1f5f9', fontSize: 13 }}
          />
          <select value={seriesFilter} onChange={(e) => setSeriesFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#f1f5f9', fontSize: 13, maxWidth: 180 }}>
            <option value="all">全部系列</option>
            {seriesList.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortType)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#f1f5f9', fontSize: 13 }}>
            <option value="year-desc">年份新→舊</option>
            <option value="year-asc">年份舊→新</option>
            <option value="name">名稱</option>
          </select>
        </div>

        {/* Grade filter */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
          {(['all', 'MG', 'RG', 'HG', 'RE/100', 'FM', 'FRS'] as const).map((g) => (
            <button
              key={g}
              onClick={() => setGradeFilter(g)}
              style={{
                padding: '5px 10px',
                borderRadius: 8,
                border: gradeFilter === g ? '1px solid #64748b' : '1px solid transparent',
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: gradeFilter === g ? '#1e293b' : '#0f172a',
                color: gradeFilter === g ? '#f1f5f9' : '#94a3b8',
              }}
            >
              {g !== 'all' && GRADE_LOGO[g] && (
                <img src={GRADE_LOGO[g]} alt={g} style={{ height: 14, width: 'auto', maxWidth: 56, objectFit: 'contain' }} />
              )}
              {g === 'all' ? '全部' : GRADE_LABEL[g] || g}
            </button>
          ))}
        </div>

        {/* Channel filter */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
          <button
            onClick={() => setChannelFilter('all')}
            style={{
              padding: '5px 10px',
              borderRadius: 8,
              border: channelFilter === 'all' ? '1px solid #64748b' : '1px solid transparent',
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: 600,
              background: channelFilter === 'all' ? '#1e293b' : '#0f172a',
              color: channelFilter === 'all' ? '#f1f5f9' : '#94a3b8',
            }}
          >
            全部途徑
          </button>
          {RELEASE_CHANNELS.map((ch) => {
            const meta = CHANNEL_META[ch];
            const active = channelFilter === ch;
            return (
              <button
                key={ch}
                onClick={() => setChannelFilter(ch)}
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

        {/* Status filter */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          {([['all', '全部'], ['owned', '已擁有'], ['built', '已完成'], ['wishlist', '願望']] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                border: 'none',
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 500,
                background: filter === key ? '#0891b2' : '#1e293b',
                color: filter === key ? 'white' : '#94a3b8',
              }}
            >
              {label}
            </button>
          ))}
          <span style={{ marginLeft: 'auto', fontSize: 12, color: '#64748b' }}>顯示 {filteredKits.length} 套</span>
        </div>

        {/* Kit grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12 }}>
          {filteredKits.map((kit) => {
            const isOwned = collection.owned.includes(kit.id);
            const isBuilt = collection.built.includes(kit.id);
            const isWishlist = collection.wishlist.includes(kit.id);
            const kitRating = collection.ratings[kit.id];

            return (
              <div
                key={kit.id}
                style={{ background: 'rgba(15,23,42,0.75)', border: '1px solid #1e293b', borderRadius: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column', cursor: 'pointer' }}
                onClick={() => openKitModal(kit)}
              >
                <div style={{ aspectRatio: '1', background: '#0f172a', overflow: 'hidden', position: 'relative' }}>
                  <img
                    src={kit.imgSrc}
                    alt={kit.nameZh || kit.nameEn}
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    loading="lazy"
                    onError={(e) => { (e.target as HTMLImageElement).style.opacity = '0.3'; }}
                  />
                  <div style={{ position: 'absolute', top: 6, left: 6 }}>
                    <GradeBadge grade={kit.grade} height={18} />
                  </div>
                  <div style={{ position: 'absolute', top: 6, right: 6 }}>
                    <ChannelBadge channel={getReleaseChannel(kit)} />
                  </div>
                </div>
                <div style={{ padding: 10, flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <p style={{ margin: '0 0 2px', fontSize: 10, color: '#64748b' }}>{kit.year || '—'}</p>
                  <h3 style={{ margin: '0 0 4px', fontSize: 12, fontWeight: 600, lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const, overflow: 'hidden' }}>
                    {kit.nameZh || kit.nameJp || kit.nameEn}
                  </h3>
                  {kitRating > 0 && (
                    <p style={{ margin: '0 0 4px', fontSize: 11, color: '#fbbf24' }}>{'★'.repeat(kitRating)}</p>
                  )}
                  <div style={{ marginTop: 'auto', display: 'flex', gap: 4 }} onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => toggleStatus(kit.id, 'owned')} style={{ flex: 1, padding: '4px 0', borderRadius: 5, border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 500, background: isOwned ? '#0891b2' : '#1e293b', color: isOwned ? 'white' : '#94a3b8' }}>{isOwned ? '✓' : '擁有'}</button>
                    <button onClick={() => toggleStatus(kit.id, 'built')} style={{ flex: 1, padding: '4px 0', borderRadius: 5, border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 500, background: isBuilt ? '#10b981' : '#1e293b', color: isBuilt ? 'white' : '#94a3b8' }}>{isBuilt ? '✓' : '完成'}</button>
                    <button onClick={() => toggleStatus(kit.id, 'wishlist')} style={{ flex: 1, padding: '4px 0', borderRadius: 5, border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 500, background: isWishlist ? '#f59e0b' : '#1e293b', color: isWishlist ? 'white' : '#94a3b8' }}>{isWishlist ? '✓' : '想要'}</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {filteredKits.length === 0 && (
          <p style={{ textAlign: 'center', color: '#64748b', marginTop: 48 }}>沒有符合條件的套件</p>
        )}
      </main>
    </div>
  );
}

export default App;
