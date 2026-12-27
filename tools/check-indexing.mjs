#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { correctionsArchive as casebook, irTools, toolsHub } from "./lib/ir-tools.mjs";

const root = path.resolve(import.meta.dirname, "..");
const ignoredDirectories = new Set([".git", "node_modules"]);

function walk(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...walk(absolute));
    else files.push(absolute);
  }
  return files;
}

function relative(absolute) {
  return path.relative(root, absolute).split(path.sep).join("/");
}

function routeForFile(file) {
  const rel = relative(file);
  if (rel === "index.html") return "/";
  return `/${rel.replace(/index\.html$/, "")}`;
}

function fileForPathname(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    decoded = pathname;
  }
  const rel = decoded.replace(/^\/+/, "");
  if (!rel) return "index.html";
  if (rel.endsWith("/")) return `${rel}index.html`;
  if (path.posix.extname(rel)) return rel;
  return `${rel}/index.html`;
}

const publicFiles = walk(root);
const fileSet = new Set(publicFiles.map(relative));
const tdnetPage = /^https:\/\/www2\.jpx\.co\.jp\/disc\/[0-9A-Z]{5}\/\d{18}\.pdf#page=[1-9]\d*$/;
const irToolCollections = new Map(Object.entries(toolsHub).map(([locale, route]) =>
  [route, irTools.map(tool => tool[locale])]));
const homepageCollections = new Map([["/", toolsHub.ja], ["/en/", toolsHub.en]]);
const reviewRoutes = new Set(["/サービス/disclosure-review/", "/en/services/disclosure-review/"]);
const casebookContextLinks = [irTools.find(tool => tool.key === "check").ja, "/サービス/disclosure-review/"];
const glossary = irTools.find(tool => tool.key === "glossary");
const glossaryParents = new Map(Object.entries(toolsHub).map(([locale, route]) => [glossary[locale], route]));
const legacyIrRoutes = new Map([
  ["/governance/", "/ir-tools/"],
  ["/en/governance/", "/en/ir-tools/"],
]);
const htmlFiles = publicFiles.filter(
  (file) => file.endsWith(".html") && !path.basename(file).includes(".bak"),
);
const redirects = new Set();
const bodies = new Map();
for (const file of htmlFiles) {
  const body = fs.readFileSync(file, "utf8");
  bodies.set(file, body);
  if (/<meta[^>]+http-equiv=["']?refresh/i.test(body)) redirects.add(routeForFile(file));
}

const issues = [];
const seen = new Set();
function report(kind, source, target) {
  const key = `${kind}\0${source}\0${target}`;
  if (seen.has(key)) return;
  seen.add(key);
  issues.push({ kind, source, target });
}

for (const file of htmlFiles) {
  const body = bodies.get(file);
  const sourceRoute = routeForFile(file);
  const source = relative(file);
  const serviceToolsSection = /^\/(?:サービス\/|特急翻訳\/$|en\/services\/)/.test(sourceRoute)
    ? body.match(/<section\b[^>]*\bdata-svc-section="tools"[^>]*>[\s\S]*?<\/section>/i)
    : null;
  const homepageCollection = homepageCollections.get(sourceRoute);
  const homepageToolsSection = homepageCollection
    ? body.match(/<section\b[^>]*\bid="free-tools"[^>]*>[\s\S]*?<\/section>/i)
    : null;
  if (homepageCollection) {
    const expected = irToolCollections.get(homepageCollection);
    const links = [...(homepageToolsSection?.[0] ?? "").matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)]
      .map(match => match[1].replaceAll("&amp;", "&"));
    if (JSON.stringify(links) !== JSON.stringify(expected)) {
      report("Homepage IR tools must link directly to its six tools in dashboard order", source, links.join(", "));
    }
  }
  const targets = [
    ...body.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi),
    ...body.matchAll(/\bdata-share-url\s*=\s*["']([^"']+)["']/gi),
  ];
  const hrefs = targets.map((match) => match[1]);
  const approvedTools = irToolCollections.get(sourceRoute);
  if (approvedTools) {
    const expected = [...approvedTools, casebook];
    const links = hrefs.map(target => target.replaceAll("&amp;", "&"));
    if (links.length !== expected.length || expected.some((target, index) => links[index] !== target)) {
      report("IR tools page must link to each approved tool in footer order, followed by the archive", source, links.join(", "));
    }
    if (/JII-IR-CASEBOOK-START|class="rc-case"|assets\/ir-corrections\.js/.test(body)) {
      report("Correction records must stay in the archive", source, casebook);
    }
  }
  if (sourceRoute === casebook) {
    for (const href of casebookContextLinks) {
      if (!hrefs.includes(href)) report("Casebook is missing a contextual link", source, href);
    }
    for (const href of hrefs) {
      if (href === toolsHub.ja || casebookContextLinks.includes(href) || href.startsWith("#")) continue;
      if (!tdnetPage.test(href)) {
        report("Casebook link must cite an exact TDnet PDF page", source, href);
      }
    }
    if (!hrefs.some(href => tdnetPage.test(href))) report("Casebook is missing source PDFs", source, casebook);
  }
  for (const match of targets) {
    const raw = match[1];
    if (!raw || raw.startsWith("#") || /^(?:mailto:|tel:|javascript:|data:)/i.test(raw)) continue;
    let url;
    try {
      url = new URL(raw, `https://jpinv.com${sourceRoute}`);
    } catch {
      report("invalid URL", source, raw);
      continue;
    }
    if (url.hostname !== "jpinv.com") continue;
    const targetFile = fileForPathname(url.pathname);
    if (!fileSet.has(targetFile)) {
      report("missing internal target", source, raw);
      continue;
    }
    const targetRoute = routeForFile(path.join(root, ...targetFile.split("/")));
    if (redirects.has(targetRoute)) report("internal link uses redirect", source, raw);
    const casebookParent = sourceRoute === casebook && targetRoute === "/ir-tools/";
    const legacyRedirect = legacyIrRoutes.get(sourceRoute) === targetRoute && redirects.has(sourceRoute);
    const glossaryParent = glossaryParents.get(sourceRoute) === targetRoute;
    const serviceToolsHub = serviceToolsSection && match.index >= serviceToolsSection.index &&
      match.index < serviceToolsSection.index + serviceToolsSection[0].length
      ? toolsHub[sourceRoute.startsWith("/en/") ? "en" : "ja"]
      : null;
    const homepageToolsHub = homepageToolsSection && match.index >= homepageToolsSection.index &&
      match.index < homepageToolsSection.index + homepageToolsSection[0].length ? homepageCollection : null;
    if (irToolCollections.has(targetRoute) && !casebookParent && !legacyRedirect && !glossaryParent &&
        targetRoute !== serviceToolsHub && targetRoute !== homepageToolsHub) {
      report("IR tools discovery link outside the approved routes", source, raw);
    }
    if (glossaryParents.has(targetRoute) && glossaryParents.get(targetRoute) !== sourceRoute &&
        glossaryParents.get(targetRoute) !== serviceToolsHub && glossaryParents.get(targetRoute) !== homepageToolsHub) {
      report("Glossary discovery link outside the approved routes", source, raw);
    }
    if (targetRoute === casebook && !irToolCollections.has(sourceRoute) && !reviewRoutes.has(sourceRoute)) {
      report("Casebook discovery link outside the tools collection or review service", source, raw);
    }
  }
}

