<script setup lang="ts">
import type { LootTierId } from '~/type/lootbox'
import { LOGIN_CYCLE_DAYS, loginRewardTier } from '~/data/loginCalendar/rewards'
import { tierRank } from '~/data/lootbox/tiers'

/**
 * Calendrier de connexion : s'ouvre seul à la première ouverture du jeu de la
 * journée (une fois l'aventure commencée). Grille de 30 cases, une boîte par
 * case, plus grosse tous les 5 jours.
 */
const calendar = useLoginCalendarStore()
const gameState = useGameStateStore()
const lootModal = useLootBoxModalStore()
const audio = useAudioStore()
const { t } = useI18n()

const show = ref(false)
const gained = ref<{ day: number, tier: LootTierId, boxId: string | null } | null>(null)

const days = Array.from({ length: LOGIN_CYCLE_DAYS }, (_, i) => {
  const day = i + 1
  return {
    day,
    tier: loginRewardTier(day),
  }
})

const claimable = computed(() => !gained.value && calendar.canClaim())
/** Jours cochés dans la grille, y compris celui qu'on vient de récupérer. */
const doneCount = computed(() => calendar.done)
/** Jour mis en avant : celui à récupérer, ou celui qu'on vient de cocher. */
const focusDay = computed(() => gained.value ? gained.value.day : calendar.nextDay)
const streak = computed(() => calendar.currentStreak())

function tierName(tier: LootTierId) {
  return t(`components.loginCalendar.Modal.tiers.${tier}`)
}

function claim() {
  const res = calendar.claim()
  if (!res)
    return
  gained.value = res
  audio.playSynthSfx(`lootStep${tierRank(res.tier)}` as 'lootStep0')
}

function openBox() {
  const id = gained.value?.boxId
  show.value = false
  if (id)
    nextTick(() => lootModal.openBox(id))
}

onMounted(() => {
  window.setTimeout(() => {
    if (gameState.hasPokemon && calendar.canClaim())
      show.value = true
  }, 1500)
})
</script>

<template>
  <UiModal v-model="show" :title="t('components.loginCalendar.Modal.title')" size="md" @close="gained = null">
    <div class="flex flex-col gap-3">
      <p class="m-0 text-sm opacity-80">
        {{ t('components.loginCalendar.Modal.intro') }}
      </p>

      <div class="flex gap-2 text-sm">
        <div class="flex-1 border border-gray-300 px-2 py-1 dark:border-gray-700">
          <div class="text-xs opacity-70">
            {{ t('components.loginCalendar.Modal.streak') }}
          </div>
          <div class="font-bold">
            {{ t('components.loginCalendar.Modal.streakDays', { n: gained ? calendar.streak : streak }) }}
          </div>
        </div>
        <div class="flex-1 border border-gray-300 px-2 py-1 dark:border-gray-700">
          <div class="text-xs opacity-70">
            {{ t('components.loginCalendar.Modal.best') }}
          </div>
          <div class="font-bold">
            {{ t('components.loginCalendar.Modal.streakDays', { n: calendar.bestStreak }) }}
          </div>
        </div>
      </div>

      <ol class="grid grid-cols-5 m-0 list-none gap-1 p-0 sm:grid-cols-6">
        <li
          v-for="d in days"
          :key="d.day"
          class="login-day relative flex flex-col items-center justify-center gap-0.5 border-2 py-1.5 text-center"
          :class="[
            `loot-r${tierRank(d.tier)}`,
            d.day <= doneCount ? 'is-done' : '',
            d.day === focusDay ? 'is-focus' : '',
            d.tier !== 'normal' ? 'is-special' : '',
          ]"
          :aria-label="d.day <= doneCount
            ? t('components.loginCalendar.Modal.done', { n: d.day })
            : d.tier !== 'normal'
              ? t('components.loginCalendar.Modal.special', { n: d.day, tier: tierName(d.tier) })
              : t('components.loginCalendar.Modal.day', { n: d.day })"
        >
          <span class="text-[10px] leading-none opacity-70">{{ d.day }}</span>
          <span v-if="d.day <= doneCount" class="i-carbon-checkmark text-base" aria-hidden="true" />
          <LootboxBox v-else class="size-6" :tier="d.tier" />
        </li>
      </ol>

      <div v-if="gained" class="loot-r-box border-2 px-3 py-2 text-sm font-bold" :class="`loot-r${tierRank(gained.tier)}`" style="border-color: var(--lc); background: var(--ls)">
        {{ t('components.loginCalendar.Modal.gained', { day: gained.day, tier: tierName(gained.tier) }) }}
      </div>
    </div>

    <template #footer>
      <div class="w-full flex gap-2">
        <template v-if="claimable">
          <UiButton variant="plain" tone="ok" class="grow" @click="claim">
            {{ t('components.loginCalendar.Modal.claim') }}
          </UiButton>
        </template>
        <template v-else>
          <UiButton v-if="gained?.boxId" variant="plain" tone="brand" class="grow" @click="openBox">
            {{ t('components.loginCalendar.Modal.open') }}
          </UiButton>
          <UiButton variant="tonal" tone="neutral" :class="gained?.boxId ? '' : 'grow'" @click="show = false">
            {{ gained?.boxId ? t('components.loginCalendar.Modal.later') : t('components.loginCalendar.Modal.next') }}
          </UiButton>
        </template>
      </div>
    </template>
  </UiModal>
</template>

<style scoped>
.login-day {
  border-color: color-mix(in srgb, currentColor 18%, transparent);
  background: transparent;
}
.login-day.is-special {
  border-color: var(--lc);
}
.login-day.is-done {
  opacity: 0.55;
  background: var(--ls);
}
.login-day.is-focus {
  opacity: 1;
  border-color: var(--lc);
  background: var(--ls);
  box-shadow: 0 0 0 2px var(--lc);
}
</style>
