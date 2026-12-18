const BASE = import.meta.env.BASE_URL;

export interface SeriesLogoInfo {
  src?: string;
  label: string;
  darkBg?: boolean;
  accent: string;
}

const SERIES_LOGO_FILES: Record<string, { file: string; darkBg?: boolean; accent: string }> = {
  '機動戦士ガンダム': { file: 'msg.png', accent: '#ef4444' },
  '機動戰士高達': { file: 'msg.png', accent: '#ef4444' },
  '機動戦士Zガンダム': { file: 'zeta.png', accent: '#0ea5e9' },
  '機動戰士Z高達': { file: 'zeta.png', accent: '#0ea5e9' },
  '機動戦士ガンダムZZ': { file: 'zz.png', accent: '#3b82f6' },
  '機動戰士高達ZZ': { file: 'zz.png', accent: '#3b82f6' },
  '機動戦士ガンダム 逆襲のシャア': { file: 'cca.png', accent: '#dc2626' },
  '逆襲的夏亞': { file: 'cca.png', accent: '#dc2626' },
  '機動戦士ガンダムUC': { file: 'uc.png', accent: '#b91c1c' },
  '獨角獸高達': { file: 'uc.png', accent: '#b91c1c' },
  '機動戦士ガンダムNT': { file: 'nt.png', accent: '#f59e0b' },
  '機動戦士ガンダムNT（ナラティブ）': { file: 'nt.png', accent: '#f59e0b' },
  '敘事者高達': { file: 'nt.png', accent: '#f59e0b' },
  '敘事者高達 NT': { file: 'nt.png', accent: '#f59e0b' },
  '機動戦士ガンダム サンダーボルト': { file: 'thunderbolt.png', accent: '#64748b' },
  '雷霆宙域': { file: 'thunderbolt.png', accent: '#64748b' },
  '機動戦士ガンダム THE ORIGIN': { file: 'origin.png', accent: '#2563eb' },
  'THE ORIGIN': { file: 'origin.png', accent: '#2563eb' },
  '機動戦士ガンダム0080 ポケットの中の戦争': { file: '0080.png', accent: '#dc2626' },
  '0080 口袋中的戰爭': { file: '0080.png', accent: '#dc2626' },
  '機動戦士ガンダム0083 STARDUST MEMORY': { file: '0083.png', accent: '#dc2626' },
  '機動戦士ガンダム 0083 STARDUST MEMORY': { file: '0083.png', accent: '#dc2626' },
  '0083 星塵回憶': { file: '0083.png', accent: '#dc2626' },
  '機動戦士ガンダムF91': { file: 'f91.png', accent: '#ef4444' },
  'F91': { file: 'f91.png', accent: '#ef4444' },
  '機動戦士Vガンダム': { file: 'victory.png', accent: '#eab308' },
  'V高達': { file: 'victory.png', accent: '#eab308' },
  '機動戦士ガンダム 閃光のハサウェイ': { file: 'hathaway.png', accent: '#60a5fa' },
  '閃光的哈薩韋': { file: 'hathaway.png', accent: '#60a5fa' },
  '機動戦士ガンダム ククルス・ドアンの島': { file: 'doan.png', accent: '#a16207' },
  '庫克羅斯・德安之島': { file: 'doan.png', accent: '#a16207' },
  '機動戦士ガンダム 復讐のレクイエム': { file: 'rfv.png', darkBg: true, accent: '#94a3b8' },
  '復仇的安魂曲': { file: 'rfv.png', darkBg: true, accent: '#94a3b8' },
  'ガンダム・センチネル': { file: 'sentinel.png', accent: '#3b82f6' },
  '高達前哨戰 Sentinel': { file: 'sentinel.png', accent: '#3b82f6' },
  '機動戦士ガンダム SEED': { file: 'seed.png', accent: '#0284c7' },
  '機動戦士ガンダムSEED': { file: 'seed.png', accent: '#0284c7' },
  'SEED': { file: 'seed.png', accent: '#0284c7' },
  '機動戦士ガンダム SEED DESTINY': { file: 'seed-destiny.png', accent: '#a855f7' },
  '機動戦士ガンダムSEED DESTINY': { file: 'seed-destiny.png', accent: '#a855f7' },
  'SEED DESTINY': { file: 'seed-destiny.png', accent: '#a855f7' },
  '機動戦士ガンダム SEED FREEDOM': { file: 'seed-freedom.png', accent: '#ec4899' },
  '機動戦士ガンダムSEED FREEDOM': { file: 'seed-freedom.png', accent: '#ec4899' },
  'SEED FREEDOM': { file: 'seed-freedom.png', accent: '#ec4899' },
  '機動戦士ガンダム00': { file: '00.png', accent: '#10b981' },
  '高達00': { file: '00.png', accent: '#10b981' },
  '新機動戦記ガンダムW': { file: 'wing.png', accent: '#eab308' },
  '新機動戰記W': { file: 'wing.png', accent: '#eab308' },
  '新機動戦記ガンダムW Endless Waltz': { file: 'wing.png', accent: '#eab308' },
  'W Endless Waltz': { file: 'wing.png', accent: '#eab308' },
  '機動戦士ガンダム 鉄血のオルフェンズ': { file: 'ibo.png', accent: '#b91c1c' },
  '鐵血的孤兒': { file: 'ibo.png', accent: '#b91c1c' },
  '機動戦士ガンダム水星の魔女': { file: 'wfm.png', accent: '#06b6d4' },
  '機動戦士ガンダム 水星の魔女': { file: 'wfm.png', accent: '#06b6d4' },
  '水星的魔女': { file: 'wfm.png', accent: '#06b6d4' },
  '機動戦士ガンダムAGE': { file: 'age.png', accent: '#2563eb' },
  '高達AGE': { file: 'age.png', accent: '#2563eb' },
  '機動戦士ガンダムGのレコンギスタ': { file: 'greco.png', accent: '#ca8a04' },
  'ガンダム Gのレコンギスタ': { file: 'greco.png', accent: '#ca8a04' },
  'G之復國運動': { file: 'greco.png', accent: '#ca8a04' },
  '機動武闘伝Gガンダム': { file: 'ggundam.png', accent: '#2563eb' },
  'G高達': { file: 'ggundam.png', accent: '#2563eb' },
  '機動新世紀ガンダムＸ': { file: 'gx.png', accent: '#dc2626' },
  '機動新世紀高達X': { file: 'gx.png', accent: '#dc2626' },
  '∀ガンダム': { file: 'turna.png', accent: '#0284c7' },
  '∀高達': { file: 'turna.png', accent: '#0284c7' },
  '機動戦士Gundam GQuuuuuuX': { file: 'gquuuuuux.png', accent: '#64748b' },
  'GQuuuuuuX': { file: 'gquuuuuux.png', accent: '#64748b' },
  'ガンダムビルドファイターズ': { file: 'bf.png', accent: '#f97316' },
  'Build Fighters': { file: 'bf.png', accent: '#f97316' },
  'ガンダムビルドファイターズトライ': { file: 'bf.png', accent: '#f97316' },
  'Build Fighters Try': { file: 'bf.png', accent: '#f97316' },
  'ガンダムビルドメタバース': { file: 'bm.png', accent: '#06b6d4' },
  'Build Metaverse': { file: 'bm.png', accent: '#06b6d4' },
};

