/** 日文／英文系列 → 常用中文名 */
export const seriesZhMap: Record<string, string> = {
  // UC
  '機動戦士ガンダム': '機動戰士高達',
  '機動戦士Zガンダム': '機動戰士Z高達',
  '機動戦士ガンダムZZ': '機動戰士高達ZZ',
  '機動戦士ガンダム 逆襲のシャア': '逆襲的夏亞',
  '機動戦士ガンダムUC': '獨角獸高達',
  '機動戦士ガンダムNT': '敘事者高達',
  '機動戦士ガンダムNT（ナラティブ）': '敘事者高達 NT',
  '機動戦士ガンダム サンダーボルト': '雷霆宙域',
  '機動戦士ガンダム THE ORIGIN': 'THE ORIGIN',
  '機動戦士ガンダム0080 ポケットの中の戦争': '0080 口袋中的戰爭',
  '機動戦士ガンダム0083 STARDUST MEMORY': '0083 星塵回憶',
  '機動戦士ガンダム 0083 STARDUST MEMORY': '0083 星塵回憶',
  '機動戦士ガンダムF91': 'F91',
  '機動戦士Vガンダム': 'V高達',
  '機動戦士ガンダム 閃光のハサウェイ': '閃光的哈薩韋',
  '機動戦士ガンダム 第08MS小隊': '第08MS小隊',
  '機動戦士ガンダム ククルス・ドアンの島': '庫克羅斯・德安之島',
  '機動戦士ガンダム 復讐のレクイエム': '復仇的安魂曲',
  '機動戦士クロスボーン・ガンダム': '海盜高達',
  '機動戦士ガンダム外伝 THE BLUE DESTINY': '藍色命運',
  '機動戦士ガンダム MS IGLOO': 'MS IGLOO',
  '機動戦士MOONガンダム': 'MOON高達',
  '機動戦士ガンダム Twilight AXIS': 'Twilight AXIS',
  'ガンダム・センチネル': '高達前哨戰 Sentinel',
  'ADVANCE OF Z': 'ADVANCE OF Z',
  'ガンダムMSV': '高達 MSV',

  // SEED
  '機動戦士ガンダム SEED': 'SEED',
  '機動戦士ガンダムSEED': 'SEED',
  '機動戦士ガンダム SEED DESTINY': 'SEED DESTINY',
  '機動戦士ガンダムSEED DESTINY': 'SEED DESTINY',
  '機動戦士ガンダム SEED FREEDOM': 'SEED FREEDOM',
  '機動戦士ガンダムSEED FREEDOM': 'SEED FREEDOM',
  '機動戦士ガンダム SEED ASTRAY': 'SEED ASTRAY',

  // 00 / W / 其他
  '機動戦士ガンダム00': '高達00',
  '新機動戦記ガンダムW': '新機動戰記W',
  '新機動戦記ガンダムW Endless Waltz': 'W Endless Waltz',
  '機動戦士ガンダム 鉄血のオルフェンズ': '鐵血的孤兒',
  '機動戦士ガンダム水星の魔女': '水星的魔女',
  '機動戦士ガンダム 水星の魔女': '水星的魔女',
  '機動戦士ガンダムAGE': '高達AGE',
  '機動戦士ガンダムGのレコンギスタ': 'G之復國運動',
  'ガンダム Gのレコンギスタ': 'G之復國運動',
  '機動武闘伝Gガンダム': 'G高達',
  '機動新世紀ガンダムＸ': '機動新世紀高達X',
  '∀ガンダム': '∀高達',
  '機動戦士Gundam GQuuuuuuX': 'GQuuuuuuX',
  'ガンダムビルドファイターズ': 'Build Fighters',
  'ガンダムビルドダイバーズ': 'Build Divers',
  'ガンダムビルドダイバーズRe:RISE': 'Build Divers Re:RISE',
  'ガンダムビルドファイターズトライ': 'Build Fighters Try',
  'ガンダムビルドメタバース': 'Build Metaverse',
  'GUNDAM BREAKER BATTLOGUE': 'Gundam Breaker Battlogue',
  'その他': '其他',
  'その他ガンプラ': '其他鋼普拉',
};

/** 依系列／名稱推簡單標籤 */
export function inferTags(kit: {
  series?: string;
  nameJp?: string;
  nameEn?: string;
  nameZh?: string;
  brand?: string;
  grade?: string;
}): string[] {
  const tags: string[] = [];
  const text = `${kit.series || ''} ${kit.nameJp || ''} ${kit.nameEn || ''} ${kit.nameZh || ''}`.toLowerCase();

  if (kit.grade) tags.push(kit.grade);

  if (/ver\.?\s*ka|ヴァーカ|バージョンカトキ/i.test(text)) tags.push('Ver.Ka');
  if (/ユニコーン|unicorn/.test(text)) tags.push('獨角獸');
  if (/νガンダム|nu gundam|牛高達/.test(text)) tags.push('ν高達');
  if (/サザビ|sazabi|沙薩比/.test(text)) tags.push('沙薩比');
  if (/シャア|char/.test(text)) tags.push('夏亞');
  if (/ザク|zaku|渣古/.test(text)) tags.push('渣古');
  if (/フリーダム|freedom|自由/.test(text)) tags.push('自由');
  if (/ストライク|strike|攻擊/.test(text)) tags.push('攻擊');
  if (/バルバトス|barbatos|巴巴托斯/.test(text)) tags.push('鐵血');
  if (/ウイング|wing|飛翼/.test(text)) tags.push('飛翼');
  if (/エクシア|exia|能天使/.test(text)) tags.push('00');
  if (/エアリアル|aerial|風靈/.test(text)) tags.push('水星');

  return [...new Set(tags)];
}

export function toSeriesZh(series: string): string {
  if (!series) return '';
  return seriesZhMap[series] || series;
}
