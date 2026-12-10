import {extractDeckGlossary} from './ir-glossary-engine.mjs?v=2015e2cc645a';

const ja = document.documentElement.lang === 'ja';
const copy = ja ? {
  add: '追加', added: '追加済み', remove: '削除', japanese: '日本語', english: '英語',
  example: '売上高と営業利益は前年同期を上回り、自己資本比率も改善しました。',
  noMatches: '一致する用語がありません。下の「用語を追加」から登録できます。',
  matches: count => `${count}件の候補が見つかりました。`,
  unavailable: '候補を読み込めませんでした。再試行するか、用語を手入力してください。',
  count: count => `${count}件`,
  incomplete: '各行の日本語と英語を入力してください。',
  duplicates: '同じ日本語の用語が複数あります。採用する訳語を1つに絞ってください。',
  limit: '用語集は200件、日英合計2万字までです。',
  invalid: '各用語は日本語150字・英語300字以内で入力してください。制御文字や数式として解釈される先頭文字は使用できません。',
  reading: '資料を読み取り、日英の用語を照合しています。',
  sampleOrigin: 'サンプル資料から抽出',
  deckResults: (count, pages) => `${pages}組のページから${count}件の用語候補を抽出しました。`,
  noDeckResults: '対応する日英の用語が見つかりませんでした。同じ版の資料かご確認ください。',
  unverifiedPages: 'ページ番号で仮に対応付けました。出典を確認してから採用してください。',
  capped: '上位200件を表示しています。',
  include: '採用',
  evidence: (jp, en) => `出典（日 ${jp}ページ・英 ${en}ページ）`,
  criteria: {reference: '両資料でJII登録語と一致', figures: '同じ数値のある行', layout: '見出し・表の位置', name: '両資料で同じ表記'},
  conflict: '別の訳語候補あり',
  check: '要確認',
  selectedCount: (picked, total) => `${total}件中${picked}件を採用`,
  visibleCount: (visible, filtered) => `（${filtered}件に一致、${visible}件を表示）`,
  jaFile: '日本語版', enFile: '英語版',
  deckErrors: {
    fileSize: '空のファイルか、50MBを超えるファイルです。',
    format: 'PDFまたはPPTXファイルを選んでください。',
    pageLimit: '120ページ以下の資料を選んでください。',
    textLimit: '資料の文字量が上限を超えています。必要なページに絞ってください。',
    noText: '文字を読み取れませんでした。文字を選択できるPDFまたはPPTXをご利用ください。',
    locked: 'パスワードまたは文字のコピー制限があるPDFです。文字をコピーできる公表用ファイルをご利用ください。',
    languages: '日本語版と英語版の指定をご確認ください。',
    unreadable: 'ファイルを読み取れませんでした。別のPDFまたはPPTXをお試しください。'
  },
} : {
  add: 'Add', added: 'Added', remove: 'Remove', japanese: 'Japanese', english: 'English',
  example: '売上高と営業利益は前年同期を上回り、自己資本比率も改善しました。',
  noMatches: 'No matching terms. Use Add a term below to enter your own.',
  matches: count => `${count} ${count === 1 ? 'suggestion' : 'suggestions'} found.`,
  unavailable: 'Could not load suggestions. Try again or add terms manually.',
  count: count => `${count} ${count === 1 ? 'term' : 'terms'}`,
  incomplete: 'Enter a Japanese term and an English equivalent on each row.',
  duplicates: 'A Japanese term appears more than once. Keep one English equivalent per term.',
  limit: 'The glossary can contain up to 200 terms and 20,000 characters in total.',
  invalid: 'Use up to 150 characters in Japanese and 300 in English per term. Avoid control characters or starting a term with a spreadsheet formula character.',
  reading: 'Reading both documents and matching terms.',
  sampleOrigin: 'Extracted from the sample decks',
  deckResults: (count, pages) => `Found ${count} term candidates across ${pages} paired pages.`,
  noDeckResults: 'No corresponding terms were found. Check that both files are editions of the same deck.',
  unverifiedPages: 'Pages were paired by page number. Check the sources before accepting entries.',
  capped: 'Showing the first 200 candidates.',
  include: 'Include',
  evidence: (jp, en) => `Source (JA p. ${jp}, EN p. ${en})`,
  criteria: {reference: 'JII reference term occurs in both files', figures: 'Rows with matching figures', layout: 'Heading or table position', name: 'Same spelling in both files'},
  conflict: 'Other translation found',
  check: 'Review',
  selectedCount: (picked, total) => `${picked} of ${total} selected`,
  visibleCount: (visible, filtered) => ` (showing ${visible} of ${filtered} matches)`,
  jaFile: 'Japanese deck', enFile: 'English deck',
  deckErrors: {
    fileSize: 'Choose a non-empty file no larger than 50 MB.',
    format: 'Choose a PDF or PPTX file.',
    pageLimit: 'Choose a deck of 120 pages or fewer.',
    textLimit: 'The deck contains too much text. Choose a shorter deck.',
    noText: 'No text could be read. Choose a PDF with selectable text or a PPTX.',
    locked: 'The PDF requires a password or restricts copying. Choose a published file that allows copying text.',
    languages: 'Check that the Japanese and English files are in the correct fields.',
    unreadable: 'This file could not be read. Try another PDF or PPTX.'
  },
};

