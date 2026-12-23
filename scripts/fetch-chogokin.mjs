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
  for (let page = 1; page <= 10; page++) {
    const url = `https://tamashiiweb.com/api/site-item/search_item.php?brandCode%5B%5D=${brandCode}&per_page=100&current_page=${page}`;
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

const GUNDAM_CHOGOKIN_RE =
  /ガンダム|gundam|ザク|zaku|サザビ|sazabi|ν|ユニコーン|unicorn|フリーダム|freedom|ストライク|strike|マイティー|キャリバーン|エアリアル|aerial|RX-78|MSN-|ZGMF-|ASW-|XVX-/i;

async function main() {
  const socItems = await fetchBrand('chogokintamashii');
  const chogokinAll = await fetchBrand('chogokin');
  const gundamChogokin = chogokinAll.filter((i) => GUNDAM_CHOGOKIN_RE.test(i.title || ''));

  const kits = JSON.parse(await fs.readFile(KITS_PATH, 'utf8'));
  const nonSocKits = kits.filter((k) => k.grade !== '超合金魂');

  const toKit = (item, prefix, defaultTag) => {
    const releaseDate = String(item.releaseMonth || '');
    const yearMatch = releaseDate.match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : 0;
    const imgUrl = item.thumbnailImg
      ? item.thumbnailImg.startsWith('http')
        ? item.thumbnailImg
        : `https://tamashiiweb.com${item.thumbnailImg}`
      : '';
    const title = (item.title || '').trim();
    const fullName =
      prefix === 'soc' && !/^超合金魂/.test(title)
        ? `超合金魂 ${title}`
        : prefix === 'cg' && !/^超合金/.test(title)
          ? `超合金 ${title}`
          : title;

    return {
      id: `${prefix}-${item.id}`,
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
      tags: [defaultTag],
      grade: '超合金魂',
      brand: defaultTag,
      releaseDate,
      channel: inferChannel(item),
    };
  };

  const socKits = [
    ...socItems.map((i) => toKit(i, 'soc', '超合金魂')),
    ...gundamChogokin.map((i) => toKit(i, 'cg', '超合金')),
  ];

  const next = [...nonSocKits, ...socKits];
  await fs.writeFile(KITS_PATH, JSON.stringify(next));
  console.log(
    `Added ${socItems.length} 超合金魂 + ${gundamChogokin.length} 高達超合金 = ${socKits.length}. Total kits: ${next.length}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
