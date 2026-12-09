(() => {
  'use strict';

  const form = document.getElementById('inquiry-form');
  const calculator = document.getElementById('instant-quote');
  if (!form || !calculator) return;

  const direction = document.getElementById('quote-direction');
  const documentType = document.getElementById('quote-document');
  const documentField = documentType.closest('.quote-field');
  const volume = document.getElementById('quote-count');
  const unit = document.getElementById('quote-unit');
  const result = document.getElementById('quote-result');
  const estimateLink = document.getElementById('quote-cta');
  const contact = document.getElementById('contact');
  const attachedEstimate = document.getElementById('attached-estimate');
  const submit = document.getElementById('form-submit-btn');
  const status = document.getElementById('form-status');
  const success = document.getElementById('form-success');
  const service = form.elements.service_type;
  const ctaSource = form.elements.cta_source;
  const ctaContext = form.elements.cta_context;

  const language = document.documentElement.lang;
  const numbers = new Intl.NumberFormat(language);
  const baseSource = 'pricing';
  const estimateSource = 'pricing_instant_quote';
  const initialSubmitLabel = submit.textContent;
  let recaptchaReady;
  let submitting = false;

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
    ctaSource.value = source;
    setEstimate('');
  }

  function updateEstimate() {
    const englishSource = direction.value === 'en-ja';
    const count = volume.valueAsNumber;
    const validCount = volume.validity.valid && Number.isInteger(count) && count > 0;
    const [low, high] = englishSource ? [12, 22] : documentType.value === 'strategic' ? [10, 14] : [6, 9];

    documentField.hidden = englishSource;
    documentType.disabled = englishSource;
    unit.textContent = englishSource ? unit.dataset.words : unit.dataset.characters;
    const fee = validCount ? '¥' + numbers.format(count * low) + '–¥' + numbers.format(count * high) : '';
    result.textContent = fee || result.dataset.empty;
    estimateLink.hidden = !fee;
    if (!fee) return '';

    const scope = englishSource ? chosenLabel(direction) : chosenLabel(documentType);
    const quantity = numbers.format(count) + ' ' + unit.textContent;
    return [scope, quantity, fee, result.dataset.tax].join(' · ');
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
  estimateLink.addEventListener('click', () => {
    const estimate = updateEstimate();
    if (estimate) {
      setInquiryService('translation', estimateSource);
      setEstimate(estimate);
    }
    showForm();
  });

  function loadRecaptcha(siteKey) {
    if (window.grecaptcha?.ready) return Promise.resolve();
    if (!recaptchaReady) {
      recaptchaReady = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        const timeout = setTimeout(() => {
          script.remove();
          reject(new Error('reCAPTCHA load timeout'));
        }, 10000);
        script.src = 'https://www.google.com/recaptcha/api.js?render=' + encodeURIComponent(siteKey);
        script.async = true;
        script.onload = () => {
          clearTimeout(timeout);
          resolve();
        };
        script.onerror = () => {
          clearTimeout(timeout);
          script.remove();
          reject(new Error('reCAPTCHA unavailable'));
        };
        document.head.appendChild(script);
      }).catch((error) => {
        recaptchaReady = undefined;
        throw error;
      });
    }
    return recaptchaReady;
  }

  async function verificationToken() {
    const siteKey = form.dataset.recaptchaSiteKey;
    if (!siteKey) return '';
    await loadRecaptcha(siteKey);
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('reCAPTCHA verification timeout')), 10000);
      window.grecaptcha.ready(() => {
        window.grecaptcha.execute(siteKey, { action: 'rfq_' + language }).then(resolve, reject)
          .finally(() => clearTimeout(timeout));
      });
    });
  }

  function showError(message) {
    status.hidden = false;
    status.textContent = message;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting) return;

    for (const name of ['company_name', 'work_email', 'message']) {
      form.elements[name].value = form.elements[name].value.trim();
    }
    if (!form.reportValidity()) return;

    submitting = true;
    submit.disabled = true;
    submit.textContent = form.dataset.sending;
    form.setAttribute('aria-busy', 'true');
    status.hidden = true;
    status.textContent = '';

    try {
      const data = new FormData(form);
      try {
        const token = await verificationToken();
        if (token) data.set('g-recaptcha-response', token);
      } catch {
        showError(form.dataset.captchaError);
        return;
      }

      if (!data.get('cta_context')) data.delete('cta_context');
      const response = await fetch(form.action, {
        method: 'POST',
        body: data,
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) {
        showError(form.dataset.error);
        return;
      }

      form.reset();
      setEstimate('');
      form.hidden = true;
      success.hidden = false;
      success.focus();
    } catch {
      showError(form.dataset.error);
    } finally {
      submitting = false;
      submit.disabled = false;
      submit.textContent = initialSubmitLabel;
      form.removeAttribute('aria-busy');
    }
  });

  calculator.hidden = false;
  if (window.location.hash === '#instant-quote') calculator.open = true;
  updateEstimate();
})();
