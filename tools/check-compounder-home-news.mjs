import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { reportRows, renderReportRows, homepageReportBlock } from './lib/compounder-home-news.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'content/compounders/profile-data.json'), 'utf8'));
const news = JSON.parse(fs.readFileSync(path.join(root, 'research/homepage-reports.json'), 'utf8'));
if (data.retirement?.archiveWithdrawnOn) {
  const japanese = fs.readFileSync(path.join(root, 'research/index.html'), 'utf8');
  const english = fs.readFileSync(path.join(root, 'en/research/index.html'), 'utf8');
  const block = homepageReportBlock(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(path.join(root, 'content/research/reports.json'), 'utf8'));
  registry.sort((a, b) => b.date.localeCompare(a.date) || b.ticker.localeCompare(a.ticker));
  const keys = ['ticker', 'date', 'name_jp', 'href_jp', 'label_jp', 'title'];
  assert.deepEqual(news.reports, registry.slice(0, 5).map(row =>
    Object.fromEntries(keys.map(key => [key, row[key]]))));
  assert.deepEqual([...block.matchAll(/href="([^"]+)"/g)].map(match => match[1]), news.reports.map(row => row.href_jp));
  for (const row of registry) {
    assert.ok(japanese.includes(`href="${row.href_jp}"`) && !english.includes(row.href_jp));
    assert.ok(fs.existsSync(path.join(root, row.href_jp.slice(1))));
  }
  console.log(`Homepage reports: PASS (${news.reports.length} Japanese PDF links).`);
  process.exit(0);
}
const expected = reportRows(data);
const errors = [];
const fields = ['ticker', 'date', 'name_jp', 'href_jp', 'name_en', 'href_en'];
if (JSON.stringify((news.reports || []).map((row) => fields.map((key) => row[key]))) !==
    JSON.stringify(expected.map((row) => fields.map((key) => row[key])))) {
  errors.push('homepage-reports.json reports differ from the current publication registry.');
}
for (const [relative, language] of [['index.html', 'ja']]) {
  const html = fs.readFileSync(path.join(root, relative), 'utf8');
  try {
    if (homepageReportBlock(html) !== renderReportRows(expected, language)) {
      errors.push(`${relative}: homepage report links, names, dates or order are stale. Run npm run build:compounder-profiles.`);
    }
  } catch (error) { errors.push(`${relative}: ${error.message}`); }
  for (const row of expected) {
    const relativePage = (language === 'en' ? row.href_en : row.href_jp).slice(1) + 'index.html';
    if (!fs.existsSync(path.join(root, relativePage))) errors.push(`${relative}: missing report target ${relativePage}.`);
  }
}
if (errors.length) {
  console.error(`HOMEPAGE COMPOUNDER FEED: FAIL\n${errors.map((error) => `- ${error}`).join('\n')}`);
  process.exit(1);
}
console.log(`HOMEPAGE COMPOUNDER FEED: PASS — ${expected.map((row) => row.ticker).join(', ')} in the Japanese homepage and homepage-reports.json.`);
