// Render critical headers from the shared site navigation.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const renderStaticNavigation = require('../assets/nav.js');

const check = process.argv.includes('--check');
const root = path.resolve(__dirname, '..');

const styles = ['homepage-one-page.css', 'translation-timeline.css'];
const cssBundle = styles.map(file =>
  fs.readFileSync(path.join(root, 'assets', file), 'utf8').replaceAll('\r\n','\n').trimEnd()
).join('\n\n') + '\n';
const bundleVersion = createHash('sha256').update(cssBundle).digest('hex').slice(0, 12);
const bundle = path.join(root, 'assets', 'homepage.css');
const bundleLink = '<link rel="stylesheet" href="/assets/homepage.css?v=' + bundleVersion + '">';
if (check) {
  if (fs.readFileSync(bundle, 'utf8').replaceAll('\r\n','\n') !== cssBundle) throw Error('Rebuild assets/homepage.css.');
} else {
  fs.writeFileSync(bundle, cssBundle);
}

const routePairs = [
  ['/', '/en/'],
  ['/faq/', '/en/faq/'],
  ['/お問い合わせ/', '/en/contact/'],
];
for (const pair of routePairs) for (const [index, route] of pair.entries()) {
  const filename = route.slice(1) + 'index.html';
  const file = path.join(root, filename);
  const current = fs.readFileSync(file, 'utf8');
  const {css, html} = renderStaticNavigation(encodeURI(route), encodeURI(pair[1-index]), pair[0] === "/");
  const head = '<!-- jii-nav-css:start -->\n<style>' + css + '</style>\n<!-- jii-nav-css:end -->';
  const header = '<!-- jii-nav-html:start -->\n' + html + '\n<!-- jii-nav-html:end -->';
  let next = current
    .replace(/\n<!-- jii-nav-css:start -->[\s\S]*?<!-- jii-nav-css:end -->/, '')
    .replace(/\n<!-- jii-nav-html:start -->[\s\S]*?<!-- jii-nav-html:end -->/, '')
    .replace(/<link rel="stylesheet" href="\/assets\/translation-timeline\.css[^>]*>\n?/, '')
    .replace(/<link rel="stylesheet" href="\/assets\/(?:homepage-one-page|homepage)\.css[^>]*>/, () => bundleLink)
    .replace('</head>', () => head + '\n</head>')
    .replace(/(<body\b[^>]*>)/, (_, body) => body + '\n' + header);
  if (!next.includes(header)) throw Error('Missing body: ' + filename);
  if (check && next !== current) {
    console.error(filename + ' needs node tools/build-home-navigation.cjs');
    process.exitCode = 1;
  } else if (next !== current) {
    fs.writeFileSync(file, next);
  }
}
