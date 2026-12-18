import fs from 'node:fs/promises';
import path from 'node:path';

const KITS_PATH = path.resolve(import.meta.dirname, '..', 'src', 'data', 'kits.json');

const PAGE_SPECS = [
  { page: 'Master_Grade', grades: ['MG', 'MGEX'] },
  { page: 'Master_Grade_SD', grades: ['MGSD'] },
  { page: 'Real_Grade', grades: ['RG'] },
  { page: 'Reborn-One_Hundred', grades: ['RE/100'] },
  { page: 'Full_Mechanics', grades: ['FM'] },
  { page: 'Entry_Grade', grades: ['HG'] },
  { page: 'Figure-rise_Standard', grades: ['FRS'] },
  { page: 'High_Grade_Universal_Century', grades: ['HG'] },
  { page: 'High_Grade_Gundam_SEED', grades: ['HG'] },
  { page: 'High_Grade_Gundam_00', grades: ['HG'] },
  { page: 'High_Grade_IRON-BLOODED_ORPHANS', grades: ['HG'] },
  { page: 'High_Grade_the_Witch_from_Mercury', grades: ['HG'] },
  { page: 'High_Grade_Build_Fighters', grades: ['HG'] },
  { page: 'High_Grade_Build_Divers', grades: ['HG'] },
  { page: 'High_Grade_Build_Divers_Re:RISE', grades: ['HG'] },
  { page: 'High_Grade_Gundam_AGE', grades: ['HG'] },
  { page: 'High_Grade_Gundam_The_Origin', grades: ['HG'] },
  { page: 'High_Grade_Gundam_Thunderbolt', grades: ['HG'] },
  { page: 'High_Grade_Reconguista_in_G', grades: ['HG'] },
  { page: 'High_Grade_Gundam_Breaker_Battlogue', grades: ['HG'] },
  { page: 'High_Grade_Gundam_Build_Metaverse', grades: ['HG'] },
  { page: 'High_Grade_Mobile_Suit_Gundam_GQuuuuuuX', grades: ['HG'] },
  { page: "High_Grade_Mobile_Suit_Gundam:_Cucuruz_Doan's_Island", grades: ['HG'] },
  { page: 'High_Grade_Mobile_Suit_Gundam:_The_08th_MS_Team', grades: ['HG'] },
  { page: 'High_Grade_After_Colony', grades: ['HG'] },
  { page: 'High_Grade_After_War', grades: ['HG'] },
  { page: 'High_Grade_Future_Century', grades: ['HG'] },
  { page: 'High_Grade_Gundam_Wing_Dual_Story_G-Unit', grades: ['HG'] },
  { page: 'High_Grade_Beyond_Global', grades: ['HG'] },
  { page: 'High_Grade_Build_Custom', grades: ['HG'] },
  { page: 'High_Grade_Gunpla_Builders', grades: ['HG'] },
  { page: 'High_Grade_Ver.G30th', grades: ['HG'] },
  { page: 'The_Gundam_Base_Tokyo', grades: null },
  { page: 'Gundam_Side-F', grades: null },
  { page: 'Premium_Bandai', grades: null },
];

