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
let reference;
let matches = [];
let searchVersion = 0;

const normalize = value => value.trim().normalize('NFKC');

function entryValues() {
  return [...entries.children].map(row => [...row.querySelectorAll('input')].map(input => input.value.trim()));
}

function refresh() {
  const rows = entryValues();
  const selected = new Map(rows.map(([japanese, english]) => [normalize(japanese), english]));
  count.textContent = copy.count(rows.length);
  add.disabled = rows.length >= 200;
  download.disabled = rows.length === 0;
  for (const [index, button] of [...suggestions.querySelectorAll('button')].entries()) {
    const [japanese, english] = matches[index];
    const key = normalize(japanese);
    const added = selected.get(key) === english;
    button.disabled = selected.has(key) || add.disabled;
    button.textContent = added ? copy.added : copy.add;
  }
}

function addEntry(japanese = '', english = '', focus = false) {
  const row = document.createElement('tr');
  const fields = [[japanese, copy.japanese, 150], [english, copy.english, 300]];
  for (const [value, label, length] of fields) {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = value;
    input.maxLength = length;
    input.setAttribute('aria-label', label);
    input.autocomplete = 'off';
    const cell = row.insertCell();
    cell.append(input);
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
  entries.append(row);
  updateEntries();
  if (focus) row.querySelector('input').focus();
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
    if (!reference) {
      const response = await fetch(find.dataset.reference);
      if (!response.ok) throw new Error('Reference unavailable');
      reference = await response.json();
    }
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

function exportCsv() {
  const rows = entryValues();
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
add.addEventListener('click', () => addEntry('', '', true));
download.addEventListener('click', exportCsv);
refresh();
