import { createHash } from "node:crypto";
import fs from "node:fs";
import { renderIrWorkflow } from "./lib/ir-workflow.mjs";

const root = new URL("../", import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), "utf8").replaceAll("\r\n", "\n");
const copy = JSON.parse(read("content/ir-tools/workflows.json"));
const version = createHash("sha256").update(read("assets/ir-workflow.css")).digest("hex").slice(0, 12);
const markers = /<!-- IR-WORKFLOW-START -->[\s\S]*?<!-- IR-WORKFLOW-END -->/;

for (const lang of ["ja", "en"]) {
  const file = (lang === "ja" ? "" : "en/") + "ir-tools/glossary/index.html";
  const current = read(file);
  if (!markers.test(current) || !current.includes("/assets/ir-workflow.css?v=")) {
    throw new Error(file + " is missing the workflow template.");
  }
  const diagram = renderIrWorkflow(copy[lang], "glossary").replaceAll("\n", "\n      ");
  const updated = current.replace(markers, () => `<!-- IR-WORKFLOW-START -->\n      ${diagram}\n      <!-- IR-WORKFLOW-END -->`)
    .replace(/(\/assets\/ir-workflow\.css\?v=)[a-z0-9]+/, (_, prefix) => prefix + version);
  if (process.argv.includes("--check")) {
    if (current !== updated) throw new Error(file + " is out of date. Run tools/build-ir-glossary-workflow.mjs.");
  } else {
    fs.writeFileSync(new URL(file, root), updated);
  }
}
