import {
  copyGraph,
  starPlayState,
  experimentStart,
  referenceExperiment,
  makeRepairPuzzle,
  predictionScenarios,
  predictOutcome,
  setExperimentValue,
  experimentFields,
  type PlayGraph,
} from './simulations/starPlay'
import type { StarInput } from './simulations/star'
const key = 'creation-play-rewards-v1'
type Rewards = {
  seen: string[]
  achievements: string[]
  best: Record<string, number>
  streak: number
}
function rewards(): Rewards {
  try {
    const r = JSON.parse(localStorage.getItem(key) || 'null')
    if (
      r &&
      Array.isArray(r.seen) &&
      Array.isArray(r.achievements) &&
      r.best &&
      typeof r.best === 'object'
    )
      return { ...r, streak: Number(r.streak) || 0 }
  } catch {}
  return { seen: [], achievements: [], best: {}, streak: 0 }
}
const esc = (v: unknown) =>
  String(v).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )
const labels: Record<string, string> = {
  mass: 'Mass (M☉)',
  radius: 'Radius (R☉)',
  hydrogen: 'Hydrogen fraction (0–1)',
  coreMK: 'Core temperature (MK)',
  luminosity: 'Radiation (L☉)',
}
export function openStarPlay(options: {
  level: 2 | 3
  graph: PlayGraph
  applyFuel: (value: number) => void
  onClose?: () => void
}) {
  if (document.querySelector('#star-play')) return
  const dialog = document.createElement('dialog')
  dialog.id = 'star-play'
  dialog.className = 'star-play-dialog'
  dialog.setAttribute('aria-labelledby', 'star-play-heading')
  let mode = 'starter',
    index = 0,
    working = copyGraph(options.graph),
    sandbox = experimentStart(options.graph),
    edits = 0,
    hints = 0,
    puzzle = false
  let scenario = 0,
    prediction = '',
    guess = '',
    revealed = false,
    notice = '',
    celebrate = false,
    skipped = false
  let sound = localStorage.getItem('creation-play-sound') === 'on'
  let reduce =
    localStorage.getItem('creation-play-motion') === 'reduced' ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  let timer: ReturnType<typeof setTimeout> | undefined
  const book = rewards()
  function store() {
    try {
      localStorage.setItem(key, JSON.stringify(book))
    } catch {
      notice = 'Rewards could not be saved. Your graph is unchanged.'
    }
  }
  function chime() {
    if (!sound) return
    try {
      const context = new AudioContext()
      const oscillator = context.createOscillator(),
        gain = context.createGain()
      oscillator.connect(gain)
      gain.connect(context.destination)
      gain.gain.setValueAtTime(0.04, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.4)
      oscillator.frequency.setValueAtTime(440, context.currentTime)
      oscillator.frequency.setValueAtTime(660, context.currentTime + 0.15)
      oscillator.start()
      oscillator.stop(context.currentTime + 0.4)
      oscillator.onended = () => void context.close()
    } catch {}
  }
  function celebrateOnce(id: string, passed: boolean) {
    if (!passed || book.seen.includes(id)) return
    book.seen.push(id)
    celebrate = true
    skipped = false
    chime()
    store()
    clearTimeout(timer)
    timer = setTimeout(() => {
      celebrate = false
      dialog.querySelector('.payoff-scene')?.classList.remove('celebrating')
    }, 3000)
  }
  function scene(state: ReturnType<typeof starPlayState>, focus: number, starter = false) {
    const p = state.input,
      physics = state.physics
    const passed = starter ? state.fuelPassed : state.payoffs[focus].passed
    const status = starter
      ? passed
        ? 'success'
        : state.fuelConnected
          ? 'fail'
          : 'idle'
      : state.payoffs[focus].state
    const fuel = Math.max(0, Math.min(1, p?.hydrogen || 0))
    const title = starter ? 'Give the star some fuel' : state.payoffs[focus].title
    const density = Math.round(fuel * 36),
      core = Math.max(0, Math.min(1, (p?.coreMK || 0) / 30))
    const circles = Array.from({ length: density }, (_, i) => {
      const angle = i * 2.39996,
        compression = starter
          ? 1
          : focus === 1
            ? 1 / (1 + Math.min(4, physics?.pressure || 0) * 0.3)
            : 1 / (1 + Math.min(3000, physics?.gravity || 0) / 600),
        r = (30 + ((i * 29) % 90)) * compression
      return `<circle cx="${160 + Math.cos(angle) * r}" cy="${112 + Math.sin(angle) * r * 0.64}" r="${1 + (i % 3)}"/>`
    }).join('')
    const meter = starter ? fuel * 100 : Math.round(state.payoffs[focus].margin * 100)
    const geometry =
      starter || focus < 2
        ? `<g class="hydrogen-particles">${circles}</g>`
        : focus === 2
          ? `<circle cx="160" cy="112" r="58" fill="hsl(${12 + core * 36} 90% ${25 + core * 50}%)"/><circle cx="160" cy="112" r="30" fill="hsl(45 90% ${35 + core * 60}%)"/>`
          : focus === 3
            ? `<g class="fusion-rays">${Array.from({ length: 12 }, (_, i) => `<path d="M 160 112 L ${160 + Math.cos((i * Math.PI) / 6) * (35 + Math.min(1, (physics?.fusion || 0) / 2) * 65)} ${112 + Math.sin((i * Math.PI) / 6) * (30 + Math.min(1, (physics?.fusion || 0) / 2) * 50)}"/>`).join('')}</g>`
            : focus === 4
              ? `<path class="pressure-arrows" d="M35 112h60m-12-10 12 10-12 10M285 112h-60m12-10-12 10 12 10M160 30v38m-10-12 10 12 10-12M160 194v-38m-10 12 10-12 10 12"/>`
              : focus === 5
                ? `<rect x="25" y="45" width="12" height="${Math.min(120, (physics?.fusion || 0) * 60)}" fill="#f6c775"/><rect x="283" y="45" width="12" height="${Math.min(120, (p?.luminosity || 0) * 60)}" fill="#8fd9ff"/>`
                : `<polyline points="${(physics?.trajectory || []).map((r, i) => `${25 + i * 24},${190 - Math.min(80, r * 40)}`).join(' ')}" fill="none" stroke="#a2e3b1" stroke-width="2"/>`
    const caption = starter
      ? `${(fuel * 100).toFixed(0)}% hydrogen · ${passed ? 'Fuel loaded ★' : state.fuelConnected ? 'Fuel or mass is outside the accepted range.' : 'Connect hydrogen to the fusion input.'}`
      : state.payoffs[focus].reason
    return `<section class="payoff-scene ${status} ${celebrate && !reduce && !skipped ? 'celebrating' : ''} ${reduce || skipped ? 'still' : ''}" aria-label="${esc(title)}: ${status}"><div class="payoff-scene-heading"><strong>${esc(title)}</strong><span>${status === 'success' ? '★ Passed' : status === 'fail' ? 'Needs adjustment' : status === 'live' ? 'Live calculation' : 'Awaiting connection'}</span></div><svg viewBox="0 0 320 220" role="img" aria-label="${esc(caption)}"><circle cx="160" cy="112" r="${starter ? 25 : focus === 4 && physics && p ? Math.max(20, Math.min(70, (42 * ((p.mass * p.coreMK) / (p.radius ** 3 * 15.7))) / Math.max(0.001, physics.pressure))) : 42}" fill="${passed ? '#f2c879' : status === 'fail' ? '#a55b60' : '#536d87'}"/>${geometry}<circle cx="160" cy="112" r="91" fill="none" stroke="#b6d6ec33"/><circle cx="160" cy="112" r="91" fill="none" stroke="${passed ? '#e9cb84' : '#8eb9d7'}" stroke-width="3" stroke-dasharray="${meter * 5.72} 572" transform="rotate(-90 160 112)"/></svg><p role="status">${esc(caption)}</p>${!starter && physics ? `<small>Fusion ${physics.fusion.toFixed(3)} L☉ · gravity ${physics.gravity.toFixed(1)} m/s² · hydro residual ${(physics.hydroResidual * 100).toFixed(2)}% · heat residual ${(physics.thermalResidual * 100).toFixed(2)}%</small>` : ''}<div class="play-actions"><button data-replay ${passed ? '' : 'disabled'}>Replay payoff</button><button data-skip>Skip animation</button></div></section>`
  }
  function render() {
    const active = mode === 'experiment' ? sandbox : working,
      state = starPlayState(active, options.level)
    if (mode === 'starter') {
      celebrateOnce('fuel:' + options.level, state.fuelPassed)
      if (state.fuelPassed && !book.achievements.includes('First Light')) {
        book.achievements.push('First Light')
        store()
      }
    }
    if (mode === 'payoffs') {
      const p = state.payoffs[index]
      celebrateOnce(p.id + ':' + options.level, p.passed)
    }
    if (
      mode === 'experiment' &&
      puzzle &&
      state.checked.complete &&
      !book.achievements.includes('Star Fixer')
    ) {
      book.achievements.push('Star Fixer')
      store()
    }
    if (state.checked.complete && mode !== 'experiment') {
      book.best['day1:' + options.level] = Math.max(
        book.best['day1:' + options.level] || 0,
        state.score,
      )
      if (state.tier === 'Gold' && !book.achievements.includes('Goldilocks'))
        book.achievements.push('Goldilocks')
      store()
    }
    const rating = state.checked.complete
      ? state.score >= 85 && hints === 0 && active.nodes.length <= 13
        ? 3
        : active.nodes.length <= 13
          ? 2
          : 1
      : 0
    const grade = `<div class="goldilocks-panel"><strong>${esc(state.tier)} · ${state.score}/100 ${'★'.repeat(rating)}</strong><meter min="0" max="100" value="${state.score}" aria-label="Day 1 Goldilocks score">${state.score}</meter><small>Solar-reference target · 240 numerical steps, not years. A complete validated graph is required. Best: ${book.best['day1:' + options.level] || 0}/100.</small></div>`
    let body = ''
    if (mode === 'starter')
      body =
        scene(state, 0, true) +
        `<p>Load fuel, then build the rest of the star. This starter does not complete a day.</p><label>Hydrogen fraction<input id="play-fuel" type="range" min="0" max="1" step=".01" value="${state.input?.hydrogen ?? 0.7}"></label><div class="play-actions"><button id="load-fuel">Connect fuel → fusion</button><button id="starter-next">Explore the seven checks →</button></div>`
    if (mode === 'payoffs')
      body =
        `<label>Challenge<select id="payoff-focus">${state.payoffs.map((p, i) => `<option value="${i}" ${index === i ? 'selected' : ''}>${i + 1}. ${esc(p.title)} · ${p.passed ? '★' : '○'}</option>`).join('')}</select></label>` +
        scene(state, index) +
        `<div class="goldilocks-checks">${state.payoffs.map(p => `<div><span>${esc(p.title)} ${p.passed ? '★' : '○'}</span><meter min="0" max="1" value="${p.margin}" aria-label="${esc(p.title)} closeness to reference">${p.margin}</meter></div>`).join('')}</div>` +
        grade
    if (mode === 'experiment')
      body =
        `<p><strong>Sandbox copy.</strong> Change values, then run the experiment. Changes here never save over your graph or award day completion.</p><div class="play-actions"><button id="sandbox-current">Copy my current graph</button><button id="sandbox-reference">Load stable reference</button><button id="sandbox-puzzle">Fix the star · par 1 edit</button></div>${puzzle ? `<p>The star radiates more energy than it produces. Repair the imbalance. Edits: ${edits} · Hints: ${hints}.</p><button id="puzzle-hint">Hint ${Math.min(hints + 1, 3)} of 3</button>` : ''}<div class="play-inputs">${experimentFields.map(field => `<label>${labels[field]}<input data-play-field="${field}" type="number" min="0" step="any" value="${state.input?.[field] ?? 0}"></label>`).join('')}</div><button id="sandbox-run">Run experiment</button>` +
        scene(state, puzzle ? 5 : index) +
        grade
    if (mode === 'predict') {
      let reveal = ''
      if (revealed) {
        const result = predictOutcome(working, scenario)
        const correct =
          options.level === 2
            ? prediction === result.direction
            : Number.isFinite(Number(guess)) &&
              guess.trim() !== '' &&
              Math.abs(Number(guess) - result.after) <=
                Math.max(0.001, Math.abs(result.after) * 0.05)
        const predicted = copyGraph(working)
        for (const field of experimentFields)
          setExperimentValue(predicted, field, result.afterInput[field])
        reveal =
          scene(starPlayState(predicted, options.level), scenario === 2 ? 3 : 0) +
          `<div class="prediction-result" role="status"><strong>${correct ? '✓ Correct prediction' : 'Try the next prediction'}</strong><p>Before: ${result.before.toPrecision(4)} → after: ${result.after.toPrecision(4)} ${predictionScenarios[scenario].output === 'gravity' ? 'm/s²' : 'L☉'}.</p><p>${esc(result.explanation)}</p></div>`
      }
      body = `<p>Commit to a prediction before the result is revealed. Your working graph stays unchanged.</p><p>Current ${predictionScenarios[scenario].output}: ${predictOutcome(working, scenario).before.toPrecision(4)} ${predictionScenarios[scenario].output === 'gravity' ? 'm/s²' : 'L☉'}.</p><label>Scenario<select id="prediction-scenario">${predictionScenarios.map((p, i) => `<option value="${i}" ${scenario === i ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label>${
        options.level === 2
          ? `<label>What happens to ${predictionScenarios[scenario].output}?<select id="prediction-answer"><option value="">Choose a prediction…</option>${[
              ['up', 'Increases'],
              ['down', 'Decreases'],
              ['same', 'Stays the same'],
            ]
              .map(
                ([v, t]) =>
                  `<option value="${v}" ${prediction === v ? 'selected' : ''}>${t}</option>`,
              )
              .join('')}</select></label>`
          : `<label>Predict ${predictionScenarios[scenario].output} after the change (within 5%)<input id="prediction-number" type="number" step="any" value="${esc(guess)}"></label>`
      }<button id="run-prediction" ${revealed ? 'disabled' : ''}>Commit prediction & run</button>${reveal}`
    }
    dialog.innerHTML = `<div class="help-heading"><h2 id="star-play-heading">Light, play & replay</h2><button id="play-close" aria-label="Close play and replay">✕</button></div><div class="play-tabs" role="group" aria-label="Play mode">${[
      ['starter', 'Fuel starter'],
      ['payoffs', 'Live payoffs'],
      ['experiment', 'Break & fix'],
      ['predict', 'Predict & run'],
    ]
      .map(([v, t]) => `<button data-mode="${v}" aria-pressed="${mode === v}">${t}</button>`)
      .join(
        '',
      )}</div><div class="play-preferences"><label><input id="play-sound" type="checkbox" ${sound ? 'checked' : ''}> Sound</label><label><input id="play-motion" type="checkbox" ${reduce ? 'checked' : ''}> Reduced motion</label></div>${body}${notice ? `<p role="status">${esc(notice)}</p>` : ''}<p class="play-achievements">Local achievements: ${book.achievements.length ? book.achievements.map(esc).join(' · ') : 'Your first light awaits.'}</p><p class="help-note">Educational one-zone model. Play rewards and animations never unlock a day.</p>`
    dialog.querySelector<HTMLButtonElement>('#play-close')!.onclick = () => dialog.close()
    dialog.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(
      button =>
        (button.onclick = () => {
          mode = button.dataset.mode!
          notice = ''
          celebrate = false
          render()
        }),
    )
    dialog.querySelector<HTMLInputElement>('#play-sound')!.onchange = e => {
      sound = (e.target as HTMLInputElement).checked
      localStorage.setItem('creation-play-sound', sound ? 'on' : 'off')
    }
    dialog.querySelector<HTMLInputElement>('#play-motion')!.onchange = e => {
      reduce = (e.target as HTMLInputElement).checked
      localStorage.setItem('creation-play-motion', reduce ? 'reduced' : 'full')
      render()
    }
    dialog.querySelector<HTMLSelectElement>('#payoff-focus')?.addEventListener('change', e => {
      index = Number((e.target as HTMLSelectElement).value)
      celebrate = false
      render()
    })
    const replay = dialog.querySelector<HTMLButtonElement>('[data-replay]')
    if (replay)
      replay.onclick = () => {
        celebrate = true
        skipped = false
        chime()
        render()
        clearTimeout(timer)
        timer = setTimeout(() => {
          celebrate = false
          dialog.querySelector('.payoff-scene')?.classList.remove('celebrating')
        }, 3000)
      }
    const skip = dialog.querySelector<HTMLButtonElement>('[data-skip]')
    if (skip)
      skip.onclick = () => {
        skipped = true
        celebrate = false
        clearTimeout(timer)
        render()
      }
    const fuelSlider = dialog.querySelector<HTMLInputElement>('#play-fuel')
    if (fuelSlider)
      fuelSlider.oninput = () => {
        setExperimentValue(working, 'hydrogen', Number(fuelSlider.value))
        const element = dialog.querySelector('.payoff-scene')
        if (element) element.outerHTML = scene(starPlayState(working, options.level), 0, true)
      }
    fuelSlider?.addEventListener('change', e => {
      setExperimentValue(working, 'hydrogen', Number((e.target as HTMLInputElement).value))
      notice = 'Preview only. Connect fuel to apply it to your graph.'
      render()
    })
    dialog.querySelector<HTMLButtonElement>('#load-fuel')?.addEventListener('click', () => {
      const value = starPlayState(working, options.level).input?.hydrogen
      if (value === undefined) return
      options.applyFuel(value)
      working.edges = working.edges.filter(e => !(e.to === 'fusion' && e.slot === 2))
      working.edges.push({ from: 'hydrogen', to: 'fusion', slot: 2 })
      notice = 'Fuel connection saved. Other star challenges still need their own validation.'
      render()
    })
    dialog.querySelector<HTMLButtonElement>('#starter-next')?.addEventListener('click', () => {
      mode = 'payoffs'
      render()
    })
    dialog.querySelector<HTMLButtonElement>('#sandbox-current')?.addEventListener('click', () => {
      sandbox = experimentStart(options.graph)
      edits = 0
      hints = 0
      puzzle = false
      notice = 'Copied your current graph.'
      render()
    })
    dialog.querySelector<HTMLButtonElement>('#sandbox-reference')?.addEventListener('click', () => {
      sandbox = referenceExperiment()
      edits = 0
      hints = 0
      puzzle = false
      notice = 'Stable reference loaded into the sandbox only.'
      render()
    })
    dialog.querySelector<HTMLButtonElement>('#sandbox-puzzle')?.addEventListener('click', () => {
      sandbox = makeRepairPuzzle()
      edits = 0
      hints = 0
      puzzle = true
      notice = 'One value is deliberately wrong. Find and fix it.'
      render()
    })
    dialog.querySelector<HTMLButtonElement>('#puzzle-hint')?.addEventListener('click', () => {
      notice = [
        'Compare fusion with radiated luminosity.',
        'The radiation value is too high; change only that input.',
        'Set radiated luminosity to 1 L☉.',
      ][Math.min(hints, 2)]
      hints = Math.min(3, hints + 1)
      render()
    })
    dialog.querySelector<HTMLButtonElement>('#sandbox-run')?.addEventListener('click', () => {
      try {
        const candidate = copyGraph(sandbox)
        let changes = 0
        dialog.querySelectorAll<HTMLInputElement>('[data-play-field]').forEach(input => {
          if (input.value.trim() === '') throw Error('Enter a number for each stellar input.')
          const field = input.dataset.playField as keyof StarInput,
            value = Number(input.value)
          if (candidate.nodes.find(n => n.id === field)?.value !== value) changes++
          setExperimentValue(candidate, field, value)
        })
        sandbox = candidate
        edits += changes
        notice = 'Experiment run. Your saved graph is unchanged.'
        render()
      } catch (error) {
        notice = String(error)
        render()
      }
    })
    dialog
      .querySelector<HTMLSelectElement>('#prediction-scenario')
      ?.addEventListener('change', e => {
        scenario = Number((e.target as HTMLSelectElement).value)
        prediction = ''
        guess = ''
        revealed = false
        notice = ''
        render()
      })
    dialog.querySelector<HTMLSelectElement>('#prediction-answer')?.addEventListener('change', e => {
      prediction = (e.target as HTMLSelectElement).value
    })
    dialog.querySelector<HTMLInputElement>('#prediction-number')?.addEventListener('input', e => {
      guess = (e.target as HTMLInputElement).value
    })
    dialog.querySelector<HTMLButtonElement>('#run-prediction')?.addEventListener('click', () => {
      if (
        options.level === 2 ? !prediction : guess.trim() === '' || !Number.isFinite(Number(guess))
      ) {
        notice = 'Choose a prediction first.'
        render()
        return
      }
      try {
        const result = predictOutcome(working, scenario)
        const correct =
          options.level === 2
            ? prediction === result.direction
            : Math.abs(Number(guess) - result.after) <=
              Math.max(0.001, Math.abs(result.after) * 0.05)
        book.streak = correct ? book.streak + 1 : 0
        if (book.streak >= 5 && !book.achievements.includes('Sharp Eye'))
          book.achievements.push('Sharp Eye')
        store()
        revealed = true
        render()
      } catch (error) {
        notice = String(error)
        render()
      }
    })
  }
  dialog.addEventListener(
    'close',
    () => {
      clearTimeout(timer)
      dialog.remove()
      options.onClose?.()
      document.querySelector<HTMLButtonElement>('#open-star-play')?.focus()
    },
    { once: true },
  )
  document.body.append(dialog)
  render()
  dialog.showModal()
}
