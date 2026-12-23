import type { ReleaseChannel } from '../types';
import { CHANNEL_META } from '../data/releaseChannel';
import { getSeriesLogo } from '../data/seriesLogos';

const BASE = import.meta.env.BASE_URL;

export const GRADE_LOGO: Record<string, string> = {
  MG: `${BASE}grades/mg.jpg`,
  MGEX: `${BASE}grades/mgex.png`,
  MGSD: `${BASE}grades/mgsd.png`,
  HG: `${BASE}grades/hg.jpg`,
  RG: `${BASE}grades/rg.jpg`,
  'RE/100': `${BASE}grades/re.jpg`,
  FM: `${BASE}grades/fm.jpg`,
  FRS: `${BASE}grades/frs.jpg`,
  'METAL BUILD': `${BASE}grades/mb.jpg`,
  '超合金魂': `${BASE}grades/chogokinsoul.jpg`,
  '超合金': `${BASE}grades/chogokin.jpg`,
  'GUNDAM FIX FIGURATION METAL COMPOSITE': `${BASE}grades/gff.jpg`,
};

export const GRADE_LABEL: Record<string, string> = {
  MG: 'MG',
  MGEX: 'MGEX',
  MGSD: 'MGSD',
  RG: 'RG',
  HG: 'HG',
  'RE/100': 'RE/100',
  FM: 'Full Mech',
  FRS: 'Figure-rise',
  'METAL BUILD': 'METAL BUILD',
  '超合金魂': '超合金魂',
  '超合金': '超合金',
  'GUNDAM FIX FIGURATION METAL COMPOSITE': 'GFFMC',
};

export function GradeBadge({ grade, height = 20 }: { grade: string; height?: number }) {
  const src = GRADE_LOGO[grade];
  if (src) {
    return (
      <img
        src={src}
        alt={grade}
        style={{
          height,
          width: 'auto',
          maxWidth: 96,
          objectFit: 'contain',
          display: 'block',
          borderRadius: 3,
          background: 'rgba(0,0,0,0.42)',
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
        background: grade === 'METAL BUILD' ? 'linear-gradient(135deg, #b45309, #eab308)' : '#475569',
        color: grade === 'METAL BUILD' ? '#0f172a' : 'white',
        letterSpacing: grade === 'METAL BUILD' ? '0.02em' : undefined,
      }}
    >
      {GRADE_LABEL[grade] || grade}
    </span>
  );
}

export function ChannelBadge({ channel, full = false }: { channel: ReleaseChannel; full?: boolean }) {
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

export function SeriesLogo({
  series,
  seriesZh,
  height = 28,
}: {
  series?: string;
  seriesZh?: string;
  height?: number;
}) {
  const info = getSeriesLogo(series, seriesZh);
  if (!info) return null;

  if (info.src) {
    return (
      <div
        title={info.label}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '3px 7px',
          borderRadius: 6,
          background: info.darkBg ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.94)',
          border: `1px solid ${info.darkBg ? 'rgba(148,163,184,0.35)' : 'rgba(255,255,255,0.2)'}`,
          maxWidth: '100%',
        }}
      >
        <img
          src={info.src}
          alt={info.label}
          style={{
            height,
            width: 'auto',
            maxWidth: Math.round(height * 3.8),
            objectFit: 'contain',
            display: 'block',
          }}
        />
      </div>
    );
  }

  return (
    <span
      style={{
        display: 'inline-block',
        fontSize: 11,
        fontWeight: 600,
        padding: '3px 8px',
        borderRadius: 6,
        background: 'rgba(15, 23, 42, 0.85)',
        color: '#e2e8f0',
        borderLeft: `3px solid ${info.accent}`,
        borderTop: '1px solid #334155',
        borderRight: '1px solid #334155',
        borderBottom: '1px solid #334155',
      }}
    >
      {info.label}
    </span>
  );
}
