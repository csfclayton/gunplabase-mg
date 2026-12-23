import fs from 'node:fs/promises';
import path from 'node:path';

const KITS_PATH = path.resolve(import.meta.dirname, '..', 'src', 'data', 'kits.json');

const NON_GUNDAM_RE =
  /エヴァンゲリオン|EVANGELION|マジンガー|MAZINGER|グレンダイザー|アーバレスト|レーバテイン|ガーンズバック|ランページ|紅蓮|ランスロット|蜃気楼|ヴェルビン|サーバイン|DRAGON SCALE|ゴジラ/i;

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

async function fetchAllTamashiiMetalBuild() {
  const seen = new Set();
  const items = [];
  for (let page = 1; page <= 10; page++) {
    const url = `https://tamashiiweb.com/api/site-item/search_item.php?brandCode%5B%5D=metal_build&per_page=100&current_page=${page}`;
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

async function main() {
  const tamashiiItems = await fetchAllTamashiiMetalBuild();
  const gundamMbItems = tamashiiItems.filter((item) => !NON_GUNDAM_RE.test(item.title || ''));

  const kits = JSON.parse(await fs.readFile(KITS_PATH, 'utf8'));
  const nonMbKits = kits.filter((k) => k.grade !== 'METAL BUILD');

  const mbKits = gundamMbItems.map((item) => {
    const releaseDate = String(item.releaseMonth || '');
    const yearMatch = releaseDate.match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : 0;
    const imgUrl = item.thumbnailImg
      ? item.thumbnailImg.startsWith('http')
        ? item.thumbnailImg
        : `https://tamashiiweb.com${item.thumbnailImg}`
      : '';
    const title = (item.title || '').trim();
    const fullName = /^METAL BUILD/i.test(title) ? title : `METAL BUILD ${title}`;

    return {
      id: `mb-${item.id}`,
      code: item.tamashiiWebId ? String(item.tamashiiWebId) : String(item.id),
      nameEn: fullName,
      nameZh: fullName,
      nameJp: fullName,
      imgSrc: imgUrl,
      imgHigh: imgUrl,
      series: '',
      seriesZh: '',
      year,
      priceYen: Number(item.price) || 0,
      tags: ['METAL BUILD'],
      grade: 'METAL BUILD',
      brand: 'METAL BUILD',
      releaseDate,
      channel: inferChannel(item),
    };
  });

  const next = [...nonMbKits, ...mbKits];
  await fs.writeFile(KITS_PATH, JSON.stringify(next));
  console.log(
    `Replaced METAL BUILD with ${mbKits.length} official Gundam items from tamashiiweb.com. Total kits: ${next.length}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
