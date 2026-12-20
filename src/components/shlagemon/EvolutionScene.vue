<script setup lang="ts">
import { burstSweep, expressJingle, gatherArp, pulseTone, revealChord } from '~/utils/celebrationSound'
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
const stage = ref<HTMLElement | null>(null)
const sprite = ref<HTMLElement | null>(null)
const ring = ref<HTMLElement | null>(null)
const flashEl = ref<HTMLElement | null>(null)

const showNew = ref(false)
const silhouette = ref(false)
const hidden = ref(false)
const done = ref(false)
const canSkip = ref(false)
const message = ref('')
const sc = computed(() => store.scene)
const isExpress = computed(() => !!sc.value?.express && !reduced.value)
const isStatic = computed(() => reduced.value)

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
    { opacity: 0.95, offset: 0.25 },
    { opacity: 0 },
  ], { duration: ms })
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
      message.value = t('components.shlagemon.EvolutionScene.counter', { current: store.position, total: store.total })
      await wait(300)
      check(id)
      expressJingle()
      showNew.value = true
      await wait(1500)
      check(id)
      end()
      return
    }
    message.value = t('components.shlagemon.EvolutionScene.reacts', { name: names.from })
    setTimeout(() => {
      if (id === token)
        canSkip.value = true
    }, 2000)
    await wait(800)
    check(id)
    silhouette.value = true
    let gap = 520
    for (let i = 0; i < variant.pulses; i++) {
      pulseTone(variant, i)
      void anim(sprite.value, [
        { transform: 'scale(1)' },
        { transform: 'scale(1.18)' },
        { transform: 'scale(1)' },
      ], { duration: gap * 0.9 })
      void anim(ring.value, [
        { opacity: 0.8, transform: 'scale(.9)' },
        { opacity: 0, transform: 'scale(2.2)' },
      ], { duration: gap })
      await wait(gap)
      check(id)
      gap = Math.max(150, gap * variant.tempo)
    }
    // Éclats : explosion, tourbillon, rassemblement.
    hidden.value = true
    burstSweep(variant)
    const count = 44
    for (let i = 0; i < count; i++) {
      const q = document.createElement('div')
      q.style.cssText = `position:absolute;left:50%;top:42%;width:14px;height:14px;margin:-7px 0 0 -7px;background:#fff;border-radius:${variant.shape};z-index:2`
      stage.value?.appendChild(q)
      particles.push(q)
      const a = i / count * Math.PI * 2
      const r = 70 + Math.random() * 90
      q.animate([
        { transform: 'translate(0,0)' },
        { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px)` },
      ], { duration: 450, fill: 'forwards', easing: 'ease-out' })
    }
    await wait(500)
    check(id)
    particles.forEach((q, i) => {
      const a = i / count * Math.PI * 2 + Math.PI
      const r = 100
      const c = variant.colors[i % 3]
      const sx = Math.cos(i / count * Math.PI * 2) * 100
      const sy = Math.sin(i / count * Math.PI * 2) * 100
      q.animate([
        { transform: `translate(${sx}px,${sy}px)`, background: '#fff' },
        { transform: `translate(${Math.cos(a + 3 * variant.spin) * r}px,${Math.sin(a + 3 * variant.spin) * r}px) rotate(${180 * variant.spin}deg)`, offset: 0.5, background: c },
        { transform: `translate(0,0) rotate(${360 * variant.spin}deg)`, background: '#e0508a' },
      ], { duration: 1500, fill: 'forwards', easing: 'ease-in' })
    })
    gatherArp(variant)
    await wait(1550)
    check(id)
    clearParticles()
    showNew.value = true
    silhouette.value = false
    hidden.value = false
    flash()
    revealChord(variant)
    void anim(sprite.value, [
      { transform: 'scale(.8)' },
      { transform: 'scale(1.12)' },
      { transform: 'scale(1)' },
    ], { duration: 450 })
    message.value = t('components.shlagemon.EvolutionScene.becomes', names)
    await wait(400)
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

function onKey() {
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
  >
    <div ref="stage" class="evolution-scene__stage">
      <div ref="flashEl" class="evolution-scene__flash" />
      <!-- Bandeau express ou carte statique -->
      <div v-if="isExpress || isStatic" class="evolution-scene__band">
        <div class="evolution-scene__mini" :class="{ 'is-faded': showNew }">
          <ShlagemonImage :id="sc.from.id" :shiny="sc.shiny" :ultra="sc.ultra" />
        </div>
        <span class="text-3xl">→</span>
        <div class="evolution-scene__mini" :class="{ 'is-faded': !showNew }">
          <ShlagemonImage :id="sc.to.id" :shiny="sc.shiny" :ultra="sc.ultra" />
        </div>
      </div>
      <template v-else>
        <div ref="ring" class="evolution-scene__ring" />
        <div ref="sprite" class="evolution-scene__sprite" :class="{ 'is-sil': silhouette }" :style="{ visibility: hidden ? 'hidden' : 'visible' }">
          <ShlagemonImage :id="showNew ? sc.to.id : sc.from.id" :shiny="sc.shiny" :ultra="sc.ultra" />
        </div>
      </template>
      <div class="evolution-scene__text">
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
.evolution-scene__sprite,
.evolution-scene__ring {
  position: absolute;
  left: 50%;
  top: 46%;
  width: min(60vw, 40dvh, 320px);
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
}
.evolution-scene__sprite {
  /* `translate` seul : l'animation de pulsation garde `transform`. */
  transform: none;
  translate: -50% -50%;
}
.evolution-scene__ring {
  transform: none;
  translate: -50% -50%;
  border: 3px solid #fff;
  border-radius: 50%;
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
  top: 46%;
  translate: 0 -50%;
  height: 160px;
  background: #1c2140;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
}
.evolution-scene__mini {
  width: 110px;
  height: 110px;
  transition: opacity 0.5s;
}
.evolution-scene__mini.is-faded {
  opacity: 0;
}
</style>
