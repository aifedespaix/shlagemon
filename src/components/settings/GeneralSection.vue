<script setup lang="ts">
import type { Locale } from '~/constants/locales'
import { storeToRefs } from 'pinia'
import { availableLocales } from '~/constants/locales'
import ApkUpdateRow from './ApkUpdateRow.vue'
import MotionSettings from './MotionSettings.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsSegmented from './SettingsSegmented.vue'
import SettingsToggle from './SettingsToggle.vue'
import UpdateRow from './UpdateRow.vue'

const { t, locale } = useI18n()
const isNativeApp = __NATIVE_APP__
const router = useRouter()
const { switchLang } = useLangSwitch()
const { showVillagesOnMap } = storeToRefs(useInterfaceStore())
const calendar = useLoginCalendarStore()

const options = computed(() => availableLocales.map(l => ({
  label: t(`components.LanguageSelector.${l}`),
  value: l as string,
})))

async function changeLanguage(value: string) {
  const path = await switchLang(value as Locale)
  if (path)
    router.push(path)
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <SettingsGroup :title="t('components.settings.GeneralSection.language')">
      <div class="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
        <p class="min-w-0 flex-1 text-xs text-gray-500 dark:text-gray-400">
          {{ t('components.settings.GeneralSection.languageDescription') }}
        </p>
        <SettingsSegmented
          :model-value="locale"
          :options="options"
          :label="t('components.settings.GeneralSection.language')"
          @update:model-value="changeLanguage"
        />
      </div>
    </SettingsGroup>
    <SettingsGroup :title="t('components.settings.GeneralSection.game')">
      <SettingsToggle
        v-model="showVillagesOnMap"
        :label="t('components.settings.GeneralSection.villagesOnMap')"
        :description="t('components.settings.GeneralSection.villagesOnMapDescription')"
      />
      <div class="min-h-14 flex items-center gap-4 px-3 py-2">
        <div class="min-w-0 flex-1">
          <div class="text-sm font-medium">
            {{ t('components.settings.GeneralSection.daily') }}
          </div>
          <p class="m-0 text-xs text-gray-500 dark:text-gray-400">
            {{ t('components.settings.GeneralSection.dailyDescription') }}
          </p>
        </div>
        <UiButton variant="tonal" tone="neutral" @click="calendar.panelOpen = true">
          {{ t('components.settings.GeneralSection.dailyOpen') }}
        </UiButton>
      </div>
    </SettingsGroup>
    <MotionSettings />
    <SettingsGroup :title="t('components.settings.UpdateRow.label')">
      <ApkUpdateRow v-if="isNativeApp" />
      <UpdateRow v-else />
    </SettingsGroup>
  </div>
</template>
