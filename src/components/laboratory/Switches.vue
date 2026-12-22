<script setup lang="ts">
/** Réglages du champ d'astéroïdes, en haut à gauche : tireur automatique et combats. */
const { t } = useI18n()
const { fmt } = useNumberFormat()
const shooter = useAutoShooterStore()
const laboratory = useLaboratoryStore()
const k = 'components.laboratory.Switches'

const items = computed(() => [
  {
    id: 'auto',
    icon: 'i-game-icons:laser-turret',
    on: shooter.enabled,
    label: t(`${k}.auto`),
    short: t(`${k}.autoShort`),
    state: shooter.enabled
      ? t(`${k}.autoOn`, {
          n: fmt(Math.round(shooter.perMinute)),
        })
      : t(`${k}.autoOff`),
    toggle: () => (shooter.enabled = !shooter.enabled),
  },
  {
    id: 'fights',
    icon: 'i-game-icons:crossed-swords',
    on: !laboratory.fightsDisabled,
    label: t(`${k}.fights`),
    short: t(`${k}.fights`),
    state: laboratory.fightsDisabled
      ? t(`${k}.fightsOff`)
      : t(`${k}.fightsOn`),
    toggle: () => (laboratory.fightsDisabled = !laboratory.fightsDisabled),
  },
])
</script>

<template>
  <div class="flex gap-1.5" @pointerdown.stop>
    <button
      v-for="item in items"
      :key="item.id"
      type="button"
      role="switch"
      class="switch-key"
      :class="item.on ? 'is-on' : ''"
      :aria-checked="item.on"
      :aria-label="item.label"
      @click="item.toggle()"
    >
      <span class="switch-icon" aria-hidden="true">
        <span :class="item.icon" class="block h-5 w-5" />
      </span>
      <span class="flex flex-col text-left leading-tight">
        <span class="switch-label text-xs font-semibold"><span class="switch-long">{{ item.label }}</span><span class="switch-short">{{ item.short }}</span></span>
        <span class="switch-state text-[11px] tabular-nums">{{ item.state }}</span>
      </span>
    </button>
  </div>
</template>

<style scoped>
.switch-key {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2.75rem;
  padding: 0 0.625rem 0 0.5rem;
  border-radius: 0.75rem;
  background: rgb(2 6 23 / 0.45);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.15);
  color: #cbd5e1;
  touch-action: manipulation;
  white-space: nowrap;
  transition: background-color 0.14s ease;
}
.switch-key.is-on {
  box-shadow: inset 0 0 0 1px rgb(165 243 252 / 0.45);
  color: #f8fafc;
}
.switch-key:focus-visible {
  outline: 2px solid #a5f3fc;
  outline-offset: 2px;
}
@media (hover: hover) {
  .switch-key:hover {
    background: rgb(30 41 59 / 0.75);
  }
}
.switch-icon {
  position: relative;
  color: #94a3b8;
}
.is-on .switch-icon {
  color: #a5f3fc;
}
/* Arrêté : l'icône est barrée, l'état ne tient pas qu'à la couleur. */
.switch-key:not(.is-on) .switch-icon::after {
  content: '';
  position: absolute;
  top: 50%;
  left: -0.125rem;
  right: -0.125rem;
  height: 2px;
  background: #f8fafc;
  transform: rotate(-45deg);
}
.is-on .switch-state {
  color: #a5f3fc;
}
.switch-long {
  display: none;
}
@container (min-width: 40rem) {
  .switch-long {
    display: inline;
  }
  .switch-short {
    display: none;
  }
}
</style>
