/* eslint-disable style/max-statements-per-line -- génération compacte, reprise du prototype */
/**
 * Sons et musiques de l'infiltration, fabriqués en direct sur le mixage du jeu.
 * Un volume à 0 coupe les effets ou la musique.
 */
export function createRaidSound(ac, destination, sfxVolume, musicVolume) {
  let timer; let track = 0; let step = 0; let next = 0
  const out = ac.createGain()
  out.gain.value = sfxVolume
  out.connect(destination)
  const musicGain = ac.createGain()
  musicGain.gain.value = 0.28 * musicVolume
  musicGain.connect(destination)
  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  // une note : forme d'onde, fréquence de départ et d'arrivée, durée, volume
  function tone(type, f0, f1, dur, vol, when = 0, dest = out) {
    const t = ac.currentTime + when; const o = ac.createOscillator(); const g = ac.createGain()
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.02)
  }
  function burst(kind, freq, dur, vol, when = 0, dest = out) {
    const t = ac.currentTime + when; const s = ac.createBufferSource(); const f = ac.createBiquadFilter(); const g = ac.createGain()
    s.buffer = noise; f.type = kind; f.frequency.value = freq
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.02)
  }
  // une voix qui dit « ho ? » : une dent de scie passée par deux formants de voyelle « o »
  function huh(pitch = 150) {
    const t = ac.currentTime; const o = ac.createOscillator(); const g = ac.createGain()
    o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch, t); o.frequency.linearRampToValueAtTime(pitch * 0.92, t + 0.1); o.frequency.exponentialRampToValueAtTime(pitch * 1.9, t + 0.4)
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.9, t + 0.04); g.gain.setValueAtTime(0.9, t + 0.3); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45)
    for (const f of [430, 820]) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 7; o.connect(b).connect(g) }
    g.connect(out); o.start(t); o.stop(t + 0.5)
  }
  const FX = {
    step: () => burst('lowpass', 500, 0.07, 0.25),
    push: () => { burst('bandpass', 260, 0.3, 0.9); tone('square', 90, 60, 0.18, 0.12) },
    roll: () => { burst('lowpass', 180, 0.7, 1.2); tone('sine', 70, 45, 0.7, 0.35) },
    knock: () => { tone('square', 300, 60, 0.25, 0.3); burst('highpass', 1800, 0.12, 0.5); tone('sine', 900, 1500, 0.2, 0.15, 0.15) },
    cape: () => [523, 659, 784, 1047].forEach((f, i) => tone('sine', f, f * 1.02, 0.35, 0.18, i * 0.07)),
    flash: () => { tone('sine', 400, 4200, 0.25, 0.2); burst('highpass', 3000, 0.5, 0.6, 0.2) },
    iem: () => { tone('sawtooth', 900, 30, 0.8, 0.3); tone('square', 120, 40, 0.8, 0.15); burst('bandpass', 1200, 0.3, 0.4) },
    huh: () => huh(130 + Math.random() * 60),
    bark: () => [0, 0.17].forEach((w) => { tone('sawtooth', 420, 140, 0.11, 0.35, w); burst('bandpass', 900, 0.09, 0.5, w) }),
    alert: () => { tone('square', 880, 880, 0.09, 0.16); tone('square', 1175, 1175, 0.09, 0.16, 0.12) },
    lose: () => { for (let i = 0; i < 3; i++) tone('sawtooth', 500, 900, 0.22, 0.22, i * 0.24); [392, 330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.97, 0.35, 0.3, 0.8 + i * 0.22)) },
    win: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.22, 0.28, i * 0.11)),
  }
  // trois morceaux en boucle : tempo, basse (16 pas), mélodie (16 pas), charleston
  const n = s => s === null
    ? 0
    : 110 * 2 ** (s / 12)
  const _ = null
  const TRACKS = [
    {
      bpm: 96,
      bass: [
        0,
        _,
        _,
        0,
        _,
        _,
        3,
        _,
        0,
        _,
        _,
        0,
        5,
        _,
        3,
        _,
      ],
      lead: [
        _,
        _,
        24,
        _,
        _,
        27,
        _,
        _,
        _,
        _,
        31,
        _,
        30,
        _,
        _,
        _,
      ],
      hat: 4,
    },
    {
      bpm: 112,
      bass: [
        -2,
        _,
        -2,
        _,
        1,
        _,
        _,
        -2,
        -4,
        _,
        -4,
        _,
        1,
        _,
        0,
        _,
      ],
      lead: [
        22,
        _,
        _,
        25,
        _,
        _,
        29,
        _,
        20,
        _,
        _,
        25,
        _,
        24,
        _,
        _,
      ],
      hat: 2,
    },
    {
      bpm: 132,
      bass: [
        0,
        0,
        12,
        0,
        3,
        3,
        15,
        3,
        5,
        5,
        17,
        5,
        7,
        7,
        10,
        7,
      ],
      lead: [
        24,
        _,
        27,
        _,
        31,
        _,
        27,
        _,
        29,
        _,
        32,
        _,
        31,
        29,
        27,
        26,
      ],
      hat: 2,
    },
  ]
  function tick() {
    const t = TRACKS[track]; const dur = 60 / t.bpm / 4
    if (next < ac.currentTime)
      next = ac.currentTime + 0.05
    while (next < ac.currentTime + 0.25) {
      const i = step % 16; const when = next - ac.currentTime
      if (t.bass[i] !== null)
        tone('triangle', n(t.bass[i]) / 2, n(t.bass[i]) / 2, dur * 1.8, 0.7, when, musicGain)
      if (t.lead[i] !== null)
        tone('square', n(t.lead[i]), n(t.lead[i]), dur * 2.5, 0.09, when, musicGain)
      if (i % t.hat === t.hat / 2)
        burst('highpass', 7000, 0.04, 0.25, when, musicGain)
      step++; next += dur
    }
  }
  const stop = () => {
    clearInterval(timer)
    timer = 0
  }
  return {
    play(name) {
      if (sfxVolume > 0)
        FX[name]()
    },
    music(i) {
      stop()
      if (musicVolume <= 0)
        return
      track = i % TRACKS.length
      step = 0
      timer = setInterval(tick, 60)
    },
    stop,
    get playing() { return !!timer },
    close() {
      stop()
      out.disconnect()
      musicGain.disconnect()
    },
  }
}
