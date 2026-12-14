(() => {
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
