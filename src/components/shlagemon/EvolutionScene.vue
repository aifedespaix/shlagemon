<script setup lang="ts">
import { useTapGuard } from '~/composables/useTapGuard'
import { burstSweep, expressEvolutionSfx, expressJingle, gatherArp, heartbeat, pulseTone, revealChord } from '~/utils/celebrationSound'
import { pickEvolutionVariant } from '~/utils/evolutionVariants'

/**
 * Écran d'évolution plein écran : silhouette qui pulse, éclats qui explosent
 * puis se rassemblent, un seul flash, nouvelle forme. La première évolution
 * d'une série joue la scène complète, les suivantes un bandeau express. Avec
 * « réduire les animations » : carte statique sans flash ni mouvement.
 */
const store = useEvolutionStore()
const audio = useAudioStore()
const reduced = useReducedMotion()
const { t } = useI18n()

const dlg = ref<HTMLDialogElement | null>(null)
const arena = ref<HTMLElement | null>(null)
const sprite = ref<HTMLElement | null>(null)
const ring = ref<HTMLElement | null>(null)
const flashEl = ref<HTMLElement | null>(null)
const glow = ref<HTMLElement | null>(null)
const wave = ref<HTMLElement | null>(null)
const miniOld = ref<HTMLElement | null>(null)
const miniNew = ref<HTMLElement | null>(null)
const miniRing = ref<HTMLElement | null>(null)
const glowColor = ref('#e0508a')

const showNew = ref(false)
const silhouette = ref(false)
const hidden = ref(false)
const done = ref(false)
const canSkip = ref(false)
const message = ref('')
const sc = computed(() => store.scene)
const isExpress = computed(() => !!sc.value?.express && !reduced.value)
const isStatic = computed(() => reduced.value)
/** Compteur de la série, absent pour une évolution isolée. */
const counter = computed(() => sc.value && sc.value.total > 1
  ? t('components.shlagemon.EvolutionScene.counter', { current: sc.value.rank, total: sc.value.total })
  : '')

/** Durée de la montée en tension (ms). */
const BUILD_MS = 5200
/** Bandeau express : moment de la révélation puis temps de lecture (ms). */
const EXPRESS_REVEAL_MS = 750
const EXPRESS_HOLD_MS = 1900

let token = 0
let skipResolve: (() => void) | null = null
let skipped = false
const particles: HTMLElement[] = []

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms)
    skipResolve = () => {
      clearTimeout(timer)
      resolve()
    }
  })
}

function check(id: number) {
  if (id !== token || skipped)
    throw new Error('skip')
}

function anim(el: Element | null, kf: Keyframe[], opts: KeyframeAnimationOptions) {
  return el?.animate(kf, { fill: 'forwards', easing: 'ease-in-out', ...opts }).finished ?? Promise.resolve()
}

function clearParticles() {
  particles.splice(0).forEach(p => p.remove())
}

function flash(ms = 260) {
  void anim(flashEl.value, [
    { opacity: 0 },
    { opacity: 0.95, offset: 0.2 },
    { opacity: 0 },
  ], { duration: ms })
}

