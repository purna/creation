import { earthPayoffMarkup, setupEarthPayoffs, openEarthPayoffs } from './earthPayoffUI'
import { openStarPlay } from './starPlayUI'
import { setupDay4Payoffs, openDay4Payoffs, day4PayoffMarkup } from './simulations/day4PayoffUI'
import { setupDay5Payoffs, openDay5Payoffs, day5PayoffMarkup } from './simulations/day5PayoffUI'
import { setupDay6Payoffs, openDay6Payoffs, day6PayoffMarkup } from './simulations/day6PayoffUI'
import { startAutomaticUpdates } from './pwaUpdates'
import { openNodeBuilder } from './simulations/nodeBuilderUI'
import { evaluateExpression } from './simulations/expression'
import {
  readLedger,
  writeLedger,
  reconcile,
  dailySummary,
  type Ledger,
  type Graph,
} from './challenges/engine'
import { deriveWorld, worldScore, effectivePopulationCapacity } from './challenges/coupling'
import { scoreAttempt } from './challenges/catalog'
import { loadManifest, loadEnglish, loadChallenge } from './challenges/catalog'
import { loadNodeLibrary, resolveNodeLesson, type NodeLibrary } from './learning/nodeLibrary'
import {
  UNIT_CHOICES,
  canonicalNodeUnit,
  nodeUnitOptions,
  toCanonical,
  fromCanonical,
  formatUnitValue,
} from './learning/unitChoices'
import './style.css'
import { defaultStar, validateStar, type StarInput } from './simulations/star'
import {
  newStarGraph,
  newStarChallengeGraph,
  checkStarGraph,
  checkStarGraphAtLevel,
  GRAPH_SOLVER,
  STAR_FORMULAS,
} from './simulations/starGraph'
import {
  evaluateDayGraphs,
  challengeDefinitions,
  extractChallengeGraph,
  mergeChallengeGraph,
  saveChallengeGraph,
  loadChallengeGraph,
  starterGraph,
} from './simulations/challengeGraphEngine'
import {
  earthRule,
  newEarthGraph,
  newEarthChallengeGraph,
  validateEarthChallenge,
} from './simulations/earthValidation'
import { cheatStarGraph, cheatEarthGraph } from './simulations/cheatSolutions'
import { guideSteps, nextGuideStep, connectionFeedback } from './simulations/starGuide'
import { checkDimensions } from './simulations/dimensions'
import { solutionRule, solutionComparison } from './simulations/solutionRanges'
import { World3D } from './world3d'
import { makeDay1Demo, describeDay1Demo, type DemoPreset } from './simulations/demoPresets'
import { labSpec, labPreset, labCheck, type Preset } from './simulations/dayLabs'
import { readLocal, writeLocal, type SavedWorld } from './persistence/local'
import {
  cloudConfigured,
  observeUser,
  login,
  logout,
  readCloud,
  writeCloud,
  finishRedirect,
} from './persistence/cloud'
import type { User } from 'firebase/auth'
import { type Body } from './orbits'
import packageJson from '../package.json'
import { OrbitalLab, challenges } from './orbitalLab'
import { stages, creationChallenges, evaluate, arity, symbols, type Node, type Edge } from './model'
const app = document.querySelector<HTMLDivElement>('#app')!
const APP_VERSION = packageJson.version
const progressKey = 'before-adam-progress-v15'
type DayProgress = { completed: boolean; validatedAt?: string; solverVersion?: string }
let challengeLedger: Ledger = readLedger()
let challengeEnglish: Record<string, any> | null = null
let challengeManifest: Record<string, any> | null = null
let progress: DayProgress[] = Array.from({ length: 6 }, () => ({ completed: false }))
let star: StarInput = { ...defaultStar }
let worldRevision = 0
let user: User | null = null
let saveTimer: number | undefined
let syncMessage = 'Saved on this device'
try {
  const raw = localStorage.getItem(progressKey)
  if (raw) {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed) && parsed.length === 6)
      progress = parsed.map(p => ({
        completed: p.completed === true && typeof p.solverVersion === 'string',
        validatedAt: p.validatedAt,
        solverVersion: p.solverVersion,
      }))
  }
} catch {}
// A completion record is only valid when written by a future trusted challenge validator.
// Current tutorial calculators DO NOT complete a day.
const isUnlocked = (i: number) =>
  i === 0 ||
  Array.from({ length: i }, (_, d) =>
    d === 0
      ? (() => {
          try {
            const raw = localStorage.getItem(store + '-0')
            return !!raw && evaluateDayGraphs(0, JSON.parse(raw), learningLevel).complete
          } catch {
            return false
          }
        })()
      : evaluateDayGraphs(d, starterGraph(d), learningLevel).complete,
  ).every(Boolean)
function persistWorld() {
  clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    void persistWorldNow().catch(() => {})
  }, 180)
}
async function persistWorldNow() {
  try {
    const graphs: SavedWorld['graphs'] = {}
    for (let i = 0; i < 6; i++) {
      const raw = localStorage.getItem('before-adam-v06-' + i)
      if (raw) {
        try {
          graphs[String(i)] = JSON.parse(raw)
        } catch {}
      }
    }
    const current = graphs['0'] as { nodes: Node[]; edges: Edge[] } | undefined
    const checked = current ? checkStarGraph(current.nodes, current.edges) : null
    const world: SavedWorld = {
      schemaVersion: 2,
      revision: ++worldRevision,
      updatedAt: Date.now(),
      graphs,
      star,
      day1Evidence: checked?.complete
        ? {
            solverVersion: GRAPH_SOLVER,
            signature: JSON.stringify(current),
            completedAt: Date.now(),
          }
        : undefined,
    }
    await writeLocal(world)
    syncMessage = 'Saved on this device'
  } catch (e) {
    console.warn('Local save failed', e)
    syncMessage = 'Local save failed'
    throw e
  }
}
async function restoreWorld() {
  try {
    const world = await readLocal()
    if (world) {
      star = { ...defaultStar, ...world.star }
      worldRevision = world.revision
      for (const [key, value] of Object.entries(world.graphs || {}))
        if (/^[0-5]$/.test(key))
          localStorage.setItem('before-adam-v06-' + key, JSON.stringify(value))
      const g = world.graphs?.['0'] as { nodes: Node[]; edges: Edge[] } | undefined
      const verified = g ? checkStarGraph(g.nodes, g.edges) : null
      progress[0] =
        world.day1Evidence?.solverVersion === GRAPH_SOLVER &&
        world.day1Evidence.signature === JSON.stringify(g) &&
        verified?.complete
          ? {
              completed: true,
              validatedAt: new Date(world.day1Evidence.completedAt).toISOString(),
              solverVersion: GRAPH_SOLVER,
            }
          : { completed: false }
      localStorage.setItem(progressKey, JSON.stringify(progress))
    }
  } catch (e) {
    console.warn('IndexedDB unavailable; keeping browser graph saves', e)
  }
}
async function syncCloud(direction: 'upload' | 'download') {
  if (!user) return alert('Sign in first')
  try {
    if (direction === 'upload') {
      const world = await readLocal()
      if (!world) return alert('No local save yet')
      const remote = await readCloud(user.uid)
      if (
        remote &&
        remote.updatedAt > world.updatedAt &&
        !confirm('The cloud save is newer. Overwrite it with this device?')
      )
        return
      await writeCloud(user.uid, world)
      syncMessage = 'Cloud saved'
    } else {
      const remote = await readCloud(user.uid)
      if (!remote) return alert('No cloud save found')
      if (!confirm('Replace this device’s current world with the cloud save?')) return
      await writeLocal(remote)
      await restoreWorld()
      syncMessage = 'Cloud save restored'
    }
    render()
  } catch (e) {
    alert('Cloud sync failed: ' + String(e))
  }
}
function authControls(target?: HTMLElement) {
  const el = target || document.querySelector<HTMLElement>('#account-controls')
  if (!el) return
  el.innerHTML = user
    ? `<span class="account-name">${esc(user.displayName || user.email || 'Signed in')}</span><button id="cloud-upload">☁ Save cloud</button><button id="cloud-download">↓ Restore cloud</button><button id="signout">Sign out</button>`
    : `<button id="google-login" ${cloudConfigured ? '' : 'disabled title="Firebase setup required"'}>Google login</button><button id="github-login" ${cloudConfigured ? '' : 'disabled title="Firebase setup required"'}>GitHub login</button>`
  el.querySelector<HTMLButtonElement>('#google-login')?.addEventListener('click', () =>
    login('google').catch(e => alert(String(e))),
  )
  el.querySelector<HTMLButtonElement>('#github-login')?.addEventListener('click', () =>
    login('github').catch(e => alert(String(e))),
  )
  el.querySelector<HTMLButtonElement>('#signout')?.addEventListener('click', () =>
    logout().catch(e => alert(String(e))),
  )
  el.querySelector<HTMLButtonElement>('#cloud-upload')?.addEventListener('click', () =>
    syncCloud('upload'),
  )
  el.querySelector<HTMLButtonElement>('#cloud-download')?.addEventListener('click', () =>
    syncCloud('download'),
  )
}

type ViewMode = 'split' | 'result' | 'nodes'
let viewMode: ViewMode = 'split'
try {
  const saved = localStorage.getItem('creation-view')
  if (saved === 'result' || saved === 'nodes') viewMode = saved
} catch {}
let world3d: World3D | null = null
let solarEffects = true
try {
  solarEffects = localStorage.getItem('creation-solar-effects') !== 'off'
} catch {}
let guideIndex = 0
let connectionNotice = ''
let exploring = false
let focusedChallenge: string | null = 'gravity'
let selectedMissionChallenge = 0
let challengeWorkspace = false
let masterWorkspace: { nodes: Node[]; edges: Edge[] } | null = null
function openMission(index: number) {
  if (index < 0 || index >= missionItems().length) return
  if (challengeWorkspace) {
    closeMission(false)
  }
  selectedMissionChallenge = index
  pending = null
  selected = null
  tab = 'nodes'
  if (day === 0) {
    masterWorkspace = { nodes: clone(nodes), edges: clone(edges) }
    const part = extractChallengeGraph(day, index, masterWorkspace)
    nodes = part.nodes
    edges = part.edges
    focusedChallenge = null
    guideIndex = Math.min(index, guideSteps.length - 1)
    challengeWorkspace = true
  } else {
    masterWorkspace = { nodes: clone(nodes), edges: clone(edges) }
    const id = missionItems()[index].id
    const stored = loadChallengeGraph(localStorage, day, id, learningLevel)
    const graph = stored || newEarthChallengeGraph(id, learningLevel)
    nodes = clone(graph.nodes)
    edges = clone(graph.edges)
    challengeWorkspace = true
  }
  graphScrollX = 0
  graphScrollY = 0
  render()
}
function closeMission(show = true) {
  if (!challengeWorkspace) return
  const id = missionItems()[selectedMissionChallenge]?.id
  if (id) saveChallengeGraph(localStorage, day, id, { nodes, edges }, learningLevel)
  if (day > 0 && day < 6) refreshChallengeEvidence()
  if (masterWorkspace) {
    if (day === 0) {
      const merged = mergeChallengeGraph(day, selectedMissionChallenge, masterWorkspace, {
        nodes,
        edges,
      })
      nodes = merged.nodes
      edges = merged.edges
    } else {
      nodes = masterWorkspace.nodes
      edges = masterWorkspace.edges
    }
    masterWorkspace = null
  }
  challengeWorkspace = false
  focusedChallenge = null
  pending = null
  selected = null
  tab = 'challenges'
  if (day === 0) save()
  if (show) render()
}

function missionItems() {
  return challengeDefinitions(day)
}
function renderChallengeSaved() {
  syncMessage = 'Challenge saved on this device'
}
function missionPicker() {
  const items = missionItems()
  const status = evaluateDayGraphs(day, masterWorkspace || { nodes, edges }, learningLevel)
  return `<div class="mission-picker"><strong>Day ${day + 1} · Maths challenges</strong><p>Choose a challenge to work on. Each feeds into the day’s final simulation as its physics model becomes available.</p><div class="mission-picker-list">${items.map((c, i) => `<button type="button" data-mission-index="${i}" aria-pressed="${selectedMissionChallenge === i}">${i + 1}. ${esc(c.title)} · ${status.challenges[i]?.state === 'passed' ? '✓ Passed' : status.challenges[i]?.state === 'planned' ? 'Planned' : 'To solve'}</button>`).join('')}</div>${challengeWorkspace ? `<button type="button" id="close-mission">← Back to day overview</button><p class="mission-note">Challenge graph saves separately. The master simulation only receives validated results.</p>` : ''}${day > 0 ? `<p class="mission-note">Challenge ${selectedMissionChallenge + 1} of ${items.length}: ${esc(items[selectedMissionChallenge]?.title || '')}. Connect both inputs and the output, then adjust values to meet the accepted scientific range. Save your graph to record validation.</p>` : ''}</div>`
}

