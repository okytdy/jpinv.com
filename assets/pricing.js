(() => {
  'use strict';

  const form = document.getElementById('inquiry-form');
  const calculator = document.getElementById('instant-quote');
  if (!form || !calculator) return;

  const direction = document.getElementById('quote-direction');
  const documentType = document.getElementById('quote-document');
  const documentField = documentType.closest('.quote-field');
  const volume = document.getElementById('quote-count');
  const pages = document.getElementById('quote-pages');
  const pageField = pages.closest('.quote-field');
  const unit = document.getElementById('quote-unit');
  const result = document.getElementById('quote-result');
  const breakdown = document.getElementById('quote-breakdown');
  const translationCost = document.getElementById('quote-translation-fee');
  const layoutCost = document.getElementById('quote-layout-fee');
  const estimateLink = document.getElementById('quote-cta');
  const contact = document.getElementById('contact');
  const attachedEstimate = document.getElementById('attached-estimate');
  const service = form.elements.service_type;
  const message = form.elements.message;
  const defaultPlaceholder = message.placeholder;
  const ctaSource = form.elements.cta_source;
  const ctaContext = form.elements.cta_context;

  const language = document.documentElement.lang;
  const numbers = new Intl.NumberFormat(language);
  const rates = new Map(
    Array.from(document.querySelectorAll('[data-quote-rate]'), ({ dataset }) => [dataset.quoteRate, {
      rate: Number(dataset.rate),
      perPage: Number(dataset.layoutRate ?? 0),
    }]),
  );
  const baseSource = 'pricing';
  const estimateSource = 'pricing_instant_quote';

  function chosenLabel(field) {
    return field.selectedOptions[0].textContent.trim();
  }

  function setEstimate(text) {
    ctaContext.value = text;
    attachedEstimate.textContent = text;
    attachedEstimate.hidden = !text;
  }

  function setInquiryService(value, source = baseSource) {
    if (value && [...service.options].some((option) => option.value === value)) {
      service.value = value;
    }
    message.placeholder = service.selectedOptions[0]?.dataset.inquiryHint || defaultPlaceholder;
    ctaSource.value = source;
    setEstimate('');
  }

  function positiveInteger(field) {
    return field.validity.valid && Number.isSafeInteger(field.valueAsNumber) && field.valueAsNumber > 0;
  }

  function updateEstimate() {
    const englishSource = direction.value === 'en-ja';
    const { rate, perPage } = rates.get(englishSource ? 'en-ja' : documentType.value);
    const hasLayout = perPage > 0;

    documentField.hidden = englishSource;
    documentType.disabled = englishSource;
    pageField.hidden = !hasLayout;
    pages.disabled = !hasLayout;
    unit.textContent = englishSource ? unit.dataset.words : unit.dataset.characters;

    const valid = positiveInteger(volume) && (!hasLayout || positiveInteger(pages));
    breakdown.hidden = !hasLayout || !valid;
    if (!valid) {
      result.textContent = hasLayout ? result.dataset.pagesEmpty : result.dataset.empty;
      estimateLink.hidden = true;
      return '';
    }

    const count = volume.valueAsNumber;
    const layoutFee = hasLayout ? pages.valueAsNumber * perPage : 0;
    const translationFee = count * rate;
    if (hasLayout) {
      translationCost.textContent = '¥' + numbers.format(translationFee);
      layoutCost.textContent = '¥' + numbers.format(layoutFee);
    }
    const fee = '¥' + numbers.format(translationFee + layoutFee);
    result.textContent = fee;
    estimateLink.hidden = false;

    const scope = englishSource ? chosenLabel(direction) : chosenLabel(documentType);
    const quantity = numbers.format(count) + ' ' + unit.textContent;
    const estimate = [scope, quantity];
    if (hasLayout) {
      const pageUnit = pages.valueAsNumber === 1 ? pages.dataset.singular : pages.dataset.plural;
      estimate.push(numbers.format(pages.valueAsNumber) + ' ' + pageUnit);
    }
    return [...estimate, fee, result.dataset.tax].join(' · ');
  }

  function onEstimateInput() {
    const estimate = updateEstimate();
    if (ctaSource.value === estimateSource) setEstimate(estimate);
  }

  function showForm() {
    // Keep fragment navigation accessible and keep the fixed header clear of the focused heading.
    contact.querySelector('h2').focus({ preventScroll: true });
  }

  const params = new URLSearchParams(window.location.search);
  setInquiryService(params.get('service_type'), (params.get('cta_source') || baseSource).slice(0, 100));
  if (params.has('cta_context')) ctaContext.value = params.get('cta_context').slice(0, 500);

  for (const link of document.querySelectorAll('[data-rfq-service]')) {
    link.addEventListener('click', () => {
      setInquiryService(link.dataset.rfqService, link.dataset.rfqSource);
      if (link.dataset.rfqContext) setEstimate(link.dataset.rfqContext);
      showForm();
    });
  }

  service.addEventListener('change', () => setInquiryService(service.value));
  direction.addEventListener('change', onEstimateInput);
  documentType.addEventListener('change', onEstimateInput);
  volume.addEventListener('input', onEstimateInput);
  pages.addEventListener('input', onEstimateInput);
  estimateLink.addEventListener('click', () => {
    const estimate = updateEstimate();
    if (estimate) {
      setInquiryService('translation', estimateSource);
      setEstimate(estimate);
    }
    showForm();
  });

  // Let the browser submit the form so Formspree can show its hosted verification.

  calculator.hidden = false;
  if (window.location.hash === '#instant-quote') calculator.open = true;
  updateEstimate();
})();
