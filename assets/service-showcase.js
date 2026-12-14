(() => {
  for (const comparison of document.querySelectorAll('[data-svc-comparison]')) {
    const selector = comparison.querySelector('select');
    const panels = Array.from(comparison.querySelectorAll('.tr-additional'), (panel) => ({
      panel,
      id: panel.querySelector('.tr-additional-body').id,
    }));

    const select = (id) => {
      selector.value = id;
      for (const example of panels) {
        const visible = example.id === id;
        example.panel.hidden = !visible;
        example.panel.open = visible;
      }
    };

    const openLinkedExample = () => {
      const hash = location.hash.slice(1).replace(/-title$/, '');
      if (panels.some((example) => example.id === hash)) {
        select(hash);
        requestAnimationFrame(() => document.getElementById(hash).scrollIntoView());
      }
    };

    comparison.classList.add('is-ready');
    selector.parentElement.hidden = false;
    select(selector.options[0].value);
    openLinkedExample();
    window.addEventListener('hashchange', openLinkedExample);

    selector.addEventListener('change', () => {
      const id = selector.value;
      select(id);
      history.replaceState(history.state, '', '#' + id);
      window.JIIAnalytics?.trackEvent('cta_click', { cta_id: 'service_example_' + id });
    });
  }

  for (const gallery of document.querySelectorAll('[data-svc-doc-browser]')) {
    const nav = gallery.querySelector('.svc-doc-nav');
    const picker = gallery.querySelector('.svc-doc-select');
    const buttons = [...nav.querySelectorAll('button')];
    const panels = [...gallery.querySelectorAll('.svc-doc-item')];
    const first = panels[0].id;

    const showDocument = (id) => {
      picker.value = id;
      for (const node of buttons) node.setAttribute('aria-pressed', String(node.getAttribute('aria-controls') === id));
      for (const panel of panels) {
        panel.open = panel.id === id;
        panel.hidden = !panel.open;
      }
    };
    const openDocumentAnchor = () => {
      const id = location.hash.slice(1);
      if (!panels.some((panel) => panel.id === id)) return;
      showDocument(id);
      requestAnimationFrame(() => document.getElementById(id).scrollIntoView());
    };

    gallery.classList.add('is-ready');
    nav.hidden = false;
    picker.hidden = false;
    showDocument(first);
    openDocumentAnchor();
    window.addEventListener('hashchange', openDocumentAnchor);
    for (const node of buttons) {
      node.addEventListener('click', () => showDocument(node.getAttribute('aria-controls')));
    }
    picker.addEventListener('change', () => showDocument(picker.value));
  }

  const disclosure = document.querySelector('.svc-page[data-svc-family="disclosure"]');
  if (!disclosure) return;
  const trackedLinks = {
    '[aria-labelledby="disclosure-pricing-title"] a': 'service_pricing',
    '#free-trial a[href*="inquiry=translation-trial"]': 'service_free_human_sample',
    '#free-trial a[href*="tools.jpinv.com"]': 'service_free_ai_tool',
  };
  for (const [selector, id] of Object.entries(trackedLinks)) {
    disclosure.querySelector(selector)?.addEventListener('click', () => {
      window.JIIAnalytics?.trackEvent('cta_click', { cta_id: id });
    });
  }
})();
