import assert from "node:assert/strict";
import test from "node:test";
import { extractDeckGlossary } from "../assets/ir-glossary-engine.mjs";

const deck = (rows, language) => [{
  page: 1,
  blocks: [
    { text: language === "ja" ? "日本基準" : "Japanese GAAP", x: .14, y: .07, width: .3 },
    ...rows.flatMap(([japanese, english, number], index) => [
      { text: language === "ja" ? japanese : english, x: .14, y: .18 + index * .15, width: .28 },
      { text: number, x: .64, y: .18 + index * .15, width: .2 },
    ]),
  ],
}];

const rows = [
  ["運用支援クラウド", "Operations Support Cloud", "1,291"],
  ["契約更新率", "Contract Renewal Rate", "9,385"],
  ["営業利益", "Operating profit", "4,232"],
  ["売上高", "Net sales", "9,892"],
];
const dictionary = [
  ["売上高", "Net sales", ["JGAAP"]],
  ["営業利益", "Operating profit", ["JGAAP", "IFRS"]],
];

test("selects independently evidenced exact terms and keeps stable bilingual evidence", () => {
  const result = extractDeckGlossary(deck(rows, "ja"), deck(rows, "en"), dictionary);
  assert.equal(result.confirmedPages, 1);
  assert.deepEqual(new Set(result.candidates.filter(term => term.selected).map(term => term.en)),
    new Set(["Net sales", "Operating profit"]));
  assert(result.candidates.every(term => term.sources.every(source => /^J1\.\d+$/.test(source.jaId) &&
    /^E1\.\d+$/.test(source.enId))));
});

test("does not pair contradictory numeric rows on geometry alone", () => {
  const rearranged = [rows[0], rows[2], rows[1], rows[3]];
  const result = extractDeckGlossary(deck(rows, "ja"), deck(rearranged, "en"), dictionary);
  const legitimate = new Set(rows.map(([japanese, english]) => japanese + "\0" + english));
  assert(result.candidates.filter(term => term.ja !== "日本基準").every(term => legitimate.has(term.ja + "\0" + term.en)));
});

test("selects an exact product spelling printed in both paired decks", () => {
  const japan=deck(rows,"ja"), english=deck(rows,"en");
  for (const document of [japan,english]) {
    document[0].blocks.push({text:"ExampleCloud Platform",x:.15,y:.87,width:.3});
  }
  const result=extractDeckGlossary(japan,english,dictionary);
  const item=result.candidates.find(term=>term.ja==="ExampleCloud Platform");
  assert.equal(item?.en,"ExampleCloud Platform");
  assert.equal(item?.selected,true);
  assert.equal(item?.sources[0].method,"name");
});
