import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8').replaceAll('\r\n', '\n');
const escape = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const copy = JSON.parse(read('content/english-service-copy/faq.json'));
const faq = 'faq/index.html';
const ja = read(faq);
const services = [
  ['ai-confidentiality', 'サービス/AIと機密保持'],
  ['annual-agm-translation', 'サービス/招集通知・有報・統合報告書翻訳'],
  ['disclosure-review', 'サービス/disclosure-review'],
  ['disclosure-translation', 'サービス/開示翻訳'],
  ['ir-interpretation', 'サービス/IR通訳'],
  ['ongoing-ir-support', 'サービス/継続IR支援'],
  ['express-translation', '特急翻訳']
];
const topicPattern = /<div class="faq-browser-topic"(?: id="([^"]+)")?><h[23] class="faq-browser-label">([^<]+)<\/h[23]><div class="faq-browser-questions">((?:<details\b[\s\S]*?<\/details>)+)<\/div><\/div>/g;
const detailPattern = /<details\b[^>]*data-faq-choice="([^"]+)"[^>]*>([\s\S]*?)<\/details>/g;

function topicsIn(html) {
  const selection = [...html.matchAll(topicPattern)];
  assert(selection.length, 'Japanese FAQ markup unavailable');
  return selection.map(([, id, label, questions]) => ({
    id, label,
    details: [...questions.matchAll(detailPattern)].map(([, code, detail]) => ({
      code, detail,
      guide: detail.match(/<a\b[^>]*class="faq-detail-link"[^>]*href="([^"]+)"/)?.[1],
    }))
  }));
}
const topics = topicsIn(ja);
const index = new Map(topics.flatMap(topic => topic.details.map(d => [d.guide, d])));
assert.equal(index.size, Object.keys(copy.questions).length, 'The FAQ archive needs a corresponding English version of every question.');
const sourceHash = details => createHash('sha256').update(JSON.stringify(details)).digest('hex');
assert.equal(sourceHash(topics), copy.sourceSha256, 'Review the English FAQ after the Japanese archive changes.');

function renderBrowser(groups, isIndex) {
  return '<div class="faq-browser" data-faq-browser="topics"><div class="faq-browser-index">\n' +
    groups.map(({ id, label, details }) => {
      const text = isIndex ? copy.categories[id] : copy.serviceCategories[label];
      assert(text, 'Missing English FAQ category: ' + label);
      const h = isIndex ? 'h2' : 'h3';
      const questions = details.map(row => {
        const entry = index.get(row.guide);
        const words = copy.questions[entry?.code];
        assert(words?.question && words.paragraphs?.length, 'Missing FAQ translation: ' + row.guide);
        const bodyContent = item => item.detail.match(/<div class="faq-answer-content"[^>]*>([\s\S]*?)(?:<p class="client-faq-links"|<\/div>)/)?.[1];
        assert.equal(bodyContent(row), bodyContent(entry), 'Review the service-specific wording for ' + row.guide);
        const name = isIndex ? 'archive-faq' : 'service-faq';
        const answerId = name + '-' + row.code + '-answer';
        return '<details name="' + name + '" data-faq-choice="' + row.code + '">' +
          '<summary aria-controls="' + answerId + '"><span class="faq-question-mark" aria-hidden="true">Q</span><span>' +
          escape(words.question) + '</span><span class="faq-choice-icon" aria-hidden="true"></span></summary>' +
          '<div class="faq-answer-content" id="' + answerId + '">' +
          words.paragraphs.map(paragraph => '<p>' + escape(paragraph) + '</p>').join('') +
          '<p class="client-faq-links"><a class="faq-detail-link" href="' + escape(row.guide) +
          '" hreflang="ja" aria-label="' + escape(copy.detailsLabel + ' — ' + words.question) + '">' +
          escape(copy.detailsLabel) + '</a></p></div></details>';
      });
      return '<div class="faq-browser-topic"' + (id ? ' id="' + id + '"' : '') + '><' + h + ' class="faq-browser-label">' +
        escape(text) + '</' + h + '><div class="faq-browser-questions">\n' + questions.join('\n') + '\n</div></div>';
    }).join('\n') + '\n</div></div>';
}

const start = '<!-- jii-english-faq:start -->';
const end = '<!-- jii-english-faq:end -->';
const existing = /<!-- jii-english-faq:start -->[\s\S]*?<!-- jii-english-faq:end -->/;
function addStyles(html, archive = false) {
  const assets = archive ? ['ir-request-guides.css', 'faq-browser.css', 'faq-client.css'] : ['faq-browser.css', 'faq-client.css'];
  if (!archive) html = html.replace('<link rel="stylesheet" href="/assets/ir-request-guides.css">\n', '');
  for (const asset of assets) {
    if (!html.includes('/assets/' + asset)) html = html.replace('</head>', '<link rel="stylesheet" href="/assets/' + asset + '">\n</head>');
  }
  return html;
}
function update(file, transform) {
  const before = read(file);
  const after = transform(before);
  assert(after.includes(start), 'Missing English FAQ insertion point: ' + file);
  if (before === after) return;
  if (process.argv.includes('--check')) throw Error(file + ' is out of date. Run tools/build-english-faq.mjs.');
  fs.writeFileSync(new URL(file, root), after);
}
update('en/faq/index.html', html => {
  const links = topics.map(({ id }) => '<li><a href="#' + id + '">' + escape(copy.categories[id]) + '</a></li>').join('');
  const block = start + '\n<div class="wrap faq-archive"><nav class="faq-archive-index" aria-label="FAQ categories"><ul>' +
    links + '</ul></nav>\n' + renderBrowser(topics, true) + '\n</div>\n' + end;
  html = existing.test(html) ? html.replace(existing, () => block) : html.replace(/(<\/section>)\s*<section>[\s\S]*?<\/main>/,
    (_, closing) => closing + '\n' + block + '\n</main>');
  return addStyles(html.replace(/<title>[^<]+<\/title>/, '<title>' + escape(copy.title) + '</title>')
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*/g,
      (_, prefix) => prefix + escape(copy.description))
    .replace(/(<meta property="og:title" content=")[^"]*/, (_, prefix) => prefix + escape(copy.title))
    .replace(/<script>\s*const nav = document\.getElementById\('main-nav'\);[\s\S]*?<\/script>\n/, ''), true);
});
for (const [slug, route] of services) {
  const allTopics = topicsIn(read(route + '/index.html'));
  const block = start + '\n' + renderBrowser(allTopics, false) + '\n' + end;
  update('en/services/' + slug + '/index.html', html => {
    if (existing.test(html)) return addStyles(html.replace(existing, () => block));
    if (slug === 'ai-confidentiality') {
      return addStyles(html.replace('</main>', '<div class="wrap">\n' + block + '\n</div>\n</main>'));
    }
    return addStyles(html.replace(/<div class="sd-faq">\s*(?:<details\b[\s\S]*?<\/details>\s*)+<\/div>/, () => block));
  });
}
