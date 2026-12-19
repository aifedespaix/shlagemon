<script setup lang="ts">
/** Nombre abrégé (K, M, Md…) avec la valeur exacte en infobulle quand il est raccourci. */
const props = withDefaults(defineProps<{ value: number, digits?: number }>(), { digits: 0 })
const { fmt, exact } = useNumberFormat()
const text = computed(() => fmt(props.value, props.digits))
const title = computed(() => exact(props.value))
</script>

<template>
  <span v-tooltip="title" class="tabular-nums">{{ text }}</span>
</template>
