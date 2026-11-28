import { esc } from './escape'
import type { LearningLevel } from './dialogs'

const steps: [string, string][] = [
  [
    'Choose your level',
    'Level 2 provides more guidance; Level 3 encourages independent exploration. Both use the same starter simulations.',
  ],
  [
    'Explore the 3D result',
    'Drag the 3D view to rotate it, use the wheel or pinch to zoom, and use the split-screen handle to resize.',
  ],
  [
    'Connect the nodes',
    'Choose a node OUT socket, then connect it to the correct input socket on another node.',
  ],
  [
    'Read and edit equations',
    'Open Maths, select Jump to node or Edit equation. Custom expressions use A and B.',
  ],
  [
    'Try a solution',
    'Use Working, Nearly or Broken in the test panel, then change values to see the result.',
  ],
  ['Save your work', 'Changes save locally. Export a graph as JSON or use optional cloud sync.'],
]

export const lastTourStep = steps.length - 1

/** Overlay for the guided six-step demo. */
export function tutorialMarkup(tutorialStep: number, learningLevel: LearningLevel) {
  const [title, body] = steps[Math.min(tutorialStep, lastTourStep)]
  return `<div class="tutorial-overlay"><section role="dialog" aria-modal="true" aria-label="Guided tutorial" class="tutorial-dialog"><small>Step ${tutorialStep + 1} of ${steps.length} · Level ${learningLevel}</small><h2>${esc(title)}</h2><p>${esc(body)}</p><div class="tutorial-controls"><button id="tour-prev" ${tutorialStep === 0 ? 'disabled' : ''}>Back</button><button id="tour-next">${tutorialStep === lastTourStep ? 'Finish' : 'Next'}</button><button id="tour-close">Skip tour</button></div></section></div>`
}
