const JAPANESE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const LETTERS = /[A-Za-z]/g;
const ENGLISH_STOP = /^(?:a|an|the|and|or|of|to|in|for|with|is|are|was|were|as|by|on|at|from|we|our|will|may|not|out|inc|ltd|corporation|company|copyright|japan|yen|billion|million|results|profit|revenue|sales|income|note|total|group|year)$/i;
const LABEL_STOP = /^(?:合計|その他|参考|資料|実績|計画|予想|見通し|目次|まとめ|日本|米国|前期|当期|total|other|others|results|summary|contents|plan|forecast|actual|japan|note|reference|outline|appendix)$/i;
const compactJapanese = text => text.normalize('NFKC').replace(/\s+/g, '');
const foldEnglish = text => text.normalize('NFKC').replace(/[‐–—−]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();
export const cleanText = text => text.replace(/[\u0000-\u001f\u00ad\u200b\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();

function anchors(text) {
  const normalized = text.normalize('NFKC').replace(/(?<=\d),(?=\d{3}\b)/g, '');
  const numbers = normalized.match(/\d+(?:\.\d+)?/g) ?? [];
  const terms = normalized.match(/[A-Za-z][A-Za-z0-9-]{2,}/g) ?? [];
  return new Set([
    ...numbers.filter(word => word.length >= 3 && Number(word) >= 10 && !/^(?:19|20)\d\d$/.test(word)),
    ...terms.filter(word => !ENGLISH_STOP.test(word) && !/^fy\d+/i.test(word)).map(word => word.toLowerCase())
  ]);
}

function pageData(document, lane) {
  return document.map(page => {
    const blocks = page.blocks.map((block, index) => ({...block, id: `${lane}${page.page}.${index + 1}`}));
    const text = blocks.map(block => block.text).join('\n');
    return { ...page, blocks, text, anchors: anchors(text), density: blocks.filter(block => block.y !== null).length };
  });
}

function frequency(pages) {
  const result = new Map();
  for (const page of pages) for (const token of page.anchors) result.set(token, (result.get(token) ?? 0) + 1);
  return result;
}

function alignPages(japanese, english) {
  const jFreq = frequency(japanese), eFreq = frequency(english);
  const height = japanese.length, width = english.length;
  const scores = Array.from({length: height + 1}, () => new Float32Array(width + 1));
  const steps = Array.from({length: height + 1}, () => new Uint8Array(width + 1));
  const evidence = japanese.map(source => english.map(target => {
    let score = 0;
    for (const token of source.anchors) {
      if (!target.anchors.has(token)) continue;
      const rate = Math.max(jFreq.get(token) / height, eFreq.get(token) / width);
      if (rate > 0.65 && Math.min(height, width) > 2) continue;
      score += (/^\d/.test(token) ? 1.3 : 1.8) / (1 + 2 * rate);
    }
    return score;
  }));

  for (let j = 1; j <= height; j++) {
    for (let e = 1; e <= width; e++) {
      const shared = evidence[j - 1][e - 1];
      const density = Math.min(japanese[j - 1].density, english[e - 1].density);
      const samePosition = Math.abs(j / height - e / width) < 0.09;
      const jump = scores[j - 1][e - 1] + (shared >= 1.25 ? Math.min(shared, 9) + (samePosition ? 0.3 : 0) : -1);
      const skipJ = scores[j - 1][e];
      const skipE = scores[j][e - 1];
      if (density > 0 && jump > Math.max(skipJ, skipE)) {
        scores[j][e] = jump;
        steps[j][e] = 1;
      } else if (skipJ >= skipE) {
        scores[j][e] = skipJ;
        steps[j][e] = 2;
      } else {
        scores[j][e] = skipE;
        steps[j][e] = 3;
      }
    }
  }

  const strong = [];
  let j = height, e = width;
  while (j > 0 && e > 0) {
    const step = steps[j][e];
    if (step === 1) strong.push([--j, --e]);
    else if (step === 2) j--;
    else e--;
  }
  strong.reverse();
  // Numeric or product-name matches establish the sequence. Bridge only equally sized gaps.
  const aligned = [];
  const ordered = [[-1, -1], ...strong, [height, width]];
  for (let index = 1; index < ordered.length; index++) {
    const [beforeJ, beforeE] = ordered[index - 1];
    const [nextJ, nextE] = ordered[index];
    const gap = nextJ - beforeJ;
    if (gap === nextE - beforeE && (strong.length || height === width)) {
      for (let offset = 1; offset < gap; offset++) aligned.push([beforeJ + offset, beforeE + offset, false]);
    }
    if (nextJ !== height) aligned.push([nextJ, nextE, true]);
  }
  return { aligned, confirmed: strong.length };
}

function isLabel(text, language) {
  if (LABEL_STOP.test(text) || /^\(?[0-9%.,+\-–〜~年月期円兆億 ]+\)?$/.test(text) || /^[*＊©(（]/.test(text)) return false;
  if (/\s+[+−△-]?[0-9][\d,.]*(?:%|円|台|件|株)?$|^(?:20\d\d年|\d{2}\.\d+期|(?:FY\d|[1-4][Qq]\b))/i.test(text)) return false;
  if (language === 'ja') {
    const compact = compactJapanese(text);
    return compact.length >= 2 && compact.length <= 29 && JAPANESE.test(compact) &&
      !/^[・、,]|[。！？；]|(?:いたします|しています|しました|となります|になります|される|という|において|については|および|及び|または|から|など|に|の|で|を|と|も|は|が)$/.test(compact) &&
      !/決算説明会|将来見通し|目次|単位[：:]|^（/.test(compact);
  }
  return text.length >= 3 && text.length <= 74 && text.split(/\s+/).length <= 8 && !JAPANESE.test(text) &&
    (text.match(LETTERS) ?? []).length >= 3 &&
    !/[!?:;]|[,/–-]$|\b(?:we|our|will|was|were|is|are|has|had|have|contains|regarding)\b|copyright|financial results briefing|\b(?:and|of|the|as|to|a|for|in|on|with|an|or|by)$/i.test(text);
}

function rowAnchors(page, item) {
  const text = page.blocks
    .filter(block => block !== item && block.y !== null && Math.abs(block.y - item.y) < 0.015 && /\d/.test(block.text))
    .map(block => block.text).join(' ');
  return anchors(text);
}

function positionScore(source, target, sourceNumbers, targetNumbers) {
  const dy = Math.abs(source.y - target.y);
  const dx = Math.min(
    Math.abs(source.x - target.x),
    Math.abs(source.x + source.width - target.x - target.width) + 0.012,
    Math.abs(source.x + source.width / 2 - target.x - target.width / 2) + 0.009
  );
  if (dy > 0.032 || dx > 0.10) return null;
  let equalNumbers = 0;
  for (const token of sourceNumbers) if (targetNumbers.has(token)) equalNumbers++;
  // A row with actual figures on both sides needs some numerical corroboration.
  // Otherwise matching geometry alone can pair neighboring but distinct metrics.
  const numeric = tokens => [...tokens].some(token => /^\d/.test(token));
  if (numeric(sourceNumbers) && numeric(targetNumbers) &&
      ![...sourceNumbers].some(token => /^\d/.test(token) && targetNumbers.has(token))) return null;
  const score = 0.26 - 3.5 * dy - 1.55 * dx + Math.min(equalNumbers, 2) * 0.07;
  return {score, equalNumbers};
}

function geometryPairs(source, target, confirmed) {
  const sourceLabels = source.blocks.filter(block => block.y !== null && isLabel(block.text, 'ja'));
  const targetLabels = target.blocks.filter(block => block.y !== null && isLabel(block.text, 'en'));
  const sourceNumbers = sourceLabels.map(block => rowAnchors(source, block));
  const targetNumbers = targetLabels.map(block => rowAnchors(target, block));
  const options = sourceLabels.map((block, j) => targetLabels.map((other, e) => positionScore(block, other, sourceNumbers[j], targetNumbers[e])));
  const result = [];
  options.forEach((row, j) => {
    const ranked = row.map((fit, e) => fit && {...fit, e}).filter(Boolean).sort((a, b) => b.score - a.score);
    const best = ranked[0];
    if (!best || best.score < 0.205 || best.score - (ranked[1]?.score ?? 0) < 0.023) return;
    if (options.some((other, index) => index !== j && other[best.e]?.score >= best.score - 0.016)) return;
    result.push({
      ja: sourceLabels[j], en: targetLabels[best.e],
      method: best.equalNumbers >= 2 && confirmed ? 'figures' : 'layout', score: best.score
    });
  });
  return result;
}

function sharedNamePairs(source,target,confirmed) {
  if (!confirmed) return [];
  // Exact issuer spelling can be useful even when an English brand is printed
  // verbatim in the Japanese deck. Keep the entire label and require uniqueness.
  const name=block=>block.y!==null && /^[A-Za-z][A-Za-z0-9 .&+()’-]{2,56}$/u.test(block.text) &&
    (/[a-z][A-Z]/u.test(block.text) || /^[A-Z]{3,8}[- ]?\d[A-Z0-9]*$/u.test(block.text) ||
      /^[A-Z][\w&'-]+(?: [A-Z][\w&'-]+){1,4}$/u.test(block.text)) &&
    !/^(?:FY[0-9]|Copyright|Financial Results|Annual Report|Net Income|Operating Profit)/iu.test(block.text);
  const japanese=source.blocks.filter(name), english=target.blocks.filter(name);
  return japanese.flatMap(ja=>{
    const key=foldEnglish(ja.text);
    const matches=english.filter(en=>foldEnglish(en.text)===key);
    if (matches.length!==1 || japanese.filter(item=>foldEnglish(item.text)===key).length!==1) return [];
    const en=matches[0];
    const match=positionScore(ja,en,new Set(),new Set());
    return match&&match.score>.19 ? [{ja,en,method:'name',score:match.score}] : [];
  });
}

function companyLabel(japanese, english) {
  return /株式会社|アプリ|サービス|ファンドラップ|ブランド|プラットフォーム|専用端末|プロジェクト/u.test(japanese) ||
    /\b[A-Z][a-z]+[A-Z][a-z]+\b/u.test(english);
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function observedReference(source, target, reference, alignedLabels, anchored) {
  const jaBlocks = source.blocks.map(block => [block, compactJapanese(block.text)]);
  const enBlocks = target.blocks.map(block => [block, foldEnglish(block.text)]);
  return reference.flatMap(({ja, pattern}) => {
    const jp = jaBlocks.filter(([, folded]) => folded === ja ||
      (ja.length >= 3 && folded.includes(ja)));
    const en = enBlocks.filter(([, folded]) => pattern.test(folded));
    const confirmed = alignedLabels.find(pair =>
      jp.some(([block]) => block.id === pair.ja.id) &&
      en.some(([block]) => block.id === pair.en.id));
    if (!confirmed) return [];
    const match = confirmed.en.text.match(pattern);
    if (!match?.[0]) return [];
    const exact = anchored && compactJapanese(confirmed.ja.text) === ja &&
      foldEnglish(confirmed.en.text) === foldEnglish(match[0]);
    return [{...confirmed, japanese: ja, english: match[0], method: 'reference', exact, score: Math.max(0.32, confirmed.score)}];
  });
}

function languageScore(pages) {
  const text = pages.map(page => page.text).join('');
  const japanese = (text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu) ?? []).length;
  const english = (text.match(LETTERS) ?? []).length;
  return {japanese, english};
}

export function extractDeckGlossary(japaneseDeck, englishDeck, dictionary) {
  const japanese = pageData(japaneseDeck, 'J'), english = pageData(englishDeck, 'E');
  const sourceLanguage = languageScore(japanese), targetLanguage = languageScore(english);
  if (sourceLanguage.japanese < 6 || targetLanguage.english < 10 || targetLanguage.japanese > targetLanguage.english) throw new Error('languages');
  const {aligned, confirmed} = alignPages(japanese, english);
  const text = japanese.slice(0, 3).map(page => page.text).join('\n');
  const basis = /国際会計基準|\bIFRS\b/i.test(text) ? 'IFRS' : /日本基準|Japanese GAAP/i.test(text) ? 'JGAAP' : null;
  const reference = dictionary.filter(([, , frameworks]) => !frameworks ||
    frameworks.includes('common') || frameworks.includes(basis)).map(([ja, en]) => ({
    ja: compactJapanese(ja),
    pattern: new RegExp('(?<![A-Za-z0-9])' + escapeRegExp(en.trim()).replace(/\s+/g, '\\s+') + '(?![A-Za-z0-9])', 'i')
  }));
  const results = new Map();
  const byTerm = new Map();
  for (const [j, e, anchored] of aligned) {
    const source = japanese[j], target = english[e];
    const labelPairs = geometryPairs(source, target, anchored);
    const pairs = [...observedReference(source, target, reference, labelPairs, anchored), ...labelPairs,
      ...sharedNamePairs(source,target,anchored)];
    for (const pair of pairs) {
      const ja = pair.japanese ?? pair.ja.text, en = pair.english ?? pair.en.text;
      const jpKey = compactJapanese(ja), enKey = foldEnglish(en);
      const key = jpKey + '\0' + enKey;
      const evidence = {
        jaPage: source.page, enPage: target.page,
        ja: pair.ja.text, en: pair.en.text, method: pair.method,
        jaId: pair.ja.id, enId: pair.en.id,
      };
      if (!results.has(key)) {
        const entry = {ja, en, score: 0, reference: false, confirmedReference: false, confirmedSpelling: false, strong: false,
          issuerTerm:pair.method==='name'||companyLabel(ja,en),sources: []};
        results.set(key, entry);
        if (!byTerm.has(jpKey)) byTerm.set(jpKey, []);
        byTerm.get(jpKey).push(entry);
      }
      const entry = results.get(key);
      const prior = entry.sources.findIndex(value => value.jaPage === evidence.jaPage && value.enPage === evidence.enPage);
      if (prior < 0) entry.sources.push(evidence);
      else if (entry.sources[prior].method === 'layout') entry.sources[prior] = evidence;
      entry.strong ||= pair.method === 'reference' || pair.method === 'figures';
      entry.issuerTerm ||= pair.method==='name'||companyLabel(ja,en);
      entry.reference ||= pair.method === 'reference';
      entry.confirmedReference ||= pair.exact === true;
      entry.confirmedSpelling ||= pair.method==='name' && pair.ja.text===pair.en.text;
      entry.score = Math.max(entry.score, pair.score);
    }
  }

  const candidates = [];
  for (const entries of byTerm.values()) {
    for (const entry of entries) {
      const selected = entries.length === 1 && (entry.confirmedReference || entry.confirmedSpelling);
      candidates.push({...entry, selected, conflict: entries.length > 1});
    }
  }
  candidates.sort((a, b) => Number(b.selected) - Number(a.selected) ||
    Number(b.issuerTerm) - Number(a.issuerTerm) ||
    Number(b.reference) - Number(a.reference) || Number(b.strong) - Number(a.strong) || b.sources.length - a.sources.length ||
    b.score - a.score || a.ja.localeCompare(b.ja, 'ja'));
  return {candidates: candidates.slice(0, 200), total: candidates.length, pairedPages: aligned.length, confirmedPages: confirmed};
}
