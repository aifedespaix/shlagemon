import { COMBO_WINDOW_MS, comboMultiplier, WAVE_DURATION_MS } from '~/utils/laboratoryRun'

/**
 * Combo de tirs du laboratoire : chaque astéroïde détruit en moins de
 * `COMBO_WINDOW_MS` après le précédent prolonge la série ; un tir dans le vide
 * ou un silence trop long la remet à zéro.
 */
export function useLaboratoryCombo() {
  const combo = ref(0)
  const lastKillAt = ref(0)
  const now = ref(Date.now())

  const multiplier = computed(() => comboMultiplier(combo.value))
  /** Part de la fenêtre restante (1 → 0), pour la jauge de combo. */
  const remainingRatio = computed(() => {
    if (combo.value === 0)
      return 0
    return Math.max(0, 1 - (now.value - lastKillAt.value) / COMBO_WINDOW_MS)
  })

  function registerKill(at = Date.now()): number {
    if (at - lastKillAt.value > COMBO_WINDOW_MS)
      combo.value = 0
    combo.value += 1
    lastKillAt.value = at
    now.value = at
    return multiplier.value
  }

  function registerMiss() {
    combo.value = 0
  }

  function tick(at = Date.now()) {
    now.value = at
    if (combo.value > 0 && at - lastKillAt.value > COMBO_WINDOW_MS)
      combo.value = 0
  }

  let frozenAt: number | null = null

  /** Dialogue ou pause : le temps du combo s'arrête. */
  function freeze(at = Date.now()) {
    if (frozenAt === null)
      frozenAt = at
  }

  /** Fin de la pause : la fenêtre du combo reprend où elle s'était arrêtée. */
  function thaw(at = Date.now()) {
    if (frozenAt === null)
      return
    lastKillAt.value += at - frozenAt
    now.value = at
    frozenAt = null
  }

  function reset() {
    combo.value = 0
    frozenAt = null
  }

  return {
    combo,
    multiplier,
    remainingRatio,
    registerKill,
    registerMiss,
    tick,
    freeze,
    thaw,
    reset,
  }
}

/**
 * Vague d'astéroïdes qui précède un légendaire : N astéroïdes à détruire avant
 * la fin du temps.
 */
export function useLaboratoryWave() {
  const active = ref(false)
  const kills = ref(0)
  const target = ref(0)
  const endsAt = ref(0)
  const now = ref(Date.now())

  const remainingSeconds = computed(() => Math.max(0, Math.ceil((endsAt.value - now.value) / 1000)))

  function start(goal: number, at = Date.now(), duration = WAVE_DURATION_MS) {
    active.value = true
    kills.value = 0
    target.value = goal
    endsAt.value = at + duration
    now.value = at
  }

  function addKills(count: number) {
    if (active.value)
      kills.value += count
  }

  /** Renvoie l'issue de la vague si elle vient de se terminer. */
  function tick(at = Date.now()): 'success' | 'failed' | null {
    now.value = at
    if (!active.value)
      return null
    if (kills.value >= target.value)
      return 'success'
    if (at >= endsAt.value)
      return 'failed'
    return null
  }

  function stop() {
    active.value = false
    kills.value = 0
  }

  return {
    active,
    kills,
    target,
    remainingSeconds,
    start,
    addKills,
    tick,
    stop,
  }
}
