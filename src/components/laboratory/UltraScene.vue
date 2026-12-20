<script setup lang="ts">
import { alarm, bells, doorsOpen, expressJingle, scanBlips, ultraChord } from '~/utils/celebrationSound'

/**
 * Transformation ultra shiny au retour du labo : alarme, capsule qui s'ouvre,
 * le Shlagémon sort normal, un scan de haut en bas révèle la version ultra, des
 * bandes arc-en-ciel balaient le sprite au moment du passage, tampon « coup
 * critique ». « Réduire les animations » : carte statique sans flash.
 */
const store = useUltraSceneStore()
const audio = useAudioStore()
const reduced = useReducedMotion()
const { t } = useI18n()
const k = 'components.laboratory.UltraScene'

const dlg = ref<HTMLDialogElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const sprite = ref<HTMLElement | null>(null)
const top = ref<HTMLElement | null>(null)
const ln = ref<HTMLElement | null>(null)
const flashEl = ref<HTMLElement | null>(null)
const stamp = ref<HTMLElement | null>(null)
const doorL = ref<HTMLElement | null>(null)
const doorR = ref<HTMLElement | null>(null)
const beam = ref<HTMLElement | null>(null)
const lamp = ref<HTMLElement | null>(null)

const cur = computed(() => store.current)
const message = ref('')
const hint = ref('')
const done = ref(false)
const canSkip = ref(false)
const spriteVisible = ref(false)
const ultraVisible = ref(false)

let token = 0
let skipped = false
let skipResolve: (() => void) | null = null
const extras: HTMLElement[] = []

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

function flash(ms = 180) {
  void anim(flashEl.value, [
    { opacity: 0 },
    { opacity: 0.95, offset: 0.25 },
    { opacity: 0 },
  ], { duration: ms })
}

function clearExtras() {
  extras.splice(0).forEach(e => e.remove())
}

function showStamp() {
  void anim(stamp.value, [
    { opacity: 0, transform: 'translateX(-50%) rotate(-6deg) scale(1.8)' },
    { opacity: 1, transform: 'translateX(-50%) rotate(-6deg) scale(1)' },
  ], { duration: 260 })
}

function finalState(name: string) {
  clearExtras()
  spriteVisible.value = true
  ultraVisible.value = true
  if (top.value)
    top.value.style.clipPath = 'none'
  ln.value?.remove()
  if (stamp.value)
    stamp.value.style.opacity = '1'
  message.value = t(`${k}.result`, { name })
  hint.value = t(`${k}.hint`)
  done.value = true
}