function challengeFeedback(
  index: number,
  source: { nodes: Node[]; edges: Edge[] },
  state: string,
  compact = false,
) {
  if (day !== 0) {
    const item = missionItems()[index]
    const saved = challengeWorkspace
      ? source
      : loadChallengeGraph(localStorage, day, item.id, learningLevel)
    const rule = earthRule(item.id)
    const check = validateEarthChallenge(
      item.id,
      saved || newEarthChallengeGraph(item.id, learningLevel),
      learningLevel,
    )
    const feedback = `<div>${rule?.description ? '<p>' + esc(rule.description) + '</p><p><code>' + esc(rule.expression || rule.op) + '</code> · Target: ' + rule.min + ' – ' + rule.max + ' ' + esc(rule.unit || '') + '</p>' : ''}<p class="challenge-feedback ${check.passed ? 'passed' : 'review'}">${check.passed ? '✓ Accepted' : 'Needs attention'}: ${esc(check.reason)}${check.value === undefined ? '' : ` · Result: ${check.value.toPrecision(5)}`}</p></div>`
    return compact
      ? `<details class="node-result-details" data-challenge="${index}"><summary title="Challenge result details">${check.passed ? '✓ Accepted' : check.value === undefined ? '○ Awaiting result' : '! Needs attention'}${check.value === undefined ? '' : ' · ' + check.value.toPrecision(5)}</summary>${feedback}</details>`
      : feedback
  }
  const item = missionItems()[index],
    check = checkStarGraph(source.nodes, source.edges)
  const values = evaluate(source.nodes, source.edges).values,
    comparison = solutionComparison(item.id, values, check.input)
  if (!comparison) return ''
  const formula = guideSteps[index]
  const inputsReady = formula.inputs.every((p, slot) =>
    source.edges.some(e => e.from === p.id && e.to === formula.id && e.slot === slot),
  )
  const outputReady =
    check.connected[formula.id] ||
    Boolean(
      challengeWorkspace &&
      source.nodes.some(n => n.id === 'challenge-result') &&
      Number.isFinite(values[formula.id]) &&
      inputsReady,
    )
  const physics = check.checks[index]
  const validated =
    outputReady &&
    comparison.passed &&
    Boolean(
      physics?.passed ||
      (challengeWorkspace &&
        check.input !== null &&
        validateStar(check.input).checks[index]?.passed),
    )
  const status = validated
    ? '✓ Accepted'
    : comparison.value === null
      ? '○ Awaiting result'
      : '! Needs attention'
  const actual =
    comparison.value === null
      ? 'Not calculated'
      : format(comparison.value) + ' ' + esc(comparison.unit)
  const rangeLabel =
    format(comparison.min) +
    ' – ' +
    format(comparison.max) +
    (comparison.maxExclusive ? ' (upper limit excluded)' : '') +
    ' ' +
    esc(comparison.unit)
  const why = !inputsReady
    ? 'Connect all required inputs to ' + esc(formula.title) + ' to calculate a result.'
    : !outputReady
      ? 'Check the input units and upstream formula connections.'
      : !comparison.passed
        ? esc(comparison.reason)
        : !physics?.passed
          ? esc(physics?.detail || 'Physics validation failed.')
          : validated
            ? 'The formula, accepted numerical range and physics checks all pass.'
            : 'Check the graph and physics validation.'
  const feedback = `<div class="challenge-feedback ${validated ? 'passed' : comparison.value === null ? 'neutral' : 'review'}" aria-label="Challenge result feedback">
 <div class="feedback-header"><strong>${status}</strong><span>${esc(actual)}</span></div>
 <div class="range-track" role="img" aria-label="Result ${esc(actual)}; accepted range ${esc(rangeLabel)}"><span class="range-fill"></span>${comparison.position !== null ? '<span class="range-marker" style="left:' + comparison.position + '%"></span>' : ''}</div>
 <small>Accepted range: ${esc(rangeLabel)}</small><p>${why}</p>
 ${comparison.value !== null && !comparison.passed ? '<p>Try changing the relevant input parameters, then test the equation again.</p>' : ''}
 </div>`
  return compact
    ? `<details class="node-result-details" data-challenge="${index}"><summary title="Challenge result details">${status}${comparison.value === null ? '' : ' · ' + esc(actual)}</summary>${feedback}</details>`
    : feedback
}
function challengesView() {
  const status = evaluateDayGraphs(day, masterWorkspace || { nodes, edges }, learningLevel)
  const items = missionItems()
  const master = masterWorkspace || { nodes, edges }
  const checked = day === 0 ? checkStarGraph(master.nodes, master.edges) : null
  return `<div class="challenges-view"><h2>Day ${day + 1} · Challenges</h2>${day === 0 ? '<div class="fuel-starter-invite"><div><strong>Your first light</strong><p>Give the star some hydrogen fuel, then explore what each calculation changes.</p></div><button id="start-fuel-play">Load the star’s fuel →</button></div>' : ''}<p>Choose a challenge to open its graph, learn the maths and test its calculated output.</p>${items
    .map((item, i) => {
      const state = status.challenges[i]?.state || 'planned'
      const formula = day === 0 ? guideSteps[i] : null
      const wired = formula
        ? formula.inputs.every((p, slot) =>
            master.edges.some(e => e.from === p.id && e.to === formula.id && e.slot === slot),
          )
        : false
      return `<article class="challenge-entry"><div><strong>${i + 1}. ${esc(item.title)}</strong><small>${day === 0 ? (wired ? '✓ Formula inputs connected' : '○ Formula graph incomplete') : state === 'passed' ? '✓ Validated' : state === 'planned' ? '○ Physics model planned' : '○ To solve'}</small>${formula ? `<p><code>${esc(formula.formula)}</code></p><p>${esc(formula.explanation)}</p>` : ''}${challengeFeedback(i, master, state)}</div><button data-mission-index="${i}">Open graph →</button></article>`
    })
    .join(
      '',
    )}${checked ? `<p class="challenge-summary">${checked.complete ? '✓ Star validated and connected' : 'Graph not yet complete — individual physics checks do not mean the star is finished.'}</p><button id="master-graph" type="button">Open master graph · connect final output →</button>` : ''}</div>`
}
function starDetailsView() {
  if (day !== 0)
    return '<div class="star-details"><p>Stellar measurements are available on Day 1.</p></div>'
  const source = masterWorkspace || { nodes, edges }
  const check = checkStarGraph(source.nodes, source.edges)
  const p = check.input
  const ready = check.complete
  const rows: [string, string, string][] = [
    [
      'Radius',
      p ? `${format(p.radius)} R☉ · ${format(p.radius * 695700)} km` : '—',
      'Solar radius',
    ],
    [
      'Diameter',
      p ? `${format(p.radius * 2)} R☉ · ${format(p.radius * 1391400)} km` : '—',
      'Twice the radius',
    ],
    [
      'Mass',
      p ? `${format(p.mass)} M☉ · ${(p.mass * 1.98847e30).toExponential(3)} kg` : '—',
      'Solar mass',
    ],
    [
      'Surface temperature',
      p
        ? `${format(5772 * Math.pow(Math.max(0.001, p.luminosity) / Math.max(0.001, p.radius) ** 2, 0.25))} K`
        : '—',
      'Stefan–Boltzmann estimate',
    ],
    ['Core temperature', p ? `${format(p.coreMK)} MK` : '—', 'Model input'],
    [
      'Luminosity',
      p ? `${format(p.luminosity)} L☉ · ${(p.luminosity * 3.828e26).toExponential(3)} W` : '—',
      'Model input',
    ],
    [
      'Surface gravity',
      p ? `${format((274 * p.mass) / (p.radius * p.radius))} m/s²` : '—',
      'Newtonian estimate',
    ],
    [
      'Stability',
      ready ? '✓ Stable' : p ? 'Not yet validated' : 'Missing inputs',
      'Requires a complete connected graph',
    ],
  ]
  return `<div class="star-details"><h2>★ Star details</h2><p>${ready ? 'Validated stellar model' : 'Preview values only — connect and validate the master graph to confirm stability.'}</p><div class="star-detail-grid">${rows.map(([label, value, info]) => `<div class="star-detail"><small>${label}</small><strong>${value}</strong><span>${info}</span></div>`).join('')}</div><p class="mission-note">Educational one-zone approximations; magnetic sunspots and flares are illustrative rather than predicted by the five stellar input parameters.</p></div>`
}
function setupChallengeList() {
  document.querySelectorAll<HTMLButtonElement>('[data-mission-index]').forEach(
    b =>
      (b.onclick = () => {
        openMission(Number(b.dataset.missionIndex))
        setView('nodes')
      }),
  )
  document.querySelector<HTMLButtonElement>('#master-graph')?.addEventListener('click', () => {
    if (challengeWorkspace) closeMission(false)
    focusedChallenge = null
    tab = 'nodes'
    setView('nodes')
  })
}
function focusIds() {
  if (day !== 0 || parentGraph || !focusedChallenge) return null
  const step = guideSteps.find(s => s.id === focusedChallenge)
  return step ? new Set([step.id, ...step.inputs.map(x => x.id)]) : null
}
function focusChallenge(id: string | null) {
  focusedChallenge = id
  pending = null
  selected = null
  tab = 'nodes'
  graphScrollX = 0
  graphScrollY = 0
  render()
}
let hasStarted = false
let installPrompt: Event | null = null
const cheatEnabled = new URLSearchParams(window.location.search).has('cheat')
function runCheatDay(target: number) {
  if (target < 0 || target > 5) return
  if (
    !confirm(
      'Load a JSON-backed reference solution for Day ' +
        (target + 1) +
        ' at Level ' +
        learningLevel +
        '? This replaces saved challenge graphs for this day.',
    )
  )
    return
  try {
    hasStarted = true
    if (target === 0) {
      const graph = cheatStarGraph()
      localStorage.setItem(store + '-0', JSON.stringify(graph))
      progress[0] = {
        completed: true,
        solverVersion: GRAPH_SOLVER,
        validatedAt: new Date().toISOString(),
      }
      localStorage.setItem(progressKey, JSON.stringify(progress))
    } else {
      for (const item of challengeDefinitions(target)) {
        const graph = cheatEarthGraph(item.id, learningLevel)
        saveChallengeGraph(localStorage, target, item.id, graph, learningLevel)
      }
      if (!evaluateDayGraphs(target, starterGraph(target), learningLevel).complete)
        throw Error('Day did not pass all challenge checks')
    }
    load(target, true)
  } catch (error) {
    alert('Reference solution could not be loaded: ' + String(error))
  }
}
const landing = () => {
  app.innerHTML = `<div class="landing"><div class="landing-card"><div class="landing-topbar"><span class="landing-kicker">GOD'S MATHEMATICS</span><button id="landing-login" class="landing-login" type="button" aria-label="${user ? 'Open account' : 'Sign in'}" title="${user ? 'Your account' : 'Sign in'}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2"/></svg>${user ? '<span class="login-status" aria-hidden="true"></span>' : ''}</button></div><div class="landing-hero"><img src="${import.meta.env.BASE_URL}icons/creation.svg" width="56" height="56" alt="Creation logo"/><h1>Creation</h1><p>Create a star. Shape a planet.<br>Build a living world through mathematics.</p></div><section class="landing-level"><h2>Choose your level</h2><div class="level-chooser" role="group" aria-label="Choose learning level"><button data-level="2" aria-pressed="${learningLevel === 2}"><strong>Easy</strong><span>Level 2 · Guided</span></button><button data-level="3" aria-pressed="${learningLevel === 3}"><strong>Hard</strong><span>Level 3 · Independent</span></button></div></section><section class="landing-journey"><h2>Six days. One living world.</h2><div class="landing-day-grid">${[
    ['Light', '7 star challenges'],
    ['Sky & water', '8 atmosphere challenges'],
    ['Land & life', '12 geology challenges'],
    ['Heavenly bodies', '12 orbital challenges'],
    ['Sea & sky', '12 life challenges'],
    ['Living world', '14 ecosystem challenges'],
  ]
    .map(
      ([title, detail], i) =>
        `<div><span class="landing-day-number">${i + 1}</span><div><strong>${title}</strong><small>${detail}</small></div></div>`,
    )
    .join(
      '',
    )}</div></section><div class="landing-actions"><button id="start-game">Begin Creation <span aria-hidden="true">→</span></button><button id="landing-tutorial">Try guided demo</button></div><div class="landing-bottom"><p>Play as a guest. Your progress saves here.</p><button id="install-game" hidden>Install app</button><span class="landing-version">v${APP_VERSION}</span></div>${cheatEnabled ? '<details class="landing-dev"><summary>Developer testing</summary><div class="cheat-buttons">' + [0, 1, 2, 3, 4, 5].map(i => '<button data-cheat-day="' + i + '">Test Day ' + (i + 1) + '</button>').join('') + '</div></details>' : ''}</div></div>`
  document.querySelectorAll<HTMLButtonElement>('[data-level]').forEach(
    b =>
      (b.onclick = () => {
        learningLevel = Number(b.dataset.level) as LearningLevel
        localStorage.setItem('creation-learning-level', String(learningLevel))
        landing()
      }),
  )
  document.querySelector<HTMLButtonElement>('#landing-tutorial')!.onclick = () => {
    hasStarted = true
    load(0, true)
    tutorialStep = 0
    render()
  }
  document.querySelector<HTMLButtonElement>('#start-game')!.onclick = () => {
    hasStarted = true
    load(0)
  }
  document
    .querySelectorAll<HTMLButtonElement>('[data-cheat-day]')
    .forEach(b => (b.onclick = () => runCheatDay(Number(b.dataset.cheatDay))))
  document.querySelector<HTMLButtonElement>('#landing-login')!.onclick = showLogin
  updateInstallButton()
  authControls()
}
function showLogin() {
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
  authControls(dialog.querySelector<HTMLElement>('.login-modal-controls')!)
  dialog.showModal()
}
function updateInstallButton() {
  const b = document.querySelector<HTMLButtonElement>('#install-game')
  if (b) {
    b.hidden = !installPrompt
    b.onclick = async () => {
      if (!installPrompt) return
      const e = installPrompt as Event & { prompt: () => Promise<void> }
      await e.prompt()
      installPrompt = null
      updateInstallButton()
    }
  }
}
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault()
  installPrompt = e
  updateInstallButton()
})
function registerPwa() {
  if (!import.meta.env.PROD) return
  void startAutomaticUpdates({
    base: import.meta.env.BASE_URL,
    beforeReload: async () => {
      if (hasStarted && nodes.length) {
        save()
        clearTimeout(saveTimer)
        await persistWorldNow()
      }
    },
    canReload: () =>
      !inspectorOpen &&
      !document.querySelector(
        '.dragging,.node-builder-overlay,#help-dialog,#login-dialog,#star-play,#earth-payoffs',
      ) &&
      !document.activeElement?.matches('input,textarea,select,[contenteditable="true"]'),
  })
}

const orbital = new OrbitalLab()
let orbitFocus = 'Earth'
let orbitScale: 'inner' | 'outer' = 'outer'
let graphScrollX = 0,
  graphScrollY = 0
let splitPercent = Math.min(
  80,
  Math.max(20, Number(localStorage.getItem('creation-split-percent') || 50)),
)
let inspectorHelp = false
let inspectorTab: 'learn' | 'edit' | 'output' = 'learn'
let inspectorOpen = false
type LearningLevel = 2 | 3
let learningLevel: LearningLevel = localStorage.getItem('creation-learning-level') === '3' ? 3 : 2
let tutorialStep = -1
let parentGraph: { nodes: Node[]; edges: Edge[]; groupId: string } | null = null
let bodies: Body[] = [],
  trails: Record<string, { x: number; y: number }[]> = {},
  simTime = 0,
  baseEnergy = 0,
  simKey = ''
