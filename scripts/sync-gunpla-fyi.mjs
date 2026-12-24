import fs from 'node:fs/promises';
import path from 'node:path';

const KITS_PATH = path.resolve(import.meta.dirname, '..', 'src', 'data', 'kits.json');
const TAMASHII_BRANDS = [
  { brandCode: 'metal_build', grade: 'METAL BUILD', prefix: 'mb' },
  { brandCode: 'chogokintamashii', grade: '超合金魂', prefix: 'soc' },
  { brandCode: 'chogokin', grade: '超合金', prefix: 'cgk' },
  { brandCode: 'gundam_fix_figuration_metal', grade: 'GUNDAM FIX FIGURATION METAL COMPOSITE', prefix: 'gffmc' },
];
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

function mapGrade(brand) {
  if (brand === 'MGSD') return 'MGSD';
  if (brand === 'MGEX') return 'MGEX';
  if (brand === 'MG') return 'MG';
  if (brand === 'RG') return 'RG';
  if (brand === 'RE/100') return 'RE/100';
  if (brand === 'FULL MECHANICS') return 'FM';
  if (brand === 'Figure-rise Standard') return 'FRS';
  return 'HG';
}

function gradePrefix(grade) {
  if (grade === 'MGEX' || grade === 'MGSD' || grade === 'MG') return 'mg';
  if (grade === 'RG') return 'rg';
  if (grade === 'RE/100') return 're';
  if (grade === 'FM') return 'fm';
  if (grade === 'FRS') return 'frs';
  return 'hg';
}

function inferTags(item, grade) {
  const tags = [grade];
  const text = `${item.series || ''} ${item.nameJp || ''} ${item.nameEn || ''}`.toLowerCase();
  if (/ver\.?\s*ka|ヴァーカ/i.test(text)) tags.push('Ver.Ka');
  if (/ユニコーン|unicorn/.test(text)) tags.push('獨角獸');
  if (/νガンダム|nu gundam/.test(text)) tags.push('ν高達');
  if (/サザビ|sazabi/.test(text)) tags.push('沙薩比');
  if (/シャア|char/.test(text)) tags.push('夏亞');
  if (/ザク|zaku/.test(text)) tags.push('渣古');
  if (/フリーダム|freedom/.test(text)) tags.push('自由');
  if (/ストライク|strike/.test(text)) tags.push('攻擊');
  if (/バルバトス|barbatos/.test(text)) tags.push('鐵血');
  if (/ウイング|wing/.test(text)) tags.push('飛翼');
  if (/エクシア|exia/.test(text)) tags.push('00');
  if (/エアリアル|aerial/.test(text)) tags.push('水星');
  return [...new Set(tags)];
}

async function fetchGunplaFyiProducts() {
  const homeRes = await fetch('https://gunpla.fyi/', {
    headers: { 'user-agent': 'GunplaBase-Sync/1.0' },
  });
  if (!homeRes.ok) throw new Error(`Failed to fetch gunpla.fyi: ${homeRes.status}`);
  const homeHtml = await homeRes.text();

  const appMatch = homeHtml.match(/\/_app\/immutable\/entry\/app\.[A-Za-z0-9_-]+\.js/);
  if (!appMatch) throw new Error('Could not find SvelteKit app chunk on gunpla.fyi');

  const appRes = await fetch(`https://gunpla.fyi${appMatch[0]}`);
  if (!appRes.ok) throw new Error(`Failed to fetch app chunk: ${appRes.status}`);
  const appJs = await appRes.text();

  const nodeMatch = appJs.match(/nodes\/2\.[A-Za-z0-9_-]+\.js/);
  if (!nodeMatch) throw new Error('Could not find nodes/2 chunk in app.js');

  const nodeRes = await fetch(`https://gunpla.fyi/_app/immutable/${nodeMatch[0]}`);
  if (!nodeRes.ok) throw new Error(`Failed to fetch nodes/2 chunk: ${nodeRes.status}`);
  const nodeJs = await nodeRes.text();

  // Extract product objects: {id:"...",nameJp:"...",nameEn:"...",partNo:"...",releaseDate:"...",brand:"...",series:"..."}
  const products = [];
  const objRe =
    /\{"?id"?:"([^"]+)","?nameJp"?:"((?:\\.|[^"\\])*)","?nameEn"?:"((?:\\.|[^"\\])*)","?partNo"?:"((?:\\.|[^"\\])*)","?releaseDate"?:"((?:\\.|[^"\\])*)","?brand"?:"((?:\\.|[^"\\])*)","?series"?:"((?:\\.|[^"\\])*)"\}/g;

  let m;
  while ((m = objRe.exec(nodeJs)) !== null) {
    const decode = (s) => {
      try {
        return JSON.parse(`"${s}"`);
      } catch {
        return s;
      }
    };
    products.push({
      id: m[1],
      nameJp: decode(m[2]),
      nameEn: decode(m[3]),
      partNo: decode(m[4]),
      releaseDate: decode(m[5]),
      brand: decode(m[6]),
      series: decode(m[7]),
    });
  }

  return products;
}

