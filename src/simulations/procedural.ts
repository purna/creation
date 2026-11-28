/**
 * Procedural generation toolkit for the per-day world animations.
 * Methods (from the procedural-generation methods lab): seeded PRNGs,
 * tileable value noise + fBm, cellular automata, Voronoi partitioning,
 * L-systems and boid/random-walk swarms. All pure and deterministic per seed.
 */

/** Deterministic PRNG (mulberry32). Same seed → same universe. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash2(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 2246822519)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t)
}

/** 2D value noise in [0,1]. Wrap X on `period` lattice cells so equirect maps tile horizontally. */
export function valueNoise(x: number, y: number, seed: number, period = 0): number {
  const x0 = Math.floor(x),
    y0 = Math.floor(y)
  const fx = smooth(x - x0),
    fy = smooth(y - y0)
  const wrap = (i: number) => (period > 0 ? ((i % period) + period) % period : i)
  const v00 = hash2(wrap(x0), y0, seed),
    v10 = hash2(wrap(x0 + 1), y0, seed)
  const v01 = hash2(wrap(x0), y0 + 1, seed),
    v11 = hash2(wrap(x0 + 1), y0 + 1, seed)
  return v00 + (v10 - v00) * fx + (v01 - v00) * fy + (v11 - v01 - (v10 - v00)) * fx * fy
}

/**
 * Fractal Brownian motion in [0,1]. Sampled on the unit circle in x so the
 * texture wraps seamlessly around a sphere; y is latitude (-1..1).
 */
export function fbm(u: number, v: number, seed: number, octaves = 5): number {
  let sum = 0,
    amplitude = 0.5,
    total = 0
  for (let o = 0; o < octaves; o++) {
    const scale = 2 ** o
    const angle = u * Math.PI * 2
    const cx = Math.cos(angle) * scale,
      cy = Math.sin(angle) * scale
    sum += amplitude * valueNoise(cx + 31.4, v * scale + 17.7, seed + o * 101, 0)
    total += amplitude
    amplitude *= 0.5
  }
  return sum / total
}

export type CloudGrid = { w: number; h: number; state: Uint8Array }

/** Seed an initial humidity field: fbm blobs weighted toward the humid mid-latitudes. */
export function seedClouds(w: number, h: number, seed: number): CloudGrid {
  const state = new Uint8Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const latitude = Math.abs(y / h - 0.5) * 2
      // ITZ band + mid-latitude storm tracks; dry subtropics and poles.
      const band = 0.4 + 0.55 * Math.exp(-((latitude - 0.15) ** 2) / 0.08)
      const n = fbm(x / w, y / h, seed, 5) * band
      if (n > 0.45) state[y * w + x] = 1
    }
  return { w, h, state }
}

/**
 * One generation of a cloud cellular automaton with zonal advection: the
 * field first drifts one cell eastward (trade winds), then cells persist on
 * neighbour support with rare condensation at system edges. Pure.
 */
export function stepClouds(grid: CloudGrid, rnd: () => number): CloudGrid {
  const { w, h, state } = grid
  const drifted = new Uint8Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) drifted[y * w + x] = state[y * w + ((x + 1) % w)]
  const next = new Uint8Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let neighbours = 0
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue
          const nx = (x + dx + w) % w
          const ny = Math.min(h - 1, Math.max(0, y + dy))
          neighbours += drifted[ny * w + nx]
        }
      const alive = drifted[y * w + x]
      next[y * w + x] = alive
        ? neighbours >= 2 && neighbours <= 8
          ? 1
          : 0
        : neighbours >= 6 && rnd() < 0.18
          ? 1
          : 0
    }
  return { w, h, state: next }
}

/** Nearest-site (squared distance, x wrapped) region map for Voronoi plates/biomes. */
export function voronoiRegions(
  w: number,
  h: number,
  sites: { x: number; y: number }[],
): Uint16Array {
  const map = new Uint16Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let best = 0,
        bestD = Infinity
      for (let s = 0; s < sites.length; s++) {
        const dx = Math.min(Math.abs(x - sites[s].x), w - Math.abs(x - sites[s].x))
        const dy = y - sites[s].y
        const d = dx * dx + dy * dy
        if (d < bestD) {
          bestD = d
          best = s
        }
      }
      map[y * w + x] = best
    }
  return map
}

/** Jittered-grid sites for even-but-organic Voronoi partitioning. */
export function voronoiSites(
  cols: number,
  rows: number,
  h: number,
  rnd: () => number,
): { x: number; y: number }[] {
  const sites: { x: number; y: number }[] = []
  const cw = 1 / cols
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++) {
      sites.push({
        x: (c + 0.15 + rnd() * 0.7) * cw,
        y: ((r + 0.15 + rnd() * 0.7) / rows) * h,
      })
    }
  return sites
}