/** Éclats colorés qui partent de l'ancienne forme et de la nouvelle. */
function sparks(target: HTMLElement | null, colors: readonly string[], shape: string) {
  if (!target)
    return
  for (let n = 0; n < 18; n++) {
    const q = document.createElement('div')
    const size = 6 + Math.random() * 7
    q.style.cssText = `position:absolute;left:50%;top:50%;width:${size}px;height:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px;background:${colors[n % 3]};border-radius:${shape};pointer-events:none;z-index:2`
    target.appendChild(q)
    particles.push(q)
    const a = n / 18 * Math.PI * 2
    const r = 60 + Math.random() * 45
    q.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) rotate(220deg) scale(.2)`, opacity: 0 },
    ], { duration: 700 + Math.random() * 300, fill: 'forwards', easing: 'cubic-bezier(.15,.8,.3,1)' })
  }
}

/** Version courte d'une série : l'ancienne forme vibre, la nouvelle jaillit. */
async function playExpress(id: number, names: { from: string, to: string }, variant: ReturnType<typeof pickEvolutionVariant>) {
  glowColor.value = variant.colors[0]
  message.value = t('components.shlagemon.EvolutionScene.reacts', { name: names.from })
  await nextTick()
  expressEvolutionSfx(variant, EXPRESS_REVEAL_MS)
  void anim(miniOld.value, [
    { transform: 'rotate(0) scale(1)', filter: 'brightness(1)' },
    { transform: 'rotate(-7deg) scale(1.05)' },
    { transform: 'rotate(7deg) scale(1.1)' },
    { transform: 'rotate(-9deg) scale(1.14)', filter: 'brightness(1.8)' },
    { transform: 'rotate(9deg) scale(1.18)' },
    { transform: 'rotate(0) scale(1.22)', filter: 'brightness(0) invert(1)' },
  ], { duration: EXPRESS_REVEAL_MS, easing: 'ease-in' })
  await wait(EXPRESS_REVEAL_MS)
  check(id)
  showNew.value = true
  message.value = t('components.shlagemon.EvolutionScene.becomes', names)
  done.value = true
  flash(240)
  sparks(miniNew.value, variant.colors, variant.shape)
  void anim(miniOld.value, [
    { transform: 'scale(1.22)', filter: 'brightness(0) invert(1)', opacity: 1 },
    { transform: 'scale(.8)', filter: 'grayscale(1)', opacity: 0.35 },
  ], { duration: 350, easing: 'ease-out' })
  void anim(miniNew.value, [
    { transform: 'scale(.3)', filter: 'brightness(4)', opacity: 0 },
    {
      transform: 'scale(1.3)',
      filter: 'brightness(1.6)',
      opacity: 1,
      offset: 0.6,
    },
    { transform: 'scale(1.12)', filter: 'brightness(1)', opacity: 1 },
  ], { duration: 520, easing: 'cubic-bezier(.2,.8,.3,1)' })
  void anim(miniRing.value, [
    { opacity: 1, transform: 'scale(.4)' },
    { opacity: 0, transform: 'scale(2.2)' },
  ], { duration: 650, easing: 'ease-out' })
  await wait(EXPRESS_HOLD_MS)
  check(id)
  end()
}

function finish(name: { from: string, to: string }) {
  clearParticles()
  showNew.value = true
  silhouette.value = false
  hidden.value = false
  message.value = t('components.shlagemon.EvolutionScene.becomes', name)
  done.value = true
}

async function play() {
  const scene = sc.value
  if (!scene)
    return
  const id = ++token
  skipped = false
  showNew.value = false
  silhouette.value = false
  hidden.value = false
  done.value = false
  canSkip.value = false
  clearParticles()
  const names = {
    from: t(scene.from.name),
    to: t(scene.to.name),
  }
  audio.pauseMusic()
  await nextTick()
  if (!dlg.value?.open && typeof dlg.value?.showModal === 'function')
    dlg.value.showModal()

  if (isStatic.value) {
    showNew.value = true
    message.value = t('components.shlagemon.EvolutionScene.becomes', names)
    done.value = true
    expressJingle()
    return
  }
  const variant = pickEvolutionVariant(scene.to.id, scene.to.types.map(ty => ty.id))
  try {
    if (isExpress.value) {
      await playExpress(id, names, variant)
      return
    }
    message.value = t('components.shlagemon.EvolutionScene.reacts', { name: names.from })
    glowColor.value = variant.colors[0]
    setTimeout(() => {
      if (id === token)
        canSkip.value = true
    }, 2000)
    // 1. Calme : le Shlagémon réagit.
    heartbeat(0)
    await wait(800)
    check(id)

    // 2. Montée : « ton ton ton » régulier, de plus en plus rapide, de plus en
    // plus aigu et fort ; la lueur gonfle au même rythme.
    silhouette.value = true
    void anim(glow.value, [
      { opacity: 0 },
      { opacity: 1 },
    ], { duration: BUILD_MS, easing: 'ease-in' })
    const gaps: number[] = []
    for (let g = 520, sum = 0; sum < BUILD_MS; g = Math.max(105, g * 0.9)) {
      gaps.push(g)
      sum += g
    }
    for (let i = 0; i < gaps.length; i++) {
      const gap = gaps[i]!
      const k = i / (gaps.length - 1)
      pulseTone(variant, i, k)
      heartbeat(k)
      void anim(sprite.value, [
        { transform: 'scale(1)' },
        { transform: `scale(${1.08 + k * 0.22})` },
        { transform: 'scale(1)' },
      ], { duration: gap * 0.9 })
      void anim(ring.value, [
        { opacity: 0.4 + k * 0.6, transform: 'scale(.9)' },
        { opacity: 0, transform: `scale(${1.8 + k})` },
      ], {
        duration: Math.max(gap * 1.4, 220),
      })
      await wait(gap)
      check(id)
    }

    // 3. Explosion d'éclats, tourbillon, rassemblement sur le centre.
    hidden.value = true
    burstSweep(variant)
    flash(180)
    const count = 64
    for (let n = 0; n < count; n++) {
      const q = document.createElement('div')
      q.style.cssText = `position:absolute;left:50%;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;background:#fff;border-radius:${variant.shape};z-index:2`
      arena.value?.appendChild(q)
      particles.push(q)
      const a = n / count * Math.PI * 2
      const r = 80 + Math.random() * 120
      q.animate([
        { transform: 'translate(0,0)' },
        { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px)` },
      ], { duration: 500, fill: 'forwards', easing: 'ease-out' })
    }
    await wait(350)
    check(id)
    const GATHER_MS = 1300
    particles.forEach((q, n) => {
      const a = n / count * Math.PI * 2 + Math.PI
      const c = variant.colors[n % 3]
      const sx = Math.cos(n / count * Math.PI * 2) * 110
      const sy = Math.sin(n / count * Math.PI * 2) * 110
      q.animate([
        { transform: `translate(${sx}px,${sy}px)`, background: '#fff' },
        { transform: `translate(${Math.cos(a + 3 * variant.spin) * 120}px,${Math.sin(a + 3 * variant.spin) * 120}px) rotate(${360 * variant.spin}deg)`, offset: 0.55, background: c },
        { transform: `translate(0,0) rotate(${720 * variant.spin}deg) scale(.4)`, background: '#fff' },
      ], { duration: GATHER_MS, fill: 'forwards', easing: 'cubic-bezier(.5,0,.8,.4)' })
    })
    gatherArp(variant, GATHER_MS)
    await wait(GATHER_MS)
    check(id)
    // Un temps de silence avant la révélation : l'effet waouh en ressort.
    await wait(160)
    check(id)

    // 4. Révélation : blanc, onde de choc, nouvelle forme, accord final.
    clearParticles()
    showNew.value = true
    silhouette.value = false
    hidden.value = false
    flash(900)
    revealChord(variant)
    void anim(glow.value, [
      { opacity: 1 },
      { opacity: 0.35 },
    ], { duration: 1600, easing: 'ease-out' })
    void anim(wave.value, [
      { opacity: 0.9, transform: 'scale(.3)' },
      { opacity: 0, transform: 'scale(4)' },
    ], { duration: 1300, easing: 'ease-out' })
    void anim(sprite.value, [
      { transform: 'scale(.6)', filter: 'brightness(3)' },
      { transform: 'scale(1.18)', filter: 'brightness(1.4)', offset: 0.55 },
      { transform: 'scale(1)', filter: 'brightness(1)' },
    ], { duration: 900, easing: 'cubic-bezier(.2,.8,.3,1)' })
    message.value = t('components.shlagemon.EvolutionScene.becomes', names)
    await wait(900)
    done.value = true
  }
  catch {
    if (id === token)
      finish(names)
  }
}

function skip() {
  skipped = true
  skipResolve?.()
}

function end() {
  token++
  clearParticles()
  done.value = false
  dlg.value?.close()
  audio.resumeMusic()
  store.endScene()
}

const guard = useTapGuard()
watch(sc, (v) => {
  if (v)
    guard.arm()
}, { immediate: true })

function onKey() {
  if (guard.isLocked())
    return
  if (done.value)
    end()
  else if (canSkip.value)
    skip()
}

watch(sc, (v) => {
  if (v)
    void play()
}, { immediate: true, flush: 'post' })

onBeforeUnmount(() => clearParticles())
</script>

<template>
  <dialog
    v-if="sc"
    ref="dlg"
    class="evolution-scene"
    data-test="evolution-scene"
    @cancel.prevent="onKey"
    @pointerdown.capture="guard.pointerdown"
    @pointerup.capture="guard.pointerup"
    @click.capture="guard.click"
    @keydown.capture="guard.keydown"
  >
    <div class="evolution-scene__stage" @click="isExpress && done && end()">
      <div ref="flashEl" class="evolution-scene__flash" />
      <!-- Bandeau express ou carte statique -->
      <div v-if="isExpress || isStatic" class="evolution-scene__band" :style="{ '--glow': glowColor }">
        <div ref="miniOld" class="evolution-scene__mini" :class="{ 'is-faded': isStatic }">
          <ShlagemonImage :id="sc.from.id" :shiny="sc.shiny" :ultra="sc.ultra" />
        </div>
        <div class="evolution-scene__chevrons" :class="{ 'is-moving': isExpress }" aria-hidden="true">
          <span v-for="i in 3" :key="i" class="i-carbon-chevron-right" />
        </div>
        <div class="evolution-scene__slot">
          <div ref="miniRing" class="evolution-scene__mini-ring" />
          <div ref="miniNew" class="evolution-scene__mini" :class="{ 'is-hidden': !showNew }">
            <ShlagemonImage :id="sc.to.id" :shiny="sc.shiny" :ultra="sc.ultra" />
          </div>
        </div>
      </div>
      <template v-else>
        <!-- Tout est centré par la grille de l'arène (aucun translate à compenser). -->
        <div ref="arena" class="evolution-scene__arena" :style="{ '--glow': glowColor }">
          <div ref="glow" class="evolution-scene__glow" />
          <div ref="wave" class="evolution-scene__ring evolution-scene__ring--wave" />
          <div ref="ring" class="evolution-scene__ring" />
          <div ref="sprite" class="evolution-scene__sprite" :class="{ 'is-sil': silhouette }" :style="{ visibility: hidden ? 'hidden' : 'visible' }">
            <ShlagemonImage :id="showNew ? sc.to.id : sc.from.id" :shiny="sc.shiny" :ultra="sc.ultra" />
          </div>
        </div>
      </template>
      <div class="evolution-scene__text">
        <p v-if="counter" class="evolution-scene__counter" data-test="evolution-scene-counter">
          {{ counter }}
        </p>
        <p class="text-lg font-bold">
          {{ message }}
        </p>
        <p v-if="isStatic" class="text-xs opacity-70">
          {{ t('components.shlagemon.EvolutionScene.reduced') }}
        </p>
        <div class="mt-3 min-h-11 flex justify-center gap-2">
          <UiButton v-if="done && !isExpress" type="primary" data-test="evolution-continue" @click="end">
            {{ t('components.shlagemon.EvolutionScene.continue') }}
          </UiButton>
          <UiButton v-else-if="canSkip && !done" type="default" @click="skip">
            {{ t('components.shlagemon.EvolutionScene.skip') }}
          </UiButton>
        </div>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.evolution-scene {
  position: fixed;
  inset: 0;
  width: 100%;
  max-width: none;
  height: 100dvh;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: #0d1020;
  color: #fff;
}
.evolution-scene::backdrop {
  background: #0d1020;
}
.evolution-scene__stage {
  position: relative;
  height: 100%;
  width: 100%;
  overflow: hidden;
}
.evolution-scene__flash {
  position: absolute;
  inset: 0;
  z-index: 9;
  background: #fff;
  opacity: 0;
  pointer-events: none;
}
/* Zone au-dessus du texte ; la grille centre sprite, anneaux et lueur au même point. */
.evolution-scene__arena {
  position: absolute;
  inset: 0 0 150px 0;
  display: grid;
  place-items: center;
  overflow: hidden;
}
.evolution-scene__arena > * {
  grid-area: 1 / 1;
}
.evolution-scene__sprite,
.evolution-scene__ring {
  width: min(60vw, 40dvh, 320px);
  aspect-ratio: 1;
}
.evolution-scene__ring {
  border: 3px solid #fff;
  border-radius: 50%;
  opacity: 0;
}
.evolution-scene__ring--wave {
  border-width: 6px;
  border-color: var(--glow);
}
.evolution-scene__glow {
  width: 140%;
  aspect-ratio: 1;
  max-width: 900px;
  border-radius: 50%;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--glow) 55%, transparent), transparent);
  opacity: 0;
}
.evolution-scene__sprite.is-sil {
  filter: brightness(0) invert(1);
}
.evolution-scene__text {
  position: absolute;
  left: 0;
  right: 0;
  bottom: max(24px, env(safe-area-inset-bottom));
  padding: 0 16px;
  text-align: center;
}
.evolution-scene__band {
  position: absolute;
  left: 0;
  right: 0;
  top: calc((100% - 150px) / 2 - 100px);
  height: 200px;
  background:
    radial-gradient(60% 100% at 50% 50%, color-mix(in srgb, var(--glow) 28%, transparent), transparent), #1c2140;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}
.evolution-scene__mini,
.evolution-scene__slot {
  position: relative;
  width: min(32vw, 140px);
  height: min(32vw, 140px);
}
.evolution-scene__slot {
  display: grid;
  place-items: center;
}
.evolution-scene__mini.is-faded {
  opacity: 0.35;
}
.evolution-scene__mini.is-hidden {
  opacity: 0;
}
.evolution-scene__mini-ring {
  position: absolute;
  inset: 0;
  border: 4px solid var(--glow);
  border-radius: 50%;
  opacity: 0;
}
.evolution-scene__chevrons {
  display: flex;
  font-size: 1.75rem;
  color: var(--glow);
}
.evolution-scene__chevrons > span {
  margin: 0 -0.3rem;
}
.evolution-scene__chevrons.is-moving > span {
  animation: chevron 0.6s ease-in-out infinite;
}
.evolution-scene__chevrons > span:nth-child(2) {
  animation-delay: 0.12s;
}
.evolution-scene__chevrons > span:nth-child(3) {
  animation-delay: 0.24s;
}
.evolution-scene__counter {
  margin-bottom: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  opacity: 0.6;
}
@keyframes chevron {
  0%,
  100% {
    opacity: 0.25;
  }
  50% {
    opacity: 1;
  }
}
</style>