const nav = fs.readFileSync(path.join(root, "assets", "nav.js"), "utf8");
const footer = nav.match(/var FOOTER = \[([\s\S]*?)\n  \];/)?.[1] ?? "";
const irColumn = footer.match(/\{ head: \{ ja: "海外IRツール集", en: "IR Tools", jaHref: "([^"]+)", enHref: "([^"]+)" \}, items: \[([\s\S]*?)\] \}/);
const irRoutePattern = /["'\x60](?:(?:https:\/\/jpinv\.com)?\/(?:en\/)?ir-tools(?:\/[^"'\x60]*)?|https:\/\/tools\.jpinv\.com\/ir-english-check\/[^"'\x60]*)["'\x60]/i;
for (const [collection, expected] of irToolCollections) {
  if (!fileSet.has(fileForPathname(collection))) report("missing IR tools page", "assets/nav.js", collection);
  const locale = collection.startsWith("/en/") ? "en" : "ja";
  const links = [...(irColumn?.[3] ?? "").matchAll(new RegExp(`${locale}Href: "([^"]+)"`, "g"))].map((match) => match[1]);
  if (irColumn?.[locale === "ja" ? 1 : 2] !== collection || JSON.stringify(links) !== JSON.stringify(expected)) {
    report("expected the IR tools heading and all six links in dashboard order in the main footer", "assets/nav.js", collection);
  }
}
if (irRoutePattern.test(nav.replace(irColumn?.[0] ?? "", ""))) {
  report("IR tools discovery link outside the main footer", "assets/nav.js", "/ir-tools/");
}
for (const [legacy, target] of legacyIrRoutes) {
  const file = path.join(root, fileForPathname(legacy));
  const body = bodies.get(file) ?? "";
  if (!redirects.has(legacy) || !body.includes(`content="0; url=${target}"`)) {
    report("Missing IR tools migration redirect", legacy, target);
  }
}

const sitemapPath = path.join(root, "sitemap.xml");
const sitemap = fs.readFileSync(sitemapPath, "utf8");
const locations = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1]);
const alternates = new Set(Array.from(
  sitemap.matchAll(/<xhtml:link\b(?=[^>]*\brel=["']alternate["'])(?=[^>]*\bhref=["']([^"']+)["'])[^>]*>/gi),
  (match) => match[1],
));
for (const route of [...irToolCollections.keys(), ...glossaryParents.keys(), casebook]) {
  if (!locations.includes(`https://jpinv.com${route}`)) report("IR tools route missing from sitemap", "sitemap.xml", route);
}
for (const location of locations) {
  if (locations.indexOf(location) !== locations.lastIndexOf(location)) {
    report("duplicate sitemap location", "sitemap.xml", location);
  }
}
function checkSitemapTarget(location, kind) {
  const url = URL.parse(location);
  if (url?.origin !== "https://jpinv.com" || url.search || url.hash) {
    report(`invalid ${kind} URL`, "sitemap.xml", location);
    return;
  }
  const targetFile = fileForPathname(url.pathname);
  if (!fileSet.has(targetFile)) {
    report(`${kind} target missing`, "sitemap.xml", location);
    return;
  }
  const file = path.join(root, ...targetFile.split("/"));
  const body = bodies.get(file) ?? fs.readFileSync(file, "utf8");
  if (/<meta[^>]+http-equiv=["']?refresh/i.test(body)) {
    report(`${kind} target redirects`, "sitemap.xml", location);
  }
  if (/<meta\b(?=[^>]*\bname=["'](?:robots|googlebot)["'])(?=[^>]*\bcontent=["'][^"']*\bnoindex\b)[^>]*>/i.test(body)) {
    report(`${kind} target is noindex`, "sitemap.xml", location);
  }
  const canonical = body.match(/<link(?=[^>]*\brel=["']canonical["'])(?=[^>]*\bhref=["']([^"']+)["'])[^>]*>/i)?.[1];
  if (!canonical || URL.parse(canonical, location)?.href !== url.href) {
    report(`${kind} canonical mismatch`, "sitemap.xml", `${location} -> ${canonical ?? "missing"}`);
  }
}

const sitemapLanguageGroups = new Map(Array.from(sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g), ([, entry]) => {
  const location = entry.match(/<loc>([^<]+)<\/loc>/)?.[1];
  const links = Array.from(entry.matchAll(/<xhtml:link\b(?=[^>]*\bhreflang="([^"]+)")(?=[^>]*\bhref="([^"]+)")[^>]*>/g),
    ([, language, href]) => [language, href]).sort(([a], [b]) => a.localeCompare(b));
  return [location, links];
}));
for (const [location, links] of sitemapLanguageGroups) {
  if (links.length && !links.some(([, href]) => href === location)) {
    report("missing sitemap self-reference", "sitemap.xml", location);
  }
  for (const [, href] of links) {
    if (JSON.stringify(sitemapLanguageGroups.get(href)) !== JSON.stringify(links)) {
      report("nonreciprocal sitemap hreflang", "sitemap.xml", `${location} -> ${href}`);
    }
  }
}

const locationSet = new Set(locations);
for (const location of locationSet) checkSitemapTarget(location, "sitemap");
for (const alternate of alternates) {
  if (!locationSet.has(alternate)) checkSitemapTarget(alternate, "sitemap alternate");
}

const sitemapFiles = new Map(locations.map(location =>
  [fileForPathname(new URL(location).pathname), location]));
const rootFile = "index.html";
const discovered = new Set([rootFile]);
const pending = [rootFile];
for (const file of pending) {
  const location = sitemapFiles.get(file);
  const markup = bodies.get(path.join(root, ...file.split("/"))) ?? "";
  const staticMarkup = markup.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi, "");
  for (const [, href] of staticMarkup.matchAll(/<a\b[^>]*\shref=["']([^"']+)["']/gi)) {
    const target = URL.parse(href.replaceAll("&amp;", "&"), location);
    if (target?.origin !== "https://jpinv.com") continue;
    const targetFile = fileForPathname(target.pathname);
    if (sitemapFiles.has(targetFile) && !discovered.has(targetFile)) {
      discovered.add(targetFile);
      pending.push(targetFile);
    }
  }
}
for (const [file, location] of sitemapFiles) {
  if (!discovered.has(file)) report("no static link path from homepage", file, location);
}

if (issues.length) {
  console.error(`Indexing check failed with ${issues.length} issue(s):`);
  for (const issue of issues) console.error(`- ${issue.kind}: ${issue.source} -> ${issue.target}`);
  process.exitCode = 1;
} else {
  console.log(`Indexing check passed: ${htmlFiles.length} HTML files, ${locations.length} sitemap locations and ${alternates.size} unique alternate targets.`);
}
