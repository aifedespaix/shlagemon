<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import { VF_CAPTURES_NEEDED, VF_MISSIONS, VF_WINS_NEEDED, vfWildZone } from '~/data/villageF'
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
const occupied = computed(() => !!occupations[village.value])

const steps = computed(() => {
  const id = props.mission
  const freed = !!vf.raid[id]
  const wins = vf.wins[id] ?? 0
  const captures = vf.captures[id] ?? 0
  return [
    {
      id: 'radio',
      done: !!vf.radio[id],
      text: t(`${k}.step.radio`),
    },
    {
      id: 'ground',
      done: freed || (wins >= VF_WINS_NEEDED && captures >= VF_CAPTURES_NEEDED),
      text: t(`${k}.step.ground`, {
        zone: zone.value,
        wins: freed ? VF_WINS_NEEDED : wins,
        winsMax: VF_WINS_NEEDED,
        caps: freed ? VF_CAPTURES_NEEDED : captures,
        capsMax: VF_CAPTURES_NEEDED,
      }),
    },
    {
      id: 'raid',
      done: freed,
      text: t(`${k}.step.raid`),
    },
  ]
})
const current = computed(() => steps.value.find(s => !s.done)?.id)
</script>

<template>
  <UiModal v-model="open" :title="town" size="sm" guard-taps>
    <div class="flex flex-col gap-3 text-sm leading-snug" data-test="vf-board-body">
      <p>{{ t(`${k}.story.${props.mission}`) }}</p>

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
        <p class="mt-1 text-xs opacity-70">
          {{ t(`${k}.bonus`) }}
        </p>
      </section>

      <section>
        <h3 class="mb-1 text-xs font-bold uppercase opacity-60">
          {{ t(`${k}.after`) }}
        </h3>
        <ul class="list-disc pl-4">
          <li v-if="occupied">
            {{ t(`${k}.reward.clean`) }}
          </li>
          <li v-if="occupied">
            {{ t(`${k}.reward.arena`) }}
          </li>
          <li v-if="occupied">
            {{ t(`${k}.reward.shop`) }}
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
