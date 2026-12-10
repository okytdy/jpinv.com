import fs from 'node:fs';
import path from 'node:path';

const origin = 'https://jpinv.com';

function shell(lang, canonical, title, body, nav, refresh = '') {
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,follow">
<title>${title} | JII</title>
<link rel="canonical" href="${origin}${canonical}">
${refresh}
<link rel="icon" href="/favicon.svg?v=20261210" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css?v=20260831c">
${nav}
</head>
<body data-withdrawn-report>
<main id="main-content" tabindex="-1">${body}</main>
</body>
</html>
`;
}

export function buildRetiredResearch(root, data) {
  const articles = Object.values(data.articles);
  if (data.retirement?.status !== 'retired' || !data.retirement.archiveWithdrawnOn ||
      articles.some(article => article.publicationStatus !== 'archived')) {
    throw new Error('Archive withdrawal is missing from the Compounders release record.');
  }
  const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const nav = home.match(/<script defer="" src="\/assets\/nav\.js\?v=[a-zA-Z0-9]+"/)?.[0];
  if (!nav) throw new Error('Shared navigation version is missing from the homepage.');
  const navTag = nav + '></script>';
  const write = (route, text) => fs.writeFileSync(path.join(root, route.slice(1), 'index.html'), text);

  for (const lang of ['ja', 'en']) {
    const en = lang === 'en';
    const prefix = en ? '/en' : '';
    const base = `${prefix}/compounders/`;
    const research = `${prefix}/research/`;
    const link = en ? 'Research' : '企業調査レポート一覧';
    const notice = (title) =>
      `<section id="top"><div class="wrap"><h1 class="mincho-xl">${title}</h1><a class="btn btn-primary" href="${research}">${link}</a></div></section>`;
    const archive = `${base}archive/`;
    write(archive, shell(lang, research, link, notice(link), '',
      `<meta http-equiv="refresh" content="0; url=${research}">`));
    for (const article of articles) {
      const route = `${base}${article.ticker}/${article.slug}/`;
      const title = en ? 'This report has been withdrawn' : '旧レポートの公開は終了しました';
      write(route, shell(lang, route, title, notice(title), navTag));
    }
    const legacyRoutes = [
      ['', 'JII Compounders — retired', 'JII Compoundersの公開・更新は終了しました'],
      ['profiles/', 'Current profiles — retired', '銘柄分析の公開・更新は終了しました'],
      ['methodology/', 'Research methodology — retired', '調査方針の公開・更新は終了しました'],
      ['universe/', 'Screening universe and watchlist — retired', '銘柄一覧の公開・更新は終了しました'],
    ];
    for (const [route, titleEn, titleJa] of legacyRoutes) {
      const title = en ? titleEn : titleJa;
      const destination = base + route;
      write(destination, shell(lang, destination, title, notice(title), navTag));
    }
    if (!en) {
      const title = '調査方針の公開・更新は終了しました';
      const route = base + 'methodology/ja/';
      write(route, shell(lang, route, title, notice(title), navTag));
    }
  }
  console.log(`Withdrew ${articles.length * 2} report pages and redirected both legacy archive indexes.`);
}
