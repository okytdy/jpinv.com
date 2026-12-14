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
