/* eslint-disable style/max-statements-per-line, no-use-before-define -- moteur de peinture compact, repris du prototype */
// La bombe de peinture du Village F : le mur, le pochoir, le jet et ses coulures.
// Les boutons et les textes appartiennent au composant Vue, prévenu par `opts.onState`.
export function mountTag(els, opts) {
  const { stage, wall, art, paint, guide, can } = els
  const A = art.getContext('2d'); const W = wall.getContext('2d'); const P = paint.getContext('2d', { willReadFrequently: true }); const G = guide.getContext('2d')
  const mask = document.createElement('canvas'); const M = mask.getContext('2d', { willReadFrequently: true })
  const CAPS = [
    [11, 0.7],
    [22, 1],
    [36, 1.5],
  ]
  let color = opts.color; let cap = 1; let spraying = null; const dens = new Map(); let drips = []; let shaking = 0; let shakeT = 0
  let target = null; let placing = false; let spot = { x: 0.5, y: 0.45 }; let dpr = 1; let width = 0; let height = 0; let box = null; let cover = 0
  let sheet = null; let lifting = false; let wet = false; let painted = 0; const past = []; let zoom = 1; let angle = 0; let face = null; let obj = null; let raf = 0; let sent = ''; let dead = false
  const events = new AbortController(); const on = { signal: events.signal }; const timers = []
  const images = new Map()
  const image = (url) => { let i = images.get(url); if (!i) { i = new Image(); i.src = url; images.set(url, i) } return i }
  const FONT = (s, f) => f
    ? `${s}px "${f}", system-ui`
    : `900 ${s}px system-ui, sans-serif`
  // [x, yeux, nez, bouche, haut du crâne, largeur de tête]
  const FACES = {
    proute: [0.46, 0.20, 0.245, 0.30, 0.03, 0.44],
    zemmerde: [0.50, 0.17, 0.22, 0.29, 0.035, 0.38],
    lahaine: [0.52, 0.16, 0.205, 0.26, 0.02, 0.44],
    trompe: [0.48, 0.19, 0.24, 0.30, 0.05, 0.45],
    putain: [0.46, 0.13, 0.17, 0.215, 0.02, 0.32],
    muscle: [0.47, 0.20, 0.25, 0.30, 0.07, 0.34],
    bavardella: [0.62, 0.20, 0.25, 0.30, 0.07, 0.42],
    marcon: [0.47, 0.21, 0.25, 0.30, 0.10, 0.36],
    moranus: [0.50, 0.18, 0.215, 0.27, 0.06, 0.42],
    filou: [0.46, 0.17, 0.21, 0.25, 0.03, 0.32],
    ralwing: [0.45, 0.205, 0.255, 0.31, 0.03, 0.46],
    cordonbleu: [0.49, 0.18, 0.23, 0.285, 0.04, 0.34],
    tarte: [0.48, 0.16, 0.20, 0.24, 0.03, 0.34],
    descufion: [0.46, 0.22, 0.27, 0.31, 0.04, 0.40],
  }
  // où se pose chaque pochoir de visage, et sa taille en largeurs de tête
  const FIT = {
    moustache: ['lip', 0.72],
    clownNose: ['nose', 0.3],
    crown: ['top', 0.8],
    donkeyEars: ['ears', 1.35],
    glasses: ['eyes', 0.95],
    horns: ['ears', 1.0],
    tear: ['tear', 0.2],
    brows: ['brows', 0.8],
    gapSmile: ['mouth', 0.55],
    clownMouth: ['mouth', 0.65],
    tongue: ['mouth', 0.45],
    pigNose: ['nose', 0.4],
    eyepatch: ['eyes', 1.15],
    halo: ['halo', 0.75],
  }
  function fit(o) {
    const f = FIT[o?.id]
    if (!f || !face || !FACES[target.id])
      return null
    const [x, eyes, nose, mouth, top, hw] = FACES[target.id]; const W0 = face.w * hw; const size = W0 * f[1]
    const y = {
      lip: (nose + mouth) / 2,
      nose,
      mouth,
      eyes,
      brows: eyes - 0.03,
      tear: nose,
      top,
      ears: top,
      halo: top,
    }[f[0]]
    const dx = f[0] === 'tear'
      ? W0 * 0.22
      : 0; const dy = { top: -size * 0.22, ears: -size * 0.3, halo: -size * 0.2 }[f[0]] || 0
    return { x: face.x + face.w * x + dx, y: face.y + face.h * y + dy, size }
  }
  // place le pochoir choisi sur le visage s'il en a un, au milieu sinon
  function home() {
    zoom = 1; angle = 0
    const at = fit(obj)
    // la signature se propose en bas à droite de l'affiche
    spot = obj?.stamp
      ? { x: 0.74, y: 0.83 }
      : at
        ? { x: (at.x - box.x) / box.w, y: (at.y - box.y) / box.h }
        : {
            x: 0.5,
            y: obj?.text ? 0.62 : 0.45,
          }
  }
  // le slogan, sur une ou deux lignes, avec la place de chaque lettre
  function sloganLayout(x) {
    const text = x.slogan; const words = text.split(' ')
    let size = box.w * 0.15; let lines
    for (;;) {
      W.font = FONT(size); lines = []; let line = ''
      for (const w of words) {
        const t = line
          ? `${line} ${w}`
          : w; if (line && W.measureText(t).width > box.w * 0.9) { lines.push(line); line = w }
        else {
          line = t
        }
      }
      lines.push(line)
      if (lines.length <= 3 && lines.every(l => W.measureText(l).width <= box.w * 0.92))
        break
      size -= 1
    }
    return {
      size,
      lines: lines.map((t, i) => ({ t, x: box.x + (box.w - W.measureText(t).width) / 2, y: box.y + size * 1.15 + i * size * 1.12 })),
    }
  }
  // affiche tout en texte : le slogan prend toute la place, trois mises en page
  function drawPlain(p, top, height) {
    const words = p.slogan.split(' '); const mid = box.x + box.w / 2
    let size = box.w * 0.22; let lines
    for (;;) {
      W.font = FONT(size); lines = []; let line = ''
      for (const w of words) {
        const t = line
          ? `${line} ${w}`
          : w; if (line && W.measureText(t).width > box.w * 0.8) { lines.push(line); line = w }
        else {
          line = t
        }
      }
      lines.push(line)
      if (size <= 10 || (lines.length * size * 1.18 <= height * 0.72 && lines.every(l => W.measureText(l).width <= box.w * 0.82)))
        break
      size -= 1
    }
    const start = top + (height - lines.length * size * 1.18) / 2 + size * 0.92
    W.fillStyle = W.strokeStyle = p.ink; W.textAlign = 'center'
    if (p.plain === 0) {
      // un avis officiel : double filet et étoiles
      W.lineWidth = box.w * 0.02; W.strokeRect(box.x + box.w * 0.04, top + box.w * 0.04, box.w * 0.92, height - box.w * 0.08)
      W.lineWidth = box.w * 0.007; W.strokeRect(box.x + box.w * 0.075, top + box.w * 0.075, box.w * 0.85, height - box.w * 0.15)
      W.font = FONT(box.w * 0.07); W.fillText('★  ★  ★', mid, top + box.w * 0.18)
    }
    else if (p.plain === 1) {
      // un panneau de chantier : rayures en haut et en bas
      const band = box.w * 0.11
      for (const y of [top, top + height - band]) {
        W.save(); W.beginPath(); W.rect(box.x, y, box.w, band); W.clip()
        W.fillStyle = p.acc; W.fillRect(box.x, y, box.w, band); W.fillStyle = p.ink
        for (let x = box.x - band; x < box.x + box.w; x += band * 1.5) { W.beginPath(); W.moveTo(x, y + band); W.lineTo(x + band * 0.7, y + band); W.lineTo(x + band * 1.7, y); W.lineTo(x + band, y); W.fill() }
        W.restore()
      }
    }
    else {
      // un tract : un mot d'ordre sur des bandes
      W.fillStyle = p.acc
      for (let i = 0; i < lines.length; i++) { const w = Math.min(box.w * 0.94, W.measureText(lines[i]).width + size * 0.6); W.fillRect(mid - w / 2, start + i * size * 1.18 - size * 0.86, w, size * 1.08) }
    }
    W.font = FONT(size); W.fillStyle = p.plain === 2
      ? p.bk
      : p.ink
    lines.forEach((l, i) => W.fillText(l, mid, start + i * size * 1.18))
  }
  function drawWall() {
    const p = target; const img = p.portrait
      ? image(p.portrait)
      : null
    W.setTransform(dpr, 0, 0, dpr, 0, 0)
    W.fillStyle = '#7a4636'; W.fillRect(0, 0, width, height)
    W.fillStyle = '#5c3328'
    for (let y = 0, r = 0; y < height; y += 24, r++) {
      W.fillRect(0, y, width, 3); for (let bx = r % 2
        ? 0
        : 32; bx < width; bx += 64) W.fillRect(bx, y, 3, 24)
    }
    W.fillStyle = p.bk; W.fillRect(box.x, box.y, box.w, box.h)
    const foot = box.h * 0.08
    const signed = () => { W.fillStyle = p.acc; W.fillRect(box.x, box.y + box.h - foot, box.w, foot); W.fillStyle = p.bk; W.textAlign = 'center'; W.font = FONT(foot * 0.42); W.fillText(p.sign, box.x + box.w / 2, box.y + box.h - foot * 0.34) }
    face = null
    if (!img) {
      drawPlain(p, box.y, box.h - foot)
      return signed()
    }
    const s = sloganLayout(target); const top = s.lines.at(-1).y + s.size * 0.5
    W.fillStyle = p.acc; W.fillRect(box.x + 10, top, box.w - 20, box.y + box.h - foot - top)
    if (img.width) {
      const k = Math.min((box.w - 20) / img.width, (box.y + box.h - foot - top) / img.height); face = {
        x: box.x + (box.w - img.width * k) / 2,
        y: box.y + box.h - foot - img.height * k,
        w: img.width * k,
        h: img.height * k,
      }; W.drawImage(img, face.x, face.y, face.w, face.h)
    }
    W.fillStyle = p.ink; W.textAlign = 'left'; W.font = FONT(s.size)
    for (const l of s.lines) W.fillText(l.t, l.x, l.y)
    signed()
  }
  // trace la forme demandée : sur le masque (pleine) et sur le guide (pointillés)
  // découpe la forme demandée dans le masque
  function shape(ctx, turned = 0) {
    const x = obj
    if (!x || x.free)
      return
    ctx.lineCap = ctx.lineJoin = 'round'
    if (x.strike || x.insert) {
      const s = sloganLayout(target)
      ctx.font = FONT(s.size); W.font = FONT(s.size)
      for (const l of s.lines) {
        const needle = x.strike || x.insert.at; const i = l.t.indexOf(needle)
        if (i < 0)
          continue
        const x0 = l.x + W.measureText(l.t.slice(0, i)).width; const w = W.measureText(needle).width; const mid = l.y - s.size * 0.36
        if (x.strike) { ctx.beginPath(); ctx.lineWidth = s.size * 0.34; ctx.moveTo(x0, mid + s.size * 0.12); ctx.lineTo(x0 + w, mid - s.size * 0.12); ctx.stroke() }
        else {
        // la lettre en grand, avec un chevron qui montre où elle s'insère
          const cx = x0 + w
          ctx.font = FONT(s.size * 1.7); ctx.textAlign = 'center'; ctx.fillText(x.insert.letter, cx, l.y + s.size * 2)
          ctx.beginPath(); ctx.lineWidth = s.size * 0.16; ctx.moveTo(cx - s.size * 0.3, l.y + s.size * 0.5); ctx.lineTo(cx, l.y + s.size * 0.08); ctx.lineTo(cx + s.size * 0.3, l.y + s.size * 0.5); ctx.stroke()
        }
        break
      }
      return
    }
    const size = (fit(x)?.size || box.w * (x.size || 0.6)) * zoom; const cx = box.x + box.w * spot.x; const cy = box.y + box.h * spot.y
    ctx.save(); turn(ctx, cx, cy, turned)
    draw(ctx, x, size, cx, cy)
    ctx.restore()
  }
  const turn = (ctx, cx, cy, by) => { ctx.translate(cx, cy); ctx.rotate(by); ctx.translate(-cx, -cy) }
  function draw(ctx, x, size, cx, cy) {
    if (x.text) {
      let f = size * 0.5
      ctx.font = FONT(f, x.font); while (f > 8 && Math.max(...x.text.map(t => ctx.measureText(t).width)) > size) ctx.font = FONT(--f, x.font)
      ctx.textAlign = 'center'
      const lead = x.font ? 1.15 : 0.98
      x.text.forEach((t, i) => ctx.fillText(t, cx, cy + f * 0.36 + (i - (x.text.length - 1) / 2) * f * lead))
      return
    }
    const path = new Path2D(); path.addPath(new Path2D(x.d), new DOMMatrix().translate(cx - size / 2, cy - size / 2).scale(size / 100))
    if (x.line) { ctx.lineWidth = Math.max(16, size * x.line / 100); ctx.stroke(path) }
    else {
      ctx.fill(path, 'evenodd')
    }
  }
  const scratch = document.createElement('canvas'); const X = scratch.getContext('2d')
  // la plaque de carton, trouée à la forme
  function drawGuide() {
    const stamp = (by) => {
      M.setTransform(1, 0, 0, 1, 0, 0); M.clearRect(0, 0, mask.width, mask.height); M.setTransform(dpr, 0, 0, dpr, 0, 0)
      M.strokeStyle = M.fillStyle = '#000'; shape(M, by)
    }
    stamp(0)
    G.setTransform(1, 0, 0, 1, 0, 0); G.clearRect(0, 0, guide.width, guide.height); sheet = null
    if (!obj)
      return
    const a = M.getImageData(0, 0, mask.width, mask.height).data
    let x0 = mask.width; let y0 = mask.height; let x1 = 0; let y1 = 0
    for (let y = 0; y < mask.height; y += 3) {
      for (let x = 0; x < mask.width; x += 3) {
        if (a[(y * mask.width + x) * 4 + 3] > 60) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
      }
    }
    if (x1 <= x0)
      return
    const pad = 26 * dpr
    const fixed = !!(obj.strike || obj.insert)
    sheet = {
      x: x0 - pad,
      y: y0 - pad,
      w: x1 - x0 + 2 * pad,
      h: y1 - y0 + 2 * pad,
      // le centre de rotation est celui de la forme
      cx: fixed
        ? (x0 + x1) / 2
        : (box.x + box.w * spot.x) * dpr,
      cy: fixed
        ? (y0 + y1) / 2
        : (box.y + box.h * spot.y) * dpr,
      angle: fixed ? 0 : angle,
    }
    if (sheet.angle)
      stamp(sheet.angle)
    G.globalAlpha = placing ? 0.82 : 1
    card(G, '#b8935f')
    // bord de découpe sombre : la forme élargie d'un trait, puis évidée
    scratch.width = mask.width; scratch.height = mask.height
    for (let i = 0; i < 8; i++) X.drawImage(mask, Math.cos(i * Math.PI / 4) * 2 * dpr, Math.sin(i * Math.PI / 4) * 2 * dpr)
    X.globalCompositeOperation = 'source-in'; X.fillStyle = '#4a3218'; X.fillRect(0, 0, scratch.width, scratch.height); X.globalCompositeOperation = 'source-over'
    G.drawImage(scratch, 0, 0)
    G.globalCompositeOperation = 'destination-out'; G.globalAlpha = 1; G.drawImage(mask, 0, 0); G.globalCompositeOperation = 'source-over'
    // adhésifs aux coins : ce sont aussi les poignées pour agrandir et tourner
    G.fillStyle = 'rgba(255,240,190,.92)'; G.strokeStyle = 'rgba(74,50,24,.55)'; G.lineWidth = dpr
    for (const [x, y, r] of corners()) {
      G.save(); G.translate(x, y); G.rotate(r + sheet.angle); G.fillRect(-19 * dpr, -8 * dpr, 38 * dpr, 16 * dpr)
      if (placing && !fixed) {
        G.strokeRect(-19 * dpr, -8 * dpr, 38 * dpr, 16 * dpr)
        G.beginPath(); G.moveTo(-7 * dpr, 0); G.lineTo(7 * dpr, 0); G.moveTo(-3 * dpr, -3 * dpr); G.lineTo(-7 * dpr, 0); G.lineTo(-3 * dpr, 3 * dpr); G.moveTo(3 * dpr, -3 * dpr); G.lineTo(7 * dpr, 0); G.lineTo(3 * dpr, 3 * dpr); G.stroke()
      }
      G.restore()
    }
  }
  function card(ctx, fill) {
    ctx.save(); turn(ctx, sheet.cx, sheet.cy, sheet.angle)
    ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(sheet.x, sheet.y, sheet.w, sheet.h, 8 * dpr); ctx.fill()
    ctx.restore()
  }
  // les quatre coins, tournés, ramenés dans l'écran pour rester attrapables
  function corners() {
    const cos = Math.cos(sheet.angle); const sin = Math.sin(sheet.angle); const edge = 14 * dpr
    return [
      [0, 0, -0.7],
      [1, 0, 0.7],
      [0, 1, 0.7],
      [1, 1, -0.7],
    ].map(([i, j, r]) => {
      const dx = sheet.x + sheet.w * i - sheet.cx; const dy = sheet.y + sheet.h * j - sheet.cy
      return [
        Math.max(edge, Math.min(mask.width - edge, sheet.cx + dx * cos - dy * sin)),
        Math.max(edge, Math.min(mask.height - edge, sheet.cy + dx * sin + dy * cos)),
        r,
      ]
    })
  }
  const keep = document.createElement('canvas'); const K = keep.getContext('2d')
  const leaky = document.createElement('canvas'); const Y = leaky.getContext('2d')
  // un pochoir ne plaque jamais parfaitement : la découpe, plus un voile au bord et quelques bavures
  function leak() {
    leaky.width = mask.width; leaky.height = mask.height
    Y.drawImage(mask, 0, 0)
    Y.globalAlpha = 0.07
    for (let i = 0; i < 8; i++) Y.drawImage(mask, Math.cos(i * Math.PI / 4) * 2.5 * dpr, Math.sin(i * Math.PI / 4) * 2.5 * dpr)
    const w = mask.width; const a = M.getImageData(0, 0, w, mask.height).data; const edge = []; const step = Math.round(3 * dpr)
    for (let y = step; y < mask.height - step; y += step) {
      for (let x = step; x < w - step; x += step) {
        const on = (dx, dy) => a[((y + dy) * w + x + dx) * 4 + 3] > 100
        if (on(0, 0) && !(on(step, 0) && on(-step, 0) && on(0, step) && on(0, -step)))
          edge.push([x, y])
      }
    }
    Y.fillStyle = '#000'
    for (let n = Math.min(14, Math.ceil(edge.length / 12)); n > 0; n--) {
      const [x, y] = edge[Math.floor(Math.random() * edge.length)]
      Y.globalAlpha = 0.35 + Math.random() * 0.45
      for (let i = 0; i < 26; i++) { const t = Math.random() * 6.283; const r = Math.random() ** 1.6 * 7 * dpr; Y.fillRect(x + Math.cos(t) * r, y + Math.sin(t) * r, 1.6 * dpr, 1.6 * dpr) }
    }
    Y.globalAlpha = 1
    return leaky
  }
  /** L'état de l'affiche avant le prochain geste, pour « Annuler » (dix au plus). */
  function push() {
    const copy = document.createElement('canvas'); copy.width = art.width; copy.height = art.height
    copy.getContext('2d').drawImage(art, 0, 0)
    past.push(copy)
    if (past.length > 10)
      past.shift()
  }
  function wipe() {
    P.setTransform(1, 0, 0, 1, 0, 0); P.clearRect(0, 0, paint.width, paint.height); drips = []; dens.clear(); wet = false
  }
  // pose la peinture fraîche sur l'affiche : à travers le trou seulement pour un pochoir collé
  function commit() {
    if (!wet)
      return
    push()
    scratch.width = paint.width; scratch.height = paint.height
    X.drawImage(paint, 0, 0)
    if (obj && !placing && sheet) {
      keep.width = paint.width; keep.height = paint.height
      K.fillStyle = '#000'; K.fillRect(0, 0, keep.width, keep.height)
      K.globalCompositeOperation = 'destination-out'; card(K, '#000'); K.globalCompositeOperation = 'source-over'
      K.drawImage(leak(), 0, 0)
      X.globalCompositeOperation = 'destination-in'; X.drawImage(keep, 0, 0); X.globalCompositeOperation = 'source-over'
    }
    A.drawImage(scratch, 0, 0)
    wipe()
  }
  // le carton s'en va avec sa peinture
  function lift(then) {
    G.setTransform(1, 0, 0, 1, 0, 0); G.globalCompositeOperation = 'source-atop'; G.drawImage(paint, 0, 0); G.globalCompositeOperation = 'source-over'
    commit()
    lifting = true; guide.classList.add('lift')
    timers.push(setTimeout(() => { guide.classList.remove('lift'); G.clearRect(0, 0, guide.width, guide.height); lifting = false; then() }, 700))
  }
  /** La part du trou couverte de peinture, pour les étoiles. */
  function measure() {
    const step = Math.max(2, Math.round(3 * dpr)); const a = M.getImageData(0, 0, mask.width, mask.height).data; const b = P.getImageData(0, 0, paint.width, paint.height).data
    let need = 0; let hit = 0
    for (let y = 0; y < mask.height; y += step) {
      for (let x = 0; x < mask.width; x += step) {
        const i = (y * mask.width + x) * 4 + 3
        if (a[i] > 100) {
          need++; if (b[i] > 60)
            hit++
        }
      }
    }
    cover = need
      ? hit / need
      : 0
  }
  function notify() {
    // le carton à l'écran, pour que ses boutons le suivent
    let frame = null
    if (sheet && obj && !lifting) {
      const ys = corners().map(c => c[1] / dpr)
      frame = {
        x: Math.round(sheet.cx / dpr),
        top: Math.round(Math.min(...ys)),
        bottom: Math.round(Math.max(...ys)),
      }
    }
    const state = {
      mode: !obj || lifting
        ? 'free'
        : placing ? 'place' : 'stuck',
      card: frame,
      shaking: shaking > 0,
      canUndo: wet || past.length > 0,
    }
    const key = JSON.stringify(state)
    if (key !== sent) {
      sent = key
      if (!held)
        point()
      opts.onState(state)
    }
  }
  function reset() {
    past.length = 0; painted = 0; spraying = null
    wipe()
    A.setTransform(1, 0, 0, 1, 0, 0); A.clearRect(0, 0, art.width, art.height)
    drawWall(); home(); drawGuide(); notify()
  }
  function resize() {
    const w0 = stage.clientWidth; const h0 = stage.clientHeight
    if (!w0 || !h0 || !target || (w0 === width && h0 === height))
      return
    // même affiche, fenêtre changée (téléphone tourné, colonne repliée) : la peinture suit
    const kept = width
      ? {
          box,
          dpr,
          layers: [art, paint].map((c) => { const k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); return k }),
        }
      : null
    dpr = Math.min(devicePixelRatio, 2); width = w0; height = h0
    for (const c of [wall, art, paint, guide, mask]) { c.width = width * dpr; c.height = height * dpr }
    const w = Math.min(width - 16, (height - 16) * 0.68)
    box = {
      w,
      h: Math.min(height - 16, w / 0.6),
      x: (width - w) / 2,
      y: 8,
    }
    restCan()
    past.length = 0
    if (!kept)
      return reset()
    const k = box.w / kept.box.w
    for (const [i, ctx] of [A, P].entries()) {
      const c = kept.layers[i]; const size = k * dpr / kept.dpr
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.drawImage(c, (box.x - kept.box.x * k) * dpr, (box.y - kept.box.y * k) * dpr, c.width * size, c.height * size)
    }
    spraying = null; held = null; sound(false); drips = []; dens.clear()
    drawWall(); drawGuide(); notify()
  }
  const placeCan = (x, y, rest = false) => {
    can.classList.toggle('tags__can--rest', rest)
    can.style.transform = `translate(${x}px,${y}px)`
  }
  /** Au repos, la bombe ne dépasse que du bas : elle ne cache ni le pochoir ni la signature. */
  const restCan = () => placeCan(stage.clientWidth - 58, stage.clientHeight - 40, true)
  function spray(x, y, amount) {
    const R = CAPS[cap][0]
    P.save(); P.setTransform(dpr, 0, 0, dpr, 0, 0); P.fillStyle = color
    // cœur opaque et bord qui mouchette : le débit est franc
    P.globalAlpha = 0.5; P.beginPath(); P.arc(x, y, R * 0.62, 0, 7); P.fill()
    P.globalAlpha = 0.85
    for (let i = 0; i < R * 4 * amount; i++) { const a = Math.random() * 6.283; const r = Math.random() ** 0.65 * R * 1.12; const s = 1 + Math.random() * 1.8; P.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, s, s) }
    P.restore()
    wet = true
    const cell = R * 0.8; const key = `${color + Math.round(x / cell)},${Math.round(y / cell)}`; const d = (dens.get(key) || 0) + amount
    dens.set(key, d)
    if (d > 6 && drips.length < 90) {
      dens.set(key, -4)
      for (let n = 0; n < (cap === 2
        ? 2
        : 1); n++) {
        drips.push({
          x: x + (Math.random() - 0.5) * R,
          y: y + R * 0.4,
          v: 150 + Math.random() * 170,
          r: 2.5 + Math.random() * R * 0.13,
          len: 40 + Math.random() * 130,
          color,
        })
      }
    }
  }
  function flow(dt) {
    P.save(); P.setTransform(dpr, 0, 0, dpr, 0, 0)
    for (const d of drips) {
      const step = Math.min(d.len, d.v * dt)
      P.fillStyle = d.color; P.fillRect(d.x - d.r / 2, d.y, d.r, step + 1)
      d.y += step; d.len -= step; d.v *= 1 - 1.1 * dt
      if (d.len <= 0.5 || d.v < 12) { P.beginPath(); P.arc(d.x, d.y, d.r * 0.85, 0, 7); P.fill(); d.len = 0 }
    }
    P.restore()
    drips = drips.filter(d => d.len > 0)
  }

  // sons fabriqués sur le mixage du jeu : souffle de la bombe, et la bille qui cogne
  const audio = opts.audio
  let hiss, noise, source
  function prepare() {
    if (!audio || noise)
      return
    const ac = audio.ctx
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    source = ac.createBufferSource(); source.buffer = noise; source.loop = true
    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2800
    hiss = ac.createGain(); hiss.gain.value = 0
    source.connect(f).connect(hiss).connect(audio.destination); source.start()
  }
  function sound(active) {
    prepare(); if (hiss) {
      hiss.gain.setTargetAtTime(active
        ? (0.1 + cap * 0.04) * audio.volume
        : 0, audio.ctx.currentTime, 0.02)
    }
  }
  function clack() {
    if (!audio)
      return
    prepare()
    const a = audio.ctx; const t = a.currentTime
    // le choc métallique de la bille : deux partiels aigus très courts et un claquement
    for (const [f, v] of [
      [1850 + Math.random() * 250, 0.35],
      [3900 + Math.random() * 500, 0.2],
    ]) {
      const o = a.createOscillator(); const g = a.createGain(); o.type = 'triangle'; o.frequency.value = f
      g.gain.setValueAtTime(v * audio.volume, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.08)
    }
  }
  /** La bombe s'agite et la bille cogne : changement de couleur ou de jet. */
  function shake() {
    shakeT = 0; shaking = 0.45
  }
  const at = (e) => {
    const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  function place(p) {
    spot = {
      x: (Math.max(0, Math.min(width, p.x)) - box.x) / box.w,
      y: (Math.max(0, Math.min(height, p.y)) - box.y) / box.h,
    }; drawGuide()
  }
  /** Le scotch sous le doigt, ou le carton : on tourne, ou on déplace sans saut. */
  function grab(p) {
    if (sheet && !obj.strike && !obj.insert) {
      const cx = sheet.cx / dpr; const cy = sheet.cy / dpr
      if (corners().some(([x, y]) => Math.hypot(x / dpr - p.x, y / dpr - p.y) < 30)) {
        return {
          turn: true,
          d: Math.max(20, Math.hypot(p.x - cx, p.y - cy)),
          a: Math.atan2(p.y - cy, p.x - cx),
          cx,
          cy,
          zoom,
          angle,
        }
      }
      const cos = Math.cos(-sheet.angle); const sin = Math.sin(-sheet.angle); const dx = p.x * dpr - sheet.cx; const dy = p.y * dpr - sheet.cy
      const x = sheet.cx + dx * cos - dy * sin; const y = sheet.cy + dx * sin + dy * cos
      if (x >= sheet.x && x <= sheet.x + sheet.w && y >= sheet.y && y <= sheet.y + sheet.h)
        return { dx: cx - p.x, dy: cy - p.y }
    }
    // un détournement ne bouge pas : le toucher le colle
    if (sheet && (obj.strike || obj.insert)) {
      const x = p.x * dpr; const y = p.y * dpr
      if (x >= sheet.x && x <= sheet.x + sheet.w && y >= sheet.y && y <= sheet.y + sheet.h)
        return { fixed: true }
    }
    return null
  }
  function drag(p) {
    if (held.fixed)
      return
    if (!held.turn)
      return place({ x: p.x + held.dx, y: p.y + held.dy })
    zoom = clampZoom(held.zoom * Math.hypot(p.x - held.cx, p.y - held.cy) / held.d)
    tilt(held.angle + Math.atan2(p.y - held.cy, p.x - held.cx) - held.a)
    drawGuide(); notify()
  }
  const clampZoom = z => Math.max(0.4, Math.min(2.5, z))
  // revient d'aplomb tout seul quand on en est proche
  const tilt = (a) => {
    angle = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.09
      ? 0
      : a
  }
  let held = null
  // deux doigts sur un carton pas encore collé : on l'écarte et on le tourne
  const fingers = new Map(); let pinch = null
  const span = () => {
    const [a, b] = [
      ...fingers.values(),
    ]; return {
      d: Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)),
      a: Math.atan2(b.y - a.y, b.x - a.x),
    }
  }
  const movable = () => obj && placing && !obj.strike && !obj.insert
  // tant que le carton n'est pas collé, le curseur dit ce que fait le geste
  function point(taken) {
    stage.style.cursor = !obj || !placing
      ? ''
      : taken?.turn
        ? 'nwse-resize'
        : taken?.fixed
          ? 'pointer'
          : !movable()
              ? 'default'
              : held ? 'grabbing' : 'grab'
  }
  stage.addEventListener('pointerdown', (e) => {
    if (lifting)
      return
    stage.setPointerCapture(e.pointerId)
    const p = at(e)
    fingers.set(e.pointerId, p)
    if (fingers.size === 2 && movable()) {
      held = null; spraying = null; sound(false); wipe()
      pinch = {
        ...span(),
        zoom,
        angle,
      }
      return
    }
    // un pochoir pas encore collé : on le déplace, on ne peint pas
    if (obj && placing) {
      let taken = grab(p)
      // à côté du carton, il suit quand même le doigt, sans sauter dessous
      if (!taken && movable() && sheet)
        taken = { dx: sheet.cx / dpr - p.x, dy: sheet.cy / dpr - p.y, outside: true }
      if (taken) {
        // la peinture fraîche passe sous le carton qu'on déplace
        commit()
        held = {
          ...taken,
          x: p.x,
          y: p.y,
          moved: false,
        }
        point(held)
      }
      return
    }
    // un trait libre chaque fois : « Annuler » les reprend un par un
    if (!obj)
      commit()
    spraying = { x: p.x, y: p.y, lx: p.x, ly: p.y }; placeCan(p.x + 14, p.y + 10)
    sound(true)
  }, on)
  stage.addEventListener('pointermove', (e) => {
    const p = at(e)
    if (fingers.has(e.pointerId))
      fingers.set(e.pointerId, p)
    if (pinch && fingers.size === 2) {
      const now = span()
      zoom = clampZoom(pinch.zoom * now.d / pinch.d)
      tilt(pinch.angle + now.a - pinch.a)
      drawGuide(); notify()
      return
    }
    if (held) {
      held.moved ||= Math.hypot(p.x - held.x, p.y - held.y) > 6
      if (held.moved)
        drag(p)
      return
    }
    if (obj && placing)
      return point(grab(p))
    placeCan(p.x + 14, p.y + 10); if (spraying) { spraying.x = p.x; spraying.y = p.y }
  }, on)
  const stop = (e) => {
    const tap = held && !held.moved && !held.outside && e?.type === 'pointerup'
    if (e)
      fingers.delete(e.pointerId)
    else
      fingers.clear()
    if (fingers.size < 2)
      pinch = null
    held = null; if (spraying) { spraying = null; sound(false) }
    if (e?.pointerType !== 'mouse')
      restCan()
    if (tap)
      opts.onTap()
    point()
    notify()
  }
  stage.addEventListener('pointerup', stop, on); stage.addEventListener('pointercancel', stop, on)
  stage.addEventListener('pointerleave', restCan, on)
  stage.addEventListener('wheel', (e) => {
    if (!movable())
      return
    e.preventDefault()
    if (e.shiftKey) {
      angle += Math.sign(e.deltaY || e.deltaX) * 0.09
    }
    else {
      zoom = clampZoom(zoom * (e.deltaY < 0
        ? 1.08
        : 1 / 1.08))
    }
    drawGuide(); notify()
  }, { passive: false, signal: events.signal })
  let last = performance.now()
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now
    if (spraying && !lifting) {
      const R = CAPS[cap][0]; const n = Math.max(1, Math.ceil(Math.hypot(spraying.x - spraying.lx, spraying.y - spraying.ly) / (R * 0.3)))
      for (let i = 1; i <= n; i++) spray(spraying.lx + (spraying.x - spraying.lx) * i / n, spraying.ly + (spraying.y - spraying.ly) * i / n, dt * 60 / n)
      spraying.lx = spraying.x; spraying.ly = spraying.y
      // assez de peinture pour dire que le mur est ruiné
      if (painted < 0.7) {
        painted += dt
        if (painted >= 0.7)
          opts.onPaint()
      }
    }
    flow(dt)
    if (shaking > 0) { shaking -= dt; shakeT -= dt; if (shakeT <= 0) { clack(); shakeT = 0.16 } }
    notify()
    raf = requestAnimationFrame(frame)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(stage)
  raf = requestAnimationFrame(frame)

  return {
  /** Change d'affiche : le mur est neuf. */
    async load(next, stencil) {
      target = next; obj = stencil && !stencil.free
        ? stencil
        : null; placing = !!obj
      const img = next.portrait
        ? image(next.portrait)
        : null
      await Promise.all([
        img?.decode().catch(() => {}),
        ...opts.fonts.map(f => document.fonts.load(`40px "${f}"`).catch(() => {})),
      ])
      if (dead)
        return
      width = 0; resize()
    },
    /** Change de pochoir à tout moment (`free` : aucun) ; la peinture passée reste. */
    async choose(stencil) {
      if (stencil.font)
        await document.fonts.load(`40px "${stencil.font}"`, stencil.text.join(' ')).catch(() => {})
      if (dead || lifting)
        return
      spraying = null; held = null; sound(false)
      commit()
      obj = stencil.free ? null : stencil; placing = !!obj
      home(); drawGuide(); notify()
    },
    /** Le carton est collé : le jet ne passe plus que par le trou. */
    stick() { commit(); placing = false; drawGuide(); notify() },
    /** Retire le pochoir collé, quoi qu'on ait peint, et rend la part du trou couverte. */
    peel(then) {
      if (lifting || !obj)
        return
      spraying = null; sound(false)
      const covered = wet
        ? (measure(), cover)
        : 0
      lift(() => { obj = null; placing = false; drawGuide(); notify(); then(covered) })
      notify()
    },
    /** La signature : un appui, et elle est sur l'affiche, dans la couleur choisie. */
    stamp() {
      if (!obj)
        return
      commit(); push()
      scratch.width = mask.width; scratch.height = mask.height
      X.drawImage(mask, 0, 0)
      X.globalCompositeOperation = 'source-in'; X.fillStyle = color; X.fillRect(0, 0, scratch.width, scratch.height); X.globalCompositeOperation = 'source-over'
      A.drawImage(scratch, 0, 0)
      obj = null; placing = false; drawGuide(); notify()
    },
    /** Annule le dernier geste : le trait encore frais, sinon le précédent. */
    undo() {
      if (wet) {
        wipe()
      }
      else if (past.length) {
        A.setTransform(1, 0, 0, 1, 0, 0); A.clearRect(0, 0, art.width, art.height); A.drawImage(past.pop(), 0, 0)
      }
      notify()
    },
    /** Rend l'affiche neuve ; « Annuler » la fait revenir. */
    clear() {
      commit(); push()
      A.setTransform(1, 0, 0, 1, 0, 0); A.clearRect(0, 0, art.width, art.height)
      notify()
    },
    shake,
    /** Un autre écran passe devant : la bombe se tait. */
    hush: () => stop(),
    /** L'affiche telle qu'elle est, en JPEG léger pour la galerie. */
    snapshot() {
      commit()
      const k = Math.min(1, 720 / Math.max(wall.width, wall.height))
      const out = document.createElement('canvas'); out.width = Math.round(wall.width * k); out.height = Math.round(wall.height * k)
      const o = out.getContext('2d')
      for (const layer of [wall, art, paint]) o.drawImage(layer, 0, 0, out.width, out.height)
      return out.toDataURL('image/jpeg', 0.82)
    },
    color(value) { color = value },
    cap(value) { cap = value },
    dispose() {
      dead = true
      cancelAnimationFrame(raf)
      timers.forEach(clearTimeout)
      events.abort()
      observer.disconnect()
      if (hiss) {
        // un fondu très court : couper net claque dans le haut-parleur
        const end = audio.ctx.currentTime + 0.12
        hiss.gain.cancelScheduledValues(0); hiss.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.02)
        source.stop(end); setTimeout(() => hiss.disconnect(), 200)
      }
    },
  }
}
