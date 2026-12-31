/* eslint-disable style/max-statements-per-line -- génération compacte, reprise du prototype */
// Infiltration du Village F : génération de la cour et règles, sans affichage.
// Génération et règles : aucune dépendance à l'affichage, pour pouvoir les vérifier seules.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export function RULES(lvl) {
  const n = Math.min(lvl, 10)
  return {
    // la cour grandit à chaque niveau, en largeur et en profondeur
    W: 10 + n,
    H: 16 + 2 * n,
    fences: Math.min(1 + Math.floor(n / 2), 6),
    // chaque niveau apporte son nouvel adversaire
    guards: {
      rond: 2 + Math.floor(n / 2),
      sentinelle: n >= 2
        ? Math.min(1 + Math.floor((n - 2) / 2), 4)
        : 0,
      chien: n >= 3
        ? Math.min(1 + Math.floor((n - 3) / 2), 4)
        : 0,
      guetteur: n >= 4
        ? Math.min(1 + Math.floor((n - 4) / 3), 3)
        : 0,
      navette: n >= 5
        ? Math.min(1 + Math.floor((n - 5) / 2), 4)
        : 0,
    },
    bonus: [
      n >= 2 && 'cape',
      n >= 3 && 'flash',
      n >= 4 && 'iem',
      n >= 6 && 'cape',
      n >= 8 && 'flash',
    ].filter(Boolean),
    crates: 9 + n * 5,
    balls: n >= 2
      ? Math.min(1 + Math.floor(n / 2), 7)
      : 0,
    walls: 4 + n * 5,
    lights: n >= 8
      ? 3
      : n >= 4
        ? 2
        : 1,
    guardSpeed: 0.85 + n * 0.06,
    lightSpeed: 0.45 + n * 0.05,
    range: 2.6 + Math.min(n, 6) * 0.12,
    half: 0.5 + Math.min(n, 6) * 0.025,
  }
}
// z = 0 : la sortie au fond ; z = H-1 : la cellule, devant
/** La douane retire ou ajoute au plus ce nombre de gardes. */
export const GUARDS_SWING = 3
export function generate(lvl, seed, extra = 0) {
  const R = RULES(lvl); const { W, H } = R; const rand = rng(seed * 977 + lvl); const int = n => Math.floor(rand() * n)
  // La cour ne change pas avec la douane : on place tous les renforts possibles,
  // puis on retire des rondes. Murs et caisses restent aux mêmes places.
  const rounds = Math.max(1, R.guards.rond + extra)
  R.guards.rond += GUARDS_SWING
  for (let tries = 0; tries < 200; tries++) {
    const key = (x, z) => `${x},${z}`
    const used = new Set(); const start = {
      x: int(W),
      z: H - 1,
    }; const exit = { x: 1 + int(W - 2), z: 0 }
    used.add(key(start.x, start.z)); used.add(key(exit.x, exit.z))
    // un grillage sépare deux rangées : il passe entre les cases, jamais à travers
    const fences = []
    for (let i = 0; i < R.fences; i++) {
      const z = Math.round((H - 1) * (i + 1) / (R.fences + 1)) // entre la rangée z-1 et la rangée z
      const gaps = [
        int(W),
      ]
      gaps.push((gaps[0] + 3 + int(W - 5)) % W)
      if (lvl >= 6)
        gaps.pop()
      fences.push({ z, gaps })
    }
    const guards = []
    const far = (x, z) => guards.every(g => Math.abs(g.x0 - x) + Math.abs(g.z0 - z) >= 4)
    const add = (kind) => {
      for (let i = 0; i < 80; i++) {
        const x = int(W); const z = 1 + int(H - 5)
        if (used.has(key(x, z)) || !far(x, z))
          continue
        const g = {
          kind,
          x0: x,
          z0: z,
          t: rand() * 20,
          speed: R.guardSpeed * (0.9 + rand() * 0.25),
        }
        if (kind === 'rond' || kind === 'chien') {
          const len = 3 + int(W - 5); const a = int(W - len + 1)
          Object.assign(g, {
            axis: 'x',
            a,
            b: a + len - 1,
            x0: a + (len >> 1),
          })
          if (kind === 'chien')
            g.speed *= 1.55
        }
        else if (kind === 'navette') {
          // la navette ne franchit pas de grillage
          const cuts = [
            1,
            ...fences.map(f => f.z),
            H - 3,
          ]; const a = Math.max(...cuts.filter(c => c <= z)); const b = Math.min(...cuts.filter(c => c > z)) - 1
          if (b - a < 2)
            continue
          Object.assign(g, { axis: 'z', a, b })
        }
        else {
          g.base = Math.PI / 2 * int(4)
          if (kind === 'guetteur')
            g.base = Math.PI / 2 + (rand() - 0.5)
        }
        const cells = g.axis === 'x'
          ? Array.from({ length: g.b - g.a + 1 }, (_, k) => [g.a + k, z])
          : g.axis === 'z'
            ? Array.from({ length: g.b - g.a + 1 }, (_, k) => [x, g.a + k])
            : [
                [x, z],
              ]
        if (cells.some(([cx, cz]) => used.has(key(cx, cz))))
          continue
        cells.forEach(([cx, cz]) => used.add(key(cx, cz)))
        guards.push(g)
        return
      }
    }
    for (const [kind, n] of Object.entries(R.guards)) {
      for (let i = 0; i < n; i++) add(kind)
    }
    for (let i = guards.length - 1, spare = guards.filter(g => g.kind === 'rond').length - rounds; i >= 0 && spare > 0; i--) {
      if (guards[i].kind === 'rond') {
        guards.splice(i, 1)
        spare--
      }
    }
    const place = (n) => {
      const out = []; for (let i = 0; i < 600 && out.length < n; i++) {
        const x = int(W); const z = 1 + int(H - 3); if (used.has(key(x, z)))
          continue; used.add(key(x, z)); out.push({ x, z })
      } return out
    }
    const walls = place(R.walls); const crates = place(R.crates)
    const balls = place(R.balls)
    const items = place(R.bonus.length).map((c, i) => ({ ...c, kind: R.bonus[i] }))
    const lv = {
      lvl,
      seed,
      R,
      W,
      H,
      start,
      exit,
      fences,
      guards,
      walls,
      crates,
      balls,
      items,
    }
    if (reachable(lv) && winnable(lv))
      return lv
  }
  return null
}
export const fenced = (lv, x, z, nz) => z !== nz && lv.fences.some(f => f.z === Math.max(z, nz) && !f.gaps.includes(x))
export function reachable(lv) {
  const solid = new Set([
    ...lv.walls,
    ...lv.crates,
    ...lv.balls,
  ].map(c => `${c.x},${c.z}`))
  const seen = new Set([`${lv.start.x},${lv.start.z}`]); const q = [lv.start]
  while (q.length) {
    const c = q.shift()
    if (c.x === lv.exit.x && c.z === lv.exit.z)
      return true
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = c.x + dx; const z = c.z + dz; const k = `${x},${z}`
      if (x < 0 || x >= lv.W || z < 0 || z >= lv.H || seen.has(k) || solid.has(k) || fenced(lv, x, c.z, z))
        continue
      seen.add(k); q.push({ x, z })
    }
  }
  return false
}
// distance jusqu'au premier obstacle qui coupe la vue (caisse ou mur ; le grillage laisse voir)
export function ray(px, pz, ang, max, blocks) {
  const dx = Math.cos(ang); const dz = Math.sin(ang)
  let best = max
  for (const b of blocks) {
    let t0 = 0; let t1 = best; let hit = true
    for (const [p, d, c] of [
      [px, dx, b.x],
      [pz, dz, b.z],
    ]) {
      const lo = c - 0.42; const hi = c + 0.42
      if (Math.abs(d) < 1e-6) {
        if (p < lo || p > hi)
          hit = false; continue
      }
      let a = (lo - p) / d; let e = (hi - p) / d
      if (a > e)
        [a, e] = [e, a]
      t0 = Math.max(t0, a); t1 = Math.min(t1, e)
    }
    if (hit && t0 <= t1)
      best = Math.min(best, t0)
  }
  return best
}
export function guardAt(g, time, R) {
  const at = {
    x: g.x0,
    z: g.z0,
    dir: 0,
    moving: false,
    range: R.range,
    half: R.half,
    smell: 0.45,
  }
  if (g.axis) {
    const len = g.b - g.a; const pause = g.kind === 'chien'
      ? 0.6
      : 0.9; const leg = len / g.speed + pause; const t = (time + g.t) % (leg * 2)
    const back = t >= leg; const u = back
      ? t - leg
      : t; const d = Math.min(len, u * g.speed); const v = back
      ? g.b - d
      : g.a + d
    at[g.axis] = v
    at.dir = (g.axis === 'x'
      ? 0
      : Math.PI / 2) + (back ? Math.PI : 0)
    at.moving = u < len / g.speed
    // à l'arrêt, il se retourne en balayant la cour
    if (len === 0) {
      at.trapped = true; at.dir = (g.axis === 'x'
        ? 0
        : Math.PI / 2) + Math.sin(time * 0.9) * 0.6
    }
    else if (!at.moving) { at.turning = true; at.dir += (u - len / g.speed) / pause * Math.PI }
  }
  // la sentinelle reste plantée et pivote d'un quart de tour, d'un coup
  if (g.kind === 'sentinelle') { const u = (time + g.t) / 2.2; const turn = Math.min(1, (u % 1) * 6); at.dir = g.base + (Math.floor(u) - 1 + turn) * Math.PI / 2; at.turning = turn < 1 }
  // le guetteur voit très loin, mais dans un mouchoir de poche
  if (g.kind === 'guetteur') { at.dir = g.base + Math.sin((time + g.t) * 0.55) * 0.9; at.range = R.range * 2.1; at.half = R.half * 0.32 }
  // le chien voit court et large, et il sent à travers les caisses
  if (g.kind === 'chien') { at.range = R.range * 0.6; at.half = R.half * 1.7; at.smell = 1.05 }
  return at
}
// Une caisse ou une boule sur sa ronde la raccourcit : il bute dessus et fait demi-tour.
// Appelée à chaque objet déplacé ; la ronde d'origine revient dès que la voie est libre.
export function reroute(g, time, R, blocked) {
  if (!g.axis)
    return
  g.full ||= { a: g.a, b: g.b, t: g.t }
  const cur = guardAt(g, time, R); const v = cur[g.axis]; const cell = Math.round(v)
  const solid = i => g.axis === 'x'
    ? blocked(i, g.z0)
    : blocked(g.x0, i)
  let lo = cell; let hi = cell
  while (lo - 1 >= g.full.a && !solid(lo - 1)) lo--
  while (hi + 1 <= g.full.b && !solid(hi + 1)) hi++
  if (lo === g.a && hi === g.b)
    return
  const back = Math.abs(Math.atan2(Math.sin(cur.dir), Math.cos(cur.dir)) - (g.axis === 'x'
    ? 0
    : Math.PI / 2)) > Math.PI / 2
  g.a = lo; g.b = hi
  // on recale son horloge pour qu'il reparte d'où il est, dans le même sens
  const len = hi - lo; const pause = g.kind === 'chien'
    ? 0.6
    : 0.9; const leg = len / g.speed + pause; const p = Math.max(lo, Math.min(hi, v))
  g.t = (back
    ? leg + (hi - p) / g.speed
    : (p - lo) / g.speed) - time
}
export function restore(g) {
  if (g.full)
    Object.assign(g, g.full)
}
export function seenBy(px, pz, at, blocks) {
  const dx = px - at.x; const dz = pz - at.z; const dist = Math.hypot(dx, dz)
  if (dist < at.smell)
    return true
  if (dist > at.range)
    return false
  let diff = Math.atan2(dz, dx) - at.dir
  diff = Math.atan2(Math.sin(diff), Math.cos(diff))
  return Math.abs(diff) <= at.half && ray(at.x, at.z, Math.atan2(dz, dx), dist, blocks) >= dist - 0.01
}
// projecteur : une tache au sol qui balaie la cour depuis la tour, au fond
export function lightAt(lv, i, time) {
  const s = lv.R.lightSpeed * (1 - i * 0.18); const ph = lv.seed % 7 + i * 2.6
  return {
    x: (lv.W - 1) / 2 * (1 + Math.sin(time * s + ph)),
    z: (lv.H - 4) / 2 + (lv.H - 5) / 2 * Math.sin(time * s * 0.41 + ph * 1.7),
    r: 1.25,
    tower: i,
  }
}
// trois miradors : au fond à droite, puis à gauche, puis sur le côté
export function tower(lv, i = 0) {
  return [
    { x: lv.W - 0.6, z: -2.2 },
    { x: -0.4, z: -2.2 },
    { x: lv.W + 1.2, z: lv.H / 2 },
  ][i]
}
// à l'ombre : une caisse ou un mur tout près, entre soi et la tour
export function lit(px, pz, lv, light, blocks) {
  if (Math.hypot(px - light.x, pz - light.z) > light.r)
    return false
  const t = tower(lv, light.tower); const ang = Math.atan2(t.z - pz, t.x - px)
  return ray(px, pz, ang, 1.25, blocks) >= 1.25
}

