<script setup lang="ts">
import type { Side, Vial } from './shared'

/** L'Edison™ : trois tubes, un tuyau, la fiole de sortie et un écran qui ment. */
defineProps<{
  screen: string
  light: 'ready' | 'busy' | 'off'
  tubes: (Vial | null)[]
  src: Side
  out: Side & { icon: string, iconClass?: string, unknown?: boolean }
  /** Ce que fait l'objet qui sort. */
  effect?: string
  note?: string
  gain?: string
  stamp?: string
  mixing?: boolean
  /** Les tubes se vident au toucher (énigmes). */
  removable?: boolean
}>()
const emit = defineEmits<{ (e: 'pour', index: number): void }>()
const { t } = useI18n()
</script>

<template>
  <section class="machine" :class="{ mixing }" :aria-label="t('components.workbench.Machine.label')">
    <div class="plate">
      <span aria-hidden="true">EDISON™</span>
      <span class="crt">{{ screen }}</span>
      <span class="lamp" :class="light" aria-hidden="true" />
    </div>
    <div class="works">
      <div class="column">
        <div class="tubes">
          <component
            :is="removable ? 'button' : 'span'"
            v-for="(vial, i) in tubes"
            :key="i"
            class="tube"
            :type="removable ? 'button' : undefined"
            :aria-label="removable && vial ? t('components.workbench.Machine.remove', { n: i + 1 }) : undefined"
            @click="removable && emit('pour', i)"
          >
            <span v-if="vial" :class="[vial.icon, vial.iconClass]" class="drop-in" aria-hidden="true" />
          </component>
        </div>
        <span class="name">{{ src.name }}</span>
        <span v-if="src.count" class="count">{{ src.count }} <b v-if="src.next">→ {{ src.next }}</b></span>
      </div>
      <div class="pipe" aria-hidden="true">
        <i /><span class="bead" />
      </div>
      <div class="column">
        <div class="bay">
          <span :key="out.icon + gain" :class="[out.icon, out.iconClass, { fresh: gain, unknown: out.unknown }]" aria-hidden="true" />
          <b v-if="out.unknown" class="question" aria-hidden="true">?</b>
          <span v-if="gain" class="gain" data-test="gain">{{ gain }}</span>
        </div>
        <span class="name">{{ out.name }}</span>
        <span v-if="out.count" class="count">{{ out.count }} <b v-if="out.next">→ {{ out.next }}</b></span>
      </div>
    </div>
    <p v-if="effect" class="effect" data-test="stats">
      {{ effect }}
    </p>
    <slot />
    <div class="deco" aria-hidden="true">
      <div class="gauge">
        <i /><span>{{ t('components.workbench.Machine.serious') }}</span>
      </div>
      <span class="sticker">{{ t('components.workbench.Machine.sticker') }}</span>
      <div class="gauge second">
        <i /><span>{{ t('components.workbench.Machine.funding') }}</span>
      </div>
    </div>
    <p v-if="note" class="note">
      {{ note }}
    </p>
    <span v-if="stamp" class="stamp">{{ stamp }}</span>
    <div class="hazard" aria-hidden="true" />
  </section>
</template>

