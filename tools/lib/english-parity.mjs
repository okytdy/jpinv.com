import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function sourceHash(value) {
  // Cache versions for shared assets and line endings do not change copy.
  const stable = value.replaceAll('\r\n', '\n')
    .replace(/(assets\/(?:nav\.js|hero\.js|hero\.css)\?v=)[0-9a-zA-Z]+/g, '$1')
    .replace(/(\bhref\s*=\s*["']\/(?:favicon(?:-\d+x\d+)?\.(?:ico|png|svg)|apple-touch-icon\.png|site\.webmanifest))\?v=\d{8}(?=["'])/g, '$1');
  return crypto.createHash('sha256').update(stable).digest('hex');
}

export function readCheckedTranslation(root, relativePath, source) {
  const translation = JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));
  if (translation.sourceSha256 !== sourceHash(source)) {
    throw new Error(`${relativePath}: Japanese source changed; update its English translation before rebuilding.`);
  }
  return translation;
}

export function sourceForEnglish(source, sourcePath, expressFaqSource) {
  if (sourcePath === '特急翻訳/index.html') {
    // Preserve the English service edition’s original FAQ structure and scope.
    source = source
      .replace(/<link rel="stylesheet" href="\/assets\/faq-browser\.css">\n/g, '')
      .replace(/<link rel="stylesheet" href="\/assets\/faq-client\.css">\n/g, '')
      .replace(/(<section\b[^>]*\bid="faq"[^>]*>[\s\S]*?)<div class="faq-browser" data-faq-browser="topics">([\s\S]*?)<\/section>/g, (_,start,body) => {
        if (expressFaqSource) return start + expressFaqSource + '</section>';
        const rows = [...body.matchAll(/<details name="service-faq" data-faq-choice="X\d+"><summary aria-controls="[^"]+"><span class="faq-question-mark" aria-hidden="true">Q<\/span><span>([^<]+)<\/span><span class="faq-choice-icon" aria-hidden="true"><\/span><\/summary><div class="faq-answer-content" id="[^"]+"><div class="faq-service-answer">([\s\S]*?)<\/div><\/div><\/details>/g)];
        if (!rows.length) throw new Error('Express translation: missing questions for the English edition');
        return start + '<div class="sd-faq">\n' + rows.map(([,question,answer]) =>
          '<details><summary><span aria-hidden="true" class="svc-qa-mark">Q</span><span>' + question +
          '</span></summary><div class="sd-answer">' + answer + '</div></details>\n'
        ).join('') + '</div>\n</div>\n</section>';
      });
  }
  return source
    .replace(/<details data-ja-faq="N\d{2}">[\s\S]*?<\/details>/g, '')
    .replace(/<br><span class="faq-guide-links" data-faq-guide="[A-Z]\d{2}">[\s\S]*?<\/span>/g, '');
}

export function englishRoute(href, routes) {
  if (!href || !href.startsWith('/') || href.startsWith('//')) return href;
  const url = new URL(href, 'https://jpinv.com');
  const pathname = decodeURI(url.pathname);
  const route = routes[pathname] || (pathname === '/ir-tools/' || pathname.startsWith('/compounders/') ? `/en${pathname}` : null);
  return route ? `${encodeURI(route)}${url.search}${url.hash}` : href;
}
