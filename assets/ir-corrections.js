(() => {
  const form = document.querySelector('.rc-search');
  const query = document.querySelector('#rc-query');
  const empty = document.querySelector('.rc-empty');
  const more = document.querySelector('#rc-more');
  const results = document.querySelector('#rc-results');
  const pageSize = Number(results.dataset.pageSize);
  const normalize = text => text.normalize('NFKC').toLowerCase().replaceAll('髙', '高').replace(/[−–]/g, '-');
  const cases = [...results.querySelectorAll('.rc-case')].map(element => ({
    element,
    text: normalize(`${element.id} ${element.textContent} ${element.dataset.keywords}`),
  }));
  let limit = pageSize;

  function matchedCases() {
    const words = normalize(query.value).trim().split(/\s+/u).filter(Boolean);
    return cases.filter(({text}) => words.every(word => text.includes(word)));
  }

  function render(matches = matchedCases()) {
    const visible = new Set(matches.slice(0, limit));
    for (const item of cases) item.element.hidden = !visible.has(item);
    empty.hidden = matches.length !== 0;
    more.hidden = matches.length <= limit;
  }

  function revealAnchor() {
    const targetId = location.hash.slice(1);
    const index = cases.findIndex(({element}) => element.id === targetId || element.querySelector('h2').id === targetId);
    if (index < 0) return;
    const target = cases[index].element;
    if (target.hidden) {
      query.value = '';
      limit = Math.max(limit, Math.ceil((index + 1) / pageSize) * pageSize);
      render();
    }
    requestAnimationFrame(() => target.scrollIntoView({block: 'start'}));
  }

  form.addEventListener('input', () => {
    limit = pageSize;
    render();
  });
  form.addEventListener('submit', event => event.preventDefault());
  more.addEventListener('click', () => {
    const matches = matchedCases();
    const firstHidden = matches[limit];
    limit += pageSize;
    render(matches);
    firstHidden.element.focus();
  });
  window.addEventListener('hashchange', revealAnchor);
  form.hidden = false;
  render();
  revealAnchor();
})();
