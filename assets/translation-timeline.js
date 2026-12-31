const timeline = document.querySelector('.process-timeline');

if (timeline) {
  const steps = Array.from(timeline.querySelectorAll('.process-timeline-step'));
  const buttons = steps.map(step => step.querySelector('.process-timeline-button'));
  const panels = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));
  const canHover = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  let activeIndex = -1;

  function selectStep(index) {
    if (index === activeIndex) return;
    activeIndex = index;

    buttons.forEach((button, stepIndex) => {
      const selected = stepIndex === index;
      button.setAttribute('aria-expanded', String(selected));
      panels[stepIndex].inert = !selected;
      steps[stepIndex].toggleAttribute('data-passed', stepIndex < index);
    });

    // The rail spans the distance between the first and last column centers.
    timeline.style.setProperty('--process-progress', `${80 * index / (steps.length - 1)}%`);
  }

  buttons.forEach((button, index) => {
    button.addEventListener('pointerenter', event => {
      if (canHover.matches && event.pointerType !== 'touch') selectStep(index);
    });
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) selectStep(index);
    });
    button.addEventListener('click', () => selectStep(index));
    button.disabled = false;
  });

  selectStep(0);
  timeline.setAttribute('data-enhanced', '');
}