function inferTamashiiChannel(item) {
  const title = item.title || '';
  if (/開催記念|TAMASHII NATION|イベント|STORE|EXPO|限定/i.test(title)) {
    return 'other_limited';
  }
  if (item.category === 'web' || /魂ウェブ/i.test(title)) {
    return 'pb';
  }
  return 'regular';
}

async function fetchTamashiiNewItems(existingIds) {
  const added = [];
  for (const { brandCode, grade, prefix } of TAMASHII_BRANDS) {
    for (let page = 1; page <= 15; page++) {
      const url = `https://tamashiiweb.com/api/site-item/search_item.php?brandCode%5B%5D=${encodeURIComponent(brandCode)}&per_page=100&current_page=${page}`;
      const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
      if (!res.ok) break;
      const json = await res.json();
      const list = json.data || [];
      for (const item of list) {
        const id = `${prefix}-${item.id}`;
        if (existingIds.has(id)) continue;
        existingIds.add(id);
        const releaseDate = String(item.releaseMonth || '');
        const yearMatch = releaseDate.match(/^(\d{4})/);
        const year = yearMatch ? Number(yearMatch[1]) : 0;
        const imgUrl = item.thumbnailImg
          ? item.thumbnailImg.startsWith('http')
            ? item.thumbnailImg
            : `https://tamashiiweb.com${item.thumbnailImg}`
          : '';
        const title = (item.title || '').trim();
        added.push({
          id,
          code: item.tamashiiWebId ? String(item.tamashiiWebId) : String(item.id),
          nameEn: title,
          nameZh: title,
          nameJp: title,
          imgSrc: imgUrl,
          imgHigh: imgUrl,
          series: '',
          seriesZh: '',
          year,
          priceYen: Number(item.price) || 0,
          tags: [grade],
          grade,
          brand: grade,
          releaseDate,
          channel: inferTamashiiChannel(item),
        });
      }
      const lastPage = json.pagination?.lastPage || 1;
      if (page >= lastPage) break;
    }
  }
  return added;
}

async function main() {
  const existing = JSON.parse(await fs.readFile(KITS_PATH, 'utf8'));
  const existingIds = new Set(existing.map((k) => k.id));
  const existingRawIds = new Set(existing.map((k) => String(k.id).split('-').pop()));

  const remoteProducts = await fetchGunplaFyiProducts();
  console.log(`Fetched ${remoteProducts.length} products from gunpla.fyi.`);

  const added = [];
  for (const p of remoteProducts) {
    if (!TARGET_BRANDS.has(p.brand)) continue;
    const grade = mapGrade(p.brand);
    const id = `${gradePrefix(grade)}-${p.id}`;

    // Never overwrite or duplicate existing kits
    if (existingIds.has(id) || existingRawIds.has(p.id)) continue;

    const yearMatch = (p.releaseDate || '').match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : 0;

    added.push({
      id,
      code: p.partNo || '',
      nameEn: p.nameEn || '',
      nameZh: p.nameJp || p.nameEn || '',
      nameJp: p.nameJp || '',
      imgSrc: `https://gunpla.fyi/images/boxarts/${p.id}.jpeg`,
      imgHigh: `https://gunpla.fyi/images/boxarts/${p.id}.jpeg`,
      series: p.series || '',
      seriesZh: p.series || '',
      year,
      priceYen: 0,
      tags: inferTags(p, grade),
      grade,
      brand: p.brand,
      releaseDate: p.releaseDate || '',
    });
  }

  const tamashiiAdded = await fetchTamashiiNewItems(existingIds);
  const allAdded = [...added, ...tamashiiAdded];

  if (allAdded.length === 0) {
    console.log('No new kits found on gunpla.fyi or tamashiiweb.com.');
    return;
  }

  const next = [...allAdded, ...existing];
  await fs.writeFile(KITS_PATH, JSON.stringify(next));
  console.log(
    `Added ${added.length} from gunpla.fyi and ${tamashiiAdded.length} from tamashiiweb.com. Total: ${next.length}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
