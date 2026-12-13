<script setup lang="ts">
import type { LootOpening, LootRarity } from '~/type/lootbox'
import { mergeGifts } from '~/utils/lootRecap'

/**
 * Récapitulatif de « Tout ouvrir » : les boîtes sont déjà tirées, les cadeaux
 * identiques sont additionnés et défilent du plus rare au moins rare, chacun
 * avec un petit son. Un toucher sur la liste (ou « Passer ») affiche tout.
 */
const props = defineProps<{ openings: readonly LootOpening[] }>()
const emit = defineEmits<{ (e: 'done'): void }>()

const { t } = useI18n()
const audio = useAudioStore()
const reduced = useReducedMotion()

const gifts = computed(() => mergeGifts(props.openings))
const best = computed(() => Math.max(0, ...gifts.value.map(g => g.rarity)) as LootRarity)
const shown = ref(0)
const finished = computed(() => shown.value >= gifts.value.length)
const timers: ReturnType<typeof setTimeout>[] = []
const jingles = [
  'lootNormal',
  'lootRare',
  'lootEpic',
  'lootLegendary',
] as const

function end() {
  if (shown.value < gifts.value.length)
    shown.value = gifts.value.length
  audio.playSynthSfx(jingles[best.value])
  emit('done')
}

function skip() {
  timers.splice(0).forEach(clearTimeout)
  end()
}

onMounted(() => {
  audio.playSynthSfx('lootAll')
  const step = reduced.value
    ? 40
    : Math.max(70, Math.min(160, 1400 / gifts.value.length))
  gifts.value.forEach((_, i) => {
    timers.push(setTimeout(() => {
      shown.value = i + 1
      audio.playSynthSfx(gifts.value[i].rarity >= 2
        ? 'lootSparkle'
        : 'lootTally')
    }, 300 + i * step))
  })
  timers.push(setTimeout(end, 300 + gifts.value.length * step + 150))
})
onBeforeUnmount(() => timers.splice(0).forEach(clearTimeout))
</script>

<template>
  <div class="flex flex-col gap-3">
    <p class="m-0 text-center text-sm font-bold">
      {{ t('components.lootbox.Recap.summary', { n: props.openings.length }) }}
    </p>
    <ul class="recap-list tiny-scrollbar m-0 flex flex-col list-none gap-1.5 overflow-y-auto p-0 pr-1" @click="skip">
      <LootboxGift
        v-for="(g, i) in gifts.slice(0, shown)"
        :key="i"
        :gift="g"
        row
        :class="reduced ? '' : 'recap-in'"
      />
    </ul>
    <div class="flex justify-center gap-2">
      <UiButton v-if="!finished" variant="ghost" tone="neutral" @click="skip">
        {{ t('components.lootbox.OpenView.skip') }}
      </UiButton>
      <slot v-else name="done" />
    </div>
  </div>
</template>

<style scoped>
/* Liste à hauteur stable : les lignes gardent leur taille (jamais écrasées), la liste défile, les boutons restent visibles. */
.recap-list {
  --recap-room: calc(92dvh - 13rem);
  min-height: min(22rem, var(--recap-room));
  max-height: var(--recap-room);
  overscroll-behavior: contain;
  align-content: flex-start;
}
.recap-list > :deep(.gift) {
  flex: none;
  min-height: 44px;
}
.recap-in {
  animation: recap-in 0.28s cubic-bezier(0.2, 1.4, 0.4, 1) both;
}
@keyframes recap-in {
  from {
    opacity: 0;
    transform: translateX(-24px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
</style>
