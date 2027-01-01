/* eslint-disable style/max-statements-per-line, no-use-before-define -- moteur de jeu compact, repris du prototype */
// Infiltration du Village F : la cour en 3D, vue de côté. Tout l'affichage autour (détection,
// messages, boutons) appartient au composant Vue, prévenu par les rappels de `opts`.
import * as THREE from 'three'
import { fenced, generate, guardAt, lightAt, lit, ray, reroute, restore, seenBy, STEP, tower } from './level'

export function mountRaid(root, opts) {
  const $ = name => root.querySelector(`[data-r="${name}"]`)
  const canvas = $('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#17173f')
  scene.fog = new THREE.Fog('#17173f', 18, 40)
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80)
  scene.add(new THREE.HemisphereLight('#b9b6ff', '#3a3270', 2.5))
  const moon = new THREE.DirectionalLight('#dfe4ff', 2)
  moon.position.set(-5, 9, 4)
  moon.castShadow = true
  moon.shadow.mapSize.set(2048, 2048)
  Object.assign(moon.shadow.camera, {
    left: -26,
    right: 26,
    top: 45,
    bottom: -45,
    far: 100,
  })
  scene.add(moon)

  const X = x => x - (lv.W - 1) / 2
  const mat = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra })
  // bulles « ? » et « ! » au-dessus des vigiles
  function mark(t, bg) {
    const c = document.createElement('canvas'); c.width = c.height = 64
    const x = c.getContext('2d'); x.fillStyle = bg; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.fillStyle = '#111'; x.font = '900 42px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 32, 35)
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex
  }
  const HUH = mark('?', '#ffd166'); const BANG = mark('!', '#ff4d6d')
  const flat = (color, opacity, extra) => new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    ...extra,
  })
  function box(w, h, d, color, x, y, z, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m }
  const edges = (mesh, color) => mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color })))

  function makeCrate() {
    const g = new THREE.Group()
    for (const x of [-0.42, 0.42]) box(0.07, 0.09, 0.4, '#ffd166', x, 0.6, 0, g)
    box(0.4, 0.09, 0.07, '#ffd166', 0, 0.6, 0.42, g)
    edges(box(0.8, 0.78, 0.8, '#d98c45', 0, 0.39, 0, g), '#3a1f0c')
    for (const a of [0.76, -0.76]) { const s = box(0.08, 1.02, 0.02, '#8a5526', 0, 0.39, 0.41, g); s.rotation.z = a }
    return g
  }
  const capsule = (r, h, color, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, h, 4, 10), mat(color)); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m }
  const ball = (r, color, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat(color)); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m }
  const cyl = (r1, r2, h, color, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 14), mat(color)); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m }
  // membre articulé : le pivot est à l'épaule ou à la hanche, pour marcher vraiment
  function limb(parent, x, y, z, r, len, color, end, endColor) {
    const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p)
    capsule(r, len, color, 0, -len / 2, 0, p)
    ball(end, endColor, 0.02, -len - r, 0, p)
    return p
  }
  const LOOKS = {
    rond: { coat: '#4a4fa8', cap: '#1d1f4a', band: '#ffcf5c' },
    sentinelle: { coat: '#8a3a3a', cap: '#3a1414', band: '#f4f4f5' },
    guetteur: { coat: '#2f6b55', cap: '#123528', band: '#a7f3d0' },
    navette: { coat: '#8a5a1f', cap: '#3b2506', band: '#fde68a' },
  }
  function makeBall() {
    const g = new THREE.Group(); const core = new THREE.Group()
    core.position.y = 0.4; g.add(core)
    ball(0.38, '#e0563f', 0, 0, 0, core)
    for (const [rx, ry] of [
      [0, 0],
      [Math.PI / 2, 0],
      [0, Math.PI / 2],
    ]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.384, 0.032, 8, 32), mat('#ffe8c2')); r.rotation.set(rx, ry, 0); core.add(r) }
    g.userData.core = core
    return g
  }
  function makeGuard(kind) {
    const g = new THREE.Group(); const L = LOOKS[kind]; const skin = '#f0b890'
    const legs = [-0.11, 0.11].map(z => limb(g, 0, 0.42, z, 0.07, 0.24, '#15162e', 0.09, '#08080f'))
    capsule(0.2, 0.22, L.coat, 0, 0.66, 0, g).scale.set(0.9, 1, 1.15)
    cyl(0.2, 0.21, 0.07, L.band, 0, 0.52, 0, g).scale.set(0.93, 1, 1.18)
    ball(0.03, L.band, 0.19, 0.76, 0.07, g)
    const arms = [-0.27, 0.27].map(z => limb(g, 0, 0.82, z, 0.055, 0.22, L.coat, 0.065, skin))
    ball(0.17, skin, 0.01, 1.04, 0, g)
    for (const z of [-0.065, 0.065]) { ball(0.033, '#fff', 0.15, 1.07, z, g); ball(0.017, '#0d0d26', 0.178, 1.07, z, g); box(0.03, 0.02, 0.08, '#2a1a10', 0.17, 1.12, z, g) }
    ball(0.045, '#e79a78', 0.18, 1.02, 0, g)
    box(0.02, 0.03, 0.12, '#7a2f2f', 0.163, 0.96, 0, g)
    cyl(0.15, 0.175, 0.1, L.cap, 0, 1.19, 0, g)
    box(0.14, 0.025, 0.22, L.cap, 0.18, 1.15, 0, g)
    ball(0.035, L.band, 0.165, 1.2, 0, g)
    if (kind === 'guetteur') { for (const z of [-0.06, 0.06]) { const b = cyl(0.05, 0.05, 0.16, '#111', 0.25, 1.07, z, g); b.rotation.z = Math.PI / 2 } arms.forEach(a => a.rotation.z = 2) }
    else { const t = cyl(0.045, 0.035, 0.22, '#222', 0.02, -0.3, 0, arms[1]); t.rotation.z = Math.PI / 2; arms[1].rotation.z = 1.15; const lamp = ball(0.04, '#fff3b0', 0.14, -0.3, 0, arms[1]); lamp.material = new THREE.MeshBasicMaterial({ color: '#fff3b0' }) }
    return { g, legs, arms, kind }
  }
  function makeDog() {
    const g = new THREE.Group(); const fur = '#8a5a34'; const dark = '#3d2413'
    const legs = [
      [0.2, -0.12],
      [0.2, 0.12],
      [-0.22, -0.12],
      [-0.22, 0.12],
    ].map(([x, z]) => limb(g, x, 0.3, z, 0.05, 0.16, fur, 0.065, dark))
    const body = capsule(0.17, 0.3, fur, -0.02, 0.4, 0, g); body.rotation.z = Math.PI / 2
    ball(0.16, dark, -0.08, 0.47, 0, g).scale.set(1.3, 0.7, 1.05)
    ball(0.16, fur, 0.34, 0.6, 0, g)
    capsule(0.07, 0.1, '#c08a58', 0.5, 0.55, 0, g).rotation.z = Math.PI / 2
    ball(0.045, '#111', 0.61, 0.57, 0, g)
    for (const z of [-0.11, 0.11]) { const e = cyl(0, 0.065, 0.17, dark, 0.3, 0.78, z, g); e.rotation.x = z * 2; ball(0.028, '#ffef9a', 0.47, 0.65, z * 0.6, g) }
    const collar = cyl(0.13, 0.13, 0.05, '#e11d48', 0.24, 0.52, 0, g); collar.rotation.z = -0.9
    const tail = limb(g, -0.34, 0.46, 0, 0.035, 0.2, fur, 0.04, dark); tail.rotation.z = -2.2
    return {
      g,
      legs,
      arms: [],
      tail,
      kind: 'chien',
    }
  }
  // le Shlagémon du joueur : son dessin, épaissi en tranches, qui pivote comme une figurine
  function makeHero() {
    const g = new THREE.Group(); const turn = new THREE.Group(); const geo = new THREE.PlaneGeometry(1.08, 1.16)
    turn.rotation.order = 'YXZ'
    geo.translate(0, 0.51, 0)
    const slices = []
    for (let i = 0; i < 12; i++) {
      const front = i === 11
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        map: heroTex,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        color: front ? '#ffffff' : '#5b3a63',
      }))
      m.position.z = (i - 6) * 0.014
      turn.add(m); slices.push(m)
    }
    const shade = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), flat('#000', 0.42))
    shade.rotation.x = -Math.PI / 2; shade.position.y = 0.04
    const feet = [-0.17, 0.17].map((x) => { const f = ball(0.11, '#a97bbd', x, 0.08, 0.1, g); f.scale.set(1.15, 0.65, 1.4); return f })
    g.add(shade, turn)
    return {
      g,
      turn,
      shade,
      slices,
      feet,
      face: -1,
      flip: 1,
    }
  }
  const ITEMS = {
    cape: { color: '#7dd3fc', secs: 6 },
    flash: { color: '#fde047', secs: 5 },
    iem: { color: '#c084fc', secs: 7 },
  }
  function makeItem(kind) {
    const g = new THREE.Group(); const it = new THREE.Group(); const c = ITEMS[kind].color
    if (kind === 'cape') { cyl(0.13, 0.16, 0.26, c, 0, 0, 0, it); cyl(0.05, 0.05, 0.1, '#e5e7eb', 0, 0.18, 0, it); cyl(0.065, 0.065, 0.05, '#7c4a1e', 0, 0.25, 0, it) }
    if (kind === 'flash') { cyl(0.13, 0.13, 0.28, '#d1d5db', 0, 0, 0, it); cyl(0.135, 0.135, 0.07, c, 0, 0.02, 0, it); const r = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 8, 16), mat('#6b7280')); r.position.set(0.1, 0.19, 0); it.add(r) }
    if (kind === 'iem') { ball(0.15, '#2b2250', 0, 0, 0, it); for (const a of [0, 1.2, -1.2]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 8, 24), new THREE.MeshBasicMaterial({ color: c })); r.rotation.x = Math.PI / 2 + a; it.add(r) } }
    it.position.y = 0.42
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.38, 32), flat(c, 0.7, { blending: THREE.AdditiveBlending }))
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.05
    g.add(it, halo)
    return { g, it }
  }
  function fan(color) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 3 * 28), 3))
    const m = new THREE.Mesh(geo, flat(color, 0.5))
    m.frustumCulled = false
    return m
  }
  // tache du projecteur : une grille en étoile dont les points à l'ombre s'éteignent
  const RINGS = 9; const SEGS = 40
  function spot() {
    const geo = new THREE.BufferGeometry(); const idx = []
    const n = (RINGS + 1) * SEGS
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    for (let r = 0; r < RINGS; r++) {
      for (let s = 0; s < SEGS; s++) { const a = r * SEGS + s; const b = r * SEGS + (s + 1) % SEGS; idx.push(a, a + SEGS, b, b, a + SEGS, b + SEGS) }
    }
    geo.setIndex(idx)
    const disc = new THREE.Mesh(geo, flat('#fff', 1, { vertexColors: true, blending: THREE.AdditiveBlending }))
    disc.frustumCulled = false
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24, 1, true), flat('#ffe9a3', 0.09, { blending: THREE.AdditiveBlending }))
    return { disc, beam }
  }

  const { level, vigilance = 1, extra = 0 } = opts
  let seed = opts.seed; let lv; let world; let hero; let crates; let guards; let lights; let blocks; let pos; let from; let hopAt; let time; let alert; let state; let items; let fxUntil = {}; let balls; let alerted = false; let spotted = false; let over_at = 0; let culprit = null; let raf = 0; let started = false; let startAt = 0; let paused = false; let overTimer = 0; let shownDetect = -1; let shownBag = ''; let shownStrike = null
  const heroTex = new THREE.TextureLoader().load(opts.sprite)
  heroTex.colorSpace = THREE.SRGBColorSpace
  const events = new AbortController(); const on = { signal: events.signal }
  const Son = opts.sound

  function build() {
    lv = generate(level, seed, extra)
    while (!lv) lv = generate(level, ++seed, extra)
    if (world) { scene.remove(world); world.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.() }) }
    world = new THREE.Group(); scene.add(world)
    const H = lv.H; const W = lv.W; const side = W / 2 + 0.55
    box(60, 0.2, H + 16, '#27244a', 0, -0.12, H / 2 - 2, world)
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < H; z++) {
        box(0.96, 0.02, 0.96, (x + z) % 2
          ? '#423e78'
          : '#39356b', X(x), 0, z, world).castShadow = false
      }
    }
    // murs d'enceinte, porte et miradors
    for (let x = -side; x <= side + 0.1; x++) {
      if (Math.abs(x - X(lv.exit.x)) > 0.6)
        box(1, 1.7, 0.4, '#7a2f4a', x, 0.85, -0.75, world)
    }
    for (let z = 0; z < H; z++) {
      for (const x of [-side, side]) box(0.4, 0.55, 0.98, '#5e2440', x, 0.27, z, world)
    }
    for (let i = -0.4; i <= 0.41; i += 0.2) box(0.05, 1.3, 0.05, '#b9b6e0', X(lv.exit.x) + i, 0.65, -0.75, world)
    box(1.2, 0.2, 0.2, '#35d07f', X(lv.exit.x), 1.55, -0.75, world)
    box(0.94, 0.03, 0.94, '#35d07f', X(lv.exit.x), 0.02, 0, world)
    for (let i = 0; i < lv.R.lights; i++) {
      const t = tower(lv, i)
      for (const dx of [-0.45, 0.45]) {
        for (const dz of [-0.3, 0.3]) box(0.1, 3, 0.1, '#0d0d26', X(t.x) + dx, 1.5, t.z + dz, world)
      }
      box(1.3, 0.8, 0.9, '#23234f', X(t.x), 3.4, t.z, world)
      box(1.6, 0.18, 1.2, '#0d0d26', X(t.x), 3.95, t.z, world)
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22), new THREE.MeshBasicMaterial({ color: '#fff3c4' }))
      lamp.position.copy(lampAt(t)); world.add(lamp)
    }
    for (let i = 0; i < 22; i++) box(1.1 + i % 3 * 0.4, 1.5 + (i * 7) % 5 * 0.6, 0.5, '#232357', -18 + i * 1.7, 0.9, -5 - i % 2, world)
    const wire = new THREE.LineBasicMaterial({ color: '#cfd3f2', transparent: true, opacity: 0.75 })
    for (const f of lv.fences) {
      const z = f.z - 0.5
      for (let x = 0; x < lv.W; x++) {
        if (f.gaps.includes(x))
          continue
        const pts = []; const x0 = X(x) - 0.5; const x1 = x0 + 1
        for (let i = 0; i < 4; i++) { const a = x0 + i / 4; pts.push(a, 0.08, z, a + 0.25, 0.72, z, a + 0.25, 0.08, z, a, 0.72, z) }
        pts.push(x0, 0.72, z, x1, 0.72, z, x0, 0.08, z, x1, 0.08, z)
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
        world.add(new THREE.LineSegments(geo, wire))
        for (const px of [x0 + 0.03, x1 - 0.03]) box(0.07, 0.85, 0.07, '#e4e6ff', px, 0.42, z, world)
      }
    }
    for (const w of lv.walls) {
      edges(box(0.94, 1.2, 0.94, '#8d92a8', X(w.x), 0.6, w.z, world), '#3a3f55')
      box(1, 0.16, 1, '#565b73', X(w.x), 0.08, w.z, world); box(1, 0.1, 1, '#b4b9cc', X(w.x), 1.22, w.z, world)
      for (const dx of [-0.3, 0.3]) {
        for (const dy of [0.35, 0.95]) box(0.08, 0.08, 0.03, '#3a3f55', X(w.x) + dx, dy, w.z + 0.48, world)
      }
    }
    balls = lv.balls.map((c) => { const m = makeBall(); m.position.set(X(c.x), 0, c.z); world.add(m); return { x: c.x, z: c.z, m } })
    crates = lv.crates.map((c) => { const m = makeCrate(); m.position.set(X(c.x), 0, c.z); world.add(m); return { x: c.x, z: c.z, m } })
    guards = lv.guards.map((g) => {
      const m = g.kind === 'chien'
        ? makeDog()
        : makeGuard(g.kind); const cone = fan('#ffd76a'); const smell = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.06, 40), flat('#fb923c', 0.7)); smell.rotation.x = -Math.PI / 2; smell.visible = g.kind === 'chien'; const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: HUH, depthTest: false })); bubble.scale.setScalar(0.62); bubble.visible = false; world.add(m.g, cone, smell, bubble); return { g, m, cone, smell, bubble }
    })
    items = lv.items.map((i) => {
      const m = makeItem(i.kind); m.g.position.set(X(i.x), 0, i.z); world.add(m.g); return {
        ...i,
        ...m,
      }
    })
    lights = Array.from({ length: lv.R.lights }, () => { const s = spot(); world.add(s.disc, s.beam); return s })
    hero = makeHero(); world.add(hero.g)
    opts.onInfo({ guards: lv.guards.length, lights: lv.R.lights })
    reset()
  }
  const lampAt = t => new THREE.Vector3(X(t.x) + (t.x > 0
    ? -0.5
    : 0.5), 3.2, t.z + 0.5)
  const active = k => (fxUntil[k] || 0) > time
  function bagUI() {
    const list = Object.entries(fxUntil).map(([kind, until]) => ({
      kind,
      color: ITEMS[kind].color,
      left: Math.ceil(until - time),
    })).filter(i => i.left > 0)
    const key = list.map(i => i.kind + i.left).join()
    if (key !== shownBag) { shownBag = key; opts.onBag(list) }
  }
  function use(k) {
    fxUntil[k] = time + ITEMS[k].secs
    Son?.play(k)
    opts.onMessage(k)
    if (k !== 'cape') { canvas.classList.remove('flash'); void canvas.offsetWidth; canvas.classList.add('flash') }
  }
  function reset() {
    clearTimeout(overTimer); started = false; startAt = 0
    pos = { ...lv.start }; from = { ...pos }; hopAt = -1; time = 0; alert = 0; state = 'play'; alerted = false; spotted = false; culprit = null; fxUntil = {}
    items.forEach((i) => { i.taken = false; i.g.visible = true })
    crates.forEach((c, i) => { Object.assign(c, lv.crates[i]); c.m.position.set(X(c.x), 0, c.z) })
    balls.forEach((b, i) => { Object.assign(b, lv.balls[i]); b.m.position.set(X(b.x), 0, b.z) })
    guards.forEach((o) => { o.ko = null; o.at = null; restore(o.g); o.m.g.rotation.set(0, 0, 0) })
    opts.onEnd(null)
    guards.forEach((o) => { o.saw = false })
    opts.onMessage('start')
    if (Son && !paused && !Son.playing)
      Son.music(level - 1)
  }
  const timers = []
  const later = fn => timers.push(setTimeout(fn, 0))
  const fx = (name) => { canvas.classList.remove('shake', 'caught'); void canvas.offsetWidth; canvas.classList.add(name) }
  const crateAt = (x, z) => crates.find(c => c.x === x && c.z === z)
  const ballAt = (x, z) => balls.find(c => c.x === x && c.z === z)
  const wallAt = (x, z) => lv.walls.some(c => c.x === x && c.z === z)
  const free = (x, z) => x >= 0 && x < lv.W && !ballAt(x, z) && z >= 0 && z < lv.H && !wallAt(x, z) && !crateAt(x, z)
  // les rondes s'adaptent aux caisses et aux boules
  function adapt() {
    let stuck = 0
    for (const o of guards) {
      const before = o.g.b - o.g.a
      reroute(o.g, time, lv.R, (x, z) => !!(wallAt(x, z) || crateAt(x, z) || ballAt(x, z)))
      if (before > 0 && o.g.b === o.g.a)
        stuck++
    }
    return stuck
  }
  // dans son dos et à une case : on peut l'assommer
  function backstab() {
    if (state !== 'play')
      return null
    return guards.find((o) => {
      if (o.ko || !o.at)
        return false
      const dx = pos.x - o.at.x; const dz = pos.z - o.at.z; const d = Math.hypot(dx, dz); const gz = Math.round(o.at.z)
      if (d > 1.35 || (Math.abs(dx) < 0.6 && fenced(lv, pos.x, pos.z, gz)))
        return false
      return d < 0.05 || (dx * Math.cos(o.at.dir) + dz * Math.sin(o.at.dir)) / d < -0.35
    })
  }
  function strike() {
    if (paused)
      return
    const o = backstab()
    if (!o)
      return
    o.ko = { ...o.at }; o.saw = false
    if (o.at.x !== pos.x)
      hero.face = Math.sign(o.at.x - pos.x)
    Son?.play('knock'); fx('shake')
    const left = guards.filter(g => !g.ko).length
    opts.onMessage(left ? 'down' : 'allDown', { n: left })
  }
  function move(dx, dz) {
    if (paused || state !== 'play' || time - hopAt < STEP * 0.8)
      return
    const x = pos.x + dx; const z = pos.z + dz
    if (x < 0 || x >= lv.W || z < 0 || z >= lv.H || wallAt(x, z) || fenced(lv, x, pos.z, z))
      return
    const b = ballAt(x, z)
    if (b) {
    // la boule file jusqu'au premier obstacle, et renverse tout ce qui traîne
      let bx = x; let bz = z
      const hit = []
      for (;;) {
        const nx = bx + dx; const nz = bz + dz
        if (!free(nx, nz) || fenced(lv, bx, bz, nz) || (nx === lv.exit.x && nz === lv.exit.z))
          break
        bx = nx; bz = nz
        for (const o of guards) {
          if (!o.ko && Math.abs(o.at.x - bx) < 0.6 && Math.abs(o.at.z - bz) < 0.6) { o.ko = { ...o.at }; hit.push(o) }
        }
      }
      if (bx === x && bz === z)
        return
      b.x = bx; b.z = bz; fx('shake'); Son?.play('roll')
      if (adapt())
        later(() => opts.onMessage('stuck'))
      if (hit.length)
        setTimeout(() => Son?.play('knock'), 250)
      if (hit.length) {
        later(() => opts.onMessage(hit.length > 1
          ? 'strikeAll'
          : hit[0].m.kind === 'chien'
            ? 'dog'
            : 'guard', { n: hit.length }))
      }
    }
    const c = crateAt(x, z)
    if (c) {
      const bx = x + dx; const bz = z + dz
      if (!free(bx, bz) || fenced(lv, x, z, bz) || (bx === lv.exit.x && bz === lv.exit.z))
        return
      c.x = bx; c.z = bz; fx('shake'); Son?.play('push')
      // la caisse poussée sur quelqu'un l'envoie au tapis, comme la boule
      const hit = guards.filter(o => !o.ko && o.at && Math.abs(o.at.x - bx) < 0.7 && Math.abs(o.at.z - bz) < 0.7)
      for (const o of hit) { o.ko = { ...o.at }; o.saw = false }
      if (hit.length) {
        setTimeout(() => Son?.play('knock'), 120); setTimeout(() => opts.onMessage(hit[0].m.kind === 'chien'
          ? 'dog'
          : 'crate'), 0)
      }
      if (adapt())
        later(() => opts.onMessage('stuck'))
    }
    // tant qu'on n'a pas bougé, personne ne cherche personne
    if (!started) { started = true; startAt = time }
    Son?.play('step')
    from = { ...pos }; pos = { x, z }; hopAt = time; opts.onMessage(null)
    if (dx)
      hero.face = dx
    const it = items.find(i => !i.taken && i.x === x && i.z === z)
    if (it) { it.taken = true; it.g.visible = false; use(it.kind) }
  }
  function over(reason, who) {
    state = 'caught'; culprit = who; over_at = performance.now(); Son?.stop(); Son?.play('lose'); fx('caught')
    opts.onMessage(null)
    if (who)
      who.bubble.material.map = BANG
    overTimer = setTimeout(() => opts.onEnd({ won: false, reason }), 900)
  }

  function drawCone(o, at, hot) {
    const p = o.cone.geometry.attributes.position; const N = 28; const { range, half } = at
    const pt = (i) => {
      const a = at.dir - half + 2 * half * i / N; const d = ray(at.x, at.z, a, range, blocks); return [
        X(at.x + Math.cos(a) * d),
        at.z + Math.sin(a) * d,
      ]
    }
    let prev = pt(0)
    for (let i = 0; i < N; i++) {
      const next = pt(i + 1)
      p.setXYZ(i * 3, X(at.x), 0.05, at.z); p.setXYZ(i * 3 + 1, prev[0], 0.05, prev[1]); p.setXYZ(i * 3 + 2, next[0], 0.05, next[1])
      prev = next
    }
    p.needsUpdate = true
    o.cone.material.color.set(active('flash')
      ? '#8a8fb0'
      : hot
        ? '#ff4d6d'
        : at.smell > 1
          ? '#fb923c'
          : '#ffd76a')
    o.cone.material.opacity = active('flash')
      ? 0.12
      : hot ? 0.65 : 0.5
  }
  function drawSpot(s, l, hot) {
    const p = s.disc.geometry.attributes.position; const col = s.disc.geometry.attributes.color
    for (let r = 0; r <= RINGS; r++) {
      for (let k = 0; k < SEGS; k++) {
        const a = k / SEGS * Math.PI * 2; const d = l.r * r / RINGS; const x = l.x + Math.cos(a) * d; const z = l.z + Math.sin(a) * d; const i = r * SEGS + k
        const v = lit(x, z, lv, l, blocks)
          ? (r === RINGS
              ? 0.75
              : 0.42)
          : 0
        p.setXYZ(i, X(x), 0.07, z); col.setXYZ(i, v, v * (hot ? 0.35 : 0.9), v * (hot ? 0.4 : 0.55))
      }
    }
    p.needsUpdate = col.needsUpdate = true
    const top = lampAt(tower(lv, l.tower)); const bot = new THREE.Vector3(X(l.x), 0, l.z); const dir = top.clone().sub(bot)
    s.beam.position.copy(bot).addScaledVector(dir, 0.5)
    s.beam.scale.set(l.r, dir.length(), l.r)
    s.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  }

  let last = performance.now()
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now
    if (state === 'play')
      time += dt
    blocks = [
      ...lv.walls,
      ...crates,
      ...balls,
    ]
    const k = hopAt < 0
      ? 1
      : Math.min(1, (time - hopAt) / STEP)
    const hx = from.x + (pos.x - from.x) * k; const hz = from.z + (pos.z - from.z) * k; const jump = Math.sin(k * Math.PI)
    hero.g.position.set(X(hx), 0, hz)
    // le dessin regarde à gauche : miroir quand il part à droite, en passant par la tranche
    const want = hero.face > 0
      ? -1
      : 1
    hero.flip += Math.sign(want - hero.flip) * Math.min(Math.abs(want - hero.flip), dt * 11)
    const walking = k < 1; const gait = walking
      ? Math.sin(k * Math.PI * 2)
      : 0
    hero.turn.rotation.set(-0.5, 0, gait * 0.16)
    hero.turn.position.y = 0.1 + jump * 0.2
    const squash = walking
      ? 1 + jump * 0.08
      : 1 + Math.sin(time * 4) * 0.02
    hero.turn.scale.set((Math.abs(hero.flip) < 0.08
      ? 0.08
      : hero.flip) * (2 - squash), squash, 1)
    // un pied après l'autre
    hero.feet.forEach((f, i) => {
      const s = i
        ? -gait
        : gait; f.position.y = 0.08 + Math.max(0, s) * 0.2; f.position.z = 0.1 + s * 0.12
    })
    hero.shade.scale.setScalar(1 - jump * 0.2)
    const ghost = active('cape')
    hero.slices.forEach((m, i) => { m.visible = !ghost || i === 11; if (m.material.transparent !== ghost) { m.material.transparent = ghost; m.material.alphaTest = ghost ? 0.1 : 0.5; m.material.opacity = ghost ? 0.35 : 1; m.material.needsUpdate = true } })
    for (const c of crates) { c.m.position.x += (X(c.x) - c.m.position.x) * Math.min(1, dt * 14); c.m.position.z += (c.z - c.m.position.z) * Math.min(1, dt * 14) }
    for (const b of balls) {
      const tx = X(b.x); const dx = tx - b.m.position.x; const dz = b.z - b.m.position.z; const d = Math.hypot(dx, dz); const go = Math.min(d, dt * 11)
      if (d > 0.001) { b.m.position.x += dx / d * go; b.m.position.z += dz / d * go; b.m.userData.core.rotation.z -= dx / d * go / 0.4; b.m.userData.core.rotation.x += dz / d * go / 0.4 }
    }
    items.forEach((i, n) => { i.it.rotation.y += dt * 1.8; i.it.position.y = 0.42 + Math.sin(time * 2.4 + n) * 0.07 })
    let seen = false; let glare = false; let who = null
    for (const o of guards) {
      if (o.ko) {
      // assommé : couché par terre, sans regard
        o.m.g.rotation.x += (Math.PI / 2 - o.m.g.rotation.x) * Math.min(1, dt * 9)
        o.m.g.position.y = 0.2
        o.cone.visible = o.smell.visible = o.bubble.visible = false
        continue
      }
      o.cone.visible = true; o.smell.visible = o.m.kind === 'chien'
      const at = o.at = guardAt(o.g, time, lv.R); const hot = started && !active('flash') && !ghost && seenBy(hx, hz, at, blocks)
      seen ||= hot
      if (hot && !o.saw && state === 'play') {
        o.bubble.material.map = HUH; Son?.play(o.m.kind === 'chien'
          ? 'bark'
          : 'huh')
      }
      o.saw = hot
      if (hot)
        who = o
      o.bubble.visible = hot || (state === 'caught' && culprit === o)
      o.bubble.position.set(X(at.x), 1.65, at.z)
      o.m.g.position.set(X(at.x), at.moving
        ? Math.abs(Math.sin(time * 9)) * 0.035
        : 0, at.z)
      o.m.g.rotation.y = -at.dir
      const step = at.moving || at.turning
        ? Math.sin(time * (o.m.kind === 'chien'
          ? 16
          : 9)) * (at.moving ? 0.55 : 0.32)
        : 0
      o.m.legs.forEach((l, i) => l.rotation.z = (i % 2 ^ (i > 1))
        ? -step
        : step)
      if (o.m.arms[0] && o.m.kind !== 'guetteur')
        o.m.arms[0].rotation.z = -step
      if (o.m.tail)
        o.m.tail.rotation.x = Math.sin(time * 12) * 0.5
      o.smell.position.set(X(at.x), 0.06, at.z)
      drawCone(o, at, hot)
    }
    lights.forEach((s, i) => {
      const l = lightAt(lv, i, time); const off = active('iem'); const hot = started && !off && !ghost && lit(hx, hz, lv, l, blocks); glare ||= hot; s.disc.visible = s.beam.visible = !off; if (!off)
        drawSpot(s, l, hot)
    })
    bagUI()
    if (state === 'play') {
    // le temps de se replier : environ trois quarts de seconde une fois vu
      alert = Math.max(0, alert + dt * (seen
        ? 1.35 * vigilance
        : glare
          ? 1.2 * vigilance
          : -0.9))
      const danger = alert > 0.02
      if (danger)
        spotted = true
      if (danger && !alerted) { Son?.play('alert'); opts.onMessage('seen') }
      if (!danger && alerted)
        opts.onMessage('lost')
      alerted = danger
      if (alert >= 1) {
        over(seen ? 'guard' : 'light', who)
      }
      else if (k === 1 && pos.x === lv.exit.x && pos.z === lv.exit.z) {
        state = 'won'; Son?.stop(); Son?.play('win')
        const down = guards.filter(o => o.ko).length; const ghost = !spotted; const sweep = down === guards.length
        opts.onEnd({
          won: true,
          time: Math.round(time - startAt),
          ghost,
          sweep,
          down,
          total: guards.length,
          stars: 1 + ghost + sweep,
        })
      }
    }
    const detect = state === 'caught'
      ? 100
      : Math.round(Math.min(1, alert) * 100)
    const danger = alerted || state === 'caught'
    if (detect * 2 + danger !== shownDetect) { shownDetect = detect * 2 + danger; opts.onDetect(detect, danger) }
    // la caméra suit en profondeur et sur les côtés
    // la rangée de devant reste collée au bas de l'écran
    const focus = Math.min(lv.H + 0.2 - 0.382 * dist, Math.max(2.6, hz - 0.18 * dist))
    const view = dist * Math.tan(camera.fov * Math.PI / 360) * camera.aspect
    const slack = Math.max(0, lv.W / 2 + 0.6 - view)
    const aim = Math.max(-slack, Math.min(slack, X(hx)))
    const ease = Math.min(1, dt * 5)
    camera.position.x += (aim - camera.position.x) * ease
    camera.position.z += (focus + dist * 0.66 - camera.position.z) * ease
    camera.position.y = dist * 0.75
    camera.lookAt(camera.position.x, 0, camera.position.z - dist * 0.66)
    if (state === 'caught') {
      const t = Math.min(1, (performance.now() - over_at) / 800); const e = t * (2 - t)
      camera.position.y = dist * 0.75 * (1 - 0.42 * e)
      camera.position.z = hz + dist * 0.66 * (1 - 0.42 * e)
      camera.lookAt(camera.position.x + (X(hx) - camera.position.x) * e, 0, hz)
      hero.turn.rotation.z = Math.sin(now * 0.05) * 0.2 * (1 - t)
    }
    const can = !!backstab()
    if (can !== shownStrike) { shownStrike = can; opts.onStrike(can) }
    pointExit()
    if (held && performance.now() - heldAt > 260)
      move(...held)
    renderer.render(scene, camera)
    raf = requestAnimationFrame(frame)
  }
  // la porte verte hors du cadre : une flèche au bord de l'écran la montre
  const arrow = $('exit'); const door = new THREE.Vector3()
  function pointExit() {
    const { clientWidth: w, clientHeight: h } = $('stage')
    door.set(X(lv.exit.x), 0.5, 0).project(camera)
    const away = door.z < 1 && Math.abs(door.x) < 0.94 && Math.abs(door.y) < 0.9
    arrow.hidden = away || state !== 'play'
    if (arrow.hidden)
      return
    const x = (door.x + 1) / 2 * w; const y = (1 - door.y) / 2 * h
    const px = Math.max(30, Math.min(w - 30, x)); const py = Math.max(opts.topMargin?.() ?? 74, Math.min(h - 30, y))
    arrow.style.transform = `translate(${px}px,${py}px) rotate(${Math.atan2(y - py, x - px)}rad)`
  }
  let dist = 12
  function resize() {
    const { clientWidth: w, clientHeight: h } = $('stage')
    if (!w || !h)
      return
    renderer.setSize(w, h, false)
    camera.aspect = w / h; camera.updateProjectionMatrix()
    // sur grand écran toute la largeur de la cour ; au téléphone on recule un peu à chaque niveau
    const half = camera.aspect > 1
      ? lv.W / 2 + 0.8
      : Math.min(lv.W / 2 + 0.6, 4.6 + level * 0.22)
    dist = Math.max(12 + level * 0.3, half / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect))
    scene.fog.near = dist * 1.5; scene.fog.far = dist * 3.4
  }
  addEventListener('keydown', (e) => {
    const d = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      z: [0, -1],
      w: [0, -1],
      s: [0, 1],
      q: [-1, 0],
      a: [-1, 0],
      d: [1, 0],
    }[e.key]
    if (d && !paused) { e.preventDefault(); move(...d) }
  }, on)
  // glisser-maintenir : on pose le pouce n'importe où, on tire dans une direction, il marche tant qu'on tient
  let down; let held = null; let heldAt = 0
  const stick = $('stick')
  // une croix sous le pouce : seule la branche suivie s'allume, pas de diagonale
  const showStick = () => {
    const r = $('stage').getBoundingClientRect(); stick.style.transform = `translate(${down[0] - r.left}px,${down[1] - r.top}px)`; stick.dataset.d = held
      ? held.join(',')
      : ''; stick.hidden = false
  }
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); showStick() })
  canvas.addEventListener('pointermove', (e) => {
    if (!down)
      return
    let dx = e.clientX - down[0]; let dy = e.clientY - down[1]
    const d = Math.hypot(dx, dy)
    // le centre suit le pouce : changer de direction reste un petit geste
    if (d > 46) { down = [down[0] + dx * (1 - 46 / d), down[1] + dy * (1 - 46 / d)]; dx *= 46 / d; dy *= 46 / d }
    if (d < 20) { held = null; return showStick() }
    // un peu de marge avant de changer d'axe, pour ne pas zigzaguer en diagonale
    const flat = held?.[0]
      ? Math.abs(dx) * 1.25 > Math.abs(dy)
      : Math.abs(dx) > Math.abs(dy) * 1.25
    const next = flat
      ? [
          Math.sign(dx),
          0,
        ]
      : [
          0,
          Math.sign(dy),
        ]
    if (held && held[0] === next[0] && held[1] === next[1])
      return showStick()
    held = next; showStick(); heldAt = performance.now(); move(...held)
  })
  function release() { down = held = null; stick.hidden = true }
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release)
  addEventListener('keydown', (e) => { if (!paused && (e.code === 'Space' || e.code === 'KeyE')) { e.preventDefault(); strike() } }, on)
  const observer = new ResizeObserver(() => resize())
  build(); resize(); observer.observe($('stage'))
  camera.position.set(0, dist * 0.75, lv.H - 5.4 + dist * 0.66)
  raf = requestAnimationFrame(frame)

  return {
    move,
    strike,
    retry: reset,
    /** Un autre écran passe devant : la cour se fige et se tait, puis reprend où elle en était. */
    pause(on) {
      if (on === paused)
        return
      paused = on
      cancelAnimationFrame(raf)
      if (on) { release(); Son?.stop(); return }
      last = performance.now(); raf = requestAnimationFrame(frame)
      if (state === 'play')
        Son?.music(level - 1)
    },
    dispose() {
      cancelAnimationFrame(raf)
      timers.forEach(clearTimeout); clearTimeout(overTimer)
      events.abort()
      observer.disconnect()
      Son?.close()
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.() })
      heroTex.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
