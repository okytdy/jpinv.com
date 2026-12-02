(() => {
  const form = document.querySelector('.rc-filter');
  const query = document.querySelector('#rc-query');
  const category = document.querySelector('#rc-category');
  const documentType = document.querySelector('#rc-document');
  const count = document.querySelector('#rc-count');
  const empty = document.querySelector('.rc-empty');
  const more = document.querySelector('#rc-more');
  const increment = 6;
  const normalize = text => text.normalize('NFKC').toLowerCase().replaceAll('髙', '高').replace(/[−–]/g, '-');
  const cases = [...document.querySelectorAll('.rc-case')].map(element => ({
    element,
    text: normalize(element.textContent + ' ' + element.dataset.keywords),
  }));
  let limit = increment;

  function filteredCases() {
    const words = normalize(query.value).trim().split(/\s+/u).filter(Boolean);
    return cases.filter(({element, text}) => (
      (!category.value || element.dataset.category === category.value) &&
      (!documentType.value || element.dataset.document === documentType.value) &&
      words.every(word => text.includes(word))
    ));
  }

  function render() {
    const matches = filteredCases();
    const visible = new Set(matches.slice(0, limit));
    for (const item of cases) item.element.hidden = !visible.has(item);
    const notices = new Set(matches.map(({element}) => element.dataset.notice));
    count.textContent = count.dataset.format.replace('{spots}', matches.length).replace('{notices}', notices.size);
    if (visible.size < matches.length) count.textContent += `（${visible.size}箇所を表示）`;
    empty.hidden = matches.length !== 0;
    more.hidden = visible.size >= matches.length;
  }

  function filter() {
    limit = increment;
    render();
  }

  function revealAnchor() {
    const target = document.getElementById(location.hash.slice(1));
    const index = cases.findIndex(({element}) => element === target);
    if (index !== -1 && target.hidden) {
      query.value = '';
      category.value = '';
      documentType.value = '';
      limit = Math.ceil((index + 1) / increment) * increment;
      render();
      requestAnimationFrame(() => target.scrollIntoView({block: 'start'}));
    } else if (target?.id.startsWith('pattern-')) {
      target.closest('details').open = true;
      requestAnimationFrame(() => target.scrollIntoView({block: 'start'}));
    }
  }

  more.addEventListener('click', () => {
    const firstHidden = filteredCases()[limit];
    limit += increment;
    render();
    firstHidden?.element.querySelector('h3 a').focus();
  });
  form.addEventListener('input', filter);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', () => requestAnimationFrame(filter));
  window.addEventListener('hashchange', revealAnchor);
  form.hidden = false;
  filter();
  revealAnchor();
})();
