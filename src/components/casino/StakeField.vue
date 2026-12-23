<script setup lang="ts">
/**
 * Mise libre des tables de tarot et de poker, sous les montants rapides : on tape la
 * somme voulue ou on met tout d'un coup. La valeur n'est pas corrigée d'office, la
 * table dit pourquoi elle ne peut pas être jouée.
 */
const props = defineProps<{
  modelValue: number
  /** Plus grosse mise que la bourse permet. */
  max: number
  inputId: string
}>()
const emit = defineEmits<{ (e: 'update:modelValue', value: number): void }>()
const { t } = useI18n()

function onInput(e: Event) {
  const el = e.target as HTMLInputElement
  const digits = el.value.replace(/\D/g, '').slice(0, 12)
  el.value = digits
  emit('update:modelValue', Number(digits))
}
</script>

<template>
  <div class="flex items-center gap-2">
    <label :for="inputId" class="shrink-0 text-xs font-semibold">{{ t('components.casino.StakeField.custom') }}</label>
    <input
      :id="inputId"
      :value="props.modelValue || ''"
      type="text"
      inputmode="numeric"
      autocomplete="off"
      class="stake-input min-w-0 flex-1"
      @input="onInput"
      @focus="($event.target as HTMLInputElement).select()"
    >
    <button type="button" class="stake-max shrink-0" :disabled="max < 1" @click="emit('update:modelValue', max)">
      {{ t('components.casino.StakeField.max') }}
    </button>
  </div>
</template>

<style scoped>
.stake-input,
.stake-max {
  min-height: 2.75rem;
  border: 2px solid #ffffff44;
  border-radius: 9999px;
  background: #0b4a31;
  color: #fff;
  font-weight: 800;
}
.stake-input {
  padding: 0 1rem;
  text-align: center;
  font-size: 1rem;
  font-variant-numeric: tabular-nums;
}
.stake-input:focus-visible {
  border-color: #ffe27a;
  outline: none;
}
.stake-max {
  padding: 0 1.1rem;
}
.stake-max:disabled {
  opacity: 0.4;
}
</style>
