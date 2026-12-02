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
// The public collection carries the official translation tool. Its discovery
// links belong in the shared footer. Change the scope with site owner approval.
const irToolCollections = new Map([
  ["/governance/", "https://tools.jpinv.com/ir-english-check/?source=website-ja-home"],
  ["/en/governance/", "https://tools.jpinv.com/ir-english-check/"],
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
  const approvedTool = irToolCollections.get(sourceRoute);
  if (approvedTool && (targets.length !== 1 || targets[0] !== approvedTool)) {
    report("IR tools page must link only to its approved translation tool", source, targets.join(", "));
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
    if (irToolCollections.has(targetRoute)) {
      report("IR tools discovery link outside the shared footer", source, raw);
    }
  }
}

const nav = fs.readFileSync(path.join(root, "assets", "nav.js"), "utf8");
const footerLinks = nav.match(/var FOOTER_LINKS = \[([\s\S]*?)\n  \];/)?.[1] ?? "";
const irToolLinkPattern = /["'\x60](?:https:\/\/jpinv\.com)?(\/(?:en\/)?governance\/?)(?:[?#][^"'\x60]*)?["'\x60]/gi;
const footerToolRoutes = Array.from(footerLinks.matchAll(irToolLinkPattern), (match) => match[1]);
for (const collection of irToolCollections.keys()) {
  if (!fileSet.has(fileForPathname(collection))) report("missing IR tools page", "assets/nav.js", collection);
  if (footerToolRoutes.filter((route) => route === collection).length !== 1) {
    report("expected one IR tools link in the shared footer", "assets/nav.js", collection);
  }
}
if (irToolLinkPattern.test(nav.replace(footerLinks, ""))) {
  report("IR tools discovery link outside the footer link list", "assets/nav.js", "/governance/");
}

const sitemapPath = path.join(root, "sitemap.xml");
const sitemap = fs.readFileSync(sitemapPath, "utf8");
const locations = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1]);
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