const source = document.querySelector('#glossary-source');
const find = document.querySelector('#glossary-find');
const suggestions = document.querySelector('#glossary-suggestions');
const suggestionStatus = document.querySelector('#glossary-suggestion-status');
const entries = document.querySelector('#glossary-entries');
const status = document.querySelector('#glossary-status');
const count = document.querySelector('#glossary-count');
const add = document.querySelector('#glossary-add');
const download = document.querySelector('#glossary-download');
const deckForm = document.querySelector('#glossary-decks');
const japaneseFile = document.querySelector('#glossary-ja-file');
const englishFile = document.querySelector('#glossary-en-file');
const deckStatus = document.querySelector('#glossary-deck-status');
const deckExample = document.querySelector('#glossary-deck-example');
const extractButton = document.querySelector('#glossary-extract');
const review = document.querySelector('#glossary-review');
const resultOrigin = document.querySelector('#glossary-origin');
const resultsHeading = document.querySelector('#glossary-heading');
const filterLabel = document.querySelector('#glossary-filter-label');
const termFilter = document.querySelector('#glossary-filter');
const more = document.querySelector('#glossary-more');
const ROW_BATCH = 12;
let reference;
let matches = [];
let searchVersion = 0;
let deckBusy = false;
let rowLimit = ROW_BATCH;

const normalize = value => value.trim().normalize('NFKC');

function entryValues(onlySelected = false) {
  return [...entries.children]
    .filter(row => !onlySelected || row.querySelector('[type=checkbox]').checked)
    .map(row => [...row.querySelectorAll('[type=text]')].map(input => input.value.trim()));
}

function refresh() {
  const rows = entryValues();
  const selected = new Map(rows.map(([japanese, english]) => [normalize(japanese), english]));
  const picked = entryValues(true);
  count.textContent = rows.length ? copy.selectedCount(picked.length, rows.length) : copy.count(0);
  const query = normalize(termFilter.value).toLowerCase();
  let matched = 0;
  for (const [index, row] of [...entries.children].entries()) {
    const match = rows[index].some(term => normalize(term).toLowerCase().includes(query));
    if (match) matched++;
    row.hidden = !match || matched > rowLimit;
  }
  more.hidden = matched <= rowLimit;
  filterLabel.hidden = rows.length <= ROW_BATCH && !query;
  if (query || matched > rowLimit) count.textContent += copy.visibleCount(Math.min(rowLimit, matched), matched);
  add.disabled = rows.length >= 200;
  download.disabled = picked.length === 0;
  review.hidden = !entries.querySelector('[data-deck]');
  for (const [index, button] of [...suggestions.querySelectorAll('button')].entries()) {
    const [japanese, english] = matches[index];
    const key = normalize(japanese);
    const added = selected.get(key) === english;
    button.disabled = selected.has(key) || add.disabled;
    button.textContent = added ? copy.added : copy.add;
  }
}

