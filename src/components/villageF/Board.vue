<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import { VF_MISSIONS, vfWildZone } from '~/data/villageF'
import { occupations } from '~/data/villageOccupation'
import { zonesData } from '~/data/zones'

/**
 * L'affiche d'un village à reprendre : ce qui s'y passe, ce qu'il reste à faire
 * et ce que le raid rapporte.
 */
const props = defineProps<{ mission: VfMissionId }>()
const open = defineModel<boolean>({ required: true })

const k = 'components.villageF.Board'
const { t } = useI18n()
const vf = useVillageFStore()

const village = computed(() => VF_MISSIONS.find(m => m.id === props.mission)!.village)
const town = computed(() => t(zonesData.find(z => z.id === village.value)!.name))
const zone = computed(() => t(zonesData.find(z => z.id === vfWildZone(props.mission, zonesData))!.name))
const occupation = computed(() => occupations[village.value]!)
const steps = computed(() => vfMissionSteps(props.mission).map(step => ({
  ...step,
  text: t(`${k}.step.${step.id}`, { ...step, zone: zone.value }),
})))
const current = computed(() => steps.value.find(s => !s.done)?.id)
</script>

<template>
  <UiModal v-model="open" :title="town" size="sm" guard-taps>
    <div class="flex flex-col gap-3 text-sm leading-snug" data-test="vf-board-body">
      <p>{{ t(vf.fallen[props.mission] ? `${k}.fallen` : `${k}.story.${props.mission}`) }}</p>

      <section>
        <h3 class="mb-1 text-xs font-bold uppercase opacity-60">
          {{ t(`${k}.todo`) }}
        </h3>
        <ol class="flex flex-col gap-1">
          <li
            v-for="(s, i) in steps"
            :key="s.id"
            class="flex items-center gap-2 border rounded-lg px-2 py-1.5"
            :class="s.id === current ? 'border-brand-500 bg-brand-500/10 font-bold' : 'border-gray-200 dark:border-gray-700'"
          >
            <span v-if="s.done" class="i-mdi:check-bold shrink-0 text-green-600" aria-hidden="true" />
            <span v-else class="w-4 shrink-0 text-center font-bold">{{ i + 1 }}</span>
            <span>{{ s.text }}</span>
          </li>
        </ol>
        <p v-if="steps.length === 3" class="mt-1 text-xs opacity-70">
          {{ t(`${k}.bonus`) }}
        </p>
      </section>

      <section>
        <h3 class="mb-1 text-xs font-bold uppercase opacity-60">
          {{ t(`${k}.after`) }}
        </h3>
        <p class="border border-green-600/50 rounded-lg bg-green-500/10 px-2 py-1.5 font-bold">
          {{ t(`data.villageOccupation.reward.${occupation.reward}`) }}
        </p>
        <ul class="mt-1 list-disc pl-4">
          <li>{{ t(`${k}.reward.clean`) }}</li>
          <li v-if="occupation.arena">
            {{ t(`${k}.reward.arena`) }}
          </li>
          <li>{{ t(`${k}.reward.flag`) }}</li>
        </ul>
      </section>
    </div>

    <template #footer>
      <UiButton variant="plain" class="min-h-11 w-full" native-type="button" @click="open = false">
        {{ t(`${k}.ok`) }}
      </UiButton>
    </template>
  </UiModal>
</template>
