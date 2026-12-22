import fs from 'node:fs/promises';
import path from 'node:path';

const KITS_PATH = path.resolve(import.meta.dirname, '..', 'src', 'data', 'kits.json');

function stripWikiMarkup(s) {
  return s
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/\[https?:\/\/[^\s\]]+\s*([^\]]*)\]/g, '$1')
    .replace(/''+/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferChannel(text) {
  if (/tamashii\s*nation|event|expo|festival|store\s*limited|魂ネイション|限定/i.test(text)) {
    return 'other_limited';
  }
  if (/tamashii\s*web|p-bandai|premium\s*bandai|魂ウェブ/i.test(text)) {
    return 'pb';
  }
  return 'regular';
}

function parseReleaseDate(text) {
  const m = text.match(/\b(20\d{2})\s*[-\/]?\s*(January|February|March|April|May|June|July|August|September|October|November|December|\d{1,2})?/i);
  if (!m) return { year: 0, releaseDate: '' };
  const year = Number(m[1]);
  const months = {
    january: '01',
    february: '02',
    march: '03',
    april: '04',
    may: '05',
    june: '06',
    july: '07',
    august: '08',
    september: '09',
    october: '10',
    november: '11',
    december: '12',
  };
  let mm = '';
  if (m[2]) {
    const lower = m[2].toLowerCase();
    mm = months[lower] || String(Number(m[2])).padStart(2, '0');
  }
  return {
    year,
    releaseDate: mm ? `${year}-${mm}` : String(year),
  };
}

async function main() {
  const url =
    'https://gundam.fandom.com/api.php?action=parse&page=Metal_Build&redirects=1&prop=wikitext&format=json';
  const res = await fetch(url, { headers: { 'user-agent': 'GunplaBase/1.0' } });
  if (!res.ok) throw new Error(`Failed to fetch Metal_Build: ${res.status}`);
  const data = await res.json();
  const wikitext = data?.parse?.wikitext?.['*'] || '';

  const kits = JSON.parse(await fs.readFile(KITS_PATH, 'utf8'));
  const existingIds = new Set(kits.map((k) => k.id));

  const blocks = wikitext.split(/\n\|-\s*(?:\n|$)/);
  const added = [];
  let idx = 1;

  for (const block of blocks) {
    const yenMatch = block.match(/¥\s*([\d,]+)/);
    if (!yenMatch) continue;
    const priceYen = Number(yenMatch[1].replace(/,/g, ''));
    if (!Number.isFinite(priceYen) || priceYen <= 0) continue;

    const cells = block
      .split(/\n\||\s\|\|\s/)
      .map((c) => stripWikiMarkup(c))
      .filter(Boolean);

    if (cells.length < 2) continue;
    const nameEn = cells[0].replace(/^METAL BUILD\s+/i, '').trim();
    if (!nameEn || nameEn.length < 2) continue;

    const fullName = `METAL BUILD ${nameEn}`;
    const series = cells.find((c) => /gundam|seed|00|wing|astral|f91|crossbone|eva/i.test(c) && c !== cells[0]) || '';
    const dateCell = cells.find((c) => /\b20\d{2}\b/.test(c)) || block;
    const { year, releaseDate } = parseReleaseDate(dateCell);
    const channel = inferChannel(block);

    const id = `mb-${String(idx).padStart(3, '0')}`;
    idx++;
    if (existingIds.has(id)) continue;

    added.push({
      id,
      code: '',
      nameEn: fullName,
      nameZh: fullName,
      nameJp: fullName,
      imgSrc: '',
      imgHigh: '',
      series,
      seriesZh: series,
      year,
      priceYen,
      tags: ['METAL BUILD'],
      grade: 'METAL BUILD',
      brand: 'METAL BUILD',
      releaseDate,
      channel,
    });
  }

  const next = [...kits, ...added];
  await fs.writeFile(KITS_PATH, JSON.stringify(next));
  console.log(`Added ${added.length} METAL BUILD items. Total kits: ${next.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