function addEntry(japanese = '', english = '', focus = false, candidate = null) {
  const row = document.createElement('tr');
  if (candidate) row.dataset.deck = '';
  const include = document.createElement('input');
  include.type = 'checkbox';
  include.checked = candidate?.selected ?? true;
  include.setAttribute('aria-label', japanese ? `${copy.include} ${japanese}` : copy.include);
  include.addEventListener('change', () => {
    const key = normalize(row.querySelector('[type=text]').value);
    if (include.checked && key) {
      for (const other of entries.children) {
        if (other !== row && normalize(other.querySelector('[type=text]').value) === key) {
          other.querySelector('[type=checkbox]').checked = false;
        }
      }
      status.textContent = '';
      refresh();
    }
  });
  row.insertCell().append(include);
  const fields = [[japanese, copy.japanese, 150], [english, copy.english, 300]];
  for (const [value, label, length] of fields) {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = value;
    input.maxLength = length;
    input.setAttribute('aria-label', label);
    input.autocomplete = 'off';
    input.lang = label === copy.japanese ? 'ja' : 'en';
    const cell = row.insertCell();
    cell.append(input);
  }
  if (candidate) {
    const disclosure = document.createElement('details');
    disclosure.className = 'ir-glossary-evidence';
    const summary = document.createElement('summary');
    const first = candidate.sources[0];
    summary.textContent = copy.evidence(first.jaPage, first.enPage);
    disclosure.append(summary);
    for (const item of candidate.sources) {
      const example = document.createElement('div');
      const location = document.createElement('p');
      location.textContent = `${copy.evidence(item.jaPage, item.enPage)} · ${copy.criteria[item.method]}`;
      example.append(location);
      for (const [lang, text] of [['ja', item.ja], ['en', item.en]]) {
        const excerpt = document.createElement('p');
        excerpt.lang = lang;
        excerpt.textContent = text;
        example.append(excerpt);
      }
      disclosure.append(example);
    }
    row.cells[2].append(disclosure);
    if (!candidate.selected) {
      const note = document.createElement('span');
      note.className = 'ir-glossary-review-note';
      note.textContent = candidate.conflict ? copy.conflict : copy.check;
      row.cells[2].append(note);
    }
  }
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = copy.remove;
  remove.addEventListener('click', () => {
    const next = row.nextElementSibling || row.previousElementSibling;
    row.remove();
    updateEntries();
    (next?.querySelector('button') || add).focus();
  });
  row.insertCell().append(remove);
  if (focus) {
    termFilter.value = '';
    entries.prepend(row);
  } else {
    entries.append(row);
  }
  if (!candidate) updateEntries();
  if (focus) row.querySelector('[type=text]').focus();
}

function updateEntries() {
  status.textContent = '';
  refresh();
}

function showMatches() {
  const rows = matches.map(([japanese, english]) => {
    const row = document.createElement('tr');
    row.insertCell().textContent = japanese;
    row.insertCell().textContent = english;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `${copy.add} ${japanese} / ${english}`);
    button.addEventListener('click', () => addEntry(japanese, english, true));
    row.insertCell().append(button);
    return row;
  });
  suggestions.replaceChildren(...rows);
  document.querySelector('#glossary-suggestion-table').hidden = rows.length === 0;
  suggestionStatus.textContent = rows.length ? copy.matches(rows.length) : copy.noMatches;
  refresh();
}

function clearMatches() {
  searchVersion++;
  find.disabled = false;
  matches = [];
  suggestionStatus.textContent = '';
  suggestions.replaceChildren();
  document.querySelector('#glossary-suggestion-table').hidden = true;
}

async function findMatches() {
  clearMatches();
  const version = searchVersion;
  const text = normalize(source.value);
  if (!text) return;
  find.disabled = true;
  try {
    await getReference();
    if (version !== searchVersion) return;
    matches = reference
      .map(pair => ({pair, offset: text.indexOf(normalize(pair[0]))}))
      .filter(item => item.offset !== -1)
      .sort((first, second) => first.offset - second.offset || second.pair[0].length - first.pair[0].length)
      .map(item => item.pair);
    showMatches();
  } catch {
    if (version === searchVersion) suggestionStatus.textContent = copy.unavailable;
  } finally {
    if (version === searchVersion) find.disabled = false;
  }
}

async function getReference() {
  if (!reference) {
    const response = await fetch(find.dataset.reference);
    if (!response.ok) throw new Error('Reference unavailable');
    reference = await response.json();
  }
  return reference;
}

function deckControls(busy) {
  deckBusy = busy;
  japaneseFile.disabled = busy;
  englishFile.disabled = busy;
  deckExample.disabled = busy;
  extractButton.disabled = busy;
  deckForm.setAttribute('aria-busy', String(busy));
}

function sampleDecks() {
  const rows = [
    ['日本基準', 'Japanese GAAP'],
    ['運用支援クラウド', 'Operations Support Cloud'],
    ['契約更新率', 'Contract Renewal Rate', '96.2%'],
    ['売上高', 'Net sales', '12,000'],
    ['営業利益', 'Operating profit', '1,250'],
  ];
  return [0, 1].map(language => [{
    page: 1,
    blocks: rows.flatMap((row, index) => {
      const y = 0.23 + index * 0.12;
      const term = {text: row[language], x: 0.17, y, width: 0.33};
      return row[2] ? [term, {text: row[2], x: 0.63, y, width: 0.16}] : [term];
    })
  }]);
}

