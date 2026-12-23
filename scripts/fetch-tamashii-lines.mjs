import fs from 'node:fs/promises';
import path from 'node:path';

const KITS_PATH = path.resolve(import.meta.dirname, '..', 'src', 'data', 'kits.json');

function inferChannel(item) {
  const title = item.title || '';
  if (/開催記念|TAMASHII NATION|イベント|STORE|EXPO|限定/i.test(title)) {
    return 'other_limited';
  }
  if (item.category === 'web' || /魂ウェブ/i.test(title)) {
    return 'pb';
  }
  return 'regular';
}

async function fetchBrand(brandCode) {
  const seen = new Set();
  const items = [];
  for (let page = 1; page <= 15; page++) {
    const url = `https://tamashiiweb.com/api/site-item/search_item.php?brandCode%5B%5D=${encodeURIComponent(brandCode)}&per_page=100&current_page=${page}`;
    const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!res.ok) break;
    const json = await res.json();
    const list = json.data || [];
    for (const item of list) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        items.push(item);
      }
    }
    const lastPage = json.pagination?.lastPage || 1;
    if (page >= lastPage) break;
  }
  return items;
}

function toKit(item, grade, idPrefix) {
  const releaseDate = String(item.releaseMonth || '');
  const yearMatch = releaseDate.match(/^(\d{4})/);
  const year = yearMatch ? Number(yearMatch[1]) : 0;
  const imgUrl = item.thumbnailImg
    ? item.thumbnailImg.startsWith('http')
      ? item.thumbnailImg
      : `https://tamashiiweb.com${item.thumbnailImg}`
    : '';
  const title = (item.title || '').trim();

  return {
    id: `${idPrefix}-${item.id}`,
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
    channel: inferChannel(item),
  };
}

async function main() {
  const [chogokinItems, gffmcItems] = await Promise.all([
    fetchBrand('chogokin'),
    fetchBrand('gundam_fix_figuration_metal'),
  ]);

  const kits = JSON.parse(await fs.readFile(KITS_PATH, 'utf8'));
  const filtered = kits.filter(
    (k) => k.grade !== '超合金' && k.grade !== 'GUNDAM FIX FIGURATION METAL COMPOSITE',
  );

  const chogokinKits = chogokinItems.map((i) => toKit(i, '超合金', 'cgk'));
  const gffmcKits = gffmcItems.map((i) =>
    toKit(i, 'GUNDAM FIX FIGURATION METAL COMPOSITE', 'gffmc'),
  );

  const next = [...filtered, ...chogokinKits, ...gffmcKits];
  await fs.writeFile(KITS_PATH, JSON.stringify(next));
  console.log(
    `Added 超合金: ${chogokinKits.length}, GFFMC: ${gffmcKits.length}. Total kits: ${next.length}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
