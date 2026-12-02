(() => {
  const form = document.querySelector('.rc-filter');
  const query = document.querySelector('#rc-query');
  const category = document.querySelector('#rc-category');
  const documentType = document.querySelector('#rc-document');
  const count = document.querySelector('#rc-count');
  const empty = document.querySelector('.rc-empty');
  const normalize = (text) => text.normalize('NFKC').toLowerCase().replaceAll('髙', '高').replace(/[−–]/g, '-');
  const cards = Array.from(document.querySelectorAll('.rc-card'), (card) => ({
    card,
    text: normalize(card.textContent + ' ' + (card.dataset.keywords || '')),
  }));

  function filter() {
    const words = normalize(query.value).trim().split(/\s+/u).filter(Boolean);
    const notices = new Set();
    let hits = 0;
    for (const {card, text} of cards) {
      const matches = (!category.value || card.dataset.category === category.value)
        && (!documentType.value || card.dataset.document === documentType.value)
        && words.every((word) => text.includes(word));
      card.hidden = !matches;
      if (matches) {
        hits += 1;
        notices.add(card.dataset.notice);
      }
    }
    count.textContent = hits + '箇所／' + notices.size + '件';
    empty.hidden = hits !== 0;
  }

  form.addEventListener('input', filter);
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('reset', () => requestAnimationFrame(filter));
  window.addEventListener('pageshow', filter);
  form.hidden = false;
  filter();
})();
