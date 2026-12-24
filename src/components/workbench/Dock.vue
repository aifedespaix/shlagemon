<script setup lang="ts">
/** La barre d'action : quantité à gauche, gros bouton à droite, sous le pouce. */
const props = defineProps<{
  label: string
  sub?: string
  /** Impossible pour l'instant : le toucher dit pourquoi. */
  off?: boolean
  /** La barre de fabrication remplace les boutons. */
  working?: boolean
  duration: number
  qty?: { value: number, max: number, isMax: boolean }
}>()
const emit = defineEmits<{
  (e: 'go'): void
  (e: 'step', delta: number): void
  (e: 'max'): void
}>()
const { t } = useI18n()
</script>

<template>
  <WorkbenchProgress v-if="props.working" :duration="duration" />
  <div v-else class="row">
    <div v-if="qty" class="qty" role="group" :aria-label="t('components.workbench.Dock.quantity')">
      <button type="button" :disabled="qty.value <= 1" :aria-label="t('components.workbench.Dock.less')" @click="emit('step', -1)">
        −
      </button>
      <b>×{{ qty.value }}</b>
      <button type="button" :disabled="qty.value >= qty.max" :aria-label="t('components.workbench.Dock.more')" @click="emit('step', 1)">
        +
      </button>
      <button type="button" class="max" :aria-pressed="qty.isMax" @click="emit('max')">
        Max
      </button>
    </div>
    <button type="button" class="go" :class="{ off }" :aria-disabled="off" data-test="go" @click="emit('go')">
      <span>{{ label }}</span>
      <small v-if="sub">{{ sub }}</small>
    </button>
  </div>
</template>

<style scoped>
.row {
  display: flex;
  align-items: stretch;
  gap: 0.375rem;
}
.qty {
  display: flex;
  flex: none;
  align-items: center;
  border-radius: 0.75rem;
  background: var(--panel);
}
.qty button {
  width: 2.5rem;
  height: 3rem;
  font-size: 1.25rem;
  font-weight: 800;
  cursor: pointer;
}
.qty button:disabled {
  cursor: default;
  opacity: 0.3;
}
.qty b {
  min-width: 2rem;
  font-variant-numeric: tabular-nums;
  text-align: center;
}
.qty .max {
  height: 2.5rem;
  margin-right: 0.2rem;
  border-radius: 0.6rem;
  font-size: 0.75rem;
}
.qty .max[aria-pressed='true'] {
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
}
.go {
  display: flex;
  min-width: 0;
  min-height: 3rem;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 0.75rem;
  background: rgb(var(--brand-solid));
  padding: 0.15rem 0.5rem;
  color: rgb(var(--brand-on));
  font-weight: 900;
  line-height: 1.15;
  cursor: pointer;
}
.go small {
  font-size: 0.7rem;
  font-weight: 700;
}
.go.off {
  border: 2px dashed var(--line);
  background: var(--panel);
  color: var(--soft);
}
@container lab (max-height: 500px) {
  .qty button {
    height: 2.5rem;
  }
  .qty .max {
    height: 2.25rem;
  }
  .go {
    min-height: 2.5rem;
  }
}
</style>