export type LSystemRule = { match: string; produce: string }

/** Expand an L-system axiom `iterations` times. */
export function lSystem(axiom: string, rules: LSystemRule[], iterations: number): string {
  let current = axiom
  for (let i = 0; i < iterations; i++) {
    let next = ''
    for (const ch of current) {
      const rule = rules.find(r => r.match === ch)
      next += rule ? rule.produce : ch
    }
    current = next
  }
  return current
}

/** Draw an L-system string as a turtle on a 2D canvas context. */
export function drawLSystem(
  ctx: CanvasRenderingContext2D,
  commands: string,
  opts: {
    x: number
    y: number
    angle: number
    step: number
    turn: number
    color: string
    width: number
  },
): void {
  ctx.save()
  ctx.strokeStyle = opts.color
  ctx.lineWidth = opts.width
  ctx.lineCap = 'round'
  let x = opts.x,
    y = opts.y,
    a = opts.angle
  const stack: { x: number; y: number; a: number }[] = []
  ctx.beginPath()
  ctx.moveTo(x, y)
  for (const ch of commands) {
    if (ch === 'F' || ch === 'G') {
      x += Math.cos(a) * opts.step
      y += Math.sin(a) * opts.step
      ctx.lineTo(x, y)
    } else if (ch === '+') a += opts.turn
    else if (ch === '-') a -= opts.turn
    else if (ch === '[') stack.push({ x, y, a })
    else if (ch === ']' && stack.length) {
      const p = stack.pop()!
      ctx.moveTo(p.x, p.y)
      x = p.x
      y = p.y
      a = p.a
      ctx.moveTo(x, y)
    }
  }
  ctx.stroke()
  ctx.restore()
}

export type Boid = { x: number; y: number; vx: number; vy: number }

/**
 * One boid step with cohesion/alignment/separation plus a gentle random walk,
 * wrapping in [0,w)×[0,h). Deterministic given the same inputs and rnd.
 */
export function stepBoids(
  boids: Boid[],
  w: number,
  h: number,
  opts: {
    radius: number
    separation: number
    cohesion: number
    alignment: number
    speed: number
    rnd: () => number
  },
): void {
  const { radius, separation, cohesion, alignment, speed, rnd } = opts
  const out = boids.map(b => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy }))
  for (let i = 0; i < boids.length; i++) {
    const b = boids[i]
    let cx = 0,
      cy = 0,
      ax = 0,
      ay = 0,
      sx = 0,
      sy = 0,
      count = 0,
      close = 0
    for (let j = 0; j < boids.length; j++) {
      if (i === j) continue
      const o = boids[j]
      let dx = o.x - b.x
      if (dx > w / 2) dx -= w
      if (dx < -w / 2) dx += w
      const dy = o.y - b.y
      const d2 = dx * dx + dy * dy
      if (d2 < radius * radius) {
        cx += o.x
        cy += o.y
        ax += o.vx
        ay += o.vy
        count++
        if (d2 < separation * separation) {
          sx -= dx
          sy -= dy
          close++
        }
      }
    }
    if (count) {
      b.vx += ((cx / count - b.x) / 100) * cohesion + ((ax / count - b.vx) / 50) * alignment
      b.vy += ((cy / count - b.y) / 100) * cohesion + ((ay / count - b.vy) / 50) * alignment
    }
    if (close) {
      b.vx += (sx / close / 40) * 2
      b.vy += (sy / close / 40) * 2
    }
    // Random walk keeps schools lively without collapsing to a point.
    b.vx += (rnd() - 0.5) * 0.05
    b.vy += (rnd() - 0.5) * 0.05
    const mag = Math.hypot(b.vx, b.vy) || 1
    b.vx = (b.vx / mag) * speed
    b.vy = (b.vy / mag) * speed
    out[i].vx = b.vx
    out[i].vy = b.vy
  }
  for (let i = 0; i < boids.length; i++) {
    boids[i].vx = out[i].vx
    boids[i].vy = out[i].vy
    boids[i].x = (boids[i].x + boids[i].vx + w) % w
    boids[i].y = Math.min(h - 0.001, Math.max(0, boids[i].y + boids[i].vy))
  }
}

/** Kepler period ratio for a circular orbit (years, AU): T ∝ a^1.5. */
export function keplerPeriod(radiusAU: number, starMass = 1): number {
  return Math.sqrt((radiusAU * radiusAU * radiusAU) / Math.max(0.05, starMass))
}
