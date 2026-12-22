import type { Kit } from '../types';
import { getReleaseChannel } from './releaseChannel';
import { inferTags, toSeriesZh } from './seriesMap';

const TARGET_BRANDS = new Set([
  'MG',
  'MGEX',
  'MGSD',
  'RG',
  'HG',
  'HGUC',
  'ENTRY GRADE',
  'RE/100',
  'FULL MECHANICS',
  'Figure-rise Standard',
]);

function mapGrade(brand: string): string {
  if (brand === 'MGSD') return 'MGSD';
  if (brand === 'MGEX') return 'MGEX';
  if (brand === 'MG') return 'MG';
  if (brand === 'RG') return 'RG';
  if (brand === 'RE/100') return 'RE/100';
  if (brand === 'FULL MECHANICS') return 'FM';
  if (brand === 'Figure-rise Standard') return 'FRS';
  return 'HG';
}

function gradePrefix(grade: string): string {
  if (grade === 'MGEX' || grade === 'MGSD' || grade === 'MG') return 'mg';
  if (grade === 'RG') return 'rg';
  if (grade === 'RE/100') return 're';
  if (grade === 'FM') return 'fm';
  if (grade === 'FRS') return 'frs';
  return 'hg';
}

export async function fetchNewKitsFromGunplaFyi(
  existingKits: Kit[],
): Promise<{ added: Kit[]; totalRemote: number }> {
  const homeRes = await fetch('https://gunpla.fyi/');
  if (!homeRes.ok) throw new Error(`無法連線到 gunpla.fyi (${homeRes.status})`);
  const homeHtml = await homeRes.text();

  const appMatch = homeHtml.match(/\/_app\/immutable\/entry\/app\.[A-Za-z0-9_-]+\.js/);
  if (!appMatch) throw new Error('找不到 gunpla.fyi 資料索引');

  const appRes = await fetch(`https://gunpla.fyi${appMatch[0]}`);
  if (!appRes.ok) throw new Error(`讀取索引失敗 (${appRes.status})`);
  const appJs = await appRes.text();

  const nodeMatch = appJs.match(/nodes\/2\.[A-Za-z0-9_-]+\.js/);
  if (!nodeMatch) throw new Error('找不到 gunpla.fyi 模型清單');

  const nodeRes = await fetch(`https://gunpla.fyi/_app/immutable/${nodeMatch[0]}`);
  if (!nodeRes.ok) throw new Error(`讀取模型清單失敗 (${nodeRes.status})`);
  const nodeJs = await nodeRes.text();

  const objRe =
    /\{"?id"?:"([^"]+)","?nameJp"?:"((?:\\.|[^"\\])*)","?nameEn"?:"((?:\\.|[^"\\])*)","?partNo"?:"((?:\\.|[^"\\])*)","?releaseDate"?:"((?:\\.|[^"\\])*)","?brand"?:"((?:\\.|[^"\\])*)","?series"?:"((?:\\.|[^"\\])*)"\}/g;

  const existingIds = new Set(existingKits.map((k) => k.id));
  const existingRawIds = new Set(existingKits.map((k) => String(k.id).split('-').pop()));

  const added: Kit[] = [];
  let totalRemote = 0;

  const decode = (s: string) => {
    try {
      return JSON.parse(`"${s}"`) as string;
    } catch {
      return s;
    }
  };

  let m: RegExpExecArray | null;
  while ((m = objRe.exec(nodeJs)) !== null) {
    totalRemote++;
    const rawId = m[1];
    const brand = decode(m[6]);
    if (!TARGET_BRANDS.has(brand)) continue;

    const grade = mapGrade(brand);
    const id = `${gradePrefix(grade)}-${rawId}`;
    if (existingIds.has(id) || existingRawIds.has(rawId)) continue;

    const nameJp = decode(m[2]);
    const nameEn = decode(m[3]);
    const partNo = decode(m[4]);
    const releaseDate = decode(m[5]);
    const series = decode(m[7]);
    const yearMatch = releaseDate.match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : 0;

    const kit: Kit = {
      id,
      code: partNo,
      nameEn,
      nameZh: nameJp || nameEn,
      nameJp,
      imgSrc: `https://gunpla.fyi/images/boxarts/${rawId}.jpeg`,
      imgHigh: `https://gunpla.fyi/images/boxarts/${rawId}.jpeg`,
      series,
      seriesZh: toSeriesZh(series),
      year,
      priceYen: 0,
      tags: inferTags({ series, nameJp, nameEn, brand, grade }),
      grade,
      brand,
      releaseDate,
    };
    kit.channel = getReleaseChannel(kit);
    added.push(kit);
  }

  return { added, totalRemote };
}