function stripWikiMarkup(s) {
  return s
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/\[https?:\/\/[^\s\]]+\s*([^\]]*)\]/g, '$1')
    .replace(/''+/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeName(s) {
  return (s || '')
    .toUpperCase()
    .replace(
      /^(?:MGEX|MGSD|MG|RG|HGUC|HGCE|HGAC|HGAW|HGFC|HGIBO|HGBF|HGBD|HG|EG|ENTRY GRADE|RE\/100|FULL MECHANICS|FM|FIGURE-RISE STANDARD)\s*/i,
      '',
    )
    .replace(/1\/100|1\/144|1\/60/g, '')
    .replace(/THE GUNDAM BASE LIMITED/g, 'GUNDAM BASE LIMITED')
    .replace(/[^A-Z0-9]/g, '');
}

function stripMsModelCode(s) {
  return (s || '')
    .replace(/^(?:[A-Z]{1,6}-?[A-Z0-9]+(?:\/[A-Z0-9]+)?(?:\s+Type)?)\s+/i, '')
    .trim();
}

async function fetchPageWikitext(page) {
  const url = `https://gundam.fandom.com/api.php?action=parse&page=${encodeURIComponent(page)}&redirects=1&prop=wikitext&format=json`;
  const res = await fetch(url, { headers: { 'user-agent': 'GunplaBase/1.0' } });
  if (!res.ok) return '';
  const data = await res.json();
  return data?.parse?.wikitext?.['*'] || '';
}

function parseRows(wikitext, grades) {
  const rows = [];
  const blocks = wikitext.split(/\n\|-\s*(?:\n|$)/);
  for (const block of blocks) {
    const yenMatch = block.match(/¥\s*([\d,]+)/);
    if (!yenMatch) continue;
    const priceYen = Number(yenMatch[1].replace(/,/g, ''));
    if (!Number.isFinite(priceYen) || priceYen <= 0) continue;

    const manualIds = [...block.matchAll(/manual\.bandai-hobby\.net\/menus\/detail\/(\d+)/g)].map(
      (m) => m[1],
    );
    const yearMatch = block.match(/\b(199\d|20[0-2]\d)\b/);
    const year = yearMatch ? Number(yearMatch[1]) : 0;

    const cells = block
      .split(/\n\||\s\|\|\s/)
      .map((c) => stripWikiMarkup(c))
      .filter((c) => c && !/^(?:¥|199\d|20[0-2]\d|\d{2,3}$)/.test(c));

    rows.push({
      priceYen,
      manualIds,
      year,
      grades,
      cells,
    });
  }
  return rows;
}

async function main() {
  const kits = JSON.parse(await fs.readFile(KITS_PATH, 'utf8'));

  let gradeUpdated = 0;
  for (const kit of kits) {
    if (kit.brand === 'MGSD' && kit.grade !== 'MGSD') {
      kit.grade = 'MGSD';
      gradeUpdated++;
    } else if (kit.brand === 'MGEX' && kit.grade !== 'MGEX') {
      kit.grade = 'MGEX';
      gradeUpdated++;
    }
  }

  const allRows = [];
  for (let i = 0; i < PAGE_SPECS.length; i += 6) {
    const batch = PAGE_SPECS.slice(i, i + 6);
    const texts = await Promise.all(batch.map((b) => fetchPageWikitext(b.page)));
    for (let j = 0; j < batch.length; j++) {
      const parsed = parseRows(texts[j], batch[j].grades);
      allRows.push(...parsed);
    }
  }
  console.log(`Parsed ${allRows.length} price rows from ${PAGE_SPECS.length} wiki pages.`);

  const byManualId = new Map();
  const byGradeNameYear = new Map();
  const byGradeName = new Map();
  const byNameYear = new Map();

  for (const row of allRows) {
    for (const mid of row.manualIds) {
      if (!byManualId.has(mid)) byManualId.set(mid, row.priceYen);
    }
    for (const cell of row.cells.slice(0, 3)) {
      const candidates = [normalizeName(cell), normalizeName(stripMsModelCode(cell))];
      for (const norm of candidates) {
        if (norm.length < 4) continue;
        if (row.year) {
          const yKey = `${norm}|${row.year}`;
          if (!byNameYear.has(yKey)) byNameYear.set(yKey, row.priceYen);
        }
        if (row.grades) {
          for (const g of row.grades) {
            if (row.year) {
              const gKeyY = `${g}|${norm}|${row.year}`;
              if (!byGradeNameYear.has(gKeyY)) byGradeNameYear.set(gKeyY, row.priceYen);
            }
            const gKey = `${g}|${norm}`;
            if (!byGradeName.has(gKey)) byGradeName.set(gKey, row.priceYen);
          }
        }
      }
    }
  }

  let matchedById = 0;
  let matchedByName = 0;

  for (const kit of kits) {
    if (kit.priceYen && kit.priceYen > 0) continue;
    const rawId = String(kit.id || '').split('-').pop();
    if (rawId && byManualId.has(rawId)) {
      kit.priceYen = byManualId.get(rawId);
      matchedById++;
      continue;
    }

    const candidates = [normalizeName(kit.nameEn), normalizeName(stripMsModelCode(kit.nameEn))].filter(
      (n) => n.length >= 4,
    );
    let found = 0;
    for (const norm of candidates) {
      if (kit.year && byGradeNameYear.has(`${kit.grade}|${norm}|${kit.year}`)) {
        found = byGradeNameYear.get(`${kit.grade}|${norm}|${kit.year}`);
        break;
      }
      if (kit.year && byNameYear.has(`${norm}|${kit.year}`)) {
        found = byNameYear.get(`${norm}|${kit.year}`);
        break;
      }
      if (byGradeName.has(`${kit.grade}|${norm}`)) {
        found = byGradeName.get(`${kit.grade}|${norm}`);
        break;
      }
    }
    if (found > 0) {
      kit.priceYen = found;
      matchedByName++;
    }
  }

  await fs.writeFile(KITS_PATH, JSON.stringify(kits));
  const withPrice = kits.filter((k) => k.priceYen > 0).length;
  console.log(
    `Grade updated: ${gradeUpdated}. Matched by manualId: ${matchedById}, by name: ${matchedByName}. Total with priceYen: ${withPrice}/${kits.length}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
