export const toolsHub = { ja: "/ir-tools/", en: "/en/ir-tools/" };
export const correctionsArchive = "/ir-tools/corrections/";
export const servicesOverview = { ja: "/サービス/", en: "/en/services/" };

const worker = "https://tools.jpinv.com/ir-english-check/";
const japaneseTracking = "source=website-ja-home&";

export const irTools = [
  { key: "release", ja: worker + "?" + japaneseTracking + "mode=translate", en: worker + "?mode=translate" },
  { key: "check", ja: worker + "bilingual-check/", en: worker + "en/bilingual-check/" },
  { key: "deck", ja: worker + "presentation/", en: worker + "en/presentation/" },
  { key: "meeting", ja: worker + "investor-qa/", en: worker + "en/investor-qa/" },
  { key: "glossary", ja: toolsHub.ja + "glossary/", en: toolsHub.en + "glossary/" },
  { key: "edit", ja: worker + "?" + japaneseTracking + "mode=edit", en: worker + "?mode=edit" },
];
