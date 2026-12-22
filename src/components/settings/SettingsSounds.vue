<script setup lang="ts">
import type { SfxId } from '~/data/sfx'
import type { SoundCategory, SoundPresetId } from '~/data/soundCategories'
import { matchingPreset, SOUND_GROUPS, SOUND_PRESETS } from '~/data/soundCategories'
import SettingsGroup from './SettingsGroup.vue'
import SettingsToggle from './SettingsToggle.vue'

/**
 * « À la carte » choice of the sound effects: ready-made profiles first, then
 * every category, by family, each with a sample to listen to.
 */
const emit = defineEmits<{ (e: 'back'): void }>()

const { t } = useI18n()
const audio = useAudioStore()
const back = ref<HTMLButtonElement>()
onMounted(() => back.value?.focus({ preventScroll: true }))

const key = 'components.settings.SettingsSounds'
const presets = Object.keys(SOUND_PRESETS) as SoundPresetId[]
const current = computed(() => (audio.isSfxEnabled
  ? matchingPreset(audio.mutedCategories)
  : null))

function file(id: SfxId) {
  return () => audio.playSfx(id, { category: null })
}
function synth(kind: Parameters<typeof audio.playSynthSfx>[0]) {
  return () => audio.playSynthSfx(kind, null)
}
function lab(kind: Parameters<typeof audio.playLabSfx>[0]) {
  return () => audio.playLabSfx(kind, {}, true)
}

/** One representative sound per category. */
const samples: Record<SoundCategory, () => unknown> = {
  shiny: file('shiny'),
  rarity: file('rarity-100'),
  anomaly: synth('lootBoom'),
  combat: synth('playerAttack'),
  clicks: synth('click'),
  capture: synth('capCatch'),
  potions: file('items-active-potion'),
  evolution: file('lvl-up'),
  rewards: synth('lootRare'),
  notifications: file('toast-default'),
  dialogs: file('confirm'),
  navigation: file('shop-enter'),
  shops: file('buy-buy-a'),
  village: file('mini-game-connectfour-player'),
  casino: synth('slotWin'),
  tv: file('couch-tv-shop'),
  pcSystem: synth('pcBoot'),
  pcGames: synth('gWin'),
  spaceFire: lab('labShot'),
  spaceShips: lab('labAlert'),
  spaceLoot: lab('labLootFanfare'),
  spaceWorkshop: synth('lbLaunch'),
}

function isOn(category: SoundCategory) {
  return audio.allows(category)
}

/** With the effects off, switching one category on brings back that one only. */
function toggle(category: SoundCategory, enabled: boolean) {
  if (enabled && !audio.isSfxEnabled)
    audio.keepOnly([category])
  else
    audio.setCategory(category, enabled)
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex items-center gap-2">
      <button
        ref="back"
        type="button"
        class="h-11 w-11 flex shrink-0 items-center justify-center rounded-xl outline-none hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-white/5 dark:focus-visible:ring-brand-300"
        :aria-label="t(`${key}.back`)"
        @click="emit('back')"
      >
        <span class="i-carbon-arrow-left text-xl" aria-hidden="true" />
      </button>
      <h3 class="min-w-0 text-base font-bold">
        {{ t(`${key}.title`) }}
      </h3>
    </div>

    <section class="flex flex-col gap-2">
      <h4 class="px-3 text-xs text-gray-500 font-semibold tracking-wide uppercase dark:text-gray-400">
        {{ t(`${key}.profiles`) }}
      </h4>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="id in presets"
          :key="id"
          type="button"
          class="min-h-11 border rounded-xl px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300"
          :class="current === id
            ? 'border-brand bg-brand/15 text-brand-ink'
            : 'border-gray-200 hover:bg-gray-100 dark:border-white/10 dark:hover:bg-white/5'"
          :aria-pressed="current === id"
          @click="audio.keepOnly(SOUND_PRESETS[id])"
        >
          {{ t(`${key}.presets.${id}.label`) }}
        </button>
      </div>
      <p class="px-3 text-xs text-gray-500 dark:text-gray-400" role="status">
        {{ !audio.isSfxEnabled
          ? t(`${key}.off`)
          : t(`${key}.presets.${current ?? 'custom'}.description`) }}
      </p>
    </section>

    <SettingsGroup v-for="group in SOUND_GROUPS" :key="group.id">
      <div class="flex items-center gap-2 px-3 pt-1">
        <span :class="group.icon" class="shrink-0 text-lg text-brand-ink" aria-hidden="true" />
        <h4 class="min-w-0 flex-1 text-sm font-bold">
          {{ t(`${key}.groups.${group.id}`) }}
        </h4>
        <button
          type="button"
          class="min-h-11 shrink-0 rounded-lg px-2 text-xs text-brand-ink font-semibold outline-none hover:bg-brand/10 focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300"
          :aria-label="t(`${key}.onlyLabel`, { group: t(`${key}.groups.${group.id}`) })"
          @click="audio.keepOnly(group.categories)"
        >
          {{ t(`${key}.only`) }}
        </button>
      </div>
      <div v-for="category in group.categories" :key="category" class="flex items-center">
        <button
          type="button"
          class="h-11 w-11 flex shrink-0 items-center justify-center rounded-xl text-gray-500 outline-none hover:bg-gray-100 dark:text-gray-400 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-white/5 dark:focus-visible:ring-brand-300"
          :disabled="!audio.isSfxEnabled"
          :aria-label="t(`${key}.listen`, { sound: t(`${key}.categories.${category}.label`) })"
          @click="samples[category]()"
        >
          <span class="i-carbon-play-filled-alt" aria-hidden="true" />
        </button>
        <SettingsToggle
          class="min-w-0 flex-1"
          :model-value="isOn(category)"
          :label="t(`${key}.categories.${category}.label`)"
          :description="t(`${key}.categories.${category}.description`)"
          @update:model-value="toggle(category, $event)"
        />
      </div>
    </SettingsGroup>
  </div>
</template>
