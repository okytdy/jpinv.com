#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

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
const casebook = "/ir-tools/corrections/";
const inlineCasebook = "/ir-tools/";
const tdnetPage = /^https:\/\/www2\.jpx\.co\.jp\/disc\/[0-9A-Z]{5}\/\d{18}\.pdf#page=[1-9]\d*$/;
const worker = "https://tools.jpinv.com/ir-english-check/";
const irToolCollections = new Map(["/ir-tools/", "/en/ir-tools/"].map((route) => {
  const tracking = route.startsWith("/en/") ? "" : "source=website-ja-home&";
  return [route, [`${worker}?${tracking}mode=translate`, `${worker}?${tracking}mode=edit`, `${route}glossary/`]];
}));
const glossaryParents = new Map([...irToolCollections].map(([parent, links]) => [links[2], parent]));
const expandedIrLinks = ["presentation/", "bilingual-check/", "investor-qa/"];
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
  const targets = [
    ...Array.from(body.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi), (match) => match[1]),
    ...Array.from(body.matchAll(/\bdata-share-url\s*=\s*["']([^"']+)["']/gi), (match) => match[1]),
  ];
  const approvedTools = irToolCollections.get(sourceRoute);
  if (approvedTools) {
    const embedded = sourceRoute === inlineCasebook;
    const localePrefix = sourceRoute.startsWith("/en/") ? "en/" : "";
    const expected = [...approvedTools, ...expandedIrLinks.map((route) => worker + localePrefix + route)];
    if (!embedded) expected.push(casebook);
    const embeddedHtml = embedded ? body.match(/<!-- JII-IR-CASEBOOK-START -->([\s\S]*?)<!-- JII-IR-CASEBOOK-END -->/)?.[1] : "";
    const inlineLinks = [...(embeddedHtml ?? "").matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((match) => match[1]);
    if (embedded && (!embeddedHtml?.includes('id="correction-examples"') || !inlineLinks.some((href) => tdnetPage.test(href)))) {
      report("Japanese IR tools page must contain the correction casebook", source, inlineCasebook);
    }
    const links = targets.filter((target) => !inlineLinks.includes(target)).map((target) => target.replaceAll("&amp;", "&"));
    if (links.length !== expected.length || expected.some((target) => !links.includes(target))) {
      report("IR tools page must link to each approved tool and surface the casebook", source, links.join(", "));
    }
    for (const href of inlineLinks) {
      if (!href.startsWith("#") && !tdnetPage.test(href)) report("Embedded casebook link must cite an exact TDnet PDF page", source, href);
    }
  }
  if (sourceRoute === casebook) {
    for (const href of targets) {
      if (href === "/ir-tools/" || href.startsWith("#")) continue;
      if (!tdnetPage.test(href)) {
        report("Casebook link must cite an exact TDnet PDF page", source, href);
      }
    }
  }
  for (const raw of targets) {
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
    if (irToolCollections.has(targetRoute) && !casebookParent && !legacyRedirect && !glossaryParent) {
      report("IR tools discovery link outside the approved routes", source, raw);
    }
    if (glossaryParents.has(targetRoute) && glossaryParents.get(targetRoute) !== sourceRoute) {
      report("Glossary discovery link outside its tools collection", source, raw);
    }
    if (targetRoute === casebook && !irToolCollections.has(sourceRoute)) {
      report("Casebook discovery link outside the tools collection", source, raw);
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
    report("expected the IR tools heading and all three direct links in the main footer", "assets/nav.js", collection);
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
for (const route of [...irToolCollections.keys(), ...glossaryParents.keys(), casebook]) {
  if (!locations.includes(`https://jpinv.com${route}`)) report("IR tools route missing from sitemap", "sitemap.xml", route);
}
for (const location of locations) {
  if (locations.indexOf(location) !== locations.lastIndexOf(location)) {
    report("duplicate sitemap location", "sitemap.xml", location);
  }
}
for (const location of locations) {
  const url = new URL(location);
  const targetFile = fileForPathname(url.pathname);
  if (!fileSet.has(targetFile)) {
    report("sitemap target missing", "sitemap.xml", location);
    continue;
  }
  const file = path.join(root, ...targetFile.split("/"));
  const body = bodies.get(file) ?? fs.readFileSync(file, "utf8");
  if (/<meta[^>]+http-equiv=["']?refresh/i.test(body)) {
    report("sitemap target redirects", "sitemap.xml", location);
  }
  if (/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(body)) {
    report("sitemap target is noindex", "sitemap.xml", location);
  }
  const canonical = body.match(/<link(?=[^>]*\brel=["']canonical["'])(?=[^>]*\bhref=["']([^"']+)["'])[^>]*>/i)?.[1];
  if (!canonical || new URL(canonical, location).href !== url.href) {
    report("sitemap canonical mismatch", "sitemap.xml", `${location} -> ${canonical ?? "missing"}`);
  }
}

if (issues.length) {
  console.error(`Indexing check failed with ${issues.length} issue(s):`);
  for (const issue of issues) console.error(`- ${issue.kind}: ${issue.source} -> ${issue.target}`);
  process.exitCode = 1;
} else {
  console.log(`Indexing check passed: ${htmlFiles.length} HTML files and ${locations.length} sitemap URLs.`);
}
