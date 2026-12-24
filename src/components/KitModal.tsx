import { useState } from 'react';
import type { CollectionData, CurrencyType, Kit, ReleaseChannel } from '../types';
import { CHANNEL_META, RELEASE_CHANNELS, getReleaseChannel } from '../data/releaseChannel';
import { toSeriesZh } from '../data/seriesMap';
import { ChannelBadge, GradeBadge, SeriesLogo } from './Badges';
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

const PURCHASE_PLACE_SUGGESTIONS = [
  '模型店',
  '網店',
  '淘寶',
  'Premium Bandai',
  'Gundam Base',
  '實體店',
  'Carousell / 二手',
];

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid #334155',
  background: '#1e293b',
  color: '#f1f5f9',
  fontSize: 13,
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  margin: '0 0 4px',
  fontSize: 12,
  color: '#94a3b8',
};

interface KitModalProps {
  kit: Kit;
  isNewCustom?: boolean;
  initialEditMode?: boolean;
  hasOverride: boolean;
  collection: CollectionData;
  onClose: () => void;
  onToggleStatus: (kitId: string, field: 'owned' | 'built' | 'wishlist') => void;
  onSavePersonalRecord: (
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
  ) => Promise<void>;
  onSaveKitParams: (kitId: string, updated: Kit, isNewCustom: boolean) => Promise<void>;
  onResetKitParams: (kitId: string) => Promise<void>;
  onDeleteOrHideKit: (kitId: string) => Promise<void>;
}