async function play() {
  const item = cur.value
  if (!item)
    return
  const id = ++token
  skipped = false
  done.value = false
  canSkip.value = false
  spriteVisible.value = false
  ultraVisible.value = false
  hint.value = ''
  clearExtras()
  const name = t(item.base.name)
  audio.pauseMusic()
  await nextTick()
  if (!dlg.value?.open && typeof dlg.value?.showModal === 'function')
    dlg.value.showModal()
  if (reduced.value) {
    spriteVisible.value = true
    ultraVisible.value = true
    message.value = t(`${k}.result`, { name })
    hint.value = t(`${k}.reduced`)
    done.value = true
    expressJingle()
    return
  }
  message.value = t(`${k}.back`)
  setTimeout(() => {
    if (id === token)
      canSkip.value = true
  }, 2000)
  try {
    await wait(500)
    check(id)
    message.value = t(`${k}.alarm`)
    for (let i = 0; i < 4; i++) {
      alarm(i)
      void anim(lamp.value, [
        { opacity: 1 },
        { opacity: 0.15 },
        { opacity: 1 },
      ], { duration: 440 })
      await wait(440)
      check(id)
    }
    doorsOpen()
    void anim(doorL.value, [
      { transform: 'none' },
      { transform: 'translateX(-100%)' },
    ], { duration: 900 })
    void anim(doorR.value, [
      { transform: 'none' },
      { transform: 'translateX(100%)' },
    ], { duration: 900 })
    void anim(beam.value, [
      { opacity: 0 },
      { opacity: 1 },
    ], { duration: 700 })
    await wait(500)
    check(id)
    spriteVisible.value = true
    void anim(sprite.value, [
      { transform: 'translateY(30px) scale(.8)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ], { duration: 900 })
    await wait(1100)
    check(id)
    message.value = t(`${k}.scanning`)
    const T = 1700
    ultraVisible.value = true
    void anim(ln.value, [
      { opacity: 1, top: '22%' },
      { opacity: 1, top: '72%' },
    ], { duration: T, easing: 'linear' })
    void anim(top.value, [
      { clipPath: 'inset(0 0 100% 0)' },
      { clipPath: 'inset(0 0 0% 0)' },
    ], { duration: T, easing: 'linear' })
    scanBlips(T)
    for (let i = 0; i < 5; i++) {
      sprite.value?.animate([
        { translate: '0' },
        { translate: '5px' },
        { translate: '-4px' },
        { translate: '0' },
      ], { duration: 120, delay: i * 300 })
    }
    await wait(T)
    check(id)
    ln.value?.remove()
    message.value = t(`${k}.mutation`)
    // Arc-en-ciel : bandes plates + tour de teinte.
    bells(0, 10)
    const colors = [
      '#ff4d6d',
      '#f5b301',
      '#34d399',
      '#38bdf8',
      '#a78bfa',
    ]
    colors.forEach((c, i) => {
      const b = document.createElement('div')
      b.style.cssText = `position:absolute;top:-20%;bottom:-20%;width:46px;background:${c};opacity:.75;transform:skewX(-20deg);left:-60px;z-index:7;pointer-events:none`
      stage.value?.appendChild(b)
      extras.push(b)
      b.animate([
        { left: '-60px' },
        { left: '110%' },
      ], {
        duration: 1100,
        delay: i * 130,
        fill: 'forwards',
        easing: 'ease-in-out',
      })
    })
    top.value?.animate([
      { filter: 'hue-rotate(0deg)' },
      { filter: 'hue-rotate(360deg)' },
    ], { duration: 1500, easing: 'ease-in-out' })
    await wait(1500)
    check(id)
    clearExtras()
    flash()
    ultraChord()
    void anim(top.value, [
      { transform: 'scale(1)' },
      { transform: 'scale(1.15)' },
      { transform: 'scale(1)' },
    ], { duration: 500 })
    for (let i = 0; i < 6; i++) {
      const q = document.createElement('div')
      q.style.cssText = `position:absolute;left:${30 + Math.random() * 40}%;top:${22 + Math.random() * 35}%;width:10px;height:10px;background:#f5b301;z-index:8;pointer-events:none`
      stage.value?.appendChild(q)
      extras.push(q)
      q.animate([
        { opacity: 0, transform: 'rotate(45deg) scale(0)' },
        { opacity: 1, transform: 'rotate(45deg) scale(1.2)' },
        { opacity: 0, transform: 'rotate(45deg) scale(0)' },
      ], { duration: 900, delay: i * 120 })
    }
    showStamp()
    message.value = t(`${k}.result`, { name })
    hint.value = t(`${k}.hint`)
    await wait(800)
    done.value = true
  }
  catch {
    if (id === token)
      finalState(name)
  }
}

function skip() {
  skipped = true
  skipResolve?.()
}

function end() {
  token++
  clearExtras()
  dlg.value?.close()
  store.next()
  if (!store.current)
    audio.resumeMusic()
}

function onKey() {
  if (done.value)
    end()
  else if (canSkip.value)
    skip()
}

watch(cur, (v) => {
  if (v)
    void play()
}, { immediate: true, flush: 'post' })

onBeforeUnmount(() => clearExtras())
</script>

<template>
  <dialog
    v-if="cur"
    :key="store.queue.length"
    ref="dlg"
    class="ultra-scene"
    data-test="ultra-scene"
    @cancel.prevent="onKey"
  >
    <div ref="stage" class="ultra-scene__stage">
      <div ref="flashEl" class="ultra-scene__flash" />
      <div ref="beam" class="ultra-scene__beam" />
      <div class="ultra-scene__frame">
        <div ref="doorL" class="ultra-scene__door left-0" />
        <div ref="doorR" class="ultra-scene__door right-0" />
      </div>
      <div ref="lamp" class="ultra-scene__lamp" />
      <div v-show="spriteVisible" ref="sprite" class="ultra-scene__sprite">
        <ShlagemonImage :id="cur.base.id" :shiny="cur.shiny" />
      </div>
      <div v-show="ultraVisible" ref="top" class="ultra-scene__sprite ultra-scene__top">
        <ShlagemonImage :id="cur.base.id" :ultra="true" />
      </div>
      <div ref="ln" class="ultra-scene__line" />
      <div ref="stamp" class="ultra-scene__stamp">
        {{ t(`${k}.critical`) }}
      </div>
      <div class="ultra-scene__text">
        <p class="text-lg font-bold">
          {{ message }}
        </p>
        <p class="text-xs opacity-70">
          {{ hint }}
        </p>
        <div class="mt-3 min-h-11 flex justify-center gap-2">
          <UiButton v-if="done" type="primary" data-test="ultra-continue" @click="end">
            {{ t(`${k}.continue`) }}
          </UiButton>
          <UiButton v-else-if="canSkip" type="default" @click="skip">
            {{ t(`${k}.skip`) }}
          </UiButton>
        </div>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.ultra-scene {
  position: fixed;
  inset: 0;
  width: 100vw;
  max-width: none;
  height: 100dvh;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: #10151f;
  color: #fff;
}
.ultra-scene::backdrop {
  background: #10151f;
}
.ultra-scene__stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
.ultra-scene__flash {
  position: absolute;
  inset: 0;
  z-index: 9;
  background: #fff;
  opacity: 0;
  pointer-events: none;
}
.ultra-scene__beam {
  position: absolute;
  left: 50%;
  top: 0;
  bottom: 0;
  width: min(40vw, 170px);
  translate: -50% 0;
  background: linear-gradient(#fff3, #fff0);
  opacity: 0;
}
.ultra-scene__frame {
  position: absolute;
  left: 50%;
  top: 14%;
  width: min(48vw, 220px);
  height: min(44dvh, 300px);
  translate: -50% 0;
  border: 3px solid #4b556d;
  border-radius: 14px 14px 0 0;
  overflow: hidden;
  z-index: 1;
}
.ultra-scene__door {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 50%;
  background: #3a4357;
}
.ultra-scene__lamp {
  position: absolute;
  left: 50%;
  top: 17%;
  width: 14px;
  height: 14px;
  translate: -50% 0;
  background: #ef4444;
  border-radius: 50%;
  z-index: 3;
}
.ultra-scene__sprite {
  position: absolute;
  left: 50%;
  top: 36%;
  width: min(48vw, 34dvh, 260px);
  aspect-ratio: 1;
  translate: -50% 0;
  z-index: 2;
}
.ultra-scene__top {
  clip-path: inset(0 0 100% 0);
}
.ultra-scene__line {
  position: absolute;
  left: 10%;
  right: 10%;
  top: 22%;
  height: 3px;
  background: #5eead4;
  z-index: 4;
  opacity: 0;
}
.ultra-scene__stamp {
  position: absolute;
  left: 50%;
  top: 5%;
  transform: translateX(-50%) rotate(-6deg);
  border: 3px solid #f5b301;
  color: #f5b301;
  font-weight: 900;
  letter-spacing: 0.1em;
  padding: 2px 12px;
  font-size: 20px;
  opacity: 0;
  white-space: nowrap;
  text-transform: uppercase;
  z-index: 5;
}
.ultra-scene__text {
  position: absolute;
  left: 0;
  right: 0;
  bottom: max(24px, env(safe-area-inset-bottom));
  padding: 0 16px;
  text-align: center;
  z-index: 6;
}
</style>
