import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'content/compounders/profile-data.json')));
const errors = [];
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const check = (ok, msg) => { if (!ok) errors.push(msg); };
check(data.retirement?.status === 'retired' && data.retirement.archiveWithdrawnOn, 'Archive withdrawal authority is missing.');
check(Object.values(data.articles).every(a => a.publicationStatus === 'archived'), 'A report is still current.');
for (const prefix of ['', 'en/']) {
  const archive = read(`${prefix}compounders/archive/index.html`);
  const research = `/${prefix}research/`;
  check(archive.includes(`http-equiv="refresh" content="0; url=${research}"`) &&
        archive.includes('noindex,follow') && !archive.includes('ra-card'), `${prefix}: archive is still visible or redirects incorrectly.`);
  for (const article of Object.values(data.articles)) {
    const page = read(`${prefix}compounders/${article.ticker}/${article.slug}/index.html`);
    check(page.includes('noindex,follow') && page.includes('data-withdrawn-report') &&
          page.includes(`href="${research}"`) && !/<table\b|class="compounder-profile"/.test(page),
          `${prefix}${article.ticker}: archived report still visible or withdrawal notice is incorrect.`);
  }
  for (const route of ['methodology', 'universe', 'profiles', 'signals']) {
    const page = read(`${prefix}compounders/${route}/index.html`);
    check(page.includes('noindex,follow') && !/<table\b|data-sec=|UNIVERSE ·/.test(page), `${prefix}${route}: obsolete active content remains.`);
  }
  const home = read(`${prefix}index.html`);
  const firstSection = home.match(/<main\b[^>]*>\s*(<section\b[^>]*>[\s\S]*?<\/section>)/)?.[1] || '';
  const opening = /^<section\b[^>]*\bclass="front-opening front-width"/.test(firstSection) ? firstSection : '';
  check((opening.match(/class="front-service /g)||[]).length===2 && home.includes('id="free-sample"') &&
        !home.includes('class="jh-slide') && !home.includes('class="jh-panel"'),
        `${prefix}: the two service tiles must lead and the retired disclosure snapshot must stay off the homepage.`);
  check(!/names watched|追跡銘柄|調査アーカイブ/.test(home), `${prefix}: retired homepage panel remains.`);
  check(home.includes('data-home-reports') === !prefix, `${prefix}: Japanese reports appear in the wrong homepage.`);
  check(!home.includes('class="jh-people"'), `${prefix}: removed hero photograph has returned.`);
  check(!home.includes('data-tab="capital"') && !home.includes('data-tab="holdings"'), `${prefix}: market feeds belong on their own pages.`);
  if (prefix) check(!home.includes('/en/compounders/feed/') && !home.includes('/en/compounders/active-investors/'), 'English homepage links to retired feeds.');
}
check(!/compounders\/(?:methodology|universe|profiles|signals)\//.test(read('assets/nav.js')), 'Retired links remain in shared navigation.');
check(!/watchlist_join|build_signal_pages/.test(read('.github/workflows/feed-refresh.yml')), 'The website schedule can regenerate retired outputs.');
check(!read('assets/hero.js').includes('/hero.json'), 'The archived snapshot is still appearing on the homepage.');
check(read('assets/hero.js').includes('/news.json'), 'Homepage news is no longer connected.');
check(JSON.parse(read('compounders/feed/data/news.json')).reports.every(report =>
  report.href_jp.startsWith('/research/') && !report.href_en), 'An archived or bilingual report remains in current news.');
const sitemap = read('sitemap.xml');
check(!/<loc>[^<]*\/compounders\/(?:archive|methodology|universe|profiles|signals|\d{4})\//.test(sitemap), 'Retired pages remain in sitemap.xml.');
check(read('_config.yml').includes('  - content/compounders'), 'Legacy report sources would still be served by Pages.');
for (const file of ['_watchlist_v4_compounders.csv', 'compounders/feed/data/watchlist_signals.json']) check(!fs.existsSync(path.join(root, file)), `Retired public download remains: ${file}`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`Compounders retirement: PASS (${Object.keys(data.articles).length} bilingual report withdrawals; homepage/news/schedules/navigation checked).`);
