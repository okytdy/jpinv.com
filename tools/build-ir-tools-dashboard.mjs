import { createHash } from "node:crypto";
import fs from "node:fs";
import { correctionsArchive, irTools, servicesOverview, toolsHub } from "./lib/ir-tools.mjs";

const root = new URL("../", import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), "utf8").replaceAll("\r\n", "\n");
const args = process.argv.slice(2);
const check = args.includes("--check");
const copy = JSON.parse(read("content/ir-tools/dashboard.json"));
const template = read("content/ir-tools/dashboard.html.in");
const navSource = read("assets/nav.js");
const navBlock = /  \/\* IR-TOOLS-FOOTER-START \*\/[\s\S]*?  \/\* IR-TOOLS-FOOTER-END \*\//;
const encode = value => value.replace(/[&<>"']/g,
  char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const version = asset => createHash("sha256").update(asset).digest("hex").slice(0, 10);

function output(file, html) {
  if (check) {
    if (read(file) !== html) throw new Error(file + " is out of date. Run tools/build-ir-tools-dashboard.mjs.");
    return;
  }
  fs.writeFileSync(new URL(file, root), html);
}

function verifyLabels(labels, keys, context, allowEmpty = []) {
  if (!labels || Object.keys(labels).length !== keys.length || !keys.every(key =>
    typeof labels[key] === "string" && (labels[key].trim() || allowEmpty.includes(key))
    && !/[<>\u0000-\u001f]/.test(labels[key]))) {
    throw new Error("Expected approved dashboard copy for " + context);
  }
}

if (!copy.ja || !copy.en || Object.keys(copy).length !== 2) throw new Error("Both dashboard languages are required");
for (const [lang, labels] of Object.entries(copy)) {
  verifyLabels({ title: labels.title, description: labels.description, servicesLink: labels.servicesLink }, ["title", "description", "servicesLink"], lang);
  if ("searchTitle" in labels) verifyLabels({ searchTitle: labels.searchTitle }, ["searchTitle"], lang);
  verifyLabels(labels.timing, ["full", "short"], lang + ".timing");
  verifyLabels(labels.archive, ["link", "title", "search", "more", "empty", "sources", "back"], lang + ".archive");
  for (const { key } of irTools) verifyLabels(labels.tools[key], ["title", "cue"], lang + "." + key, ["cue"]);
}
if (!navBlock.test(navSource)) throw new Error("The shared nav is missing its IR tools footer block");

const footer = [
  "  /* IR-TOOLS-FOOTER-START */",
  `    { head: { ja: "海外IRツール集", en: "IR Tools", jaHref: "${toolsHub.ja}", enHref: "${toolsHub.en}" }, items: [`,
  irTools.map(tool => `        { ja: ${JSON.stringify(copy.ja.tools[tool.key].title)}, en: ${JSON.stringify(copy.en.tools[tool.key].title)}, jaHref: ${JSON.stringify(tool.ja)}, enHref: ${JSON.stringify(tool.en)} }`).join(",\n"),
  "      ] }",
  "  /* IR-TOOLS-FOOTER-END */",
].join("\n");
const nav = navSource.replace(navBlock, () => footer);
output("assets/nav.js", nav);

function card(tool, lang) {
  const label = copy[lang].tools[tool.key];
  const timing = tool.key === "glossary" ? "" : copy[lang].timing[tool.key === "release" ? "full" : "short"];
  const titleId = `ir-tool-${tool.key}`;
  const descriptionIds = [label.cue && `${titleId}-cue`, timing && `${titleId}-time`].filter(Boolean);
  const description = descriptionIds.length ? ` aria-describedby="${descriptionIds.join(" ")}"` : "";
  return `        <li>
          <a class="ir-app" data-tool="${tool.key}" href="${encode(tool[lang])}" aria-labelledby="${titleId}"${description}>
            <span class="ir-icon" aria-hidden="true"><i></i></span>
            <span class="ir-app-title" id="${titleId}">${encode(label.title)}</span>${label.cue ? `\n            <span class="ir-app-cue" id="${titleId}-cue">${encode(label.cue)}</span>` : ""}
${timing ? `            <span class="ir-app-time" id="${titleId}-time">${encode(timing)}</span>\n` : ""}            <span class="ir-launch-arrow" aria-hidden="true"></span>
          </a>
        </li>`;
}

for (const lang of ["ja", "en"]) {
  const content = copy[lang];
  const canonical = "https://jpinv.com" + toolsHub[lang];
  const values = {
    lang, canonical, title: encode(content.title), pageTitle: encode((content.searchTitle ?? content.title) + " | JII"),
    description: encode(content.description), archiveUrl: correctionsArchive, archiveLink: encode(content.archive.link),
    servicesUrl: encode(servicesOverview[lang]), servicesLink: encode(content.servicesLink),
    css: version(read("assets/ir-tools.css")), nav: version(nav.replace(/(assets\/(?:nav\.js|hero\.js|hero\.css)\?v=)[0-9a-zA-Z]+/g, "$1")),
    script: version(read("assets/ir-dashboard.js")),
    cards: irTools.map(tool => card(tool, lang)).join("\n"),
    structuredData: JSON.stringify({
      "@context": "https://schema.org", "@type": "CollectionPage", name: content.title,
      description: content.description, url: canonical, inLanguage: lang, isAccessibleForFree: true,
    }),
  };
  output(toolsHub[lang].slice(1) + "index.html", template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key]));
}
