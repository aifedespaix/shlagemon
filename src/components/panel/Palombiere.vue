<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import { appeaux, maxCharges, SPACE_APPEAU, WINS_PER_CHARGE } from '~/data/appeaux'
import { zemmerde } from '~/data/bar/regulars'

/**
 * La Palombière : le râtelier des appeaux (récapitulatif, activation aussi
 * possible depuis l'étui), les essais de sifflet et les épreuves de Zemmerde.
 */
const panel = useMainPanelStore()
const appeau = useAppeauStore()
const dex = useShlagedexStore()
const audio = useAudioStore()
const quests = useQuests()
const { t } = useI18n()

const k = 'components.panel.Palombiere'
/** Le mot de passe se lit d'abord sur un PC. */
const PC = { kind: 'poi', poi: 'bar' } as const
const contest = ref(false)
const duel = ref(false)
const word = ref('')
const wrong = ref(false)

const quest = computed(() => appeau.current)
const goal = computed(() => appeau.goal)
const target = computed(() => goal.value?.counter === 'kings'
  ? quests.kingTarget()
  : goal.value?.target)
/** Le concours et le mot de passe se jouent ici : pas de « Y aller ». */
const onSpot = computed(() => goal.value?.counter === 'contest')
const isDuel = computed(() => goal.value?.counter === 'duel')
const password = computed(() => goal.value?.counter === 'password')
const goBlocked = computed(() => quests.goBlockedReason(target.value))

/** Crochet choisi au râtelier : l'appeau qui sonne, sinon l'épreuve en cours. */
/** Avant l'anomalie, le râtelier s'arrête aux appeaux des niveaux 1 à 100. */
const hookCount = computed(() => appeau.total < appeaux.length
  ? appeau.total
  : SPACE_APPEAU + 1)
const lastHook = (tier: number) => Math.min(tier, hookCount.value - 1)
const selected = ref(appeau.active ?? lastHook(appeau.tier))
watch(() => appeau.tier, tier => selected.value = lastHook(tier))

const hooks = computed(() => Array.from({ length: hookCount.value }, (_, i) => {
  const owned = i < appeau.tier || (i === SPACE_APPEAU && appeau.hasGrand)
  return {
    index: i,
    owned,
    next: i === appeau.tier && !owned,
    active: appeau.active === i,
    empty: owned && !appeau.charges[i],
    color: appeaux[i]?.color ?? '#f59e0b',
    name: nameOf(i),
  }
}))

function nameOf(index: number): string {
  return index === SPACE_APPEAU
    ? t(`${k}.space`)
    : t(`data.appeaux.${appeaux[index].id}.name`)
}

const shown = computed(() => hooks.value[selected.value])
const range = computed(() => appeaux[selected.value] ?? null)
const usable = computed(() => appeau.canUse(selected.value))
const isQuest = computed(() => selected.value === appeau.tier && !!quest.value)
const level = computed(() => Math.min(appeau.grandLevel, appeau.levelCap))
const mine = computed(() => dex.activeShlagemon?.lvl ?? 1)

const note = ref(t(`${k}.quiet`))
const flight = ref(0)
const birds = ref(0)
const streak = ref(0)

/** Place de l'appeau choisi dans la file (0 : il n'y est pas). */
const place = computed(() => appeau.lineup.indexOf(selected.value) + 1)

function toggle() {
  const was = place.value
  appeau.toggle(selected.value)
  if (was) {
    note.value = t(was === 1
      ? `${k}.stored`
      : `${k}.unqueued`)
  }
  else {
    note.value = t(place.value === 1
      ? `${k}.activated`
      : `${k}.queued`, { n: place.value })
  }
}

const toggleLabel = computed(() => {
  if (place.value) {
    return t(place.value === 1
      ? `${k}.putAway`
      : `${k}.unqueue`, { n: place.value })
  }
  return t(appeau.active === null
    ? `${k}.activate`
    : `${k}.enqueue`)
})

function blown(result: 'short' | 'good' | 'long') {
  streak.value = result === 'good'
    ? streak.value + 1
    : 0
  audio.playSynthSfx(result === 'good'
    ? `whistle${selected.value as 0}`
    : result === 'short'
      ? 'whistleShort'
      : 'whistleLong')
  birds.value = result === 'good'
    ? Math.min(9, 2 + streak.value)
    : 0
  flight.value += 1
  note.value = streak.value > 1
    ? t(`${k}.streak`, { n: streak.value })
    : t(`${k}.${result}`)
}