async function runDeckExtraction(example = false) {
  if (deckBusy) return;
  deckControls(true);
  deckStatus.classList.remove('is-error');
  deckStatus.textContent = copy.reading;
  try {
    let decks;
    if (example) {
      decks = sampleDecks();
    } else {
      const {readDeck} = await import('./ir-glossary-decks.mjs');
      const reads = await Promise.allSettled([[japaneseFile, copy.jaFile], [englishFile, copy.enFile]].map(async ([input, label]) => {
        try {
          return await readDeck(input.files[0]);
        } catch (error) {
          throw Object.assign(new Error(error.message), {label});
        }
      }));
      const failed = reads.find(result => result.status === 'rejected');
      if (failed) throw failed.reason;
      decks = reads.map(result => result.value);
    }
    const dictionary = await getReference().catch(() => []);
    const result = extractDeckGlossary(...decks, dictionary);
    if (!result.candidates.length) {
      deckStatus.textContent = copy.noDeckResults;
      deckStatus.classList.add('is-error');
      return;
    }
    for (const row of entries.querySelectorAll('[data-deck]')) row.remove();
    termFilter.value = '';
    rowLimit = ROW_BATCH;
    const existing = new Set(entryValues().map(([jp]) => normalize(jp)));
    const filtered = result.candidates.filter(item => !existing.has(normalize(item.ja)));
    const added = filtered.slice(0, Math.max(0, 200 - entries.children.length));
    for (const candidate of added) addEntry(candidate.ja, candidate.en, false, candidate);
    const notes = [copy.deckResults(result.total, result.pairedPages)];
    if (!result.confirmedPages) notes.push(copy.unverifiedPages);
    if (result.total > result.candidates.length || added.length < filtered.length) notes.push(copy.capped);
    deckStatus.textContent = notes.join(' ');
    resultOrigin.textContent = example ? copy.sampleOrigin : `${japaneseFile.files[0].name} / ${englishFile.files[0].name}`;
    resultOrigin.hidden = added.length === 0;
    updateEntries();
    if (added.length) resultsHeading.focus();
  } catch (error) {
    const message = copy.deckErrors[error.message] || copy.deckErrors.unreadable;
    deckStatus.textContent = error.label ? `${error.label} — ${message}` : message;
    deckStatus.classList.add('is-error');
  } finally {
    deckControls(false);
  }
}

function exportCsv() {
  const rows = entryValues(true);
  const lengths = rows.flat().map(value => [...value].length);
  const unsafe = value => /^[=+@-]|[\u0000-\u001f]/u.test(normalize(value));
  if (rows.some(row => row.some(value => !value))) status.textContent = copy.incomplete;
  else if (new Set(rows.map(([term]) => normalize(term))).size !== rows.length) status.textContent = copy.duplicates;
  else if (rows.length > 200 || lengths.reduce((sum, length) => sum + length, 0) > 20000) status.textContent = copy.limit;
  else if (rows.some(([jp, en]) => [...jp].length > 150 || [...en].length > 300 || unsafe(jp) || unsafe(en))) status.textContent = copy.invalid;
  else {
    status.textContent = '';
    const csv = [['日本語', '英語'], ...rows].map(row => row.map(value => `"${value.replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv, '\r\n'], {type: 'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'JII-IR-glossary.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}

document.querySelector('#glossary-search').addEventListener('submit', event => {
  event.preventDefault();
  findMatches();
});
document.querySelector('#glossary-example').addEventListener('click', () => {
  source.value = copy.example;
  findMatches();
});
source.addEventListener('input', clearMatches);
entries.addEventListener('input', updateEntries);
termFilter.addEventListener('input', () => {
  rowLimit = ROW_BATCH;
  refresh();
});
more.addEventListener('click', () => {
  const hidden = [...entries.children].filter(row => row.hidden);
  rowLimit += ROW_BATCH;
  refresh();
  hidden.find(row => !row.hidden)?.querySelector('[type=text]').focus();
});
deckForm.addEventListener('submit', event => {
  event.preventDefault();
  runDeckExtraction();
});
deckExample.addEventListener('click', () => runDeckExtraction(true));
add.addEventListener('click', () => addEntry('', '', true));
download.addEventListener('click', exportCsv);
refresh();
