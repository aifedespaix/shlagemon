<script setup lang="ts">
import type { LootGift, LootRarity, LootTierId } from '~/type/lootbox'
import { allItems } from '~/data/items'

/**
 * Animation d'ouverture d'une boîte.
 *
 * - Défilé (par défaut) : la boîte tremble (plus longtemps si un cadeau rare
 *   arrive, sans le révéler), le couvercle s'ouvre, les cadeaux apparaissent
 *   du moins rare au plus rare. Avant un épique ou un légendaire : une pause
 *   et un trait de la couleur de rareté.
 * - Liste (animations réduites) : pas de secousse, lignes qui apparaissent.
 *
 * Le tirage est déjà fait quand l'animation commence (`roll` applique les
 * gains) : l'animation ne décide de rien, « Passer » affiche tout de suite.
 */
const props = defineProps<{
  tier: LootTierId
  /** Lance le tirage (appelé une seule fois, à l'ouverture). */
  roll?: () => LootGift[] | null
  /** Cadeaux d'une ouverture déjà faite : l'animation se joue d'elle-même. */
  replay?: LootGift[]
}>()

const emit = defineEmits<{
  (e: 'done', gifts: LootGift[]): void
}>()

const { t } = useI18n()
const audio = useAudioStore()
const reduced = useReducedMotion()

type Phase = 'closed' | 'opening' | 'reveal' | 'done'
const phase = ref<Phase>('closed')
const gifts = ref<LootGift[]>([])
const shown = ref(0)
const lidOpen = ref(false)
const sweep = ref<LootRarity | null>(null)
const timers: ReturnType<typeof setTimeout>[] = []

const best = computed(() => Math.max(0, ...gifts.value.map(g => g.rarity)) as LootRarity)
const shake = computed<0 | 1 | 2 | 3>(() => {
  if (phase.value !== 'opening' || reduced.value)
    return 0
  return best.value >= 2
    ? 3
    : best.value === 1
      ? 2
      : 1
})
const visible = computed(() => gifts.value.slice(0, shown.value))
const announcement = computed(() => phase.value === 'done'
  ? t('components.lootbox.OpenView.announce', {
      list: gifts.value.map(g => `${g.qty} ${giftLabel(g)}`).join(', '),
    })
  : '')

function giftLabel(g: LootGift): string {
  return g.kind === 'currency'
    ? t(`components.lootbox.Gift.currency.${g.currency}`)
    : t(allItems.find(i => i.id === g.id)?.name ?? g.id)
}

function later(fn: () => void, ms: number) {
  timers.push(setTimeout(fn, ms))
}
function clearTimers() {
  timers.splice(0).forEach(clearTimeout)
}
onBeforeUnmount(clearTimers)

const sfx = [
  'lootNormal',
  'lootRare',
  'lootEpic',
  'lootLegendary',
] as const
function reveal(i: number) {
  shown.value = i + 1
  audio.playSynthSfx(sfx[gifts.value[i].rarity])
}

function finish() {
  clearTimers()
  lidOpen.value = true
  sweep.value = null
  shown.value = gifts.value.length
  phase.value = 'done'
  emit('done', gifts.value)
}

function play(list: LootGift[]) {
  gifts.value = list
  phase.value = 'opening'
  const open = reduced.value
    ? 0
    : (best.value >= 2
        ? 3
        : best.value === 1
          ? 2
          : 1) * 350 + 350
  later(() => {
    lidOpen.value = true
    phase.value = 'reveal'
    let at = reduced.value ? 60 : 250
    list.forEach((g, i) => {
      const last = i === list.length - 1
      if (!reduced.value && last && g.rarity >= 2) {
        at += 500
        later(() => (sweep.value = g.rarity), at - 300)
      }
      later(() => reveal(i), at)
      at += reduced.value
        ? 90
        : (i === list.length - 2
            ? 420
            : 320)
    })
    later(finish, at + 300)
  }, open)
}

function start() {
  if (phase.value !== 'closed' || !props.roll)
    return
  const list = props.roll()
  if (list)
    play(list)
}

onMounted(() => {
  if (props.replay?.length)
    play(props.replay)
})
</script>

<template>
  <div class="open-view">
    <div class="stage">
      <span v-if="sweep !== null" :key="sweep" class="sweep" :class="`loot-r${sweep}`" aria-hidden="true" />
      <button
        type="button"
        class="box"
        :class="{ 'is-small': phase !== 'closed', 'is-idle': phase === 'closed' && !reduced }"
        :disabled="phase !== 'closed'"
        :aria-label="t('components.lootbox.OpenView.openAria')"
        @click="start"
      >
        <LootboxBox :tier="props.tier" :open="lidOpen" :shake="shake" />
      </button>
      <p v-if="phase === 'closed'" class="hint">
        {{ t('components.lootbox.OpenView.hint') }}
      </p>
      <ul class="gifts" :class="{ 'is-list': reduced }">
        <LootboxGift v-for="(g, i) in visible" :key="i" :gift="g" :row="reduced" class="pop" />
      </ul>
    </div>
    <div class="foot">
      <UiButton
        v-if="phase === 'closed'"
        variant="plain"
        tone="brand"
        size="lg"
        class="grow"
        @click="start"
      >
        {{ t('components.lootbox.OpenView.open') }}
      </UiButton>
      <UiButton
        v-else-if="phase !== 'done'"
        variant="ghost"
        tone="neutral"
        @click="finish"
      >
        {{ t('components.lootbox.OpenView.skip') }}
      </UiButton>
      <slot v-else name="done" />
    </div>
    <p class="sr-only" role="status" aria-live="polite">
      {{ announcement }}
    </p>
  </div>
</template>

<style scoped>
.open-view {
  display: flex;
  flex-direction: column;
  min-height: 0;
  gap: 12px;
}
.stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 330px;
}
.box {
  width: 150px;
  height: 130px;
  padding: 0;
  background: none;
  border: 0;
  cursor: pointer;
  transition: transform 0.5s ease;
}
.box:focus-visible {
  outline: 3px solid currentColor;
  outline-offset: 4px;
}
.box:disabled {
  cursor: default;
}
.box.is-small {
  transform: scale(0.6);
  margin: -18px 0;
}
.box.is-idle {
  animation: bob 2.2s ease-in-out infinite;
}
@keyframes bob {
  50% {
    transform: translateY(-5px);
  }
}
.hint {
  font-size: 13px;
  opacity: 0.7;
}
.gifts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  width: 100%;
  padding: 0;
}
.gifts.is-list {
  flex-direction: column;
  flex-wrap: nowrap;
  gap: 6px;
}
.pop {
  animation: pop 0.35s cubic-bezier(0.2, 1.4, 0.4, 1);
}
@keyframes pop {
  from {
    opacity: 0;
    transform: translateY(14px) scale(0.85);
  }
}
.sweep {
  position: absolute;
  left: 0;
  right: 0;
  top: 46%;
  height: 6px;
  background: var(--lc);
  transform-origin: left;
  pointer-events: none;
  animation: sweep 0.7s ease-out forwards;
}
@keyframes sweep {
  0% {
    transform: scaleX(0);
    opacity: 1;
  }
  60% {
    transform: scaleX(1);
    opacity: 1;
  }
  100% {
    transform: scaleX(1);
    opacity: 0;
  }
}
.foot {
  display: flex;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
}
.grow {
  flex: 1;
}
@media (prefers-reduced-motion: reduce) {
  .box {
    transition: none;
  }
  .box.is-idle,
  .pop,
  .sweep {
    animation: none;
  }
}
</style>
