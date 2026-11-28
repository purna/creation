import type { User } from 'firebase/auth'

export type LearningLevel = 2 | 3

/** Help dialog for the Creation Studio workspace. */
export function showHelp(learningLevel: LearningLevel) {
  if (document.querySelector('#help-dialog')) return
  const dialog = document.createElement('dialog')
  dialog.id = 'help-dialog'
  dialog.className = 'help-dialog'
  dialog.setAttribute('aria-labelledby', 'help-heading')
  const guidance =
    learningLevel === 2
      ? 'Follow the guided examples, connect the formula nodes, and adjust parameters.'
      : 'Inspect the equations, explore variables, and check sensitivity and measurement uncertainty.'
  dialog.innerHTML = `<div class="help-heading"><h2 id="help-heading">Creation Studio help</h2><button type="button" data-help-close aria-label="Close help" autofocus>✕</button></div><p><strong>${learningLevel === 2 ? 'Easy · Level 2' : 'Hard · Level 3'}</strong></p><p>${guidance}</p><dl><dt>Challenges</dt><dd>Open a challenge, connect its inputs and output, then adjust values to meet the target range. Your progress saves on this device.</dd><dt>Move and edit nodes</dt><dd>Drag a node card to move it. Click its ⓘ button for an explanation, parameters and calculated output.</dd><dt>Connect nodes</dt><dd>Click an OUT socket, then an input socket on the destination node.</dd><dt>Maths</dt><dd>Use Jump to node or Edit equation to explore the calculation. Custom expressions use A and B.</dd><dt>Workspace view</dt><dd>Choose Split, Full result or Full nodes. Drag the divider in Split view to resize the panels.</dd><dt>Explore and test</dt><dd>Open Settings to preview other days or restart the guided demo. Use Working, Nearly or Broken in the starter exercise to compare models.</dd></dl><p class="help-note">These are simplified educational models. Challenge guidance explains their assumptions and limitations.</p><button type="button" data-help-close>Got it</button>`
  dialog
    .querySelectorAll<HTMLButtonElement>('[data-help-close]')
    .forEach(button => (button.onclick = () => dialog.close()))
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close()
  })
  dialog.addEventListener(
    'close',
    () => {
      dialog.remove()
      document.querySelector<HTMLButtonElement>('#show-help')?.focus()
    },
    { once: true },
  )
  document.body.append(dialog)
  dialog.showModal()
}

export type LoginDialogOptions = {
  user: User | null
  cloudConfigured: boolean
  /** Renders the sign-in / account controls inside the dialog's control area. */
  renderAuthControls: (container: HTMLElement) => void
}

/** Sign-in / account dialog shown from the landing page. */
export function showLogin({ user, cloudConfigured, renderAuthControls }: LoginDialogOptions) {
  if (document.querySelector('#login-dialog')) return
  const dialog = document.createElement('dialog')
  dialog.id = 'login-dialog'
  dialog.className = 'help-dialog login-dialog'
  dialog.setAttribute('aria-labelledby', 'login-heading')
  dialog.innerHTML = `<div class="help-heading"><h2 id="login-heading">${user ? 'Your account' : 'Welcome to Creation'}</h2><button type="button" data-login-close aria-label="Close sign in" autofocus>✕</button></div><p>Sign in to save and restore your world across devices.</p><div id="account-controls" class="login-modal-controls"></div>${cloudConfigured ? '' : '<p class="help-note">Sign-in is not available in this version yet. You can play as a guest and save progress on this device.</p>'}<button type="button" data-login-close>${user ? 'Close' : 'Continue as guest'}</button>`
  dialog
    .querySelectorAll<HTMLButtonElement>('[data-login-close]')
    .forEach(button => (button.onclick = () => dialog.close()))
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close()
  })
  dialog.addEventListener(
    'close',
    () => {
      dialog.remove()
      document.querySelector<HTMLButtonElement>('#landing-login')?.focus()
    },
    { once: true },
  )
  document.body.append(dialog)
  renderAuthControls(dialog.querySelector<HTMLElement>('.login-modal-controls')!)
  dialog.showModal()
}
