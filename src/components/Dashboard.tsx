import { useMemo } from 'react';
import type { CollectionData, Kit, ReleaseChannel } from '../types';
import { CHANNEL_META, RELEASE_CHANNELS, getReleaseChannel } from '../data/releaseChannel';
import { SeriesLogo } from './Badges';

const GRADES_ORDER = [
  'MG',
  'MGEX',
  'MGSD',
  'RG',
  'HG',
  'RE/100',
  'FM',
  'FRS',
  'METAL BUILD',
  '超合金魂',
  '超合金',
  'GUNDAM FIX FIGURATION METAL COMPOSITE',
] as const;
const isFinishedFigure = (grade: string) =>
  grade === 'METAL BUILD' ||
  grade === '超合金魂' ||
  grade === '超合金' ||
  grade === 'GUNDAM FIX FIGURATION METAL COMPOSITE';

interface DashboardProps {
  kits: Kit[];
  collection: CollectionData;
  onUpdateExchangeRate: (rate: number) => void;
  onSelectKit: (kit: Kit) => void;
}

export function Dashboard({ kits, collection, onUpdateExchangeRate, onSelectKit }: DashboardProps) {
  const rate = collection.hkdPerRmb || 1.08;

  const stats = useMemo(() => {
    const kitById = new Map(kits.map((k) => [k.id, k]));
    const ownedIds = collection.owned;
    const builtSet = new Set(collection.built);
    const ownedKits = ownedIds.map((id) => kitById.get(id)).filter((k): k is Kit => Boolean(k));

    let builtCount = 0;
    let backlogCount = 0;
    let totalHkd = 0;
    let totalRmb = 0;
    let totalYenMsrp = 0;
    let pricedOwnedCount = 0;

    const gradeStats: Record<
      string,
      { owned: number; built: number; backlog: number; spentHkdEq: number }
    > = {};
    for (const g of GRADES_ORDER) {
      gradeStats[g] = { owned: 0, built: 0, backlog: 0, spentHkdEq: 0 };
    }

    const channelStats: Record<ReleaseChannel, { owned: number; built: number; spentHkdEq: number }> = {
      regular: { owned: 0, built: 0, spentHkdEq: 0 },
      pb: { owned: 0, built: 0, spentHkdEq: 0 },
      gundam_base: { owned: 0, built: 0, spentHkdEq: 0 },
      other_limited: { owned: 0, built: 0, spentHkdEq: 0 },
    };

    const placeStats: Record<string, { count: number; spentHkdEq: number }> = {};
    const seriesStats: Record<
      string,
      { series: string; seriesZh: string; owned: number; built: number; backlog: number }
    > = {};

    for (const kit of ownedKits) {
      const finishedFig = isFinishedFigure(kit.grade);
      const isBuilt = builtSet.has(kit.id);
      if (isBuilt) builtCount++;
      else if (!finishedFig) backlogCount++;

      const price = collection.purchasePrices[kit.id];
      const currency = collection.purchaseCurrencies[kit.id] || 'HKD';
      let hkdEq = 0;
      if (typeof price === 'number' && price > 0) {
        pricedOwnedCount++;
        if (currency === 'RMB') {
          totalRmb += price;
          hkdEq = price * rate;
        } else {
          totalHkd += price;
          hkdEq = price;
        }
      }
      if (kit.priceYen > 0) totalYenMsrp += kit.priceYen;

      if (!gradeStats[kit.grade]) {
        gradeStats[kit.grade] = { owned: 0, built: 0, backlog: 0, spentHkdEq: 0 };
      }
      gradeStats[kit.grade].owned++;
      if (isBuilt) gradeStats[kit.grade].built++;
      else if (!finishedFig) gradeStats[kit.grade].backlog++;
      gradeStats[kit.grade].spentHkdEq += hkdEq;

      const ch = getReleaseChannel(kit);
      channelStats[ch].owned++;
      if (isBuilt) channelStats[ch].built++;
      channelStats[ch].spentHkdEq += hkdEq;

      const place = (collection.purchasePlaces[kit.id] || '').trim() || '未填寫平台';
      if (!placeStats[place]) placeStats[place] = { count: 0, spentHkdEq: 0 };
      placeStats[place].count++;
      placeStats[place].spentHkdEq += hkdEq;

      const sKey = kit.seriesZh || kit.series || '未分類';
      if (!seriesStats[sKey]) {
        seriesStats[sKey] = { series: kit.series, seriesZh: kit.seriesZh, owned: 0, built: 0, backlog: 0 };
      }
      seriesStats[sKey].owned++;
      if (isBuilt) seriesStats[sKey].built++;
      else seriesStats[sKey].backlog++;
    }

    const totalCombinedHkd = totalHkd + totalRmb * rate;
    const completionRate = ownedKits.length > 0 ? Math.round((builtCount / ownedKits.length) * 100) : 0;

    const topSeries = Object.values(seriesStats)
      .sort((a, b) => b.owned - a.owned)
      .slice(0, 10);

    const placeList = Object.entries(placeStats)
      .map(([place, info]) => ({ place, ...info }))
      .sort((a, b) => b.count - a.count);

    const recentPurchases = ownedKits
      .filter((k) => Boolean(collection.purchaseDates[k.id]))
      .sort((a, b) => (collection.purchaseDates[b.id] || '').localeCompare(collection.purchaseDates[a.id] || ''))
      .slice(0, 8);

    return {
      ownedCount: ownedKits.length,
      builtCount,
      backlogCount,
      wishlistCount: collection.wishlist.length,
      completionRate,
      totalHkd,
      totalRmb,
      totalCombinedHkd,
      totalYenMsrp,
      pricedOwnedCount,
      gradeStats,
      channelStats,
      topSeries,
      placeList,
      recentPurchases,
    };
  }, [kits, collection, rate]);

  const cardStyle: React.CSSProperties = {
    background: 'rgba(15,23,42,0.75)',
    border: '1px solid #1e293b',
    borderRadius: 12,
    padding: 16,
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <div style={cardStyle}>
          <p style={{ margin: '0 0 4px', fontSize: 12, color: '#94a3b8' }}>已入手總數</p>
          <p style={{ margin: 0, fontSize: 26, fontWeight: 700, color: '#22d3ee' }}>{stats.ownedCount}</p>
          <p style={{ margin: '4px 0 0', fontSize: 11, color: '#64748b' }}>完成率 {stats.completionRate}%</p>
        </div>

        <div style={cardStyle}>
          <p style={{ margin: '0 0 4px', fontSize: 12, color: '#94a3b8' }}>已完成組裝</p>
          <p style={{ margin: 0, fontSize: 26, fontWeight: 700, color: '#34d399' }}>{stats.builtCount}</p>
          <p style={{ margin: '4px 0 0', fontSize: 11, color: '#64748b' }}>佔已入手 {stats.completionRate}%</p>
        </div>

        <div style={cardStyle}>
          <p style={{ margin: '0 0 4px', fontSize: 12, color: '#94a3b8' }}>山積（已入手未完成）</p>
          <p style={{ margin: 0, fontSize: 26, fontWeight: 700, color: '#fb7185' }}>{stats.backlogCount}</p>
          <p style={{ margin: '4px 0 0', fontSize: 11, color: '#64748b' }}>
            {stats.ownedCount > 0 ? `${100 - stats.completionRate}% 待組裝` : '暫無山積'}
          </p>
        </div>

        <div style={cardStyle}>
          <p style={{ margin: '0 0 4px', fontSize: 12, color: '#94a3b8' }}>願望清單</p>
          <p style={{ margin: 0, fontSize: 26, fontWeight: 700, color: '#fbbf24' }}>{stats.wishlistCount}</p>
          <p style={{ margin: '4px 0 0', fontSize: 11, color: '#64748b' }}>待入手目標</p>
        </div>

        <div style={{ ...cardStyle, gridColumn: 'span 2' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <p style={{ margin: 0, fontSize: 12, color: '#94a3b8' }}>總入手價（折合 HKD）</p>
            <label style={{ fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 4 }}>
              1 RMB =
              <input
                type="number"
                step="0.01"
                min="0.1"
                value={rate}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val > 0) onUpdateExchangeRate(val);
                }}
                style={{
                  width: 56,
                  padding: '2px 5px',
                  borderRadius: 5,
                  border: '1px solid #334155',
                  background: '#1e293b',
                  color: '#f1f5f9',
                  fontSize: 11,
                }}
              />
              HKD
            </label>
          </div>
          <p style={{ margin: '6px 0 4px', fontSize: 26, fontWeight: 700, color: '#38bdf8' }}>
            HK$ {Math.round(stats.totalCombinedHkd).toLocaleString()}
          </p>
          <p style={{ margin: 0, fontSize: 12, color: '#cbd5e1' }}>
            HKD：HK$ {stats.totalHkd.toLocaleString()} · RMB：¥ {stats.totalRmb.toLocaleString()} · 官方日圓參考：¥
            {stats.totalYenMsrp.toLocaleString()}
          </p>
          <p style={{ margin: '4px 0 0', fontSize: 11, color: '#64748b' }}>
            已填寫入手價：{stats.pricedOwnedCount} / {stats.ownedCount} 套
          </p>
        </div>
      </div>

      {/* Completion progress bar */}
      {stats.ownedCount > 0 && (
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13 }}>
            <span style={{ fontWeight: 600 }}>入手進度分佈</span>
            <span style={{ color: '#94a3b8' }}>
              已完成 {stats.builtCount} · 山積 {stats.backlogCount}
            </span>
          </div>
          <div style={{ height: 14, borderRadius: 999, background: '#1e293b', overflow: 'hidden', display: 'flex' }}>
            <div
              style={{
                width: `${(stats.builtCount / stats.ownedCount) * 100}%`,
                background: '#10b981',
              }}
            />
            <div
              style={{
                width: `${(stats.backlogCount / stats.ownedCount) * 100}%`,
                background: '#e11d48',
              }}
            />
          </div>
        </div>
      )}

      {/* Breakdown grids */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12 }}>
        {/* By Grade */}
        <div style={cardStyle}>
          <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600 }}>各 Grade 入手分析</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {GRADES_ORDER.map((g) => {
              const row = stats.gradeStats[g];
              const pct = stats.ownedCount > 0 ? Math.round((row.owned / stats.ownedCount) * 100) : 0;
              return (
                <div key={g}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600 }}>{g}</span>
                    <span style={{ color: '#94a3b8' }}>
                      入手 {row.owned}（完成 {row.built} / 山積 {row.backlog}）
                      {row.spentHkdEq > 0 ? ` · HK$${Math.round(row.spentHkdEq).toLocaleString()}` : ''}
                    </span>
                  </div>
                  <div style={{ height: 6, borderRadius: 999, background: '#1e293b', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: '#0891b2' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* By Channel & Platform */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={cardStyle}>
            <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600 }}>發售途徑分析</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {RELEASE_CHANNELS.map((ch) => {
                const row = stats.channelStats[ch];
                const meta = CHANNEL_META[ch];
                const pct = stats.ownedCount > 0 ? Math.round((row.owned / stats.ownedCount) * 100) : 0;
                return (
                  <div key={ch}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                      <span style={{ color: meta.color, fontWeight: 600 }}>{meta.label}</span>
                      <span style={{ color: '#94a3b8' }}>
                        {row.owned} 套（{pct}%）
                        {row.spentHkdEq > 0 ? ` · HK$${Math.round(row.spentHkdEq).toLocaleString()}` : ''}
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: '#1e293b', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: meta.border }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={cardStyle}>
            <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600 }}>購買平台統計</h3>
            {stats.placeList.length === 0 ? (
              <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>暫無已入手記錄</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {stats.placeList.map((p) => (
                  <div key={p.place} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <span style={{ color: '#cbd5e1' }}>{p.place}</span>
                    <span style={{ color: '#94a3b8' }}>
                      {p.count} 套
                      {p.spentHkdEq > 0 ? ` · HK$${Math.round(p.spentHkdEq).toLocaleString()}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Top Series & Recent Purchases */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12 }}>
        <div style={cardStyle}>
          <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600 }}>已入手系列 Top 10</h3>
          {stats.topSeries.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>標記「已擁有」後會喺度顯示系列統計</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {stats.topSeries.map((s) => (
                <div key={s.seriesZh || s.series} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <SeriesLogo series={s.series} seriesZh={s.seriesZh} height={20} />
                  <span style={{ fontSize: 12, color: '#cbd5e1', whiteSpace: 'nowrap' }}>
                    {s.owned} 套（完成 {s.built} / 山積 {s.backlog}）
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={cardStyle}>
          <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600 }}>最近購買記錄</h3>
          {stats.recentPurchases.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>喺模型詳情輸入「購買日期」後會列出最近入手記錄</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {stats.recentPurchases.map((kit) => {
                const price = collection.purchasePrices[kit.id];
                const cur = collection.purchaseCurrencies[kit.id] || 'HKD';
                return (
                  <button
                    key={kit.id}
                    type="button"
                    onClick={() => onSelectKit(kit)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      width: '100%',
                      textAlign: 'left',
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid #1e293b',
                      background: 'rgba(30,41,59,0.45)',
                      color: '#f1f5f9',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: 12, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {kit.nameZh || kit.nameJp || kit.nameEn}
                      </p>
                      <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
                        {collection.purchaseDates[kit.id]}
                        {collection.purchasePlaces[kit.id] ? ` · ${collection.purchasePlaces[kit.id]}` : ''}
                      </p>
                    </div>
                    {price !== undefined && (
                      <span style={{ fontSize: 12, fontWeight: 600, color: '#38bdf8', whiteSpace: 'nowrap' }}>
                        {cur} {price.toLocaleString()}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
