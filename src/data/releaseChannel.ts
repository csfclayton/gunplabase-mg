import type { Kit, ReleaseChannel } from '../types';

export const RELEASE_CHANNELS: readonly ReleaseChannel[] = [
  'regular',
  'pb',
  'gundam_base',
  'other_limited',
] as const;

export const CHANNEL_META: Record<
  ReleaseChannel,
  { label: string; shortLabel: string; bg: string; color: string; border: string }
> = {
  regular: {
    label: '通販',
    shortLabel: '通販',
    bg: 'rgba(15, 23, 42, 0.85)',
    color: '#cbd5e1',
    border: 'rgba(148, 163, 184, 0.35)',
  },
  pb: {
    label: 'PB',
    shortLabel: 'PB',
    bg: 'rgba(109, 40, 217, 0.88)',
    color: '#f3e8ff',
    border: 'rgba(167, 139, 250, 0.55)',
  },
  gundam_base: {
    label: 'GUNDAM BASE',
    shortLabel: 'GB限定',
    bg: 'rgba(2, 132, 199, 0.9)',
    color: '#e0f2fe',
    border: 'rgba(56, 189, 248, 0.6)',
  },
  other_limited: {
    label: '其他限定',
    shortLabel: '其他限定',
    bg: 'rgba(180, 83, 9, 0.9)',
    color: '#fef3c7',
    border: 'rgba(251, 191, 36, 0.55)',
  },
};

const GUNDAM_BASE_RE = /ガンダム[ベべ]ース|GUNDAM BASE/i;
const OTHER_LIMITED_RE =
  /SIDE-F|RX-93ff|MSN-04FF|EXPO2025|RX-78F00\/E|ドバイ国際博覧会|浮世絵パッケージ|初音ミク|APEX LEGENDS|ケロロ仕様|リサーキュレーションカラー|メカニカルクリア|徳川家康/i;
const EARLY_PB_RE = /重力戦線イメージカラー|ドライツバーク.*スペシャルコーティング/i;

/** Infer release channel from kit name and releaseDate format. */
export function getReleaseChannel(kit: Kit): ReleaseChannel {
  if (kit.channel) return kit.channel;

  const text = [kit.nameJp, kit.nameEn, kit.nameZh].filter(Boolean).join(' ');
  if (GUNDAM_BASE_RE.test(text)) return 'gundam_base';
  if (OTHER_LIMITED_RE.test(text)) return 'other_limited';
  if (EARLY_PB_RE.test(text)) return 'pb';

  const date = kit.releaseDate || '';
  if ((kit.year || 0) >= 2010 && /^\d{4}-\d{2}$/.test(date)) {
    return 'pb';
  }

  return 'regular';
}