export function KitModal({
  kit,
  isNewCustom = false,
  initialEditMode = false,
  hasOverride,
  collection,
  onClose,
  onToggleStatus,
  onSavePersonalRecord,
  onSaveKitParams,
  onResetKitParams,
  onDeleteOrHideKit,
}: KitModalProps) {
  const [editingParams, setEditingParams] = useState(initialEditMode || isNewCustom);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Personal record state
  const [noteText, setNoteText] = useState(() => collection.notes[kit.id] || '');
  const [rating, setRating] = useState(() => collection.ratings[kit.id] || 0);
  const [purchaseDate, setPurchaseDate] = useState(() => collection.purchaseDates[kit.id] || '');
  const [purchasePlace, setPurchasePlace] = useState(() => collection.purchasePlaces[kit.id] || '');
  const [purchasePrice, setPurchasePrice] = useState(() =>
    collection.purchasePrices[kit.id] !== undefined ? String(collection.purchasePrices[kit.id]) : '',
  );
  const [purchaseCurrency, setPurchaseCurrency] = useState<CurrencyType>(
    () => collection.purchaseCurrencies[kit.id] || 'HKD',
  );
  const [builtDate, setBuiltDate] = useState(() => collection.builtDates[kit.id] || '');
  const [hasDecals, setHasDecals] = useState(() => Boolean(collection.hasDecals[kit.id]));

  // Kit parameters state
  const [nameZh, setNameZh] = useState(kit.nameZh || '');
  const [nameJp, setNameJp] = useState(kit.nameJp || '');
  const [nameEn, setNameEn] = useState(kit.nameEn || '');
  const [code, setCode] = useState(kit.code || '');
  const [grade, setGrade] = useState(kit.grade || 'MG');
  const [brand, setBrand] = useState(kit.brand || kit.grade || 'MG');
  const [series, setSeries] = useState(kit.series || '');
  const [seriesZh, setSeriesZh] = useState(kit.seriesZh || '');
  const [year, setYear] = useState(String(kit.year || new Date().getFullYear()));
  const [releaseDate, setReleaseDate] = useState(kit.releaseDate || '');
  const [priceYen, setPriceYen] = useState(String(kit.priceYen || 0));
  const [channel, setChannel] = useState<ReleaseChannel>(() => getReleaseChannel(kit));
  const [tagsText, setTagsText] = useState((kit.tags || []).join(', '));
  const [imgSrc, setImgSrc] = useState(kit.imgSrc || '');

  const isOwned = collection.owned.includes(kit.id);
  const isBuilt = collection.built.includes(kit.id);
  const isWishlist = collection.wishlist.includes(kit.id);
  const finishedFig = isFinishedFigure(kit.grade);
  const isBacklog = !finishedFig && isOwned && !isBuilt;

  const handleSavePersonal = async () => {
    const parsedPrice = purchasePrice.trim() === '' ? null : Number(purchasePrice);
    await onSavePersonalRecord(kit.id, {
      note: noteText,
      rating,
      purchaseDate: purchaseDate.trim(),
      purchasePlace: purchasePlace.trim(),
      purchasePrice: parsedPrice !== null && Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : null,
      purchaseCurrency,
      builtDate: builtDate.trim(),
      hasDecals,
    });
    onClose();
  };

  const handleSaveParams = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedYear = Number(year) || 0;
    const parsedYen = Math.max(0, Number(priceYen) || 0);
    const resolvedSeries = series.trim() || seriesZh.trim();
    const resolvedSeriesZh = seriesZh.trim() || (resolvedSeries ? toSeriesZh(resolvedSeries) : '');
    const parsedTags = tagsText
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean);

    const updated: Kit = {
      ...kit,
      nameZh: nameZh.trim(),
      nameJp: nameJp.trim(),
      nameEn: nameEn.trim(),
      code: code.trim(),
      grade: grade.trim() || 'MG',
      brand: brand.trim() || grade.trim() || 'MG',
      series: resolvedSeries,
      seriesZh: resolvedSeriesZh,
      year: parsedYear,
      releaseDate: releaseDate.trim(),
      priceYen: parsedYen,
      channel,
      tags: parsedTags,
      imgSrc: imgSrc.trim(),
      imgHigh: imgSrc.trim() || kit.imgHigh,
    };

    await onSaveKitParams(kit.id, updated, isNewCustom);
    setEditingParams(false);
    if (isNewCustom) onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.82)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#0f172a',
          border: '1px solid #1e293b',
          borderRadius: 16,
          padding: 24,
          width: '100%',
          maxWidth: 560,
          maxHeight: '92vh',
          overflowY: 'auto',
          position: 'relative',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {!isNewCustom && (
              <button
                type="button"
                onClick={() => setEditingParams((v) => !v)}
                style={{
                  padding: '5px 10px',
                  borderRadius: 8,
                  border: editingParams ? '1px solid #22d3ee' : '1px solid #334155',
                  background: editingParams ? 'rgba(6,182,212,0.18)' : '#1e293b',
                  color: editingParams ? '#22d3ee' : '#cbd5e1',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                {editingParams ? '返回個人記錄' : '✎ 編輯模型參數'}
              </button>
            )}
            {hasOverride && !isNewCustom && (
              <span style={{ fontSize: 11, color: '#fbbf24' }}>已自訂參數</span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: 22, cursor: 'pointer', lineHeight: 1 }}
          >
            ×
          </button>
        </div>

        {/* Kit summary header */}
        {!isNewCustom && (
          <div style={{ display: 'flex', gap: 16, marginBottom: 18 }}>
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              title="點擊放大高清圖"
              style={{
                padding: 0,
                border: '1px solid #334155',
                borderRadius: 10,
                background: '#1e293b',
                cursor: 'zoom-in',
                flexShrink: 0,
                position: 'relative',
                overflow: 'hidden',
                width: 116,
                height: 116,
              }}
            >
              <TrimmedImage
                src={kit.imgHigh || kit.imgSrc}
                alt={kit.nameZh || kit.nameEn}
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                loading="eager"
              />
              <span
                style={{
                  position: 'absolute',
                  bottom: 4,
                  right: 4,
                  fontSize: 10,
                  padding: '1px 5px',
                  borderRadius: 4,
                  background: 'rgba(15,23,42,0.82)',
                  color: '#cbd5e1',
                }}
              >
                🔍
              </span>
            </button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <GradeBadge grade={kit.grade} height={26} />
                <ChannelBadge channel={getReleaseChannel(kit)} full />
                {isBacklog && (
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '2px 6px',
                      borderRadius: 4,
                      background: 'rgba(225, 29, 72, 0.85)',
                      color: '#ffe4e6',
                    }}
                  >
                    山積
                  </span>
                )}
              </div>
              <p style={{ margin: '0 0 4px', fontSize: 12, color: '#94a3b8' }}>
                {kit.code || '—'} · {kit.releaseDate || kit.year || '—'} ·{' '}
                {kit.priceYen > 0 ? `¥${kit.priceYen.toLocaleString()} (JPY)` : '未定價'}
              </p>
              <h2 style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 600 }}>{kit.nameZh || kit.nameJp || kit.nameEn}</h2>
              {kit.nameEn && <p style={{ margin: '0 0 8px', fontSize: 12, color: '#94a3b8' }}>{kit.nameEn}</p>}
              <SeriesLogo series={kit.series} seriesZh={kit.seriesZh} height={26} />
            </div>
          </div>
        )}

        {editingParams ? (
          <form onSubmit={handleSaveParams} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: '0 0 4px', fontSize: 15, color: '#22d3ee' }}>
              {isNewCustom ? '新增自訂模型' : '編輯模型所有參數'}
            </h3>

            <div>
              <label style={labelStyle}>中文名稱</label>
              <input value={nameZh} onChange={(e) => setNameZh(e.target.value)} style={inputStyle} placeholder="例：MGSD 命運高達" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={labelStyle}>日文名稱</label>
                <input value={nameJp} onChange={(e) => setNameJp(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>英文名稱</label>
                <input value={nameEn} onChange={(e) => setNameEn(e.target.value)} style={inputStyle} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              <div>
                <label style={labelStyle}>Grade</label>
                <select value={grade} onChange={(e) => setGrade(e.target.value)} style={inputStyle}>
                  {GRADES.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>品牌 / Subline</label>
                <input value={brand} onChange={(e) => setBrand(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>發售途徑</label>
                <select value={channel} onChange={(e) => setChannel(e.target.value as ReleaseChannel)} style={inputStyle}>
                  {RELEASE_CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>{CHANNEL_META[ch].label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={labelStyle}>系列 (原文 / 日文)</label>
                <input value={series} onChange={(e) => setSeries(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>系列中文名</label>
                <input value={seriesZh} onChange={(e) => setSeriesZh(e.target.value)} style={inputStyle} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 10 }}>
              <div>
                <label style={labelStyle}>模型編號</label>
                <input value={code} onChange={(e) => setCode(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>年份</label>
                <input type="number" value={year} onChange={(e) => setYear(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>發售日期</label>
                <input value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} style={inputStyle} placeholder="YYYY-MM-DD" />
              </div>
              <div>
                <label style={labelStyle}>官方定價 (JPY)</label>
                <input type="number" min={0} value={priceYen} onChange={(e) => setPriceYen(e.target.value)} style={inputStyle} />
              </div>
            </div>

            <div>
              <label style={labelStyle}>標籤（逗號分隔）</label>
              <input value={tagsText} onChange={(e) => setTagsText(e.target.value)} style={inputStyle} placeholder="Ver.Ka, 自由, MG" />
            </div>

            <div>
              <label style={labelStyle}>封面圖片 URL</label>
              <input value={imgSrc} onChange={(e) => setImgSrc(e.target.value)} style={inputStyle} placeholder="https://..." />
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
              <button
                type="submit"
                style={{ flex: 1, padding: 11, borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 600, background: '#0891b2', color: 'white' }}
              >
                儲存模型參數
              </button>
              {hasOverride && !isNewCustom && (
                <button
                  type="button"
                  onClick={async () => {
                    await onResetKitParams(kit.id);
                    setEditingParams(false);
                  }}
                  style={{ padding: '11px 14px', borderRadius: 8, border: '1px solid #ef4444', cursor: 'pointer', fontSize: 13, background: 'rgba(239,68,68,0.12)', color: '#fca5a5' }}
                >
                  重設預設
                </button>
              )}
              {!isNewCustom && (
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteOrHideKit(kit.id);
                    onClose();
                  }}
                  style={{ padding: '11px 14px', borderRadius: 8, border: '1px solid #dc2626', cursor: 'pointer', fontSize: 13, background: 'rgba(220,38,38,0.2)', color: '#fecaca' }}
                >
                  🗑 刪除／隱藏模型
                </button>
              )}
            </div>
          </form>
        ) : (
          <>
            {/* Status buttons */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <button
                type="button"
                onClick={() => onToggleStatus(kit.id, 'owned')}
                style={{
                  flex: 1,
                  padding: 10,
                  borderRadius: 8,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 600,
                  background: isOwned ? '#0891b2' : '#1e293b',
                  color: isOwned ? 'white' : '#94a3b8',
                }}
              >
                {isOwned ? '✓ 已擁有' : '擁有'}
              </button>
              {!finishedFig && (
                <button
                  type="button"
                  onClick={() => onToggleStatus(kit.id, 'built')}
                  style={{
                    flex: 1,
                    padding: 10,
                    borderRadius: 8,
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: 13,
                    fontWeight: 600,
                    background: isBuilt ? '#10b981' : '#1e293b',
                    color: isBuilt ? 'white' : '#94a3b8',
                  }}
                >
                  {isBuilt ? '✓ 已完成' : '完成'}
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleStatus(kit.id, 'wishlist')}
                style={{
                  flex: 1,
                  padding: 10,
                  borderRadius: 8,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 600,
                  background: isWishlist ? '#f59e0b' : '#1e293b',
                  color: isWishlist ? 'white' : '#94a3b8',
                }}
              >
                {isWishlist ? '✓ 想要' : '想要'}
              </button>
            </div>

            {/* Purchase & Build info */}
            <div
              style={{
                background: 'rgba(30,41,59,0.45)',
                border: '1px solid #1e293b',
                borderRadius: 12,
                padding: 14,
                marginBottom: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={labelStyle}>購買日期</label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>購買平台</label>
                  <input
                    type="text"
                    list="purchase-place-options"
                    value={purchasePlace}
                    onChange={(e) => setPurchasePlace(e.target.value)}
                    placeholder="例：淘寶 / 模型店 / PB"
                    style={inputStyle}
                  />
                  <datalist id="purchase-place-options">
                    {PURCHASE_PLACE_SUGGESTIONS.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={labelStyle}>入手價錢</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={purchasePrice}
                      onChange={(e) => setPurchasePrice(e.target.value)}
                      placeholder="輸入金額"
                      style={{ ...inputStyle, flex: 1 }}
                    />
                    <select
                      value={purchaseCurrency}
                      onChange={(e) => setPurchaseCurrency(e.target.value as CurrencyType)}
                      style={{ ...inputStyle, width: 78 }}
                    >
                      <option value="HKD">HKD</option>
                      <option value="RMB">RMB</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>完成日期</label>
                  <input
                    type="date"
                    value={builtDate}
                    onChange={(e) => setBuiltDate(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#cbd5e1', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={hasDecals}
                  onChange={(e) => setHasDecals(e.target.checked)}
                />
                已配水貼 / 補品
              </label>
            </div>

            {/* Rating */}
            <div style={{ marginBottom: 14 }}>
              <p style={{ margin: '0 0 6px', fontSize: 12, color: '#94a3b8' }}>評分</p>
              <div style={{ display: 'flex', gap: 6 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    onClick={() => setRating(star === rating ? 0 : star)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 24, color: star <= rating ? '#fbbf24' : '#334155' }}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>

            {/* Notes */}
            <div style={{ marginBottom: 18 }}>
              <p style={{ margin: '0 0 6px', fontSize: 12, color: '#94a3b8' }}>備註</p>
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="組裝心得、補色記錄、購買資訊..."
                rows={3}
                style={{ ...inputStyle, resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={handleSavePersonal}
                style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 600, background: '#0891b2', color: 'white' }}
              >
                儲存個人記錄
              </button>
              <button
                type="button"
                onClick={onClose}
                style={{ padding: '12px 20px', borderRadius: 8, border: '1px solid #334155', cursor: 'pointer', fontSize: 14, background: 'transparent', color: '#94a3b8' }}
              >
                關閉
              </button>
            </div>
          </>
        )}
      </div>

      {/* High-res Lightbox */}
      {lightboxOpen && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setLightboxOpen(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.94)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 200,
            padding: 20,
            cursor: 'zoom-out',
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxOpen(false);
            }}
            style={{
              position: 'fixed',
              top: 16,
              right: 20,
              background: 'rgba(30,41,59,0.9)',
              border: '1px solid #475569',
              color: '#f1f5f9',
              borderRadius: 999,
              width: 36,
              height: 36,
              fontSize: 20,
              cursor: 'pointer',
            }}
          >
            ×
          </button>
          <img
            src={kit.imgHigh || kit.imgSrc}
            alt={kit.nameZh || kit.nameEn}
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '92vw',
              maxHeight: '85vh',
              objectFit: 'contain',
              borderRadius: 12,
              background: '#0f172a',
              boxShadow: '0 20px 60px rgba(0,0,0,0.65)',
              cursor: 'default',
            }}
          />
          <p style={{ marginTop: 12, fontSize: 13, color: '#cbd5e1', textAlign: 'center' }}>
            {kit.nameZh || kit.nameJp || kit.nameEn}
          </p>
        </div>
      )}
    </div>
  );
}
