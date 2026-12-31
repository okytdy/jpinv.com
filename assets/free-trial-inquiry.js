(() => {
  'use strict';
  const topic = document.getElementById('inq_type');
  const note = document.getElementById('trial-inquiry-note');
  const message = document.getElementById('inq_msg');
  if (!topic || !message) return;

  const defaultDescription = message.getAttribute('aria-describedby');
  const defaultPlaceholder = message.placeholder;
  const requestedTopic = new URLSearchParams(window.location.search).get('inquiry');
  const matchingOption = Array.from(topic.options).find(option => option.dataset.inquiry === requestedTopic);
  if (!topic.value && matchingOption) topic.value = matchingOption.value;

  function update() {
    const selected = topic.selectedOptions[0];
    const showTrial = note && selected?.dataset.inquiry === 'translation-trial';
    if (note) note.hidden = !showTrial;
    const description = [defaultDescription, showTrial ? note.id : null].filter(Boolean).join(' ');
    if (description) message.setAttribute('aria-describedby', description);
    else message.removeAttribute('aria-describedby');
    message.placeholder = selected?.dataset.inquiryHint || defaultPlaceholder;
  }

  topic.addEventListener('change', update);
  update();
})();
