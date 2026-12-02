(() => {
  const form = document.querySelector('.rc-filter');
  const query = document.querySelector('#rc-query');
  const documentType = document.querySelector('#rc-document');
  const count = document.querySelector('#rc-count');
  const empty = document.querySelector('.rc-empty');
  const normalize = (text) => text.normalize('NFKC').toLowerCase().replaceAll('髙', '高').replace(/[−–]/g, '-');
  const groups = [...document.querySelectorAll('.rc-group')];
  const patterns = [...document.querySelectorAll('.rc-pattern')].map((pattern) => {
    const heading = pattern.querySelector('summary');
    const text = normalize(heading.textContent + ' ' + (pattern.dataset.keywords || ''));
    const examples = [...pattern.querySelectorAll('.rc-example')].map((example) => {
      const label = normalize(example.querySelector('summary').textContent);
      const cases = [...example.querySelectorAll('.rc-case')].map((element) => ({
        element,
        text: text + ' ' + label + ' ' + normalize(element.textContent + ' ' + (element.dataset.keywords || '')),
      }));
      return {example, cases, rest: example.querySelector('.rc-case-more')};
    });
    return {pattern, examples};
  });
  let wasFiltering = false;

  function filter() {
    const words = normalize(query.value).trim().split(/\s+/u).filter(Boolean);
    const active = Boolean(words.length || documentType.value);
    const notices = new Set();
    let hits = 0;
    for (const {pattern, examples} of patterns) {
      let visibleExamples = 0;
      let singleExample;
      for (const {example, cases, rest} of examples) {
        const typeMatches = !documentType.value || documentType.value === example.dataset.document;
        let exampleFound = false;
        for (const {element, text} of cases) {
          const match = typeMatches && words.every(word => text.includes(word));
          element.hidden = !match;
          if (match) {
            hits += 1;
            exampleFound = true;
            notices.add(example.dataset.notice);
          }
        }
        if (rest) {
          rest.hidden = !rest.querySelector('.rc-case:not([hidden])');
          if (active && !rest.hidden && cases[0].element.hidden) rest.open = true;
          if (!active && wasFiltering) rest.open = false;
        }
        example.hidden = !exampleFound;
        if (exampleFound) {
          visibleExamples += 1;
          singleExample = example;
        }
      }
      pattern.hidden = visibleExamples === 0;
      if (active || wasFiltering) pattern.open = active && visibleExamples > 0;
      if (active && visibleExamples === 1) singleExample.open = true;
    }
    for (const group of groups) group.hidden = !group.querySelector('.rc-pattern:not([hidden])');
    count.textContent = count.dataset.format.replace('{spots}', hits).replace('{notices}', notices.size);
    empty.hidden = Boolean(hits);
    wasFiltering = active;
  }

  function revealAnchor() {
    const id = location.hash.slice(1);
    if (!id) return;
    const target = document.getElementById(id);
    if (!target?.classList.contains('rc-case')) return;
    if (target.hidden) {
      query.value = '';
      documentType.value = '';
      filter();
    }
    for (let node = target.parentElement; node; node = node.parentElement) {
      if (node instanceof HTMLDetailsElement) node.open = true;
    }
    requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
  }

  form.addEventListener('input', filter);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', () => requestAnimationFrame(filter));
  window.addEventListener('hashchange', revealAnchor);
  form.hidden = false;
  filter();
  revealAnchor();
})();
