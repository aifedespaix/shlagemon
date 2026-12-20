<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Interrupteur « XP bloquée » de la fiche : le Shlagémon ne gagne plus aucune
 * expérience (niveau figé). Sert de principal dédié à une zone, pour que le
 * Multi-EXP fasse monter les autres à leur rythme.
 */
const props = defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
const uid = useId()
const locked = computed(() => !!props.mon.xpLocked)

function toggle() {
  // eslint-disable-next-line vue/no-mutating-props
  props.mon.xpLocked = !locked.value
}
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="locked"
    :aria-describedby="`${uid}-d`"
    class="row"
    :class="{ 'row-on': locked }"
    @click="toggle"
  >
    <span class="icon" aria-hidden="true">
      <span :class="locked ? 'i-carbon:locked' : 'i-carbon:unlocked'" />
    </span>
    <span class="min-w-0 flex flex-1 flex-col text-left leading-tight">
      <span class="text-sm font-semibold">{{ t('components.shlagemon.XpLockToggle.label') }}</span>
      <span :id="`${uid}-d`" class="text-xs opacity-70">
        {{ locked ? t('components.shlagemon.XpLockToggle.on') : t('components.shlagemon.XpLockToggle.off') }}
      </span>
    </span>
    <span class="track" aria-hidden="true"><span class="thumb" /></span>
  </button>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: 3.25rem;
  padding: 0.375rem 0.75rem;
  border-radius: 0.75rem;
  background: rgb(0 0 0 / 0.05);
  outline: none;
  transition: background-color 0.2s;
}
.dark .row {
  background: rgb(255 255 255 / 0.07);
}
.row:focus-visible {
  box-shadow: 0 0 0 2px rgb(var(--brand-500));
}
.row-on {
  background: rgb(var(--brand-500) / 0.15);
}
.icon {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  flex: none;
  font-size: 1.125rem;
  border-radius: 9999px;
  background: rgb(0 0 0 / 0.06);
}
.dark .icon {
  background: rgb(255 255 255 / 0.08);
}
.row-on .icon {
  background: rgb(var(--brand-500));
  color: #fff;
}
.track {
  position: relative;
  flex: none;
  width: 3rem;
  height: 1.75rem;
  border-radius: 9999px;
  background: rgb(156 163 175);
  transition: background-color 0.2s;
}
.row-on .track {
  background: rgb(var(--brand-500));
}
.thumb {
  position: absolute;
  top: 0.125rem;
  left: 0.125rem;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 9999px;
  background: #fff;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.25);
  transition: transform 0.2s;
}
.row-on .thumb {
  transform: translateX(1.25rem);
}
</style>
