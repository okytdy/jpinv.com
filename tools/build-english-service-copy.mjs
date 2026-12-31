import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8').replaceAll('\r\n', '\n');
const escape = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const write = (file, before, after) => {
  if (before === after) return;
  if (process.argv.includes('--check')) throw Error(file + ' is out of date. Run tools/build-english-service-copy.mjs.');
  fs.writeFileSync(new URL(file, root), after);
};

function section(html, id) {
  const sections = /<\/?section\b[^>]*>/g;
  for (const match of html.matchAll(sections)) {
    if (!match[0].includes('id="' + id + '"')) continue;
    let depth = 1;
    sections.lastIndex = match.index + match[0].length;
    for (let tag; (tag = sections.exec(html)); ) {
      depth += tag[0].startsWith('</') ? -1 : 1;
      if (depth === 0) return html.slice(match.index, sections.lastIndex);
    }
  }
  throw Error('Missing section ' + id);
}

const workflow = JSON.parse(read('content/english-service-copy/home-workflows.json'));
const ja = read('index.html');
const source = section(ja, 'process');
assert.equal(createHash('sha256').update(source).digest('hex'), workflow.sourceSha256, 'Review the English workflows after Japanese source edits.');
const replaceText = (markup, id, value) => {
  const pattern = new RegExp('(id="' + id + '"[^>]*>)[^<]*(<)');
  assert.match(markup, pattern);
  return markup.replace(pattern, (_, prefix, suffix) => prefix + escape(value) + suffix);
};
let workflowMarkup = replaceText(source, 'front-process-title', workflow.heading);
workflowMarkup = replaceText(workflowMarkup, 'process-tab-translation', workflow.translationTab);
workflowMarkup = replaceText(workflowMarkup, 'process-tab-interpretation', workflow.interpretationTab);
for (const type of ['translation', 'interpretation']) {
  const original = section(workflowMarkup, 'process-' + type);
  const copy = workflow[type];
  let panel = replaceText(original, 'process-' + type + '-title', copy.heading);
  let stepIndex = 0;
  panel = panel.replace(/(<span class="process-timeline-title">)[^<]+(<\/span>)/g, (_, open, close) =>
    open + escape(copy.steps[stepIndex++].title) + close);
  assert.equal(stepIndex, copy.steps.length);
  stepIndex = 0;
  panel = panel.replace(/(<div class="process-timeline-detail"[^>]+><ul>)([\s\S]*?)(<\/ul><\/div>)/g,
    (_, open, items, close) => {
      const step = copy.steps[stepIndex++];
      assert.equal(step.items.length, [...items.matchAll(/<li>/g)].length, 'Source step item count differs for ' + type);
      return open + step.items.map(item => '<li>' + escape(item) + '</li>').join('') + close;
    });
  assert.equal(stepIndex, copy.steps.length);
  panel = panel.replace(/(<a class="btn btn-primary service-flow-contact"[^>]*>)[^<]+(<\/a>)/,
    (_, open, close) => open + escape(copy.cta) + close);
  workflowMarkup = workflowMarkup.replace(original, () => panel);
}
const home = 'en/index.html';
const en = read(home);
const timelineScript = ja.match(/<script[^>]*\/assets\/translation-timeline\.js[^>]*><\/script>/)[0];
let updated = en.replace(section(en, 'process'), () => workflowMarkup)
  .replace(/<script[^>]*\/assets\/translation-timeline\.js[^>]*><\/script>\n?/, '');
updated = updated.replace('</body>', timelineScript + '\n</body>');
write(home, en, updated);


const serviceRoutes = [
  ['translation', 'サービス/開示翻訳/index.html', 'en/services/disclosure-translation/index.html'],
  ['interpretation', 'サービス/IR通訳/index.html', 'en/services/ir-interpretation/index.html']
];
const stepList = /<ol class="process-timeline-steps"[^>]*>[\s\S]*?<\/ol>/;
for (const [type, sourceFile, destination] of serviceRoutes) {
  const sourceFlow = section(read(sourceFile), 'process').match(stepList)[0];
  const sourcePanel = section(source, 'process-' + type);
  const sourceItems = [...sourcePanel.matchAll(/<div class="process-timeline-detail"[^>]*><ul>([\s\S]*?)<\/ul>/g)];
  const sourceTitles = [...sourcePanel.matchAll(/<span class="process-timeline-title">([^<]+)<\/span>/g)];
  const steps = workflow[type].steps;
  let stepIndex = 0;
  const flow = sourceFlow.replace(/(<span class="process-timeline-title">)([^<]+)(<\/span>[\s\S]*?<div class="process-timeline-detail"[^>]*><ul>)([\s\S]*?)(<\/ul>)/g,
    (_, open, title, close, items, end) => {
      assert.equal(title, sourceTitles[stepIndex][1], 'Service heading differs from the homepage: ' + type);
      assert.equal(items, sourceItems[stepIndex][1], 'Service steps differ from the homepage: ' + type);
      const step = steps[stepIndex++];
      return open + escape(step.title) + close + step.items.map(item => '<li>' + escape(item) + '</li>').join('') + end;
    });
  assert.equal(stepIndex, steps.length);
  assert.doesNotMatch(flow, /[\u3040-\u30ff\u3400-\u9fff]/u, 'Untranslated service workflow: ' + type);
  const before = read(destination);
  const original = section(before, 'process');
  assert.match(original, stepList);
  write(destination, before, before.replace(original, () => original.replace(stepList, () => flow)));
}
