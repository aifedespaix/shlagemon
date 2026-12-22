<script setup lang="ts">
/** Interrupteur du tableau de bord : un curseur qui glisse entre O et I, avec son état écrit à côté. */
defineProps<{
  on: boolean
  label: string
  /** Libellé réduit pour les écrans étroits. */
  short: string
  state: string
  /** Côté du cadran : le curseur reste toujours vers le centre. */
  side: 'left' | 'right'
}>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<template>
  <button
    type="button"
    role="switch"
    class="toggle"
    :class="[`is-${side}`, on ? 'is-on' : '']"
    :aria-checked="on"
    :aria-label="label"
    @pointerdown.stop
    @click="emit('toggle')"
  >
    <span class="toggle-text">
      <span class="toggle-label"><span class="toggle-long">{{ label }}</span><span class="toggle-short">{{ short }}</span></span>
      <span class="toggle-state">{{ state }}</span>
    </span>
    <span class="toggle-track" aria-hidden="true">
      <span class="toggle-mark is-i" />
      <span class="toggle-mark is-o" />
      <span class="toggle-knob" />
    </span>
  </button>
</template>

<style scoped>
.toggle {
  --track: 2.5rem;
  --knob: 1.125rem;
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  min-height: 2.75rem;
  color: #cbd5e1;
  pointer-events: auto;
  touch-action: manipulation;
  white-space: nowrap;
  text-shadow:
    0 1px 4px rgb(2 6 23),
    0 0 2px rgb(2 6 23);
}
.toggle.is-left {
  justify-content: flex-end;
  text-align: right;
}
.toggle.is-right {
  flex-direction: row-reverse;
  justify-content: flex-end;
  text-align: left;
}
.toggle:focus-visible {
  outline: 2px solid #a5f3fc;
  outline-offset: 3px;
  border-radius: 0.25rem;
}
.toggle-text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}
.toggle-label {
  font-size: 0.8125rem;
  font-weight: 700;
}
.toggle-state {
  display: none;
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
}
.is-on .toggle-label {
  color: #f8fafc;
}
.is-on .toggle-state {
  color: #a5f3fc;
}

/* Rail incliné comme les ailes : creux et sombre à l'arrêt, plein et lumineux en marche. */
.toggle-track {
  position: relative;
  flex: none;
  width: var(--track);
  height: 1.375rem;
  border-radius: 0.25rem;
  background: rgb(2 6 23 / 0.75);
  box-shadow: inset 0 0 0 1.5px rgb(148 163 184 / 0.8);
  transform: skewX(-12deg);
  transition:
    background-color 0.16s ease,
    box-shadow 0.16s ease;
}
.is-right .toggle-track {
  transform: skewX(12deg);
}
.is-on .toggle-track {
  background: #22d3ee;
  box-shadow:
    inset 0 0 0 1.5px #a5f3fc,
    0 0 12px rgb(34 211 238 / 0.75);
}
.toggle-knob {
  position: absolute;
  top: 0.1875rem;
  left: 0.1875rem;
  width: var(--knob);
  height: 1rem;
  border-radius: 0.125rem;
  background: #94a3b8;
  transition:
    transform 0.18s cubic-bezier(0.3, 1.4, 0.5, 1),
    background-color 0.16s ease;
}
.is-on .toggle-knob {
  background: #fff;
  transform: translateX(calc(var(--track) - var(--knob) - 0.375rem));
}
/* Repères I et O, comme sur un interrupteur réel : l'état se lit sans la couleur. */
.toggle-mark {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
}
.toggle-mark.is-i {
  left: 0.5625rem;
  width: 2px;
  height: 0.5625rem;
  background: #083344;
  opacity: 0;
}
.toggle-mark.is-o {
  right: 0.375rem;
  width: 0.5rem;
  height: 0.5rem;
  border: 1.5px solid #cbd5e1;
  border-radius: 9999px;
}
.is-on .toggle-mark.is-i {
  opacity: 1;
}
.is-on .toggle-mark.is-o {
  opacity: 0;
}
@media (hover: hover) {
  .toggle:hover .toggle-knob {
    background: #fff;
  }
}

.toggle-long {
  display: none;
}
@container (max-width: 22.99rem) {
  .toggle {
    --track: 2.125rem;
    --knob: 0.875rem;
    gap: 0.375rem;
  }
  .toggle.is-left {
    margin-right: -0.75rem;
  }
  .toggle.is-right {
    margin-left: -0.75rem;
  }
}
@container (min-width: 23rem) {
  .toggle-state {
    display: block;
  }
}
@container (min-width: 56rem) {
  .toggle {
    --track: 3.25rem;
    --knob: 1.375rem;
    gap: 0.75rem;
    min-height: 3.5rem;
  }
  .toggle-track {
    height: 1.625rem;
  }
  .toggle-knob {
    height: 1.25rem;
  }
  .toggle-label {
    font-size: 0.9375rem;
  }
  .toggle-state {
    font-size: 0.8125rem;
  }
  .toggle-long {
    display: inline;
  }
  .toggle-short {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .toggle-knob,
  .toggle-track {
    transition: none;
  }
}
</style>