<style scoped>
.machine {
  position: relative;
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  border: 3px solid var(--metal);
  border-radius: 1rem;
  background: var(--panel);
}
.plate {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: var(--metal);
  padding: 0.2rem 0.6rem;
  color: #0d171e;
  font-size: 0.75rem;
  font-weight: 900;
}
.crt {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  border-radius: 0.3rem;
  background: #0b1f16;
  padding: 0.1rem 0.5rem;
  color: #6ee7a8;
  font-family: ui-monospace, monospace;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lamp {
  width: 0.75rem;
  height: 0.75rem;
  flex: none;
  border: 2px solid #0d171e;
  border-radius: 50%;
  background: #ef4444;
}
.lamp.ready {
  background: #22c55e;
}
.lamp.busy {
  background: #fbbf24;
}
.works {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(1.5rem, 0.4fr) minmax(0, 1fr);
  align-items: center;
  gap: 0.15rem;
  padding: 0.3rem 0.4rem;
}
.column {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  gap: 0.1rem;
  text-align: center;
}
.tubes {
  display: flex;
  justify-content: center;
  gap: 0.25rem;
}
.tube {
  display: flex;
  width: 2.25rem;
  height: 2.5rem;
  align-items: flex-end;
  justify-content: center;
  border: 3px solid var(--metal);
  border-top-width: 5px;
  border-radius: 0.3rem 0.3rem 99px 99px;
  background: var(--panel2);
  padding-bottom: 0.2rem;
}
button.tube {
  height: 2.75rem;
  cursor: pointer;
}
.tube > span {
  font-size: 1.5rem;
}
.name {
  font-size: 0.75rem;
  font-weight: 800;
  line-height: 1.15;
}
.count {
  color: var(--soft);
  font-size: 0.75rem;
  white-space: nowrap;
}
.count b {
  color: var(--text);
  font-size: 0.95rem;
  font-variant-numeric: tabular-nums;
}
.pipe {
  position: relative;
  height: 1.5rem;
}
.pipe i {
  position: absolute;
  top: 0.5rem;
  right: 0.6rem;
  left: 0;
  height: 0.5rem;
  border-radius: 99px;
  background: var(--metal);
}
.pipe i::after {
  position: absolute;
  top: -0.4rem;
  right: -0.65rem;
  border: 0.65rem solid transparent;
  border-right: 0;
  border-left-color: var(--metal);
  content: '';
}
.bead {
  position: absolute;
  top: 0.55rem;
  left: 0;
  width: 0.4rem;
  height: 0.4rem;
  border-radius: 50%;
  background: rgb(var(--brand-solid));
  opacity: 0;
}
.bay {
  position: relative;
  display: grid;
  width: 3.5rem;
  height: 3.5rem;
  place-items: center;
  border: 3px solid var(--metal);
  border-radius: 50%;
  background: var(--panel2);
}
.bay > span:first-child {
  font-size: 2.1rem;
}
.unknown {
  opacity: 0.25;
}
.question {
  position: absolute;
  font-size: 1.5rem;
}
.fresh {
  animation: pop 0.55s;
}
.gain {
  position: absolute;
  top: -0.3rem;
  right: -1rem;
  border-radius: 99px;
  background: #22c55e;
  padding: 0.05rem 0.45rem;
  color: #04220f;
  font-size: 0.9rem;
  font-weight: 900;
  animation: pop 0.4s;
}
.effect {
  margin: 0 0.5rem 0.3rem;
  border-radius: 0.35rem;
  background: #0b1f16;
  padding: 0.15rem 0.5rem;
  color: #6ee7a8;
  font-size: 0.75rem;
  font-weight: 800;
  line-height: 1.3;
  text-align: center;
}
.note {
  margin: 0;
  padding: 0 0.6rem 0.25rem;
  color: var(--soft);
  font-size: 0.7rem;
  text-align: center;
}
.stamp {
  position: absolute;
  top: 1.6rem;
  left: 42%;
  transform: rotate(-9deg);
  border: 3px solid #ef4444;
  border-radius: 0.4rem;
  padding: 0 0.4rem;
  color: #ef4444;
  font-size: 0.75rem;
  font-weight: 900;
  animation: pop 0.4s;
}
.hazard {
  display: none;
  height: 0.5rem;
  flex: none;
  background: repeating-linear-gradient(-45deg, #eab308 0 10px, #111 10px 20px);
  opacity: 0.75;
}
.deco {
  display: none;
}
.mixing .works {
  animation: shake 0.22s linear infinite;
}
.mixing .bead {
  animation: run 0.45s ease-in infinite;
}
.mixing .drop-in {
  animation: sink 0.9s ease-in forwards;
}
.mixing .gauge i::after {
  transform: rotate(-20deg);
}
@container lab (min-height: 560px) {
  .tube {
    height: 3.75rem;
    width: 2.5rem;
  }
  button.tube {
    height: 3.75rem;
  }
  .bay {
    width: 4.5rem;
    height: 4.5rem;
  }
  .bay > span:first-child {
    font-size: 2.75rem;
  }
  .hazard {
    display: block;
  }
}
@container lab (min-height: 640px) and (min-width: 620px) {
  .machine {
    max-height: 28rem;
  }
  .tube {
    width: 3.25rem;
    height: 6rem;
  }
  button.tube {
    height: 6rem;
  }
  .tube > span {
    font-size: 2.25rem;
  }
  .bay {
    width: 7rem;
    height: 7rem;
  }
  .bay > span:first-child {
    font-size: 4.25rem;
  }
  .name {
    font-size: 0.9rem;
  }
  .deco {
    display: flex;
    align-items: center;
    justify-content: space-around;
    padding: 0 0.75rem 0.5rem;
  }
  .gauge {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.2rem;
    color: var(--soft);
    font-size: 0.7rem;
    font-weight: 800;
  }
  .gauge i {
    position: relative;
    width: 4rem;
    height: 2rem;
    border: 3px solid var(--metal);
    border-radius: 4rem 4rem 0 0;
    background: var(--panel2);
  }
  .gauge i::after {
    position: absolute;
    bottom: 0;
    left: 1.75rem;
    width: 2px;
    height: 1.5rem;
    transform: rotate(48deg);
    transform-origin: bottom;
    background: #ef4444;
    content: '';
    transition: transform 0.5s;
  }
  .gauge.second i::after {
    transform: rotate(-62deg);
  }
  .sticker {
    transform: rotate(-6deg);
    border: 3px dashed #eab308;
    border-radius: 0.5rem;
    padding: 0.3rem 0.6rem;
    color: #ca8a04;
    font-size: 0.8rem;
    font-weight: 900;
  }
}
@keyframes run {
  from {
    left: 0;
    opacity: 1;
  }
  to {
    left: calc(100% - 0.5rem);
    opacity: 1;
  }
}
@keyframes sink {
  to {
    transform: translateY(0.8rem) scale(0.3);
    opacity: 0;
  }
}
@keyframes shake {
  25% {
    transform: translateX(-3px);
  }
  75% {
    transform: translateX(3px);
  }
}
@keyframes pop {
  0% {
    transform: scale(0.2);
  }
  70% {
    transform: scale(1.25);
  }
}
:global(html.reduce-motion .machine *) {
  animation: none !important;
  transition: none !important;
}
/* Petit téléphone : la machine se tasse pour que l'étagère reste à l'écran. */
@container lab (max-height: 500px) {
  .machine {
    border-width: 2px;
  }
  .plate {
    padding-block: 0.05rem;
    font-size: 0.65rem;
  }
  .lamp {
    width: 0.6rem;
    height: 0.6rem;
  }
  .works {
    padding-block: 0.15rem;
  }
  .column {
    gap: 0;
  }
  .tube {
    width: 1.6rem;
    height: 1.6rem;
    border-width: 2px;
    border-top-width: 3px;
    padding-bottom: 0;
  }
  button.tube {
    height: 2rem;
  }
  .tube > span {
    font-size: 1rem;
  }
  .bay {
    width: 2.25rem;
    height: 2.25rem;
    border-width: 2px;
  }
  .bay > span:first-child {
    font-size: 1.4rem;
  }
  .name,
  .count {
    max-width: 100%;
    overflow: hidden;
    font-size: 0.65rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .count b {
    font-size: 0.75rem;
  }
  .effect {
    overflow: hidden;
    margin-bottom: 0.15rem;
    padding-block: 0;
    font-size: 0.65rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .note {
    display: none;
  }
}
</style>