// La cour est-elle vraiment gagnable avec les rondes et les projecteurs ? (recherche dans le temps, sans pousser de caisse)
export const STEP = 0.28
export function winnable(lv, limit = 180) {
  const blocks = [
    ...lv.walls,
    ...lv.crates,
    ...lv.balls,
  ]; const solid = new Set(blocks.map(c => `${c.x},${c.z}`))
  const safe = (x, z, time) => !lv.guards.some(g => seenBy(x, z, guardAt(g, time, lv.R), blocks))
    && !Array.from({ length: lv.R.lights }, (_, i) => lightAt(lv, i, time)).some(l => lit(x, z, lv, l, blocks))
  let front = new Map([
    [`${lv.start.x},${lv.start.z}`, lv.start],
  ])
  for (let n = 1; n * STEP < limit && front.size; n++) {
    const next = new Map()
    for (const c of front.values()) {
      for (const [dx, dz] of [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const x = c.x + dx; const z = c.z + dz; const k = `${x},${z}`
        if (next.has(k) || x < 0 || x >= lv.W || z < 0 || z >= lv.H || solid.has(k) || fenced(lv, x, c.z, z) || !safe(x, z, n * STEP))
          continue
        if (x === lv.exit.x && z === lv.exit.z)
          return n * STEP
        next.set(k, { x, z })
      }
    }
    front = next
  }
  return 0
}
