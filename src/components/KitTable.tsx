import type { CollectionData, Kit, ReleaseChannel } from '../types';
import { CHANNEL_META, RELEASE_CHANNELS, getReleaseChannel } from '../data/releaseChannel';
import { TrimmedImage } from './TrimmedImage';

const GRADES = [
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

const cellInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '5px 7px',
  borderRadius: 6,
  border: '1px solid #334155',
  background: '#0f172a',
  color: '#f1f5f9',
  fontSize: 12,
  boxSizing: 'border-box',
};

interface KitTableProps {
  kits: Kit[];
  collection: CollectionData;
  onSelectKit: (kit: Kit) => void;
  onToggleStatus: (kitId: string, field: 'owned' | 'built' | 'wishlist') => void;
  onQuickUpdateKit: (kit: Kit, patch: Partial<Kit>) => void;
  onDeleteOrHideKit: (kitId: string) => void;
}

export function KitTable({
  kits,
  collection,
  onSelectKit,
  onToggleStatus,
  onQuickUpdateKit,
  onDeleteOrHideKit,
}: KitTableProps) {
  return (
    <div style={{ overflowX: 'auto', border: '1px solid #1e293b', borderRadius: 12, background: 'rgba(15,23,42,0.75)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, minWidth: 820 }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #1e293b', background: 'rgba(30,41,59,0.55)', color: '#94a3b8', textAlign: 'left' }}>
            <th style={{ padding: '10px 8px', width: 52 }}>圖</th>
            <th style={{ padding: '10px 8px', minWidth: 210 }}>模型名稱（可編輯）</th>
            <th style={{ padding: '10px 8px', width: 96 }}>Grade</th>
            <th style={{ padding: '10px 8px', width: 128 }}>發售途徑</th>
            <th style={{ padding: '10px 8px', width: 78 }}>年份</th>
            <th style={{ padding: '10px 8px', width: 96 }}>定價 (JPY)</th>
            <th style={{ padding: '10px 8px', minWidth: 180 }}>圖片連結 (URL)</th>
            <th style={{ padding: '10px 8px', width: 170 }}>狀態</th>
            <th style={{ padding: '10px 8px', width: 64 }}>詳情</th>
          </tr>
        </thead>
        <tbody>
          {kits.map((kit) => {
            const isOwned = collection.owned.includes(kit.id);
            const isBuilt = collection.built.includes(kit.id);
            const isWishlist = collection.wishlist.includes(kit.id);
            const finishedFig = isFinishedFigure(kit.grade);
            const isBacklog = !finishedFig && isOwned && !isBuilt;
            const channel = getReleaseChannel(kit);

            return (
              <tr key={kit.id} style={{ borderBottom: '1px solid #1e293b' }}>
                <td style={{ padding: '6px 8px' }}>
                  <button
                    type="button"
                    onClick={() => onSelectKit(kit)}
                    style={{ padding: 0, border: 'none', background: '#0f172a', borderRadius: 6, width: 42, height: 42, overflow: 'hidden', cursor: 'pointer', display: 'block' }}
                  >
                    <TrimmedImage
                      src={kit.imgSrc}
                      alt={kit.nameZh || kit.nameEn}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      loading="lazy"
                    />
                  </button>
                </td>
                <td style={{ padding: '6px 8px' }}>
                  <input
                    defaultValue={kit.nameZh || kit.nameJp || kit.nameEn}
                    onBlur={(e) => {
                      const val = e.target.value.trim();
                      if (val && val !== (kit.nameZh || kit.nameJp || kit.nameEn)) {
                        onQuickUpdateKit(kit, { nameZh: val });
                      }
                    }}
                    style={cellInputStyle}
                  />
                </td>
                <td style={{ padding: '6px 8px' }}>
                  <select
                    value={kit.grade}
                    onChange={(e) => onQuickUpdateKit(kit, { grade: e.target.value })}
                    style={cellInputStyle}
                  >
                    {GRADES.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </td>
                <td style={{ padding: '6px 8px' }}>
                  <select
                    value={channel}
                    onChange={(e) => onQuickUpdateKit(kit, { channel: e.target.value as ReleaseChannel })}
                    style={cellInputStyle}
                  >
                    {RELEASE_CHANNELS.map((ch) => (
                      <option key={ch} value={ch}>{CHANNEL_META[ch].label}</option>
                    ))}
                  </select>
                </td>
                <td style={{ padding: '6px 8px' }}>
                  <input
                    type="number"
                    defaultValue={kit.year || ''}
                    onBlur={(e) => {
                      const val = Number(e.target.value) || 0;
                      if (val !== (kit.year || 0)) {
                        onQuickUpdateKit(kit, { year: val });
                      }
                    }}
                    style={cellInputStyle}
                  />
                </td>
                <td style={{ padding: '6px 8px' }}>
                  <input
                    type="number"
                    min={0}
                    defaultValue={kit.priceYen || 0}
                    onBlur={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      if (val !== (kit.priceYen || 0)) {
                        onQuickUpdateKit(kit, { priceYen: val });
                      }
                    }}
                    style={cellInputStyle}
                  />
                </td>
                <td style={{ padding: '6px 8px' }}>
                  <input
                    type="url"
                    defaultValue={kit.imgSrc || ''}
                    placeholder="https://..."
                    onBlur={(e) => {
                      const val = e.target.value.trim();
                      if (val !== (kit.imgSrc || '')) {
                        onQuickUpdateKit(kit, { imgSrc: val, imgHigh: val });
                      }
                    }}
                    style={cellInputStyle}
                  />
                </td>
                <td style={{ padding: '6px 8px' }}>
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => onToggleStatus(kit.id, 'owned')}
                      style={{ flex: 1, padding: '4px 0', borderRadius: 5, border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 600, background: isOwned ? '#0891b2' : '#1e293b', color: isOwned ? 'white' : '#94a3b8' }}
                    >
                      {isOwned ? '✓' : '擁有'}
                    </button>
                    {!finishedFig && (
                      <button
                        type="button"
                        onClick={() => onToggleStatus(kit.id, 'built')}
                        style={{ flex: 1, padding: '4px 0', borderRadius: 5, border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 600, background: isBuilt ? '#10b981' : '#1e293b', color: isBuilt ? 'white' : '#94a3b8' }}
                      >
                        {isBuilt ? '✓' : '完成'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleStatus(kit.id, 'wishlist')}
                      style={{ flex: 1, padding: '4px 0', borderRadius: 5, border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 600, background: isWishlist ? '#f59e0b' : '#1e293b', color: isWishlist ? 'white' : '#94a3b8' }}
                    >
                      {isWishlist ? '✓' : '想要'}
                    </button>
                    {isBacklog && (
                      <span style={{ fontSize: 9, padding: '2px 4px', borderRadius: 4, background: 'rgba(225,29,72,0.85)', color: '#ffe4e6', whiteSpace: 'nowrap' }}>
                        山積
                      </span>
                    )}
                  </div>
                </td>
                <td style={{ padding: '6px 8px' }}>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      onClick={() => onSelectKit(kit)}
                      style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #334155', background: '#1e293b', color: '#cbd5e1', cursor: 'pointer', fontSize: 11 }}
                    >
                      打開
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteOrHideKit(kit.id)}
                      title="刪除／隱藏模型"
                      style={{ padding: '4px 7px', borderRadius: 6, border: '1px solid rgba(220,38,38,0.5)', background: 'rgba(220,38,38,0.18)', color: '#fca5a5', cursor: 'pointer', fontSize: 11 }}
                    >
                      🗑
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
