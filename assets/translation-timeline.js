const canHoverProcessStep = matchMedia('(any-hover: hover) and (any-pointer: fine)');

document.querySelectorAll('.process-timeline').forEach(timeline => {
  const steps = Array.from(timeline.querySelectorAll('.process-timeline-step'));
  const buttons = steps.map(step => step.querySelector('.process-timeline-button'));
  const details = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));
  let activeIndex = -1;

  function selectStep(index) {
    if (index === activeIndex) return;
    activeIndex = index;

    buttons.forEach((button, stepIndex) => {
      const selected = stepIndex === index;
      button.setAttribute('aria-expanded', String(selected));
      details[stepIndex].inert = !selected;
      steps[stepIndex].toggleAttribute('data-passed', stepIndex < index);
    });

    // The rail spans the distance between the first and last column centers.
    timeline.style.setProperty('--process-progress', `${80 * index / (steps.length - 1)}%`);
  }

  buttons.forEach((button, index) => {
    button.addEventListener('pointerenter', event => {
      if (canHoverProcessStep.matches && event.pointerType !== 'touch') selectStep(index);
    });
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) selectStep(index);
    });
    button.addEventListener('click', () => selectStep(index));
    button.disabled = false;
  });

  selectStep(0);
  timeline.setAttribute('data-enhanced', '');
});

const processTabList = document.querySelector('.process-tabs');

if (processTabList) {
  const tabs = Array.from(processTabList.querySelectorAll('[role="tab"]'));
  const workflows = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));

  function selectWorkflow(selectedIndex) {
    tabs.forEach((tab, index) => {
      const selected = index === selectedIndex;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      workflows[index].hidden = !selected;
    });
  }

  tabs.forEach((tab, index) => {
    workflows[index].setAttribute('role', 'tabpanel');
    workflows[index].setAttribute('aria-labelledby', tab.id);
    tab.addEventListener('focus', () => selectWorkflow(index));
    tab.addEventListener('click', () => selectWorkflow(index));
    tab.addEventListener('keydown', event => {
      let nextIndex;
      switch (event.key) {
        case 'ArrowLeft': nextIndex = (index + tabs.length - 1) % tabs.length; break;
        case 'ArrowRight': nextIndex = (index + 1) % tabs.length; break;
        case 'Home': nextIndex = 0; break;
        case 'End': nextIndex = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      selectWorkflow(nextIndex);
      tabs[nextIndex].focus();
    });
  });

  selectWorkflow(0);
  processTabList.hidden = false;
}