let day = 0,
  tab: 'nodes' | 'maths' | 'parameters' | 'orbits' | 'challenges' | 'details' = 'challenges',
  nodes: Node[] = [],
  edges: Edge[] = [],
  pending: string | null = null,
  selected: string | null = null,
  subgraph = false,
  playing = true,
  t = 0,
  zoom = 1
const store = 'before-adam-v06' // Retain saved graphs across versions
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x))
function load(i: number, sandbox = false) {
  if (!sandbox && !isUnlocked(i)) {
    alert('Complete all challenges and the stability test in the previous day to unlock this day.')
    return
  }
  if (nodes.length) {
    if (challengeWorkspace) closeMission(false)
    save()
  }
  parentGraph = null
  masterWorkspace = null
  challengeWorkspace = false
  simKey = ''
  day = i
  focusedChallenge = i === 0 ? 'gravity' : null
  selectedMissionChallenge = 0
  exploring = sandbox && !isUnlocked(i)
  const saved = localStorage.getItem(store + '-' + i)
  let v = saved ? JSON.parse(saved) : stages[i]
  if (i === 0 && !v.nodes?.some((n: Node) => n.op === 'star-fusion')) {
    if (saved) localStorage.setItem(store + '-0-legacy', saved)
    v = newStarChallengeGraph()
    localStorage.setItem(store + '-0', JSON.stringify(v))
  }
  nodes = clone(v.nodes)
  edges = clone(v.edges)
  if (i === 0) {
    updateDay1Progress()
    guideIndex = nextGuideStep(edges)
    connectionNotice = 'Select an output socket, then the highlighted formula input.'
  }
  pending = null
  selected = null
  subgraph = false
  refreshChallengeEvidence()
  render()
}
function currentWorldGraphs() {
  const graphs: Partial<Record<number, Graph>> = {}
  for (let i = 0; i < 6; i++) {
    try {
      const raw = localStorage.getItem(store + '-' + i)
      if (raw) graphs[i + 1] = JSON.parse(raw) as Graph
    } catch {}
  }
  graphs[day + 1] =
    masterWorkspace ||
    (parentGraph ? { nodes: parentGraph.nodes, edges: parentGraph.edges } : { nodes, edges })
  return graphs
}
function refreshChallengeEvidence() {
  const g = parentGraph ? { nodes: parentGraph.nodes, edges: parentGraph.edges } : { nodes, edges }
  challengeLedger = reconcile(
    challengeLedger,
    day + 1,
    learningLevel,
    g,
    deriveWorld(currentWorldGraphs()),
  )
  writeLedger(challengeLedger)
}
function save() {
  if (challengeWorkspace) {
    const id = missionItems()[selectedMissionChallenge]?.id
    if (id) saveChallengeGraph(localStorage, day, id, { nodes, edges }, learningLevel)
    renderChallengeSaved()
    return
  }
  if (day === 0) {
    missionItems().forEach((item, i) =>
      saveChallengeGraph(
        localStorage,
        day,
        item.id,
        extractChallengeGraph(day, i, { nodes, edges }),
        learningLevel,
      ),
    )
  }
  refreshChallengeEvidence()
  if (parentGraph) {
    const g = parentGraph.nodes.find(n => n.id === parentGraph!.groupId)
    if (g) g.group = { nodes: clone(nodes), edges: clone(edges) }
    localStorage.setItem(
      store + '-' + day,
      JSON.stringify({ nodes: parentGraph.nodes, edges: parentGraph.edges }),
    )
  } else localStorage.setItem(store + '-' + day, JSON.stringify({ nodes, edges }))
  if (day === 0) updateDay1Progress()
  persistWorld()
}
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )
function updateDay1Progress() {
  const g =
    day === 0
      ? {
          nodes: parentGraph ? parentGraph.nodes : nodes,
          edges: parentGraph ? parentGraph.edges : edges,
        }
      : JSON.parse(localStorage.getItem(store + '-0') || 'null')
  const ok = g ? evaluateDayGraphs(0, g, learningLevel).complete : false
  progress[0] = ok
    ? { completed: true, solverVersion: GRAPH_SOLVER, validatedAt: new Date().toISOString() }
    : { completed: false }
  localStorage.setItem(progressKey, JSON.stringify(progress))
}
function applyDemo(preset: DemoPreset) {
  if (day !== 0) return
  if (
    !confirm(
      'Load the ' +
        preset +
        ' example? This replaces the current Day 1 graph. Your current work will be saved as a backup.',
    )
  )
    return
  try {
    localStorage.setItem(store + '-0-before-demo', JSON.stringify({ nodes, edges }))
  } catch {}
  parentGraph = null
  const g = makeDay1Demo(preset)
  nodes = g.nodes
  edges = g.edges
  guideIndex = nextGuideStep(edges)
  connectionNotice = describeDay1Demo(preset)
  save()
  tab = 'nodes'
  render()
}
function restoreDemoBackup() {
  const backup = localStorage.getItem(store + '-0-before-demo')
  if (!backup) return alert('No previous graph backup found.')
  if (!confirm('Restore the graph from before you loaded a demo?')) return
  try {
    const g = JSON.parse(backup) as { nodes: Node[]; edges: Edge[] }
    parentGraph = null
    nodes = g.nodes
    edges = g.edges
    save()
    render()
  } catch {
    alert('The backup could not be read.')
  }
}
function applyLab(mode: Preset) {
  if (day === 0) return
  if (!confirm('Load ' + mode + ' example and back up your graph?')) return
  localStorage.setItem(store + '-' + day + '-backup', JSON.stringify({ nodes, edges }))
  const g = labPreset(day, stages[day], mode)
  nodes = g.nodes
  edges = g.edges
  parentGraph = null
  save()
  tab = 'nodes'
  render()
}
function restoreLab() {
  const raw = localStorage.getItem(store + '-' + day + '-backup')
  if (!raw) return alert('No graph backup')
  const g = JSON.parse(raw)
  nodes = g.nodes
  edges = g.edges
  parentGraph = null
  save()
  render()
}
function addNode(op: string) {
  if (
    challengeWorkspace &&
    learningLevel === 3 &&
    day > 0 &&
    day < 6 &&
    ['challenge-a', 'challenge-b', 'challenge-formula'].includes(op)
  ) {
    const challengeId = missionItems()[selectedMissionChallenge]?.id
    const template = challengeId ? newEarthGraph(challengeId, 3) : null
    const target = op === 'challenge-a' ? 'a' : op === 'challenge-b' ? 'b' : 'calc'
    const original = template?.nodes.find(n => n.id === target)
    if (!original || nodes.some(n => n.id === target)) return
    nodes.push({ ...original, value: target === 'a' ? 0.001 : target === 'b' ? 1 : undefined })
    selected = target
    save()
    render()
    return
  }
  const id = 'n' + Date.now()
  const kind = op === 'constant' ? 'number' : op === 'group' ? 'group' : 'formula'
  const group = op === 'group' ? defaultGroup() : undefined
  nodes.push({
    id,
    kind,
    op,
    label:
      op === 'constant' ? 'Number' : op === 'group' ? 'Custom formula group' : symbols[op] || op,
    x: 90 + Math.random() * 220,
    y: 100 + Math.random() * 180,
    value: 1,
    group,
  })
  selected = id
  save()
  render()
}
function setupSplitDivider() {
  const grip = document.querySelector<HTMLElement>('#split-divider'),
    main = document.querySelector<HTMLElement>('main')
  if (!grip || !main) return
  const update = (p: number) => {
    splitPercent = Math.max(20, Math.min(80, Math.round(p)))
    main.style.setProperty('--split-percent', splitPercent + '%')
    grip.setAttribute('aria-valuenow', String(splitPercent))
    world3d?.resize()
  }
  grip.onkeydown = e => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      update(splitPercent + (e.key === 'ArrowUp' ? -5 : 5))
      localStorage.setItem('creation-split-percent', String(splitPercent))
    } else if (e.key === 'Home') {
      update(20)
    } else if (e.key === 'End') {
      update(80)
    }
  }
  grip.onpointerdown = e => {
    if (viewMode !== 'split') return
    e.preventDefault()
    grip.setPointerCapture(e.pointerId)
    const move = (ev: PointerEvent) => {
      const rect = main.getBoundingClientRect()
      update(((ev.clientY - rect.top) / rect.height) * 100)
    }
    const end = () => {
      grip.removeEventListener('pointermove', move)
      grip.removeEventListener('pointerup', end)
      grip.removeEventListener('pointercancel', end)
      localStorage.setItem('creation-split-percent', String(splitPercent))
    }
    grip.addEventListener('pointermove', move)
    grip.addEventListener('pointerup', end)
    grip.addEventListener('pointercancel', end)
  }
}
function equationInspector(n: Node) {
  const editable = n.op === 'expression' || ['add', 'multiply', 'divide', 'sqrt'].includes(n.op)
  return `<div class="equation-inspector"><strong>Equation editor</strong><p>Formula: ${esc(n.op === 'expression' ? n.expression || 'A+B' : n.expression || symbols[n.op] || n.op)}</p><p>${learningLevel === 2 ? 'Easy: start with the original formula and experiment with input values.' : 'Hard: write a custom expression using A and B, e.g. A*B/2 or (A+B)^2.'}</p><form id="equation-editor"><label>Custom equation (A and B) <input id="equation-input" value="${esc(n.expression || 'A+B')}" placeholder="A+B" /></label><button type="submit">Apply custom equation</button></form><button id="equation-reset" ${stages[day].nodes.some(x => x.id === n.id) ? '' : 'disabled'}>Restore original formula</button><small>Original physics formulas are fixed; applying a custom expression switches this node to a generic mathematical calculation. It will no longer count as the original Day 1 physics formula.</small></div>`
}
let nodeLibrary: NodeLibrary | null = null
function nodeLessonMarkup(n: Node) {
  const lesson = resolveNodeLesson(nodeLibrary, day, n)
  if (!lesson)
    return (
      '<h3>How it works</h3><p>' +
      esc(nodeExplanation(n)) +
      '</p><p class="node-modal-tip">Detailed lesson is not available for this node yet.</p>'
    )
  return (
    '<h3>' +
    esc(lesson.title) +
    '</h3><h4>What does it mean?</h4><p>' +
    esc(lesson.meaning) +
    '</p><h4>Units</h4><p>' +
    esc(lesson.unit) +
    '</p><h4>Real-world examples</h4><ul class="node-lesson-examples">' +
    lesson.examples
      .map(
        ex =>
          '<li><strong>' +
          esc(ex.name) +
          ' — ' +
          esc(ex.value) +
          '</strong><p>' +
          esc(ex.explanation) +
          '</p></li>',
      )
      .join('') +
    '</ul><h4>Try it in the simulation</h4><p>' +
    esc(lesson.experiment) +
    '</p><h4>Model limitations</h4><p>' +
    esc(lesson.modelLimitations) +
    '</p>'
  )
}
function nodeUnitField(n: Node) {
  const options = nodeUnitOptions(n)
  return (
    '<label>Unit<select name="unit" id="node-unit-select">' +
    options
      .map(
        (option, i) =>
          '<option value="' +
          esc(option.unit) +
          '" ' +
          (i === 0 ? 'selected' : '') +
          '>' +
          esc(option.label) +
          '</option>',
      )
      .join('') +
    '</select></label>'
  )
}
function nodeModalMarkup() {
  const n = nodes.find(x => x.id === selected)
  if (!n) return ''
  const inputs = edges
    .filter(e => e.to === n.id)
    .map(e => nodes.find(x => x.id === e.from)?.label || e.from)
  const formula = n.kind === 'formula' || n.kind === 'group'
  return `<div class="node-modal-backdrop" id="node-modal-backdrop"><section class="node-modal" role="dialog" aria-modal="true" aria-labelledby="node-modal-heading"><div class="node-modal-heading"><h2 id="node-modal-heading">${esc(n.label)}</h2><button type="button" id="node-modal-close" aria-label="Close node editor">✕</button></div><div class="node-modal-tabs"><button type="button" id="node-modal-info" aria-pressed="${inspectorHelp}">ⓘ Learn about this node</button><button type="button" id="node-modal-edit" aria-pressed="${inspectorTab === 'edit'}">⚙ Edit parameters</button><button type="button" id="node-modal-output" aria-pressed="${inspectorTab === 'output'}">◉ Output</button></div>${
    inspectorTab === 'output'
      ? `<div class="node-modal-info"><h3>Calculated output</h3><p class="output-preview">${esc(nodeOutputPreview(n.id).message)}</p><h4>Required input connections</h4>${
          day === 0 && guideSteps.some(s => s.id === n.id)
            ? `<ul>${guideSteps
                .find(s => s.id === n.id)!
                .inputs.map(
                  (input, i) =>
                    `<li>Input ${i + 1}: ${esc(nodes.find(x => x.id === input.id)?.label || input.id)} (${esc(input.unit)})</li>`,
                )
                .join('')}</ul>`
            : `<p>Connect the input sockets on the graph to calculate this node.</p>`
        }</div>`
      : inspectorTab === 'learn'
        ? `<div class="node-modal-info">${nodeLessonMarkup(n)}<p><strong>Node type:</strong> ${esc(n.kind)} · <strong>Operation:</strong> ${esc(n.op)}</p>${formula ? `<p><strong>Equation:</strong> ${esc(n.expression || n.expression || symbols[n.op] || n.op)}</p>` : ''}<p><strong>Inputs:</strong> ${inputs.length ? esc(inputs.join(', ')) : 'No connected inputs yet'}</p><p><strong>Output unit:</strong> ${esc(n.kind === 'number' ? canonicalNodeUnit(n) : n.unit || 'not specified')}</p><button type="button" id="node-modal-edit-cta">Edit parameters →</button></div>`
        : `<form id="node-modal-form">${isBuiltInNode(n) ? `<div class="fixed-node-label"><strong>Node name</strong><span>${esc(n.label)}</span><small>Built-in scientific nodes have fixed names.</small></div>` : `<label>Node label<input name="label" required maxlength="100" value="${esc(n.label)}" /></label>`}${n.kind === 'number' ? `<label>Numeric value<input name="value" type="number" step="any" required value="${n.value ?? 0}" /></label>${nodeUnitField(n)}<p class="node-modal-tip">Adjust the value and press Apply. Changes update the connected simulation.</p>` : formula ? (isBuiltInNode(n) ? `<div class="fixed-node-label"><strong>Fixed scientific equation</strong><span>${esc(n.expression || symbols[n.op] || n.op)}</span><small>Inputs A and B are wired connections. Edit the connected input nodes, not this equation.</small></div>` : `<label>Operator<select name="operator">${[...(!['add', 'multiply', 'divide', 'sqrt', 'expression'].includes(n.op) ? [[n.op, symbols[n.op] || n.op]] : []), ['add', 'Add (+)'], ['multiply', 'Multiply (×)'], ['divide', 'Divide (÷)'], ['sqrt', 'Square root (√A)'], ['expression', 'Custom expression']].map(([op, title]) => `<option value="${op}" ${n.op === op ? 'selected' : ''}>${title}</option>`).join('')}</select></label><p id="node-input-hint">${n.op === 'sqrt' ? 'A is the input socket. Its value comes from a connected node.' : 'A and B are input sockets. Their values come from connected nodes.'}</p><label id="node-expression-field" ${n.op === 'expression' ? '' : 'hidden'}>Custom expression<input name="expression" value="${esc(n.expression || 'A+B')}" /></label>`) : `<p>This node has no numeric parameter. You can change its label and connected wires.</p>`}<div class="node-modal-actions"><button type="submit">Apply changes</button><button type="button" id="node-modal-cancel">Cancel</button></div></form>`
  }</section></div>`
}
function setupNodeModal() {
  const close = () => {
    inspectorOpen = false
    render()
  }
  document.querySelector<HTMLButtonElement>('#node-modal-close')?.addEventListener('click', close)
  document.querySelector<HTMLButtonElement>('#node-modal-cancel')?.addEventListener('click', close)
  document.querySelector<HTMLElement>('#node-modal-backdrop')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) close()
  })
  document.querySelector<HTMLButtonElement>('#node-modal-info')?.addEventListener('click', () => {
    inspectorHelp = true
    inspectorTab = 'learn'
    render()
  })
  const edit = () => {
    inspectorHelp = false
    inspectorTab = 'edit'
    render()
  }
  document.querySelector<HTMLButtonElement>('#node-modal-edit')?.addEventListener('click', edit)
  document.querySelector<HTMLButtonElement>('#node-modal-output')?.addEventListener('click', () => {
    inspectorTab = 'output'
    render()
  })
  document.querySelector<HTMLButtonElement>('#node-modal-edit-cta')?.addEventListener('click', edit)
  const operatorSelect = document.querySelector<HTMLSelectElement>(
    '#node-modal-form [name="operator"]',
  )
  operatorSelect?.addEventListener('change', () => {
    const field = document.querySelector<HTMLElement>('#node-expression-field')
    if (field) field.hidden = operatorSelect.value !== 'expression'
    const hint = document.querySelector<HTMLElement>('#node-input-hint')
    if (hint)
      hint.textContent =
        operatorSelect.value === 'sqrt'
          ? 'A is the input socket. Its value comes from a connected node.'
          : 'A and B are input sockets. Their values come from connected nodes.'
  })
  const unitSelect = document.querySelector<HTMLSelectElement>('#node-unit-select')
  let previousUnit = unitSelect?.value
  unitSelect?.addEventListener('change', () => {
    const n = nodes.find(x => x.id === selected)
    if (!n) return
    const options = nodeUnitOptions(n)
    const before = options.find(x => x.unit === previousUnit),
      after = options.find(x => x.unit === unitSelect.value)
    const input = document.querySelector<HTMLInputElement>('#node-modal-form [name="value"]')
    if (
      before &&
      after &&
      input &&
      input.value.trim() !== '' &&
      Number.isFinite(Number(input.value))
    )
      input.value = formatUnitValue(fromCanonical(toCanonical(Number(input.value), before), after))
    previousUnit = unitSelect.value
  })
  document.querySelector<HTMLFormElement>('#node-modal-form')?.addEventListener('submit', e => {
    e.preventDefault()
    const n = nodes.find(x => x.id === selected)
    if (!n) return
    const form = e.currentTarget as HTMLFormElement
    const data = new FormData(form)
    const label = isBuiltInNode(n) ? n.label : String(data.get('label') || '').trim()
    if (!label) return
    const val = String(data.get('value') ?? '')
    if (n.kind === 'number') {
      const number = Number(val)
      if (!Number.isFinite(number) || val.trim() === '') {
        alert('Enter a finite numeric value')
        return
      }
      const choices = nodeUnitOptions(n)
      const choice = choices.find(option => option.unit === String(data.get('unit')))
      n.value = choice ? toCanonical(number, choice) : number
    } else if ((n.kind === 'formula' || n.kind === 'group') && !isBuiltInNode(n)) {
      const op = String(data.get('operator') || '')
      if (op !== n.op && !['add', 'multiply', 'divide', 'sqrt', 'expression'].includes(op)) return
      if (op === 'expression') {
        const expr = String(data.get('expression') || '').trim()
        try {
          evaluateExpression(expr, 2, 3)
          n.expression = expr
        } catch (err) {
          alert(String(err))
          return
        }
      } else n.expression = undefined
      n.op = op
      n.unit = undefined
      if (op === 'sqrt') edges = edges.filter(e => e.to !== n.id || e.slot === 0)
    }
    n.label = label
    inspectorOpen = false
    save()
    render()
  })
}
function nodeExplanation(n: Node) {
  const guide = guideSteps.find(s => s.id === n.id)
  if (guide) return guide.explanation + ' Example: ' + guide.example
  const info: Record<string, string> = {
    constant: 'An input parameter. Change its numeric value to see the graph and 3D result update.',
    add: 'Adds the two connected inputs. Both quantities must have compatible units.',
    multiply: 'Multiplies connected inputs. The result units are multiplied.',
    divide: 'Divides input A by input B. Input B must not be zero.',
    sqrt: 'Takes the square root of input A. Negative inputs are invalid.',
    frequency: 'Light frequency is the speed of light divided by wavelength.',
    phase: 'Estimates the phase of water from temperature and pressure.',
    gravity: 'Surface gravity depends on planet mass divided by radius squared.',
    orbit: 'Circular orbital speed depends on star mass and orbital radius.',
    flux: 'Received stellar energy decreases with distance squared.',
    population: 'Logistic growth models a population approaching carrying capacity.',
    display: 'Shows the final value calculated by the connected graph.',
    group: 'A compound formula containing another editable node graph.',
  }
  return (
    info[n.op] ||
    'This formula combines its connected inputs to calculate a result. Connect all required sockets.'
  )
}
function tutorialMarkup() {
  const steps = [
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
  const [title, body] = steps[Math.min(tutorialStep, steps.length - 1)]
  return `<div class="tutorial-overlay"><section role="dialog" aria-modal="true" aria-label="Guided tutorial" class="tutorial-dialog"><small>Step ${tutorialStep + 1} of ${steps.length} · Level ${learningLevel}</small><h2>${esc(title)}</h2><p>${esc(body)}</p><div class="tutorial-controls"><button id="tour-prev" ${tutorialStep === 0 ? 'disabled' : ''}>Back</button><button id="tour-next">${tutorialStep === steps.length - 1 ? 'Finish' : 'Next'}</button><button id="tour-close">Skip tour</button></div></section></div>`
}
function showEarthPayoffs() {
  if (day !== 1 && day !== 2) return
  openEarthPayoffs({
    day,
    level: learningLevel,
    initial: selectedMissionChallenge,
    graph: id =>
      challengeWorkspace && missionItems()[selectedMissionChallenge]?.id === id
        ? { nodes, edges }
        : loadChallengeGraph(localStorage, day, id, learningLevel) ||
          newEarthChallengeGraph(id, learningLevel),
    openGraph: index => {
      openMission(index)
      setView('nodes')
    },
  })
}
function showDay4Payoffs() {
  if (day !== 3) return
  if (challengeWorkspace) closeMission(false)
  openDay4Payoffs({
    day,
    level: learningLevel,
    initial: selectedMissionChallenge,
    graph: id =>
      challengeWorkspace && missionItems()[selectedMissionChallenge]?.id === id
        ? { nodes, edges }
        : loadChallengeGraph(localStorage, day, id, learningLevel) ||
          newEarthChallengeGraph(id, learningLevel),
    openGraph: index => {
      openMission(index)
      setView('nodes')
    },
  })
}
function showDay5Payoffs() {
  if (day !== 4) return
  if (challengeWorkspace) closeMission(false)
  openDay5Payoffs({
    day,
    level: learningLevel,
    initial: selectedMissionChallenge,
    graph: id =>
      challengeWorkspace && missionItems()[selectedMissionChallenge]?.id === id
        ? { nodes, edges }
        : loadChallengeGraph(localStorage, day, id, learningLevel) ||
          newEarthChallengeGraph(id, learningLevel),
    openGraph: index => {
      openMission(index)
      setView('nodes')
    },
  })
}
function showDay6Payoffs() {
  if (day !== 5) return
  if (challengeWorkspace) closeMission(false)
  openDay6Payoffs({
    day,
    level: learningLevel,
    initial: selectedMissionChallenge,
    graph: id =>
      challengeWorkspace && missionItems()[selectedMissionChallenge]?.id === id
        ? { nodes, edges }
        : loadChallengeGraph(localStorage, day, id, learningLevel) ||
          newEarthChallengeGraph(id, learningLevel),
    openGraph: index => {
      openMission(index)
      setView('nodes')
    },
  })
}
function showStarPlay() {
  if (day !== 0) return
  if (challengeWorkspace) closeMission(false)
  const graph = parentGraph
    ? { nodes: parentGraph.nodes, edges: parentGraph.edges }
    : { nodes, edges }
  openStarPlay({
    level: learningLevel,
    graph,
    applyFuel: value => {
      const fuel = graph.nodes.find(n => n.id === 'hydrogen')
      if (!fuel) return
      fuel.value = value
      fuel.unit = 'fraction'
      graph.edges = graph.edges.filter(e => !(e.to === 'fusion' && e.slot === 2))
      graph.edges.push({ from: 'hydrogen', to: 'fusion', slot: 2 })
      if (parentGraph) {
        parentGraph.edges = graph.edges
      } else {
        nodes = graph.nodes
        edges = graph.edges
      }
      save()
      render()
    },
    onClose: () => render(),
  })
}
function showHelp() {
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
function setupHelpAndTour() {
  document.querySelector<HTMLButtonElement>('#show-help')?.addEventListener('click', showHelp)
  document.querySelector<HTMLButtonElement>('#restart-tour')?.addEventListener('click', () => {
    tutorialStep = 0
    render()
  })
  document.querySelector<HTMLButtonElement>('#tour-close')?.addEventListener('click', () => {
    tutorialStep = -1
    render()
  })
  document.querySelector<HTMLButtonElement>('#tour-prev')?.addEventListener('click', () => {
    tutorialStep = Math.max(0, tutorialStep - 1)
    render()
  })
  document.querySelector<HTMLButtonElement>('#tour-next')?.addEventListener('click', () => {
    tutorialStep = tutorialStep >= 5 ? -1 : tutorialStep + 1
    render()
  })
}
function setView(next: ViewMode) {
  viewMode = next
  try {
    localStorage.setItem('creation-view', next)
  } catch {}
  render()
}
function graphDiagnostic(ev: ReturnType<typeof evaluate>) {
  const out = ev.result
  if (day === 0 && !parentGraph && !challengeWorkspace) {
    const check = checkStarGraph(masterWorkspace?.nodes || nodes, masterWorkspace?.edges || edges)
    const required: { from: string; to: string; slot: number }[] = [
      ...STAR_FORMULAS.flatMap(f => f.inputs.map((from, slot) => ({ from, to: f.id, slot }))),
      { from: 'stable', to: 'out', slot: 0 },
    ]
    const wrong = edges.find(e => {
      const intended = required.find(r => r.to === e.to && r.slot === e.slot)
      return intended && intended.from !== e.from
    })
    if (wrong)
      return {
        state: 'incorrect' as const,
        message:
          'Wrong wire: ' +
          (nodes.find(n => n.id === wrong.from)?.label || wrong.from) +
          ' → ' +
          (nodes.find(n => n.id === wrong.to)?.label || wrong.to) +
          '. This input expects ' +
          (required.find(r => r.to === wrong.to && r.slot === wrong.slot)?.from || '?') +
          '.',
        node: wrong.to,
      }
    const missing = required.find(
      r => !edges.some(e => e.from === r.from && e.to === r.to && e.slot === r.slot),
    )
    if (missing)
      return {
        state: 'incomplete' as const,
        message:
          'Next connection: ' +
          missing.from +
          ' OUT → ' +
          missing.to +
          ' input ' +
          (missing.slot + 1) +
          '. ' +
          (ev.errors[0] || ''),
        node: missing.to,
      }
    if (out === undefined || ev.errors.length)
      return {
        state: 'incorrect' as const,
        message: ev.errors[0] || 'Check the graph for invalid inputs.',
        node: 'out',
      }
    if (!check.complete)
      return {
        state: 'incorrect' as const,
        message:
          'Star not yet stable: ' +
          (check.checks.find(c => !c.passed)?.detail ||
            'Check required inputs, units, duplicate wires and all seven physics checks.'),
        node: 'stable',
      }
    return {
      state: 'ready' as const,
      message: 'Stable star · all seven physics checks passed',
      node: 'out',
    }
  }
  if (out === undefined)
    return {
      state: 'incomplete' as const,
      message: ev.errors[0] || 'Connect the formula to the output.',
      node: 'out',
    }
  return { state: 'ready' as const, message: unit(day, out), node: 'out' }
}
function render() {
  const resultDetails = document.querySelector<HTMLDetailsElement>('.node-result-details')
  const openResult = resultDetails?.open ? resultDetails.dataset.challenge : null
  world3d?.dispose()
  world3d = null
  const oldScroll = document.querySelector<HTMLElement>('.graph-scroll')
  if (oldScroll) {
    graphScrollX = oldScroll.scrollLeft
    graphScrollY = oldScroll.scrollTop
  }
  if (!hasStarted) {
    landing()
    return
  }
  const st = stages[day],
    activeMaster =
      challengeWorkspace && masterWorkspace
        ? masterWorkspace
        : {
            nodes: parentGraph ? parentGraph.nodes : nodes,
            edges: parentGraph ? parentGraph.edges : edges,
          },
    ev = evaluate(activeMaster.nodes, activeMaster.edges),
    out = ev.result,
    diagnostic = graphDiagnostic(ev)
  app.innerHTML = `<header><div class="brand"><span class="star">✦</span><div><strong>Creation</strong><small>CREATION STUDIO · VITE + TYPESCRIPT</small></div></div><div class="header-actions"><select id="workspace-view" aria-label="Workspace view">${(
    [
      ['split', 'Split'],
      ['result', 'Full result'],
      ['nodes', 'Full nodes'],
    ] as const
  )
    .map(
      ([mode, label]) =>
        `<option value="${mode}" ${viewMode === mode ? 'selected' : ''}>${label}</option>`,
    )
    .join(
      '',
    )}</select><button id="show-help">? Help</button>${day === 0 ? '<button id="open-star-play">★ Play & replay</button>' : day === 1 || day === 2 ? '<button id="open-earth-payoffs">★ Live payoffs</button>' : day === 3 ? '<button id="open-day4-payoffs">★ Sun, Moon & Planets</button>' : day === 4 ? '<button id="open-day5-payoffs">★ Sea & Sky Life</button>' : day === 5 ? '<button id="open-day6-payoffs">★ Living World</button>' : ''}<details class="app-settings"><summary>⚙ Settings</summary><div class="settings-menu"><button id="restart-tour">▶ Demo</button><button id="account-toggle">☁ Account</button><button id="export" title="Export graph">⇩ Export</button><button id="reset">↺ Reset</button><label class="effects-option"><input type="checkbox" id="solar-effects" ${solarEffects ? 'checked' : ''}/> Animated solar effects</label><details><summary>Explore / Test days</summary><div class="settings-days">${stages.map((_, i) => `<button data-sandbox="${i}">Day ${i + 1}</button>`).join('')}</div><small>Preview only · no full-day credit</small></details></div></details></div></header><div id="account-panel" class="account-panel" hidden><div id="account-controls" class="account-controls"></div><p class="account-note">${esc(syncMessage)} · ${cloudConfigured ? 'Firebase available' : 'Firebase not configured'}</p></div><nav class="days">${stages.map((s, i) => `<button data-day="${i}" ${isUnlocked(i) ? '' : 'disabled aria-label="Day ' + (i + 1) + ' locked" title="Complete the previous day to unlock"'} class="${day === i ? 'active' : ''}">${isUnlocked(i) ? i + 1 : '🔒'}<span>${s.title.split('· ')[1]}</span></button>`).join('')}</nav><main class="view-${viewMode}" style="--split-percent:${splitPercent}%"><section class="universe"><div class="section-head"><div><span class="eyebrow">${esc(st.verse)}</span><h1>${esc(st.title)}</h1><p>${esc(st.mission)}</p></div><button id="play">${playing ? 'Ⅱ Pause' : '▶ Play'}</button></div><canvas id="sky" aria-label="Interactive 3D world. Drag to orbit, pinch or scroll to zoom."></canvas><button id="camera-reset" class="camera-reset" aria-label="Reset 3D camera">⟳</button>${day === 0 ? '' : worldMetricsPanel()}${day === 0 ? '' : challengeScorePanel()}${day === 0 ? '' : labPanel(day)}<div class="result" role="status" aria-live="polite"><span>${challengeWorkspace && day !== 0 ? 'MASTER DAY PREVIEW' : diagnostic.state === 'ready' ? 'LIVE RESULT' : diagnostic.state === 'incorrect' ? 'GRAPH NEEDS CORRECTION' : 'INCOMPLETE GRAPH'}</span><strong>${out === undefined ? (diagnostic.state === 'incorrect' ? 'Incorrect connections' : 'Awaiting connections') : format(out)}</strong><small>${esc(challengeWorkspace && day !== 0 ? 'Challenge edits are saved independently. Complete every challenge to finish the day’s classroom calculations.' : diagnostic.message)}</small>${diagnostic.state !== 'ready' ? `<button id="result-fix" type="button">Locate issue in nodes ↗</button>` : ''}</div></section><div id="split-divider" class="split-divider" role="separator" aria-label="Resize 3D result and node editor" aria-orientation="horizontal" aria-valuemin="20" aria-valuemax="80" aria-valuenow="${splitPercent}" tabindex="0"><span class="divider-grip">⋮⋮⋮ Drag to resize ⋮⋮⋮</span></div><section class="workshop"><div class="tabs">${(day === 3 ? (['challenges', 'nodes', 'maths', 'details', 'parameters', 'orbits'] as const) : (['challenges', 'nodes', 'maths', 'details', 'parameters'] as const)).map(x => `<button data-tab="${x}" class="${tab === x ? 'active' : ''}">${x === 'challenges' ? '✓ Challenges' : x === 'details' ? '★ Star details' : x === 'nodes' ? '◉ Nodes' : x === 'maths' ? '∑ Maths' : x === 'orbits' ? '◎ Orbits' : '⚙ Parameters'}</button>`).join('')}</div><div class="workspace${tab === 'nodes' ? ' node-workspace' : ''}">${tab === 'challenges' ? challengesView() : tab === 'details' ? starDetailsView() : tab === 'nodes' ? nodesView() : tab === 'maths' ? mathsView(ev.values, ev.errors) : tab === 'orbits' ? orbitsView() : paramsView()}</div></section></main><footer><span>${parentGraph ? 'Editing inside a formula group · use Back to save' : esc(st.goal)}</span><span>Tap output → input to connect · ${edges.length} wire(s)</span></footer>${tutorialStep >= 0 ? tutorialMarkup() : ''}${inspectorOpen ? nodeModalMarkup() : ''}`
  const nextResult = document.querySelector<HTMLDetailsElement>('.node-result-details')
  if (nextResult && nextResult.dataset.challenge === openResult) nextResult.open = true
  setupSplitDivider()
  setupHelpAndTour()
  setupEarthPayoffs()
  document
    .querySelector<HTMLButtonElement>('#open-earth-payoffs')
    ?.addEventListener('click', showEarthPayoffs)
  document
    .querySelector<HTMLButtonElement>('#open-day4-payoffs')
    ?.addEventListener('click', showDay4Payoffs)
  document
    .querySelector<HTMLButtonElement>('#open-day5-payoffs')
    ?.addEventListener('click', showDay5Payoffs)
  document
    .querySelector<HTMLButtonElement>('#open-day6-payoffs')
    ?.addEventListener('click', showDay6Payoffs)
  document
    .querySelector<HTMLButtonElement>('#open-star-play')
    ?.addEventListener('click', showStarPlay)
  setupChallengePanel()
  setupChallengeList()
  document
    .querySelector<HTMLButtonElement>('#start-fuel-play')
    ?.addEventListener('click', showStarPlay)
  setupNodeModal()
  document.querySelector<HTMLButtonElement>('#result-fix')?.addEventListener('click', () => {
    tab = 'nodes'
    selected = diagnostic.node
    inspectorHelp = true
    render()
    document
      .querySelector<HTMLElement>('[data-node="' + selected + '"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  })
  const workspaceView = document.querySelector<HTMLSelectElement>('#workspace-view')!
  workspaceView.onchange = () => {
    setView(workspaceView.value as ViewMode)
    document.querySelector<HTMLSelectElement>('#workspace-view')?.focus()
  }
  document.querySelector<HTMLButtonElement>('#camera-reset')!.onclick = () => world3d?.reset()
  document.querySelector<HTMLInputElement>('#solar-effects')?.addEventListener('change', e => {
    solarEffects = (e.target as HTMLInputElement).checked
    try {
      localStorage.setItem('creation-solar-effects', solarEffects ? 'on' : 'off')
    } catch {}
    world3d?.setEffects(solarEffects)
  })
  document.querySelector<HTMLButtonElement>('#account-toggle')!.onclick = () => {
    const panel = document.querySelector<HTMLElement>('#account-panel')!
    panel.hidden = !panel.hidden
    authControls()
  }
  if (day === 0) setupStarUI()
  else setupLab()
  document.querySelectorAll<HTMLButtonElement>('[data-explain]').forEach(
    b =>
      (b.onclick = () => {
        const [d, i] = b.dataset.explain!.split(':').map(Number)
        const c = creationChallenges[d].items[i]
        alert(
          c.name +
            '\\n\\nThis challenge requires a dedicated physics calculation, unit-aware nodes and a stability validator.\\n\\nPrerequisite: ' +
            (c.dependsOn.length ? 'complete the preceding challenge' : 'none'),
        )
      }),
  )
  document
    .querySelectorAll<HTMLButtonElement>('[data-day]')
    .forEach(b => (b.onclick = () => load(Number(b.dataset.day))))
  document
    .querySelectorAll<HTMLButtonElement>('[data-sandbox]')
    .forEach(b => (b.onclick = () => load(Number(b.dataset.sandbox), true)))
  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(
    b =>
      (b.onclick = () => {
        tab = b.dataset.tab as typeof tab
        render()
      }),
  )
  document.querySelector<HTMLButtonElement>('#play')!.onclick = () => {
    playing = !playing
    render()
  }
  document.querySelector<HTMLButtonElement>('#reset')!.onclick = () => {
    if (confirm('Reset this day’s graph?')) {
      parentGraph = null
      localStorage.removeItem(store + '-' + day)
      if (day === 0) {
        progress[0] = { completed: false }
        localStorage.setItem(progressKey, JSON.stringify(progress))
      }
      load(day)
      save()
    }
  }
  document.querySelector<HTMLButtonElement>('#export')!.onclick = () => {
    const blob = new Blob([JSON.stringify({ day, nodes, edges }, null, 2)], {
        type: 'application/json',
      }),
      a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `creation-day-${day + 1}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  if (tab === 'nodes') {
    wireUI()
    const sc = document.querySelector<HTMLElement>('.graph-scroll')
    if (sc) {
      sc.scrollLeft = graphScrollX
      sc.scrollTop = graphScrollY
      sc.onscroll = () => {
        graphScrollX = sc.scrollLeft
        graphScrollY = sc.scrollTop
      }
    }
  }
  if (tab === 'parameters') parameterUI()
  if (tab === 'orbits') orbitsUI()
  if (tab === 'maths') mathUI()
  drawWires()
  try {
    world3d = new World3D(document.querySelector<HTMLCanvasElement>('#sky')!)
    world3d.setEffects(solarEffects)
  } catch (error) {
    console.warn('WebGL unavailable, using 2D result', error)
  }
  drawUniverse()
}

function starPanel() {
  const result = checkStarGraph(
    parentGraph ? parentGraph.nodes : nodes,
    parentGraph ? parentGraph.edges : edges,
  )
  const step = guideSteps[guideIndex] || guideSteps[0]
  const wired = step.inputs.filter((p, slot) =>
    edges.some(e => e.from === p.id && e.to === step.id && e.slot === slot),
  ).length
  return `<details class="creation-mission star-lab" open><summary>★ Day 1 Guided Creation · ${result.checks.filter(c => c.passed).length}/7 validated</summary><div class="tutorial" aria-label="Day 1 guided mathematics"><div class="tutorial-top"><strong>Step ${guideIndex + 1} of ${guideSteps.length}: ${esc(step.title)}</strong><span>${wired}/${step.inputs.length} connections</span></div><p><code>${esc(step.formula)}</code></p><p>${esc(step.explanation)}</p><p class="tutorial-example">Example: ${esc(step.example)}</p><ol class="tutorial-inputs">${step.inputs.map((p, slot) => `<li class="${edges.some(e => e.from === p.id && e.to === step.id && e.slot === slot) ? 'connected' : ''}">Input ${slot + 1}: <b>${esc(p.id)}</b> <small>${esc(p.unit)}</small> ${edges.some(e => e.from === p.id && e.to === step.id && e.slot === slot) ? '✓' : '○'}</li>`).join('')}</ol><p id="connection-feedback" role="status" aria-live="polite">${esc(connectionNotice || 'Tap the source OUT socket, then the destination input socket.')}</p><div class="tutorial-actions"><button id="open-challenge" type="button">Solve this graph →</button><button id="guide-prev" ${guideIndex === 0 ? 'disabled' : ''}>← Previous</button><button id="guide-next" ${guideIndex === guideSteps.length - 1 ? 'disabled' : ''}>Next →</button><button id="guide-focus">Show in Nodes</button></div></div><details><summary>All seven physics challenges</summary><ol>${result.checks.map(c => `<li><span class="challenge-status ${c.passed ? 'passed' : 'failed'}">${c.passed ? '✓' : '◇'}</span> ${esc(c.id)}: ${esc(c.detail)}</li>`).join('')}</ol></details><p class="mission-note">${result.complete ? '✓ Star validated. Day 2 unlocked.' : 'Connect the equations, check their units and pass all seven physical tests.'}</p><div class="demo-tools"><strong>🧪 Fun / Test Mode</strong><p>Load a real graph solution to explore the 3D result. Near miss and unstable examples help you experiment with the physics.</p><button data-demo="working">✓ Working solution</button><button data-demo="nearly">◒ Nearly working</button><button data-demo="broken">⚠ Unstable example</button><button id="demo-backup">↶ Restore my graph</button></div><button id="star-template">Restore unwired Day 1 nodes</button></details>`
}
function setupStarUI() {
  document.querySelector<HTMLButtonElement>('#open-challenge')?.addEventListener('click', () => {
    focusChallenge(guideSteps[guideIndex].id)
    setView('nodes')
  })
  document
    .querySelectorAll<HTMLButtonElement>('[data-demo]')
    .forEach(b => (b.onclick = () => applyDemo(b.dataset.demo as DemoPreset)))
  document
    .querySelector<HTMLButtonElement>('#demo-backup')
    ?.addEventListener('click', restoreDemoBackup)
  document.querySelector<HTMLButtonElement>('#guide-prev')?.addEventListener('click', () => {
    guideIndex = Math.max(0, guideIndex - 1)
    focusedChallenge = guideSteps[guideIndex].id
    render()
  })
  document.querySelector<HTMLButtonElement>('#guide-next')?.addEventListener('click', () => {
    guideIndex = Math.min(guideSteps.length - 1, guideIndex + 1)
    focusedChallenge = guideSteps[guideIndex].id
    render()
  })
  document.querySelector<HTMLButtonElement>('#guide-focus')?.addEventListener('click', () => {
    tab = 'nodes'
    focusedChallenge = guideSteps[guideIndex].id
    selected = guideSteps[guideIndex].id
    render()
    const target = document.querySelector<HTMLElement>('[data-node="' + selected + '"]')
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  })
  document.querySelector<HTMLButtonElement>('#star-template')?.addEventListener('click', () => {
    if (!confirm('Replace the current Day 1 graph with a new unwired template?')) return
    parentGraph = null
    const fresh = newStarChallengeGraph()
    nodes = fresh.nodes
    edges = fresh.edges
    save()
    render()
  })
}
function labPanel(index: number) {
  const spec = labSpec(index)
  if (!spec) return ''
  const r = labCheck(index, nodes, edges)
  return `<details class="creation-mission lab-panel" open><summary>🧪 Day ${index + 1} · Tutorial / Test / Function</summary><p><strong>${esc(spec.title)}</strong> · ${esc(spec.concept)}</p><p><code>${esc(spec.formula)}</code></p><p>Goal: ${esc(spec.target)} · Result: ${r.value === undefined ? 'Not connected' : format(r.value)} · ${r.passed ? '✓ Starter passes' : '◇ Needs work'}</p><p>${esc(r.reason)}</p><div class="lab-actions"><button data-lab="working">✓ Working</button><button data-lab="nearly">◒ Nearly</button><button data-lab="broken">⚠ Broken</button><button id="lab-restore">Restore graph</button><button id="lab-edit">Edit nodes</button></div><small>${exploring ? 'Sandbox preview. ' : ''}Starter exercise only. Open Challenges to complete this day’s assessed calculations.</small></details>`
}
function setupLab() {
  document
    .querySelectorAll<HTMLButtonElement>('[data-lab]')
    .forEach(b => (b.onclick = () => applyLab(b.dataset.lab as Preset)))
  document.querySelector<HTMLButtonElement>('#lab-restore')?.addEventListener('click', restoreLab)
  document.querySelector<HTMLButtonElement>('#lab-edit')?.addEventListener('click', () => {
    tab = 'nodes'
    render()
  })
}
function worldMetricsPanel() {
  const m = deriveWorld(currentWorldGraphs())
  const q = worldScore(m)
  const score = scoreAttempt(q)
  const raw = nodes.find(n => n.id === 'capacity')?.value || 1000
  return `<details class="world-metrics"><summary>🌍 Coupled world · quality ${score}/100</summary><p>Solar flux ${format(m.stellarFlux)} W/m² · climate ${format(m.surfaceC)} °C · gravity ${format(m.surfaceGravity)} m/s²</p><p>Liquid-water suitability ${format(m.liquidWaterSuitability * 100)}% · photosynthesis ${format(m.photosynthesisPotential * 100)}% · carrying-capacity factor ${format(m.carryingCapacityFactor * 100)}%</p>${day === 5 ? `<p>Climate-adjusted population capacity: ${format(effectivePopulationCapacity(raw, m))} organisms (compared with nominal ${format(raw)}).</p>` : ''}<p>Feasibility ${format(q.feasibility)} · stability ${format(q.stability)} · efficiency ${format(q.efficiency)} · resilience ${format(q.resilience)}</p><small>Approximate classroom model. The coupled quality score is exploratory, not proof that a challenge is completed. ${esc(m.warnings.join(' · '))}</small></details>`
}
function challengeScorePanel() {
  const result = evaluateDayGraphs(day, masterWorkspace || { nodes, edges }, learningLevel)
  const passed = result.challenges.filter(c => c.state === 'passed').length
  return `<details class="challenge-score-panel"><summary>🎯 Level ${learningLevel} challenges · ${passed}/${result.challenges.length} passed</summary><p>Saved classroom calculations are checked for connections, the required equation and accepted output range. Level 3 also checks sensitivity and measurement uncertainty.</p><div class="challenge-score-list">${result.challenges.map((c, i) => `<div class="challenge-score-row"><span>${c.state === 'passed' ? '✓' : '○'}</span><button data-mission-index="${i}">${esc(c.title)}</button><small>${esc(c.reason)}</small></div>`).join('')}</div></details>`
}

function setupChallengePanel() {
  document.querySelectorAll<HTMLButtonElement>('[data-challenge]').forEach(
    b =>
      (b.onclick = async () => {
        const id = b.dataset.challenge!
        const area = document.querySelector<HTMLElement>('#challenge-detail')
        if (!area) return
        try {
          const [data, lang] = await Promise.all([
            loadChallenge(day + 1, learningLevel, id),
            challengeEnglish ? Promise.resolve(challengeEnglish) : loadEnglish(),
          ])
          challengeEnglish = lang
          const words = lang.challenges[id]
          area.innerHTML = `<h3>${esc(words?.title || id)}</h3><p>${esc(words?.objective || '')}</p><p>${esc(words?.approach || '')}</p><p>${esc(words?.reflection || '')}</p><small>Parameter: ${esc(data.model.parameter)} · ${esc(data.model.unit)} · ${esc(data.implementation.validator)}</small>`
        } catch (err) {
          area.textContent = 'Unable to load challenge: ' + String(err)
        }
      }),
  )
}
function challengePanel(index: number) {
  const mission = creationChallenges[index]
  return `<details class="creation-mission" open><summary>☑ God's Mathematics — ${esc(mission.title)} · 0/${mission.items.length} validated</summary><p class="mission-note">Challenge roadmap: these tasks are not yet validated by the physics engine. Completing the existing graph exercise does not complete the day.</p><ol>${mission.items.map((item, i) => `<li><span class="challenge-status">◇</span> <span>${esc(item.name)}</span> <button type="button" data-explain="${index}:${i}" aria-label="Explain ${esc(item.name)}">ⓘ</button> ${item.dependsOn.length ? '<small>Requires previous challenge</small>' : ''}</li>`).join('')}</ol></details>`
}
function format(n: number) {
  return Math.abs(n) > 1e5
    ? n.toExponential(3)
    : n.toLocaleString(undefined, { maximumFractionDigits: 3 })
}
function unit(d: number, v: number | undefined) {
  return (
    [
      'THz · visible light approximately 400–700 nm',
      v === 0 ? 'Ice' : v === 1 ? 'Liquid water' : 'Steam',
      'm/s²',
      'km/s · circular two-body approximation',
      'W/m²',
      'organisms after 80 time steps',
    ][d] || ''
  )
}
function isBuiltInNode(n: Node) {
  if (
    challengeWorkspace &&
    day > 0 &&
    ['a', 'b', 'calc', 'out', 'sensitivity', 'uncertainty'].includes(n.id)
  )
    return true
  return (
    !n.id.startsWith('n') &&
    (day === 0 ? newStarGraph().nodes : stages[day].nodes).some(original => original.id === n.id)
  )
}
function tidyGraph() {
  const columns =
    day === 0
      ? [
          ['mass', 'radius', 'hydrogen', 'coreMK', 'luminosity'],
          ['gravity', 'pressure', 'core', 'fusion'],
          ['hydro', 'thermal'],
          ['stable'],
          ['out'],
        ]
      : [
          nodes.filter(n => n.kind === 'number').map(n => n.id),
          nodes.filter(n => n.kind === 'formula' || n.kind === 'group').map(n => n.id),
          nodes.filter(n => n.kind === 'output').map(n => n.id),
        ]
  const placed = new Set<string>()
  columns.forEach((ids, col) =>
    ids.forEach((id, row) => {
      const n = nodes.find(x => x.id === id)
      if (n) {
        n.x = 24 + col * 250
        n.y = 25 + row * 166
        placed.add(id)
      }
    }),
  )
  let row = 0
  nodes
    .filter(n => !placed.has(n.id))
    .forEach(n => {
      n.x = 24 + Math.max(0, columns.length - 1) * 250
      n.y = 25 + row++ * 166
    })
  save()
  render()
}
function pendingTargets() {
  if (!pending) return []
  return day === 0 && !parentGraph
    ? guideSteps
        .flatMap(step => step.inputs.map((input, slot) => ({ to: step.id, slot, from: input.id })))
        .filter(item => item.from === pending && nodes.some(n => n.id === item.to))
    : nodes
        .filter(n => n.kind !== 'number' && n.kind !== 'group-input')
        .flatMap(n =>
          Array.from({ length: n.kind === 'output' ? 1 : (arity[n.op] ?? 1) }, (_, slot) => ({
            to: n.id,
            slot,
            from: pending!,
          })),
        )
        .filter(item => item.to !== pending)
}
function connectSelected(to: string, slot: number) {
  if (!pending || to === pending) return
  const from = pending
  if (day === 0 && !parentGraph) {
    const verdict = connectionFeedback(nodes, edges, from, to, slot)
    connectionNotice = verdict.message
    if (verdict.ok) {
      edges = edges.filter(e => !(e.to === to && e.slot === slot))
      edges.push({ from, to, slot })
      save()
      guideIndex = nextGuideStep(edges)
      focusedChallenge = guideSteps[guideIndex]?.id || null
    } else {
      render()
      return
    }
  } else {
    const next = edges.filter(e => !(e.to === to && e.slot === slot)).concat({ from, to, slot })
    const dim = checkDimensions(nodes, next)
    if (dim.errors.length) {
      connectionNotice = dim.errors[0]
      alert(dim.errors[0])
      render()
      return
    }
    edges = next
    save()
  }
  pending = null
  render()
}
function nodeOutputPreview(id: string) {
  const node = nodes.find(n => n.id === id)
  if (!node) return { message: 'Node unavailable', ready: false }
  const probe = evaluate(
    nodes,
    edges.filter(e => e.to !== 'out').concat({ from: id, to: 'out', slot: 0 }),
  )
  const value = probe.values[id]
  return value !== undefined && Number.isFinite(value)
    ? { message: format(value) + (node.unit ? ' ' + node.unit : ''), ready: true }
    : {
        message: 'Connect this node’s required inputs first. ' + (probe.errors[0] || ''),
        ready: false,
      }
}
function outputSelectionPanel() {
  if (!pending) return ''
  const targets = pendingTargets()
  return `<div class="connection-picker" role="region" aria-label="Connect output"><strong>Connect ${esc(nodes.find(n => n.id === pending)?.label || pending)} to:</strong>${targets.length ? targets.map(target => `<button type="button" data-connect-to="${target.to}" data-connect-slot="${target.slot}">${esc(nodes.find(n => n.id === target.to)?.label || target.to)} · input ${target.slot + 1}</button>`).join('') : '<span>No required downstream connection for this output.</span>'}<button type="button" id="cancel-connection">Cancel</button></div>`
}

function nodesView() {
  const calculated = evaluate(nodes, edges)
  const visible = focusIds()
  const shown = visible ? nodes.filter(n => visible.has(n.id)) : nodes
  const step = focusedChallenge ? guideSteps.find(s => s.id === focusedChallenge) : null
  return `${challengeWorkspace && (day === 1 || day === 2) ? '<details class="earth-payoff-details" open><summary>Live challenge payoff</summary>' + earthPayoffMarkup(missionItems()[selectedMissionChallenge].id, { nodes, edges }, learningLevel) + '</details>' : ''}${challengeWorkspace && day === 3 ? '<details class="day4-payoff-details" open><summary>Live challenge payoff</summary>' + day4PayoffMarkup(missionItems()[selectedMissionChallenge].id, { nodes, edges }, learningLevel) + '</details>' : ''}${challengeWorkspace && day === 4 ? '<details class="day5-payoff-details" open><summary>Live challenge payoff</summary>' + day5PayoffMarkup(missionItems()[selectedMissionChallenge].id, { nodes, edges }, learningLevel) + '</details>' : ''}${challengeWorkspace && day === 5 ? '<details class="day6-payoff-details" open><summary>Live challenge payoff</summary>' + day6PayoffMarkup(missionItems()[selectedMissionChallenge].id, { nodes, edges }, learningLevel) + '</details>' : ''}<div class="node-tools${challengeWorkspace ? ' challenge-node-tools' : ''}">${challengeWorkspace ? `<button id="close-mission" type="button" aria-label="Save and return to challenges" title="Save and return to challenges">← Challenges</button><strong class="active-challenge-title">${esc(missionItems()[selectedMissionChallenge]?.title || 'Challenge')}</strong>` : ''}${challengeWorkspace ? challengeFeedback(selectedMissionChallenge, { nodes, edges }, 'incomplete', true) : ''}${day === 0 && !parentGraph && !challengeWorkspace ? `<div class="challenge-picker"><label for="focus-challenge">Maths challenge</label><select id="focus-challenge"><option value="all" ${!focusedChallenge ? 'selected' : ''}>Master graph · All nodes</option>${guideSteps.map((s, i) => `<option value="${s.id}" ${focusedChallenge === s.id ? 'selected' : ''}>${i + 1}. ${esc(s.title)}</option>`).join('')}</select><small>${step ? esc(step.explanation) : 'Advanced: all interconnected equations'}</small></div>` : ''}${learningLevel === 3 ? '<button id="open-node-builder" type="button">⚙ Build physics node</button>' : ''}<select id="palette"><option value="">+ Add node…</option>${[...(challengeWorkspace && learningLevel === 3 && day > 0 && day < 6 ? ['challenge-a', 'challenge-b', 'challenge-formula'] : []), 'constant', 'group', 'add', 'multiply', 'divide', 'sqrt', ...Object.keys(arity).filter(x => !['add', 'multiply', 'divide', 'sqrt', 'group'].includes(x))].map(x => `<option value="${x}">${esc(x === 'constant' ? 'Number' : x === 'group' ? 'Formula group' : x === 'challenge-a' ? 'Challenge input A' : x === 'challenge-b' ? 'Challenge input B' : x === 'challenge-formula' ? 'Challenge formula' : symbols[x] || x)}</option>`).join('')}</select><button id="tidy-graph" title="Arrange nodes without changing connections">▦ Tidy layout</button><details class="advanced-node-tools"><summary>More tools</summary><button id="auto">Auto-wire example</button><button id="clear">Clear wires</button></details>${parentGraph ? '<button id="back-group">← Back to universe graph</button>' : ''}<span class="helper${challengeWorkspace && !pending ? ' quiet-hint' : ''}">${pending ? 'Selected ' + esc(nodes.find(n => n.id === pending)?.label || pending) + '. Choose a destination below.' : 'Tap OUT to inspect a result, or connect it to a highlighted input'}</span>${outputSelectionPanel()}</div><div class="graph-scroll"><div class="graph" id="graph"><svg id="wires"></svg>${shown.map((node, index) => `<article class="node ${selected === node.id ? 'selected' : ''} ${day === 0 && guideSteps[guideIndex]?.id === node.id ? 'guide-target' : ''}" data-node="${node.id}" style="left:${visible ? (index % 2 === 0 ? 20 : 285) : node.x}px;top:${visible ? Math.floor(index / 2) * 155 + 20 : node.y}px"><div class="node-title" data-drag="${node.id}"><span>${node.kind === 'number' ? '▣' : node.kind === 'group-input' ? '↪' : node.kind === 'group' ? '▤' : node.kind === 'output' ? '◈' : 'ƒ'}</span>${esc(node.label)}<button data-select="${node.id}" title="Explain and edit node" aria-label="Explain and edit ${esc(node.label)}">ⓘ</button></div><div class="ports">${node.kind !== 'number' && node.kind !== 'group-input' ? Array.from({ length: node.kind === 'output' ? 1 : (arity[node.op] ?? 1) }, (_, i) => `<button class="port in ${pending && pendingTargets().some(t => t.to === node.id && t.slot === i) ? 'port-compatible' : ''} ${pending && !pendingTargets().some(t => t.to === node.id && t.slot === i) ? 'port-incompatible' : ''}" data-in="${node.id}" data-slot="${i}" aria-label="Connect input ${i + 1}${day === 0 ? ' expected ' + (guideSteps.find(s => s.id === node.id)?.inputs[i]?.unit || '') : ''}">● <small>${i === 0 ? 'A' : 'B'}</small></button>`).join('') : '<span class="port-label">Parameter</span>'}${node.kind !== 'output' ? `<button class="port out ${pending === node.id ? 'pending' : ''}" data-out="${node.id}" aria-label="Select output">OUT ●</button>` : ''}</div>${node.kind === 'formula' || node.kind === 'group' ? `<div class="node-reading" role="status">${calculated.values[node.id] === undefined ? '◷ Connect inputs to calculate' : '✓ Output: ' + format(calculated.values[node.id]) + (node.unit ? ' ' + esc(node.unit) : '')}</div>` : ''}<div class="node-meta">${node.kind === 'number' ? format(node.value || 0) + (node.unit ? ' ' + node.unit : '') : node.kind === 'group-input' ? 'Parent graph input' : node.kind === 'formula' || node.kind === 'group' ? esc(symbols[node.op] || node.op) + (node.unit ? ' · ' + esc(node.unit) : '') : 'Simulation'}</div></article>`).join('')}</div></div>`
}
function mathsView(values: Record<string, number>, errors: string[]) {
  const dims = checkDimensions(nodes, edges)
  return `<div class="math-view"><h2>Live mathematics</h2><p>Connected formulas are evaluated in graph order. Missing connections stop downstream calculations.</p>${nodes
    .filter(n => n.kind === 'formula')
    .map(
      n =>
        `<div class="math-card"><strong>${esc(n.label)}</strong><code>${esc(n.op === 'expression' ? n.expression || 'A+B' : n.expression || symbols[n.op] || n.op)}</code><div class="math-actions"><button data-math-jump="${n.id}">↗ Jump to node</button><button data-math-edit="${n.id}">✎ Edit equation</button></div><span>${values[n.id] === undefined ? 'Incomplete' : format(values[n.id])} · ${esc(dims.units[n.id] || n.unit || 'unit pending')}</span></div>`,
    )
    .join(
      '',
    )}<div class="errors">${[...errors, ...dims.errors].length ? [...errors, ...dims.errors].map(e => `<p>⚠ ${esc(e)}</p>`).join('') : '✓ Graph evaluates with compatible dimensions'}</div><small>Day 4 uses a three-body Newtonian integrator; energy drift is monitored. Long-term stability is not guaranteed. Other days retain simplified educational models.</small></div>`
}
function paramsView() {
  return `<div class="parameters"><h2>Input parameters</h2><p>Adjust these values to change the live output. Connect them on the Nodes tab.</p>${nodes
    .filter(n => n.kind === 'number')
    .map(
      n =>
        `<label class="parameter"><span>${esc(n.label)} <small>${esc(canonicalNodeUnit(n))}</small></span><input type="number" data-param="${n.id}" value="${n.value ?? 1}" step="any" inputmode="decimal" /></label>`,
    )
    .join(
      '',
    )}<button id="import">Import saved JSON</button><input id="import-file" type="file" accept="application/json" hidden /></div>`
}
function wireUI() {
  const graph = document.querySelector<HTMLElement>('#graph')!
  document
    .querySelectorAll<HTMLButtonElement>('[data-mission-index]')
    .forEach(b => (b.onclick = () => openMission(Number(b.dataset.missionIndex))))
  document
    .querySelector<HTMLButtonElement>('#close-mission')
    ?.addEventListener('click', () => closeMission())
  document
    .querySelector<HTMLSelectElement>('#focus-challenge')
    ?.addEventListener('change', e =>
      focusChallenge(
        (e.target as HTMLSelectElement).value === 'all'
          ? null
          : (e.target as HTMLSelectElement).value,
      ),
    )
  document.querySelector<HTMLButtonElement>('#open-node-builder')?.addEventListener('click', () =>
    openNodeBuilder(node => {
      nodes.push(node)
      selected = node.id
      save()
      render()
    }),
  )
  document.querySelector<HTMLSelectElement>('#palette')!.onchange = e => {
    const op = (e.target as HTMLSelectElement).value
    if (op) addNode(op)
  }
  document.querySelector<HTMLButtonElement>('#tidy-graph')?.addEventListener('click', tidyGraph)
  document.querySelector<HTMLButtonElement>('#clear')!.onclick = () => {
    edges = []
    if (day === 0) {
      guideIndex = 0
      connectionNotice = 'All connections cleared. Start with gravity.'
    }
    save()
    render()
  }
  document.querySelector<HTMLButtonElement>('#auto')!.onclick = () => {
    if (day === 0) {
      alert(
        'Day 1 requires you to connect the equations yourself. Use the wiring guide in the challenge panel.',
      )
      return
    }
    const inputs = nodes.filter(n => n.kind === 'number' || n.kind === 'group-input'),
      calc = nodes.find(n => n.kind === 'formula' || n.kind === 'group'),
      out = nodes.find(n => n.kind === 'output')
    if (calc && out) {
      edges = inputs
        .slice(0, arity[calc.op] || 1)
        .map((n, i) => ({ from: n.id, to: calc.id, slot: i }))
      edges.push({ from: calc.id, to: out.id, slot: 0 })
      save()
      render()
    }
  }
  graph.querySelectorAll<HTMLButtonElement>('[data-out]').forEach(
    b =>
      (b.onclick = () => {
        pending = b.dataset.out!
        connectionNotice =
          'Selected ' +
          (nodes.find(n => n.id === pending)?.label || pending) +
          '. Choose a compatible input socket.'
        render()
      }),
  )
  graph
    .querySelectorAll<HTMLButtonElement>('[data-in]')
    .forEach(b => (b.onclick = () => connectSelected(b.dataset.in!, Number(b.dataset.slot))))
  document
    .querySelectorAll<HTMLButtonElement>('[data-connect-to]')
    .forEach(
      b => (b.onclick = () => connectSelected(b.dataset.connectTo!, Number(b.dataset.connectSlot))),
    )
  document.querySelector<HTMLButtonElement>('#cancel-connection')?.addEventListener('click', () => {
    pending = null
    render()
  })
  graph.querySelectorAll<HTMLButtonElement>('[data-select]').forEach(
    b =>
      (b.onclick = e => {
        e.stopPropagation()
        selected = b.dataset.select!
        inspectorHelp = true
        inspectorTab = 'learn'
        inspectorOpen = true
        subgraph = false
        render()
      }),
  )
  document.querySelector<HTMLButtonElement>('#node-help')?.addEventListener('click', () => {
    inspectorHelp = !inspectorHelp
    render()
  })
  document.querySelector<HTMLFormElement>('#equation-editor')?.addEventListener('submit', e => {
    e.preventDefault()
    const n = nodes.find(n => n.id === selected)
    if (!n) return
    const field = document.querySelector<HTMLInputElement>('#equation-input')!
    const expression = field.value.trim()
    try {
      evaluateExpression(expression, 2, 3)
      n.op = 'expression'
      n.expression = expression
      n.label = 'Custom: ' + expression
      n.unit = 'dimensionless'
      save()
      render()
    } catch (err) {
      alert('Equation error: ' + String(err))
    }
  })
  document.querySelector<HTMLButtonElement>('#equation-reset')?.addEventListener('click', () => {
    const n = nodes.find(n => n.id === selected)
    if (!n) return
    const original = stages[day].nodes.find(x => x.id === n.id)
    if (original) {
      n.op = original.op
      n.expression = undefined
      n.label = original.label
      n.unit = original.unit
      save()
      render()
    }
  })
  document.querySelector<HTMLInputElement>('#node-value')?.addEventListener('change', e => {
    const n = nodes.find(n => n.id === selected)
    const v = Number((e.target as HTMLInputElement).value)
    if (n && Number.isFinite(v)) {
      n.value = v
      save()
      render()
    }
  })
  const open = document.querySelector<HTMLButtonElement>('#open-group')
  if (open)
    open.onclick = () => {
      const n = nodes.find(n => n.id === selected)
      if (n?.kind === 'group' && n.group) {
        parentGraph = { nodes, edges, groupId: n.id }
        nodes = clone(n.group.nodes)
        edges = clone(n.group.edges)
        selected = null
        pending = null
        graphScrollX = graphScrollY = 0
        render()
      } else {
        subgraph = !subgraph
        render()
      }
    }
  const back = document.querySelector<HTMLButtonElement>('#back-group')
  if (back)
    back.onclick = () => {
      save()
      nodes = parentGraph!.nodes
      edges = parentGraph!.edges
      parentGraph = null
      selected = null
      graphScrollX = graphScrollY = 0
      render()
    }
  const del = document.querySelector<HTMLButtonElement>('#delete-node')
  if (del)
    del.onclick = () => {
      nodes = nodes.filter(n => n.id !== selected)
      edges = edges.filter(e => e.from !== selected && e.to !== selected)
      selected = null
      save()
      render()
    }
  graph.querySelectorAll<HTMLElement>('[data-node]').forEach(card => {
    card.onpointerdown = e => {
      if (e.button !== 0 || (e.target as HTMLElement).closest('button,input,select,textarea,a'))
        return
      e.preventDefault()
      const node = nodes.find(n => n.id === card.dataset.node)!
      const x = e.clientX,
        y = e.clientY,
        sx = parseFloat(card.style.left),
        sy = parseFloat(card.style.top)
      card.setPointerCapture(e.pointerId)
      card.classList.add('dragging')
      card.onpointermove = m => {
        if (m.pointerId !== e.pointerId) return
        node.x = Math.max(0, sx + (m.clientX - x) / zoom)
        node.y = Math.max(0, sy + (m.clientY - y) / zoom)
        card.style.left = node.x + 'px'
        card.style.top = node.y + 'px'
        drawWires()
      }
      const end = (event: PointerEvent) => {
        if (event.pointerId !== e.pointerId) return
        card.onpointermove = null
        card.onpointerup = null
        card.onpointercancel = null
        card.onlostpointercapture = null
        card.classList.remove('dragging')
        if (card.hasPointerCapture(e.pointerId)) card.releasePointerCapture(e.pointerId)
        save()
      }
      card.onpointerup = end
      card.onpointercancel = end
      card.onlostpointercapture = end
    }
  })
}
function parameterUI() {
  document.querySelectorAll<HTMLInputElement>('[data-param]').forEach(
    input =>
      (input.onchange = () => {
        const n = nodes.find(n => n.id === input.dataset.param)
        if (n) {
          n.value = Number(input.value)
          save()
          render()
        }
      }),
  )
  document.querySelector<HTMLButtonElement>('#import')!.onclick = () =>
    document.querySelector<HTMLInputElement>('#import-file')!.click()
  document.querySelector<HTMLInputElement>('#import-file')!.onchange = async e => {
    const f = (e.target as HTMLInputElement).files?.[0]
    if (!f) return
    try {
      const data = JSON.parse(await f.text())
      if (!Array.isArray(data.nodes) || !Array.isArray(data.edges)) throw Error('Invalid graph')
      nodes = data.nodes
      edges = data.edges
      save()
      render()
    } catch {
      alert('Could not import graph JSON')
    }
  }
}
function mathUI() {
  document.querySelectorAll<HTMLButtonElement>('[data-math-jump]').forEach(
    b =>
      (b.onclick = () => {
        selected = b.dataset.mathJump!
        inspectorHelp = true
        tab = 'nodes'
        render()
        document
          .querySelector<HTMLElement>('[data-node="' + selected + '"]')
          ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }),
  )
  document.querySelectorAll<HTMLButtonElement>('[data-math-edit]').forEach(
    b =>
      (b.onclick = () => {
        const id = b.dataset.mathEdit!
        const n = nodes.find(n => n.id === id)
        if (!n) return
        selected = id
        inspectorHelp = true
        tab = 'nodes'
        render()
        document
          .querySelector<HTMLElement>('#equation-editor')
          ?.scrollIntoView({ block: 'nearest' })
      }),
  )
}
function defaultGroup() {
  return {
    nodes: [
      { id: 'a', kind: 'group-input' as const, op: 'input0', label: 'Input A', x: 20, y: 45 },
      { id: 'b', kind: 'group-input' as const, op: 'input1', label: 'Input B', x: 20, y: 185 },
      { id: 'sum', kind: 'formula' as const, op: 'add', label: 'A + B', x: 295, y: 95 },
      { id: 'out', kind: 'output' as const, op: 'display', label: 'Group output', x: 580, y: 110 },
    ],
    edges: [
      { from: 'a', to: 'sum', slot: 0 },
      { from: 'b', to: 'sum', slot: 1 },
      { from: 'sum', to: 'out', slot: 0 },
    ],
  }
}
function drawWires() {
  const svg = document.querySelector<SVGSVGElement>('#wires')
  if (!svg) return
  const graph = document.querySelector<HTMLElement>('#graph')!
  const gr = graph.getBoundingClientRect()
  svg.innerHTML = ''
  for (const edge of edges) {
    const a = graph.querySelector<HTMLElement>(`[data-out="${edge.from}"]`),
      b = graph.querySelector<HTMLElement>(`[data-in="${edge.to}"][data-slot="${edge.slot}"]`)
    if (!a || !b) continue
    const ar = a.getBoundingClientRect(),
      br = b.getBoundingClientRect(),
      x1 = ar.right - gr.left,
      y1 = ar.top + ar.height / 2 - gr.top,
      x2 = br.left - gr.left,
      y2 = br.top + br.height / 2 - gr.top
    svg.innerHTML += `<path d="M${x1},${y1} C${x1 + 65},${y1} ${x2 - 65},${y2} ${x2},${y2}" stroke="#67c6ff" stroke-width="3" fill="none"/>`
  }
}
function drawUniverse() {
  if (world3d) {
    const g =
      day === 0
        ? checkStarGraphAtLevel(
            masterWorkspace?.nodes || parentGraph?.nodes || nodes,
            masterWorkspace?.edges || parentGraph?.edges || edges,
            learningLevel,
          )
        : null
    const complete =
      day === 0
        ? (g?.complete ?? false)
        : day === 1 || day === 2
          ? evaluateDayGraphs(day, masterWorkspace || { nodes, edges }, learningLevel).complete
          : false
    const day2Graph = currentWorldGraphs()[2]
    const day2Complete = !!day2Graph && evaluateDayGraphs(1, day2Graph, learningLevel).complete
    world3d.update(day, t, g?.input?.radius ?? 1, g?.input?.coreMK ?? 15.7, complete, day2Complete)
    return
  }
  const c = document.querySelector<HTMLCanvasElement>('#sky')
  if (!c) return
  const rect = c.getBoundingClientRect()
  const ratio = Math.min(devicePixelRatio || 1, 2)
  c.width = Math.max(1, rect.width * ratio)
  c.height = Math.max(1, rect.height * ratio)
  const ctx = c.getContext('2d')!
  ctx.scale(ratio, ratio)
  const w = rect.width,
    h = rect.height,
    cx = w / 2,
    cy = h / 2
  const ev = evaluate(
      parentGraph ? parentGraph.nodes : nodes,
      parentGraph ? parentGraph.edges : edges,
    ),
    valid = ev.result !== undefined
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#050c1c'
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 85; i++) {
    const x = (i * 113.7) % w,
      y = (i * 71.9) % h
    ctx.fillStyle = `rgba(210,229,255,${0.18 + (i % 5) * 0.1})`
    ctx.fillRect(x, y, 1.3, 1.3)
  }
  if (!valid) {
    ctx.fillStyle = '#91a4c8'
    ctx.textAlign = 'center'
    ctx.font = '15px system-ui'
    ctx.fillText('Complete the graph to create your world', cx, cy)
    return
  }
  const v = ev.result!
  const circle = (x: number, y: number, r: number, color: string) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  if (day === 0) {
    const hue = Math.max(0, Math.min(280, (750 - (nodes[0]?.value || 550)) * 0.78))
    const g = ctx.createRadialGradient(cx, cy, 3, cx, cy, Math.min(w, h) * 0.35)
    g.addColorStop(0, `hsla(${hue},100%,80%,1)`)
    g.addColorStop(0.3, `hsla(${hue},95%,52%,.8)`)
    g.addColorStop(1, 'transparent')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
  if (day === 1) {
    circle(cx, cy, Math.min(w, h) * 0.27, v === 0 ? '#b9e8ff' : v === 1 ? '#388de0' : '#a3a5d1')
  }
  if (day === 2) {
    circle(cx, cy, Math.min(w, h) * 0.25, '#3c80ca')
    circle(cx - 25, cy + 12, Math.min(w, h) * 0.07, '#5ac897')
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.fillText(`${v.toFixed(2)} m/s²`, cx, cy + 5)
  }
  if (day === 3) {
    const sun = orbital.bodies[0],
      earth = orbital.bodies.find(b => b.name === 'Earth')!
    const maxAU = orbitScale === 'inner' ? 2 : 33
    const scale = Math.min(w * 0.43, h * 0.4) / maxAU
    const pos = (b: Body) => ({ x: cx + (b.x - sun.x) * scale, y: cy + (b.y - sun.y) * scale })
    for (const p of orbital.config) {
      const r = p.radiusAU * scale
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, 2 * Math.PI)
      ctx.strokeStyle = '#39506b66'
      ctx.stroke()
    }
    for (const b of orbital.bodies) {
      if (b.name === 'Moon') continue
      const trail = orbital.trails[b.name] || []
      ctx.beginPath()
      trail.forEach((pt, i) => {
        const x = cx + (pt.x - sun.x) * scale,
          y = cy + (pt.y - sun.y) * scale
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
      })
      ctx.strokeStyle = b.color + '99'
      ctx.stroke()
      const q = pos(b)
      circle(
        q.x,
        q.y,
        b.name === 'Sun'
          ? 10
          : orbitScale === 'inner'
            ? Math.max(3, b.radius)
            : Math.max(2, b.radius * 0.7),
        b.color,
      )
      if (b.name === orbitFocus) {
        ctx.strokeStyle = '#fff'
        ctx.beginPath()
        ctx.arc(q.x, q.y, 12, 0, 2 * Math.PI)
        ctx.stroke()
        ctx.fillStyle = '#e5f3ff'
        ctx.textAlign = 'left'
        ctx.font = '11px system-ui'
        ctx.fillText(b.name, q.x + 14, q.y - 9)
      }
    }
    if (orbitScale === 'inner') {
      const moon = orbital.bodies.find(b => b.name === 'Moon')
      if (moon) {
        const ep = pos(earth),
          dx = (moon.x - earth.x) / 0.00257,
          dy = (moon.y - earth.y) / 0.00257
        circle(ep.x + dx * 14, ep.y + dy * 14, 3, '#d8dce5')
      }
    }
    ctx.fillStyle = '#c7d8ef'
    ctx.textAlign = 'left'
    ctx.font = '11px system-ui'
    ctx.fillText(
      `${orbital.bodies.length} bodies · ${orbital.years.toFixed(2)} years · ΔE ${(orbital.maxEnergyDrift * 100).toFixed(4)}%`,
      12,
      h - 10,
    )
  }
  if (day === 4) {
    const r = Math.min(w * 0.27, h * 0.37)
    circle(cx, cy, 22, '#ffc35a')
    ctx.strokeStyle = '#4c6589'
    ctx.beginPath()
    ctx.ellipse(cx, cy, r, r * 0.46, 0, 0, Math.PI * 2)
    ctx.stroke()
    const a = t * 0.012
    circle(cx + r * Math.cos(a), cy + r * 0.46 * Math.sin(a), 9, '#5daaf7')
  }
  if (day === 5) {
    const r = Math.min(w, h) * 0.25
    circle(cx, cy, r, '#247a70')
    for (let i = 0; i < Math.min(70, Math.max(0, v / 15)); i++) {
      const a = i * 2.399 + t * 0.002
      circle(
        cx + Math.cos(a) * r * 0.83 * Math.sqrt(i / 70),
        cy + Math.sin(a) * r * 0.83 * Math.sqrt(i / 70),
        2.4,
        '#c5f08b',
      )
    }
  }
}
function orbitsView() {
  return `<div class="orbit-lab"><div class="orbit-toolbar"><h2>Solar system laboratory</h2><button id="orbit-reset">Restore solar system</button><button id="orbit-restart">↺ Restart experiment</button></div><p>All eight planets interact through Newtonian gravity. Edit one orbit at a time and watch the simulation. The Moon is included with Earth.</p><div class="orbit-toolbar"><label>View <select id="orbit-scale"><option value="outer" ${orbitScale === 'outer' ? 'selected' : ''}>All planets</option><option value="inner" ${orbitScale === 'inner' ? 'selected' : ''}>Inner planets</option></select></label><label>Simulation speed <select id="orbit-speed">${[1, 2, 4, 8].map(n => `<option value="${n}" ${orbital.speed === n ? 'selected' : ''}>${n}×</option>`).join('')}</select></label><label><input type="checkbox" id="orbit-moon" ${orbital.moon ? 'checked' : ''}/> Include Moon</label></div><div class="orbit-toolbar"><label>Star mass (solar masses) <input id="orbit-star" type="number" min="0.05" max="5" step="0.05" value="${orbital.starMass}"/></label><label>Planet <select id="orbit-focus">${orbital.config.map(p => `<option value="${p.name}" ${orbitFocus === p.name ? 'selected' : ''}>${p.name}</option>`).join('')}</select></label></div><div class="orbit-params">${orbital.config
    .filter(p => p.name === orbitFocus)
    .map(p =>
      [
        ['mass', 'Mass (solar masses)', p.mass],
        ['radiusAU', 'Distance (AU)', p.radiusAU],
        ['phaseDeg', 'Starting angle (°)', p.phaseDeg],
        ['speedFactor', 'Velocity multiplier', p.speedFactor],
      ]
        .map(
          ([key, label, value]) =>
            `<label class="parameter"><span>${label}</span><input type="number" data-orbit-param="${key}" value="${value}" step="any" inputmode="decimal" /></label>`,
        )
        .join(''),
    )
    .join('')}</div><h3>Stability challenges</h3><div id="challenge-list">${challenges
    .map(c => {
      const status = orbital.status(c)
      return `<article class="challenge"><strong>${c.title}</strong><p>${c.description}</p><span class="challenge-status ${status}">${status === 'passed' ? '✓ Passed' : status === 'failed' ? '✕ Failed — restart or adjust parameters' : `◷ Testing · ${Math.min(100, (orbital.years / c.duration) * 100).toFixed(0)}%`}${orbital.best[c.id] ? ' · 🏆 Earned' : ''}</span></article>`
    })
    .join(
      '',
    )}</div><p class="orbit-note">Challenge checks use maximum radial departure from the starting orbit and numerical energy drift. These are simplified classroom tests, not proof of billion-year stability. Planet positions are approximate and coplanar; no relativistic effects.</p></div>`
}
function orbitsUI() {
  const $ = <T extends HTMLElement>(id: string) => document.querySelector<T>(id)!
  $('#orbit-reset').addEventListener('click', () => {
    orbital.restore()
    orbitFocus = 'Earth'
    render()
  })
  $('#orbit-restart').addEventListener('click', () => {
    orbital.reset()
    render()
  })
  $('#orbit-scale').addEventListener('change', e => {
    orbitScale = (e.target as HTMLSelectElement).value as typeof orbitScale
    render()
  })
  $('#orbit-speed').addEventListener('change', e => {
    orbital.speed = Number((e.target as HTMLSelectElement).value)
    render()
  })
  $('#orbit-moon').addEventListener('change', e => {
    orbital.moon = (e.target as HTMLInputElement).checked
    orbital.reset()
    render()
  })
  $('#orbit-focus').addEventListener('change', e => {
    orbitFocus = (e.target as HTMLSelectElement).value
    render()
  })
  $('#orbit-star').addEventListener('change', e => {
    orbital.starMass = Math.max(
      0.05,
      Math.min(5, Number((e.target as HTMLInputElement).value) || 1),
    )
    orbital.reset()
    render()
  })
  document.querySelectorAll<HTMLInputElement>('[data-orbit-param]').forEach(
    el =>
      (el.onchange = () => {
        orbital.update(
          orbitFocus,
          el.dataset.orbitParam as 'mass' | 'radiusAU' | 'phaseDeg' | 'speedFactor',
          Number(el.value),
        )
        render()
      }),
  )
}
app.innerHTML =
  '<div class="boot-screen" role="status"><div class="boot-spinner"></div><p>Preparing Creation Studio…</p></div>'
registerPwa()
restoreWorld().finally(() => {
  observeUser(u => {
    user = u
    if (!hasStarted) landing()
    else render()
  })
  finishRedirect().catch(e => console.warn('Sign-in redirect', e))
  landing()
})
let last = 0
function tick(now: number) {
  if (now - last > 40) {
    if (playing) {
      t += 1
      if (
        day === 3 &&
        evaluate(parentGraph ? parentGraph.nodes : nodes, parentGraph ? parentGraph.edges : edges)
          .result !== undefined
      ) {
        orbital.step()
        const list = document.querySelector<HTMLElement>('#challenge-list')
        if (list) {
          list.innerHTML = challenges
            .map(c => {
              const status = orbital.status(c)
              return `<article class="challenge"><strong>${c.title}</strong><p>${c.description}</p><span class="challenge-status ${status}">${status === 'passed' ? '✓ Passed' : status === 'failed' ? '✕ Failed — restart or adjust parameters' : `◷ Testing · ${Math.min(100, (orbital.years / c.duration) * 100).toFixed(0)}%`}${orbital.best[c.id] ? ' · 🏆 Earned' : ''}</span></article>`
            })
            .join('')
        }
      }
    }
    drawUniverse()
    last = now
  }
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
// Load external challenge and language data without blocking offline startup.
Promise.all([loadManifest(), loadEnglish()])
  .then(([manifest, english]) => {
    challengeManifest = manifest
    challengeEnglish = english
    if (hasStarted) render()
  })
  .catch(e => console.warn('Challenge data unavailable; using local fallback', e))

loadNodeLibrary()
  .then(library => {
    nodeLibrary = library
    if (hasStarted && inspectorOpen && inspectorHelp) render()
  })
  .catch(error =>
    console.warn('Node learning library unavailable; using built-in explanations', error),
  )