const FALLBACK_ACCENTS: Record<string, string> = {
  'ADVANCE OF Z': '#1d4ed8',
  '機動戦士クロスボーン・ガンダム': '#b91c1c',
  '海盜高達': '#b91c1c',
  'ガンダムビルドダイバーズ': '#0284c7',
  'Build Divers': '#0284c7',
  'ガンダムビルドダイバーズRe:RISE': '#0d9488',
  'Build Divers Re:RISE': '#0d9488',
  '機動戦士ガンダム 第08MS小隊': '#15803d',
  '第08MS小隊': '#15803d',
  'ガンダムMSV': '#475569',
  '高達 MSV': '#475569',
  'GUNDAM BREAKER BATTLOGUE': '#7c3aed',
  'Gundam Breaker Battlogue': '#7c3aed',
};

export function getSeriesLogo(series?: string, seriesZh?: string): SeriesLogoInfo | null {
  const label = seriesZh || series || '';
  if (!label) return null;

  const hit = (series && SERIES_LOGO_FILES[series]) || (seriesZh && SERIES_LOGO_FILES[seriesZh]);
  if (hit) {
    return {
      src: `${BASE}series/${hit.file}`,
      label,
      darkBg: hit.darkBg,
      accent: hit.accent,
    };
  }

  return {
    label,
    accent: (series && FALLBACK_ACCENTS[series]) || (seriesZh && FALLBACK_ACCENTS[seriesZh]) || '#0891b2',
  };
}
