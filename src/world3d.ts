import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { worldEffectState } from './simulations/worldEffects'
import {
  drawLSystem,
  fbm,
  keplerPeriod,
  lSystem,
  mulberry32,
  seedClouds,
  stepBoids,
  stepClouds,
  voronoiRegions,
  voronoiSites,
  type Boid,
  type CloudGrid,
} from './simulations/procedural'
import { PLANETS } from './orbits'

type OrbitingPlanet = {
  mesh: THREE.Mesh
  ring: THREE.Line
  radiusAU: number
  period: number
  phase: number
  size: number
  color: string
}

export class World3D {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1000)
  private controls: OrbitControls
  private body: THREE.Mesh
  private glow: THREE.PointLight
  private resizeObserver: ResizeObserver
  private day = -1
  private surfaceCanvas = document.createElement('canvas')
  private surfaceTexture: THREE.CanvasTexture
  private corona: THREE.Sprite
  private flares: THREE.Group = new THREE.Group()
  private clouds = new THREE.Group()
  private cloudShell: THREE.Mesh
  private cloudTexture: THREE.CanvasTexture
  private landCanvas = document.createElement('canvas')
  private landTexture: THREE.CanvasTexture
  private landProgress = 0
  private frame = 0
  private effectsEnabled = true
  private surfaceMaterial: THREE.MeshStandardMaterial
  // Procedural additions: fbm ocean shimmer, cellular-automata weather,
  // Voronoi plates/biomes, L-system vegetation, boid swarms, mini solar system.
  private oceanCanvas = document.createElement('canvas')
  private oceanTexture: THREE.CanvasTexture
  private terrainSeed = 7
  private weather: CloudGrid | null = null
  private weatherRnd = mulberry32(2025)
  private biomeCanvas = document.createElement('canvas')
  private biomeTexture: THREE.CanvasTexture
  private biomeSeed = 23
  private treeCommands: string[] = []
  private treesDrawn = false
  private terrain: Float32Array | null = null
  private rivers: Set<number> | null = null
  private forestCache: Uint8Array | null = null
  private solarGroup = new THREE.Group()
  private solarPlanets: OrbitingPlanet[] = []
  private moonPivot = new THREE.Group()
  private fish: { points: THREE.Points; boids: Boid[]; rnd: () => number } | null = null
  private birds: { points: THREE.Points; boids: Boid[]; rnd: () => number } | null = null
  private swarm: { points: THREE.Points; rnd: () => number; phase: number } | null = null
  private day2Complete = false

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5))
    this.scene.background = new THREE.Color('#060e20')
    this.camera.position.set(0, 3, 11)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.enablePan = true
    this.controls.minDistance = 2
    this.controls.maxDistance = 100
    this.scene.add(new THREE.AmbientLight('#b5cfff', 0.55))
    this.scene.add(new THREE.HemisphereLight('#cfe4ff', '#0a1024', 0.75))
    const sunLight = new THREE.DirectionalLight('#fff4de', 1.6)
    sunLight.position.set(4, 6, 8)
    this.scene.add(sunLight)
    this.glow = new THREE.PointLight('#ffd38c', 35, 100)
    this.glow.position.set(5, 5, 8)
    this.scene.add(this.glow)
    this.surfaceCanvas.width = 256
    this.surfaceCanvas.height = 128
    this.surfaceTexture = new THREE.CanvasTexture(this.surfaceCanvas)
    this.surfaceTexture.colorSpace = THREE.SRGBColorSpace
    this.surfaceTexture.wrapS = THREE.RepeatWrapping
    this.surfaceMaterial = new THREE.MeshStandardMaterial({
      color: '#ffcc74',
      map: this.surfaceTexture,
      roughness: 0.95,
      emissive: '#ff6b16',
      emissiveMap: this.surfaceTexture,
      emissiveIntensity: 1.2,
    })
    this.body = new THREE.Mesh(new THREE.SphereGeometry(2, 64, 40), this.surfaceMaterial)
    this.drawSurface(0, false)
    const glowCanvas = document.createElement('canvas')
    glowCanvas.width = 128
    glowCanvas.height = 128
    const glowCtx = glowCanvas.getContext('2d')!
    const grad = glowCtx.createRadialGradient(64, 64, 10, 64, 64, 64)
    grad.addColorStop(0, 'rgba(255,180,65,.36)')
    grad.addColorStop(0.52, 'rgba(255,105,25,.19)')
    grad.addColorStop(1, 'rgba(255,90,15,0)')
    glowCtx.fillStyle = grad
    glowCtx.fillRect(0, 0, 128, 128)
    this.corona = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(glowCanvas),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    this.corona.scale.set(7, 7, 1)
    this.scene.add(this.corona)
    this.scene.add(this.flares)
    for (let i = 0; i < 4; i++) {
      const curve = new THREE.EllipseCurve(
        0,
        0,
        0.32 + i * 0.07,
        0.6 + i * 0.08,
        0,
        Math.PI,
        false,
        0,
      )
      const pts = curve.getPoints(36).map(p => new THREE.Vector3(p.x, p.y, 0))
      const flare = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({
          color: '#ffb44e',
          transparent: true,
          opacity: 0.5,
          blending: THREE.AdditiveBlending,
        }),
      )
      flare.position.set(Math.cos(i * 1.57) * 1.9, Math.sin(i * 1.57) * 1.9, 0)
      flare.rotation.z = i * 1.57
      this.flares.add(flare)
    }
    this.scene.add(this.body)
    // Cloud shell: texture is repainted from a cellular automaton each step,
    // giving drifting weather systems instead of fixed wisps.
    const cloudCanvas = document.createElement('canvas')
    cloudCanvas.width = 256
    cloudCanvas.height = 128
    this.cloudTexture = new THREE.CanvasTexture(cloudCanvas)
    this.cloudTexture.colorSpace = THREE.SRGBColorSpace
    this.cloudTexture.wrapS = THREE.RepeatWrapping
    this.cloudShell = new THREE.Mesh(
      new THREE.SphereGeometry(2.045, 48, 32),
      new THREE.MeshBasicMaterial({
        map: this.cloudTexture,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.FrontSide,
      }),
    )
    this.weather = seedClouds(128, 64, 20250215)
    this.paintWeather()
    this.landCanvas.width = 256
    this.landCanvas.height = 128
    this.landTexture = new THREE.CanvasTexture(this.landCanvas)
    this.landTexture.colorSpace = THREE.SRGBColorSpace
    this.landTexture.wrapS = THREE.RepeatWrapping
    this.drawLand(0)
    this.clouds.add(this.cloudShell)
    this.clouds.visible = false
    this.scene.add(this.clouds)
    // fbm ocean shimmer texture, shared by Days 2 and 5.
    this.oceanCanvas.width = 256
    this.oceanCanvas.height = 128
    this.oceanTexture = new THREE.CanvasTexture(this.oceanCanvas)
    this.oceanTexture.colorSpace = THREE.SRGBColorSpace
    this.oceanTexture.wrapS = THREE.RepeatWrapping
    this.paintOcean(0, '#1c66c9')
    // Day 6 biome texture: Voronoi biomes over fbm elevation.
    this.biomeCanvas.width = 256
    this.biomeCanvas.height = 128
    this.biomeTexture = new THREE.CanvasTexture(this.biomeCanvas)
    this.biomeTexture.colorSpace = THREE.SRGBColorSpace
    this.biomeTexture.wrapS = THREE.RepeatWrapping
    this.paintBiomes(this.biomeCanvas, this.biomeSeed)
    // Day 4 mini solar system (procedural from the orbital-lab planet table).
    this.buildSolarSystem()
    // Vegetation commands, grown once from a seed.
    const treeRules = [
      { match: 'F', produce: 'F[+F]F[-F]F' },
      { match: 'X', produce: 'F[+X][-X]FX' },
    ]
    for (let i = 0; i < 3; i++) this.treeCommands.push(lSystem('X', treeRules, 3))

    const stars = new Float32Array(900)
    for (let i = 0; i < 300; i++) {
      const a = i * 2.39996,
        z = 1 - (2 * (i + 0.5)) / 300,
        r = Math.sqrt(1 - z * z)
      stars[3 * i] = r * Math.cos(a) * 300
      stars[3 * i + 1] = z * 300
      stars[3 * i + 2] = r * Math.sin(a) * 300
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(stars, 3))
    this.scene.add(
      new THREE.Points(
        geometry,
        new THREE.PointsMaterial({ color: '#bdcce9', size: 2, sizeAttenuation: false }),
      ),
    )
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(canvas)
    this.resize()
  }

  private buildSolarSystem() {
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 24, 16),
      new THREE.MeshBasicMaterial({ color: '#ffcf6b' }),
    )
    this.solarGroup.add(sun)
    const sunGlow = new THREE.PointLight('#ffe1a1', 26, 60)
    this.solarGroup.add(sunGlow)
    const rnd = mulberry32(77)
    for (const planet of PLANETS) {
      const size = Math.max(
        0.07,
        Math.min(0.2, 0.07 + Math.log10(planet.mass + 1e-7) * 0.014 + rnd() * 0.02),
      )
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(size, 20, 14),
        new THREE.MeshStandardMaterial({ color: planet.color, roughness: 0.8 }),
      )
      // Compressed radial scale so Neptune's orbit still fits the frame.
      const radius = 0.9 + Math.sqrt(planet.radiusAU) * 1.15
      const ringPts = new THREE.EllipseCurve(0, 0, radius, radius, 0, Math.PI * 2).getPoints(96)
      const ring = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(ringPts.map(p => new THREE.Vector3(p.x, 0, p.y))),
        new THREE.LineBasicMaterial({ color: '#5f7fae', transparent: true, opacity: 0.35 }),
      )
      this.solarGroup.add(ring)
      this.solarGroup.add(mesh)
      this.solarPlanets.push({
        mesh,
        ring,
        radiusAU: planet.radiusAU,
        period: keplerPeriod(planet.radiusAU),
        phase: (planet.phaseDeg * Math.PI) / 180,
        size,
        color: planet.color,
      })
      if (planet.name === 'Earth') {
        const moon = new THREE.Mesh(
          new THREE.SphereGeometry(size * 0.35, 14, 10),
          new THREE.MeshStandardMaterial({ color: '#cfd6e4', roughness: 0.9 }),
        )
        this.moonPivot.add(moon)
        mesh.add(this.moonPivot)
      }
    }
    this.solarGroup.visible = false
    this.scene.add(this.solarGroup)
  }

  private makeSwarm(count: number, color: string, size: number) {
    const positions = new Float32Array(count * 3)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        color,
        size,
        transparent: true,
        opacity: 0.9,
        sizeAttenuation: true,
      }),
    )
    points.visible = false
    this.scene.add(points)
    return points
  }

  private paintWeather() {
    if (!this.weather) return
    const canvas = this.cloudTexture.image as HTMLCanvasElement
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | null
    if (!ctx) return
    const { w, h, state } = this.weather
    // Paint the raw CA cells small, then upscale with smoothing for soft clouds.
    const off = document.createElement('canvas')
    off.width = w
    off.height = h
    const offCtx = off.getContext('2d')!
    const img = offCtx.createImageData(w, h)
    for (let i = 0; i < w * h; i++) {
      img.data[i * 4] = 255
      img.data[i * 4 + 1] = 255
      img.data[i * 4 + 2] = 255
      img.data[i * 4 + 3] = state[i] ? 175 : 0
    }
    offCtx.putImageData(img, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height)
    this.cloudTexture.needsUpdate = true
  }

  private paintOcean(time: number, tint: string) {
    const ctx = this.oceanCanvas.getContext('2d')
    if (!ctx) return
    const w = 256,
      h = 128
    const img = ctx.createImageData(w, h)
    const base = new THREE.Color(tint)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = x / w
        const v = y / h
        // Two moving fbm layers: long swell plus short chop.
        const swell = fbm(u + time * 0.00004, v * 1.4 + Math.sin(time * 0.0002) * 0.02, 41, 4)
        const chop = fbm(u * 2 - time * 0.00009, v * 3 + 5, 87, 3)
        const lum = 0.85 + 0.6 * swell + 0.3 * chop - 0.42
        const i = (y * w + x) * 4
        pixels_ocean(img.data, i, base, Math.max(0.45, Math.min(1.35, lum)))
      }
    ctx.putImageData(img, 0, 0)
    this.oceanTexture.needsUpdate = true
  }

  private paintBiomes(canvas: HTMLCanvasElement, seed: number) {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = 256,
      h = 128
    const rnd = mulberry32(seed * 977)
    const sites = voronoiSites(7, 4, h, rnd)
    const regions = voronoiRegions(w, h, sites)
    const img = ctx.createImageData(w, h)
    const palette = ['#1d4f91', '#2d6f4f', '#3f8a4a', '#7aa04b', '#b99a4f', '#8d7b52', '#4d7a3a']
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = x / w
        const v = y / h
        const elevation = fbm(u, v, seed, 5)
        const region = regions[y * w + x]
        const latitude = Math.abs(v - 0.5) * 2
        // Biome by latitude + elevation, lightly shaded by the Voronoi cell.
        let color: string
        if (latitude > 0.86) color = '#e8f0f5'
        else if (elevation < 0.42) color = palette[0]
        else if (elevation < 0.48) color = palette[4]
        else if (latitude < 0.25) color = palette[2]
        else if (latitude < 0.6) color = palette[1]
        else color = palette[5]
        const c = new THREE.Color(color)
        const shade = 0.86 + (0.28 * ((region * 37) % 10)) / 10
        const i = (y * w + x) * 4
        img.data[i] = Math.min(255, c.r * 255 * shade)
        img.data[i + 1] = Math.min(255, c.g * 255 * shade)
        img.data[i + 2] = Math.min(255, c.b * 255 * shade)
        img.data[i + 3] = 255
      }
    ctx.putImageData(img, 0, 0)
  }

  private drawTreeLayer(progress: number) {
    // Vegetation: L-system saplings sprout on suitable land once it is stable.
    if (progress < 0.9 || this.treesDrawn) return
    const ctx = this.landCanvas.getContext('2d')
    if (!ctx) return
    const w = 256,
      h = 128
    const rnd = mulberry32(this.terrainSeed * 31 + 7)
    const img = ctx.getImageData(0, 0, w, h)
    let planted = 0
    for (let tries = 0; tries < 400 && planted < 26; tries++) {
      const x = Math.floor(rnd() * w),
        y = Math.floor(10 + rnd() * (h - 20))
      const p = (y * w + x) * 4
      const green = img.data[p + 1] > 70 && img.data[p] < 80 && img.data[p + 1] > img.data[p + 2]
      if (!green) continue
      const commands = this.treeCommands[planted % this.treeCommands.length]
      drawLSystem(ctx, commands, {
        x,
        y: y + 3,
        angle: -Math.PI / 2 + (rnd() - 0.5) * 0.5,
        step: 1.1 + rnd() * 0.7,
        turn: 0.55,
        color: 'rgba(22,64,26,0.85)',
        width: 0.6,
      })
      planted++
    }
    this.treesDrawn = true
    this.landTexture.needsUpdate = true
  }

  update(
    day: number,
    time: number,
    radius: number,
    temperature: number,
    stable: boolean,
    day2Complete = false,
  ) {
    this.day2Complete = day2Complete
    if (day !== this.day) {
      this.day = day
      this.corona.visible = day === 0 && this.effectsEnabled
      this.flares.visible = day === 0 && this.effectsEnabled
      this.surfaceMaterial.map =
        day === 0
          ? this.surfaceTexture
          : day === 2
            ? this.landTexture
            : day === 5
              ? this.biomeTexture
              : day === 1 || day === 4
                ? this.oceanTexture
                : null
      this.surfaceMaterial.emissiveMap = day === 0 ? this.surfaceTexture : null
      this.surfaceMaterial.needsUpdate = true
      const material = this.body.material as THREE.MeshStandardMaterial
      material.color.set(day === 0 ? '#ffbc6e' : day === 3 ? '#ffcf6b' : '#ffffff')
      material.emissive.set(day === 0 || day === 3 ? '#ff7b21' : '#000000')
      material.emissiveIntensity = day === 0 ? 1.2 : day === 3 ? 0.55 : 0
      material.roughness = day === 1 || day === 4 ? 0.45 : 0.95
      this.glow.intensity = day === 0 ? 50 : day === 3 ? 30 : 20
      this.treesDrawn = day !== 2 ? false : this.treesDrawn
      if (day === 2 && this.landProgress >= 1) this.treesDrawn = false
      this.solarGroup.visible = day === 3
      this.clouds.visible = day === 1 || day === 2 || day === 4
      const cloudMat = this.cloudShell.material as THREE.MeshBasicMaterial
      cloudMat.opacity = day === 4 ? 0.4 : 0.55
    }
    this.body.scale.setScalar(
      day === 0 ? Math.max(0.2, Math.min(3, radius)) * (1 + 0.012 * Math.sin(time * 0.08)) : 1,
    )
    if (day === 0) {
      const mat = this.body.material as THREE.MeshStandardMaterial
      mat.color.setHSL(
        0.04 + Math.max(0, Math.min(0.1, (25 - temperature) * 0.004)),
        0.9,
        stable ? 0.7 : 0.5,
      )
    }
    if (day === 0) {
      this.frame++
      if (this.effectsEnabled && this.frame % 5 === 0) this.drawSurface(time, stable)
      const scale = this.body.scale.x
      this.corona.scale.setScalar(7 * scale)
      this.flares.scale.setScalar(scale)
      this.flares.rotation.z = time * 0.001
      this.flares.children.forEach((f, i) => {
        const material = (f as THREE.Line).material
        if (material instanceof THREE.LineBasicMaterial) {
          material.opacity = 0.22 + 0.35 * (0.5 + 0.5 * Math.sin(time * 0.045 + i * 2))
        }
      })
    }
    // Day 2 (index 1): fbm ocean shimmer + cellular-automata weather once stable.
    if (day === 1) {
      this.frame++
      if (this.frame % 8 === 0) this.paintOcean(time, '#1c66c9')
      const payoff = stable && this.effectsEnabled
      const cloudMat = this.cloudShell.material as THREE.MeshBasicMaterial
      cloudMat.opacity = payoff ? 0.55 : 0.2
      if (this.weather && this.frame % 6 === 0) {
        this.weather = stepClouds(this.weather, this.weatherRnd)
        this.paintWeather()
      }
      this.cloudShell.rotation.y += 0.0016
    }
    // Day 3 (index 2): continents emerge and vegetation spreads; retain clouds.
    if (day === 2) {
      this.frame++
      const target = worldEffectState(day, stable, this.effectsEnabled, day2Complete).land ? 1 : 0
      this.landProgress = Math.max(
        0,
        Math.min(1, this.landProgress + (target > this.landProgress ? 0.007 : -0.007)),
      )
      if (this.frame % 8 === 0) this.drawLand(this.landProgress)
      this.drawTreeLayer(this.landProgress)
      this.cloudShell.rotation.y += 0.0016
    }
    // Day 4 (index 3): the mini solar system is the subject of the day.
    if (day === 3) {
      for (const planet of this.solarPlanets) {
        const angle = planet.phase + (time * 0.001) / planet.period
        const r = 0.9 + Math.sqrt(planet.radiusAU) * 1.15
        planet.mesh.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r)
        planet.mesh.rotation.y += 0.01
      }
      const earth = this.solarPlanets.find(p => p.radiusAU > 0.95 && p.radiusAU < 1.1)
      if (earth) this.moonPivot.rotation.y = ((time * 0.001) / 0.075) * 0.08
    }
    // Day 5 (index 4): shimmering sea, then fish schools and bird flocks.
    if (day === 4) {
      this.frame++
      if (this.frame % 8 === 0) this.paintOcean(time, '#2f86c9')
      const payoff = stable && this.effectsEnabled
      this.updateSwarms(payoff, time)
    }
    // Day 6 (index 5): Voronoi biome world; population swarm when complete.
    if (day === 5) {
      const payoff = stable && this.effectsEnabled
      if (payoff && !this.swarm) this.buildPopulation()
      if (this.swarm) {
        this.swarm.points.visible = payoff
        if (payoff) {
          this.swarm.phase += 0.01
          const positions = this.swarm.points.geometry.getAttribute(
            'position',
          ) as THREE.BufferAttribute
          const arr = positions.array as Float32Array
          for (let i = 0; i < arr.length; i += 3) {
            const a = this.swarm.phase + i * 0.31
            const r = 2.28 + 0.1 * Math.sin(this.swarm.phase * 2 + i)
            arr[i] = Math.cos(a) * r
            arr[i + 1] = 0.55 * Math.sin(a * 1.7 + i * 0.83)
            arr[i + 2] = Math.sin(a) * r
          }
          positions.needsUpdate = true
        }
      }
    }
    const cloudState = worldEffectState(day, stable, this.effectsEnabled, day2Complete)
    this.clouds.visible =
      (day === 1 || day === 2 || day === 4) && this.effectsEnabled ? this.clouds.visible : false
    if (day === 2) this.clouds.visible = cloudState.clouds || this.clouds.visible
    if (this.clouds.visible && day !== 1) {
      this.cloudShell.rotation.y += 0.0009
      this.cloudShell.rotation.z = 0.04 * Math.sin(time * 0.003)
    }
    this.body.rotation.y += 0.002
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }

  private buildPopulation() {
    const points = this.makeSwarm(160, '#e8ffcf', 0.075)
    this.swarm = { points, rnd: mulberry32(9103), phase: 0 }
  }

  private updateSwarms(payoff: boolean, time: number) {
    // Fish school in an equatorial sea band; birds glide above it.
    if (!this.fish) {
      const count = 110
      const rnd = mulberry32(4242)
      const boids: Boid[] = Array.from({ length: count }, (_, i) => ({
        x: (i * 97) % 360,
        y: 60 + rnd() * 20,
        vx: 1.4,
        vy: 0.1,
      }))
      const points = this.makeSwarm(count, '#9fe8ff', 0.06)
      this.fish = { points, boids, rnd: mulberry32(5151) }
    }
    if (!this.birds) {
      const count = 45
      const rnd = mulberry32(6161)
      const boids: Boid[] = Array.from({ length: count }, (_, i) => ({
        x: (i * 211) % 360,
        y: 18 + rnd() * 14,
        vx: -1.2,
        vy: 0.05,
      }))
      const points = this.makeSwarm(count, '#ffffff', 0.055)
      this.birds = { points, boids, rnd: mulberry32(7171) }
    }
    const place = (
      swarm: { points: THREE.Points; boids: Boid[]; rnd: () => number },
      payoff: boolean,
      radius: number,
      latScale: number,
    ) => {
      swarm.points.visible = payoff
      if (!payoff) return
      stepBoids(swarm.boids, 360, 100, {
        radius: 14,
        separation: 5,
        cohesion: 0.8,
        alignment: 1.2,
        speed: 1.6,
        rnd: swarm.rnd,
      })
      const attr = swarm.points.geometry.getAttribute('position') as THREE.BufferAttribute
      const arr = attr.array as Float32Array
      for (let i = 0; i < swarm.boids.length; i++) {
        const b = swarm.boids[i]
        const lon = (b.x / 360) * Math.PI * 2
        const lat = ((b.y - 50) / 50) * latScale
        arr[i * 3] = Math.cos(lon) * radius
        arr[i * 3 + 1] = lat
        arr[i * 3 + 2] = Math.sin(lon) * radius
      }
      attr.needsUpdate = true
    }
    place(this.fish, payoff, 2.32, 0.4)
    place(this.birds, payoff, 2.62, 0.5)
    void time
  }

  /** fbm heightmap, thermally smoothed (a few relaxation passes) once, then cached. */
  private terrainHeights(): Float32Array {
    if (this.terrain) return this.terrain
    const w = 256,
      h = 128
    const heights = new Float32Array(w * h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        heights[y * w + x] =
          fbm(x / w, y / h, this.terrainSeed, 5) - 0.18 * Math.abs(y / h - 0.5) * 2
    // Method 04 — thermal-erosion-style relaxation: peaks shed into neighbours.
    for (let pass = 0; pass < 4; pass++) {
      const out = new Float32Array(heights)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x
          let sum = heights[i]
          let count = 1
          for (const dx of [-1, 1]) {
            const nx = (x + dx + w) % w
            sum += heights[y * w + nx]
            count++
          }
          for (const dy of [-1, 1]) {
            const ny = Math.min(h - 1, Math.max(0, y + dy))
            sum += heights[ny * w + x]
            count++
          }
          const mean = sum / count
          // Only erode material above the local mean, like scree settling.
          if (heights[i] > mean) out[i] = mean + (heights[i] - mean) * 0.72
        }
      heights.set(out)
    }
    this.terrain = heights
    return heights
  }

  /** Random-walk rivers (method 05) carved downhill from ridges to the sea. */
  private carveRivers(): Set<number> {
    if (this.rivers) return this.rivers
    const w = 256,
      h = 128
    const heights = this.terrainHeights()
    const rnd = mulberry32(this.terrainSeed * 13 + 5)
    const rivers = new Set<number>()
    for (let r = 0; r < 7; r++) {
      // Start near the top of the height range, in the humid mid-latitudes.
      let x = Math.floor(rnd() * w)
      let y = Math.floor((0.18 + rnd() * 0.64) * h)
      for (let step = 0; step < 900; step++) {
        rivers.add(y * w + x)
        // Flow to the lowest wet neighbour; stop at the coast.
        let bestD = 0
        let bx = x,
          by = y
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [-1, -1],
          [1, -1],
          [-1, 1],
        ] as const) {
          const nx = (x + dx + w) % w
          const ny = y + dy
          if (ny < 0 || ny >= h) continue
          const d = heights[y * w + x] - heights[ny * w + nx] + (rnd() - 0.5) * 0.008
          if (d > bestD) {
            bestD = d
            bx = nx
            by = ny
          }
        }
        if (bestD <= 0 || heights[by * w + bx] < 0.38) break
        x = bx
        y = by
      }
    }
    this.rivers = rivers
    return rivers
  }

  /** Flood fill (method 09): forest spreads from river valleys and warm coasts. */
  private forestMask(w: number, h: number, emerged: (i: number) => boolean): Uint8Array {
    const heights = this.terrainHeights()
    const rivers = this.carveRivers()
    const mask = new Uint8Array(w * h)
    const queue: number[] = []
    const rnd = mulberry32(this.terrainSeed * 17 + 3)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        const latitude = Math.abs(y / h - 0.5) * 2
        const nearWater = rivers.has(i) || heights[i] < 0.44
        if (nearWater && latitude < 0.82 && emerged(i) && rnd() < 0.5) {
          mask[i] = 1
          queue.push(i)
        }
      }
    while (queue.length) {
      const i = queue.pop()!
      const x = i % w,
        y = (i / w) | 0
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nx = (x + dx + w) % w
        const ny = Math.min(h - 1, Math.max(0, y + dy))
        const j = ny * w + nx
        if (!mask[j] && emerged(j) && Math.abs(y / h - 0.5) * 2 < 0.85) {
          mask[j] = 1
          queue.push(j)
        }
      }
    }
    return mask
  }

  private drawLand(progress: number) {
    const ctx = this.landCanvas.getContext('2d')
    if (!ctx) return
    const w = 256,
      h = 128,
      img = ctx.createImageData(w, h),
      pixels = img.data
    const heights = this.terrainHeights()
    const rivers = progress > 0.85 ? this.carveRivers() : null
    let forest =
      progress > 0.55 ? this.forestMask(w, h, i => heights[i] > 0.42 - progress * 0.14) : null
    if (forest && progress >= 0.995) {
      if (!this.forestCache) this.forestCache = forest
      forest = this.forestCache
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        const elevation = heights[i]
        const emerged = progress > 0 && elevation > 0.42 - progress * 0.14
        const isRiver = rivers?.has(i)
        const green = emerged && forest && forest[i] === 1
        const coast = emerged ? Math.min(1, Math.max(0, (elevation - 0.4) * 3)) : 0
        const shade = 0.82 + Math.min(0.5, Math.max(0, (elevation - 0.4) * 1.1))
        const p = i * 4
        if (isRiver) {
          pixels[p] = 60
          pixels[p + 1] = 140
          pixels[p + 2] = 210
        } else {
          pixels[p] = emerged ? Math.round((green ? 40 : 122 + coast * 66) * shade) : 28
          pixels[p + 1] = emerged
            ? Math.round((green ? 92 + progress * 40 : 94 + coast * 38) * shade)
            : 84
          pixels[p + 2] = emerged ? Math.round((green ? 50 : 64) * shade) : 150
        }
        pixels[p + 3] = 255
      }
    ctx.putImageData(img, 0, 0)
    this.landTexture.needsUpdate = true
  }

  private drawSurface(time: number, stable: boolean) {
    const ctx = this.surfaceCanvas.getContext('2d')
    if (!ctx) return
    const w = 256,
      h = 128,
      img = ctx.createImageData(w, h),
      d = img.data
    const tick = time * 0.018
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const a = (x / w) * Math.PI * 2,
          b = (y / h) * Math.PI
        const swirl =
          Math.sin(a * 13 + Math.sin(b * 8 + tick) * 2 + tick) * Math.cos(b * 17 - tick * 0.7)
        const grains = Math.sin(a * 47 + b * 39 + tick * 1.7) * Math.cos(a * 35 - b * 29 - tick)
        let spot = 0
        for (let k = 0; k < 5; k++) {
          const sx = (0.14 + k * 0.173 + tick * 0.0003) % 1,
            sy = 0.3 + 0.28 * Math.sin(k * 2.6)
          const dx = Math.min(Math.abs(x / w - sx), 1 - Math.abs(x / w - sx)),
            dy = y / h - sy
          const rr = (dx * dx + dy * dy) / (0.00035 + (k % 3) * 0.00013)
          spot += Math.exp(-rr * 1.7)
        }
        const heat = Math.max(0, Math.min(1, 0.58 + 0.2 * swirl + 0.14 * grains - 0.67 * spot))
        const p = (y * w + x) * 4
        d[p] = Math.round(165 + 90 * heat)
        d[p + 1] = Math.round(40 + 142 * heat)
        d[p + 2] = Math.round(10 + 72 * heat)
        d[p + 3] = 255
      }
    ctx.putImageData(img, 0, 0)
    this.surfaceTexture.needsUpdate = true
    this.glow.intensity = stable ? 42 : 24
  }

  setEffects(enabled: boolean) {
    this.effectsEnabled = enabled
    this.corona.visible = this.day === 0 && enabled
    this.flares.visible = this.day === 0 && enabled
    this.clouds.visible = (this.day === 1 || this.day === 2) && enabled && this.clouds.visible
    if (this.day === 0 && !enabled) this.drawSurface(0, true)
  }

  reset() {
    this.controls.target.set(0, 0, 0)
    this.camera.position.set(0, 3, 11)
    this.controls.update()
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth),
      h = Math.max(1, this.canvas.clientHeight)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
  }

  dispose() {
    this.cloudShell.geometry.dispose()
    ;(this.cloudShell.material as THREE.Material).dispose()
    this.cloudTexture.dispose()
    this.landTexture.dispose()
    this.oceanTexture.dispose()
    this.biomeTexture.dispose()
    this.solarGroup.traverse(o => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Line) {
        o.geometry.dispose()
        const m = o.material as THREE.Material | THREE.Material[]
        Array.isArray(m) ? m.forEach(x => x.dispose()) : m.dispose()
      }
    })
    if (this.fish) this.fish.points.geometry.dispose()
    if (this.birds) this.birds.points.geometry.dispose()
    if (this.swarm) this.swarm.points.geometry.dispose()
    this.resizeObserver.disconnect()
    this.controls.dispose()
    this.body.geometry.dispose()
    ;(this.body.material as THREE.Material).dispose()
    this.surfaceTexture.dispose()
    ;(this.corona.material as THREE.SpriteMaterial).map?.dispose()
    ;(this.corona.material as THREE.Material).dispose()
    this.flares.children.forEach(f => {
      ;(f as THREE.Line).geometry.dispose()
      ;((f as THREE.Line).material as THREE.Material).dispose()
    })
    this.scene.traverse(o => {
      if (o instanceof THREE.Points) {
        o.geometry.dispose()
        ;(o.material as THREE.Material).dispose()
      }
    })
    this.renderer.dispose()
  }
}

function pixels_ocean(data: Uint8ClampedArray, i: number, base: THREE.Color, lum: number) {
  data[i] = Math.min(255, base.r * 255 * lum)
  data[i + 1] = Math.min(255, base.g * 255 * lum)
  data[i + 2] = Math.min(255, base.b * 255 * lum)
  data[i + 3] = 255
}