function submit() {
  wrong.value = !appeau.tryPassword(word.value)
  if (!wrong.value)
    word.value = ''
}

function createIntro(next: () => void): DialogNode[] {
  return [
    {
      id: 'intro',
      text: t(appeau.met
        ? `${k}.introAgain`
        : `${k}.intro`),
      responses: [
        {
          label: t(`${k}.cta`),
          type: 'primary',
          action: () => {
            appeau.meet()
            next()
          },
        },
      ],
    },
  ]
}
</script>

<template>
  <AppeauDuel v-if="duel" :index="appeau.tier" @close="duel = false" />
  <PanelPoiDialogFlow
    v-else
    :title="t(`${k}.title`)"
    :character="zemmerde"
    :create-intro="appeau.met ? undefined : createIntro"
    :play-character-track="false"
    @exit="panel.showVillage()"
  >
    <div class="max-w-md w-full flex flex-col items-center gap-2 p-2">
      <AppeauContest v-if="contest" @won="appeau.winContest()" @quit="contest = false" />
      <template v-else>
        <AppeauHide :flight="flight" :birds="birds" :message="note" />

        <!-- Le râtelier : les sifflets gagnés, celui qu'on convoite, les autres à venir. -->
        <ul class="grid m-0 w-full list-none gap-1 border-y-4 border-#8a5a32 rounded bg-#8a5a32/15 p-1" :class="hookCount > 6 ? 'grid-cols-6' : 'grid-cols-5'" :aria-label="t(`${k}.rack`)">
          <li v-for="h in hooks" :key="h.index">
            <button
              v-tooltip="h.name"
              type="button"
              class="hook relative h-12 w-full flex cursor-pointer items-center justify-center border-2 rounded-lg bg-transparent p-0"
              :class="selected === h.index ? 'border-current bg-gray-500/15' : h.next ? 'border-dashed' : 'border-transparent'"
              :style="h.next && selected !== h.index ? { borderColor: h.color } : undefined"
              :aria-label="h.name"
              :aria-pressed="selected === h.index"
              :data-test="`appeau-hook-${h.index}`"
              @click="selected = h.index"
            >
              <AppeauIcon :index="h.index" class="hook-icon h-9 w-9" :class="h.owned ? (h.empty ? 'op-45' : '') : h.next ? 'grayscale op-60' : 'grayscale op-25'" />
              <span v-if="h.active" class="absolute right-0.5 top-0.5 h-2.5 w-2.5 border border-white rounded-full" :style="{ background: h.color }" aria-hidden="true" />
            </button>
          </li>
        </ul>

        <section class="w-full flex flex-col gap-2 border border-gray-500/30 rounded-xl p-3">
          <div class="flex items-center gap-2">
            <div class="min-w-0 flex flex-1 flex-col leading-tight">
              <b>{{ shown.name }}</b>
              <span class="text-xs op-70">
                {{ range ? t(`${k}.spot`, { min: range.min, max: range.max }) : t(`${k}.exact`, { n: level }) }}
                <template v-if="shown.owned"> · {{ t(`${k}.charges`, { n: appeau.charges[selected], max: maxCharges(selected) }) }}</template>
              </span>
            </div>
            <span v-if="shown.active" class="rounded px-2 py-0.5 text-xs text-white font-bold" :style="{ background: shown.color }">{{ t(`${k}.active`) }}</span>
          </div>
          <p class="m-0 text-xs italic op-75">
            {{ range ? t(`data.appeaux.${range.id}.lore`) : t(`${k}.spaceLore`) }}
          </p>

          <template v-if="shown.owned">
            <UiButton
              :variant="place ? 'outline' : 'plain'"
              :tone="place ? 'neutral' : 'brand'"
              native-type="button"
              block
              :disabled="!place && !usable"
              data-test="appeau-toggle"
              @click="toggle"
            >
              {{ toggleLabel }}
            </UiButton>
            <span v-if="!place && !usable" class="text-xs op-70">{{ shown.empty ? t(`${k}.empty`, { wins: WINS_PER_CHARGE }) : t(`${k}.closed`) }}</span>
            <template v-if="selected === SPACE_APPEAU">
              <div class="flex items-center gap-2">
                <input
                  type="range"
                  min="1"
                  :max="appeau.levelCap"
                  :value="level"
                  class="h-10 min-w-0 flex-1 accent-amber-500"
                  :aria-label="t(`${k}.dial`)"
                  @input="appeau.setGrandLevel(Number(($event.target as HTMLInputElement).value))"
                >
                <output class="w-12 text-right text-2xl font-800 tabular-nums">{{ level }}</output>
              </div>
              <div class="grid grid-cols-4 gap-1.5">
                <UiButton v-for="d in [-10, -1, 1, 10]" :key="d" variant="tonal" tone="neutral" native-type="button" @click="appeau.setGrandLevel(level + d)">
                  {{ d > 0 ? `+${d}` : d }}
                </UiButton>
              </div>
              <UiButton variant="ghost" tone="neutral" size="sm" native-type="button" block @click="appeau.setGrandLevel(mine)">
                {{ t(`${k}.mine`, { n: mine }) }}
              </UiButton>
            </template>
            <AppeauBlow @blown="blown" />
            <UiButton v-if="selected === 4" variant="ghost" tone="neutral" size="sm" native-type="button" @click="contest = true">
              {{ t(`${k}.replay`) }}
            </UiButton>
          </template>

          <template v-else-if="isQuest && appeau.available">
            <template v-if="goal">
              <span class="text-xs font-bold op-70">{{ t(`${k}.step`, { n: appeau.step + 1, total: quest.steps.length }) }}</span>
              <p class="m-0 text-sm">
                {{ t(`data.appeaux.${quest.id}.steps.${appeau.step + 1}`) }}
              </p>
              <div class="flex items-center gap-2">
                <span class="h-2 flex-1 overflow-hidden rounded-full bg-gray-500/25">
                  <span class="block h-full" :style="{ width: `${goal.value / goal.need * 100}%`, background: quest.color }" />
                </span>
                <span class="text-xs font-bold tabular-nums">{{ goal.value }} / {{ goal.need }}</span>
              </div>
            </template>
            <form v-if="password" class="flex flex-col gap-1" @submit.prevent="submit">
              <label for="appeau-password" class="text-xs font-bold">{{ t(`${k}.password`) }}</label>
              <div class="flex gap-2">
                <input
                  id="appeau-password"
                  v-model="word"
                  type="text"
                  autocomplete="off"
                  autocapitalize="off"
                  maxlength="20"
                  class="min-w-0 flex-1 border border-gray-500/40 rounded-lg bg-transparent px-3 text-base"
                  @input="wrong = false"
                >
                <UiButton native-type="submit" :disabled="!word.trim()">
                  {{ t(`${k}.submit`) }}
                </UiButton>
              </div>
              <UiButton variant="ghost" tone="neutral" size="sm" native-type="button" :disabled="!!quests.goBlockedReason(PC)" @click="quests.go(PC)">
                {{ t(`${k}.goPc`) }}
              </UiButton>
              <span v-if="wrong" role="alert" class="text-xs text-red-600 dark:text-red-400">{{ t(`${k}.wrong`) }}</span>
            </form>
            <UiButton v-if="onSpot" native-type="button" block @click="contest = true">
              {{ t(`${k}.contest`) }}
            </UiButton>
            <UiButton v-else-if="isDuel" native-type="button" block @click="duel = true">
              {{ t(`${k}.duel`) }}
            </UiButton>
            <UiButton
              v-else-if="target && !password"
              variant="tonal"
              native-type="button"
              block
              :disabled="!!goBlocked"
              @click="quests.go(target, target.kind === 'zone' && !!target.king)"
            >
              {{ t(`${k}.go`) }}
            </UiButton>
            <span v-if="target && goBlocked && !onSpot && !password && !isDuel" class="text-xs op-70">{{ goBlocked }}</span>
          </template>
          <p v-else-if="isQuest" class="m-0 text-sm">
            {{ t(`${k}.waitAnomaly`) }}
          </p>
          <p v-else class="m-0 text-sm">
            {{ t(`${k}.locked`, { name: nameOf(selected - 1) }) }}
          </p>
        </section>

        <p v-if="appeau.hasGrand && selected === SPACE_APPEAU" class="m-0 text-center text-xs font-semibold">
          {{ t(`${k}.done`) }}
        </p>
      </template>
    </div>
  </PanelPoiDialogFlow>
</template>

<style scoped>
@media (max-height: 700px) {
  .hook {
    height: 2.5rem;
  }
  .hook-icon {
    height: 1.875rem;
    width: 1.875rem;
  }
}
</style>
