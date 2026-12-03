const illustrations = {
  translate: ["document", "run", "review", "save"],
  edit: ["pair", "run", "review", "save"],
  slides: ["slides", "run", "review", "save"],
  compare: ["pair", "run", "review", "save"],
  meeting: ["document", "run", "dialogue", "save"],
  glossary: ["pair", "run", "select", "save"],
};

export function escapeIrCopy(value) {
  return value.replace(/[&<>"']/g, character =>
    ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[character]);
}

export function renderIrWorkflow(labels, mode, {hidden = false} = {}) {
  const pictures = illustrations[mode];
  const steps = labels[mode];
  if (!pictures || !Array.isArray(steps) || steps.length !== pictures.length ||
      steps.some(step => typeof step !== "string" || !step.trim() || /[<>\u0000-\u001f]/.test(step))) {
    throw new Error("Missing reviewed workflow labels for " + mode);
  }
  const items = steps.map((label, index) => `    <li>
      <span class="ir-flow-count" aria-hidden="true">${index + 1}</span>
      <span class="ir-flow-art" data-art="${pictures[index]}" aria-hidden="true"><i></i></span>
      <span class="ir-flow-label">${escapeIrCopy(label)}</span>
    </li>`).join("\n");
  return `<ol class="ir-flow" role="list" data-workflow="${mode}"${hidden ? " hidden" : ""}>
${items}
  </ol>`;
}
