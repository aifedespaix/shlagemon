<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import { appeaux, SPACE_APPEAU } from '~/data/appeaux'
import { zemmerde } from '~/data/bar/regulars'

/** La Palombière : le carnet de tri de Zemmerde, son concours et le mot de passe de l'énigme. */
const panel = useMainPanelStore()
const appeau = useAppeauStore()
const caseModal = useAppeauModalStore()
const quests = useQuests()
const { t } = useI18n()

const k = 'components.panel.Palombiere'
const contest = ref(false)
const duel = ref(false)
const word = ref('')
const wrong = ref(false)

const quest = computed(() => appeau.current)
const goal = computed(() => appeau.goal)
const target = computed(() => goal.value?.target)
/** Le concours et le mot de passe se jouent ici : pas de « Y aller ». */
const onSpot = computed(() => goal.value?.counter === 'contest')
const isDuel = computed(() => goal.value?.counter === 'duel')
const password = computed(() => goal.value?.counter === 'password')
const goBlocked = computed(() => quests.goBlockedReason(target.value))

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
    :create-intro="createIntro"
    :play-character-track="false"
    @exit="panel.showVillage()"
  >
    <div class="max-w-md w-full flex flex-col items-center gap-3 p-3">
      <AppeauContest v-if="contest" @won="appeau.winContest()" @quit="contest = false" />
      <template v-else>
        <!-- Les dix sifflets d'un coup d'œil : gagnés, en cours, à venir. -->
        <ol class="grid grid-cols-5 m-0 w-full list-none gap-1.5 p-0" :aria-label="t(`${k}.progress`, { n: appeau.tier, total: appeaux.length })">
          <li
            v-for="(a, i) in appeaux"
            :key="a.id"
            class="flex flex-col items-center border-2 rounded-lg py-0.5"
            :class="i === appeau.tier ? '' : 'border-transparent'"
            :style="i === appeau.tier ? { borderColor: a.color } : undefined"
          >
            <AppeauIcon :index="i" class="h-9 w-9" :class="i < appeau.tier ? '' : 'grayscale op-35'" />
            <span class="text-2xs tabular-nums op-70">{{ a.min }}-{{ a.max }}</span>
          </li>
        </ol>

        <section v-if="quest" class="w-full flex flex-col gap-2 border border-gray-500/30 rounded-xl p-3">
          <div class="flex items-center gap-3">
            <AppeauIcon :index="appeau.tier" class="h-14 w-14" />
            <div class="min-w-0 flex flex-col leading-tight">
              <b>{{ t(`data.appeaux.${quest.id}.name`) }}</b>
              <span class="text-xs op-70">{{ t(`${k}.levels`, { min: quest.min, max: quest.max }) }}</span>
            </div>
          </div>
          <template v-if="appeau.available">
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
              @click="quests.go(target)"
            >
              {{ t(`${k}.go`) }}
            </UiButton>
            <span v-if="target && goBlocked && !onSpot && !password && !isDuel" class="text-xs op-70">{{ goBlocked }}</span>
          </template>
          <p v-else class="m-0 text-sm">
            {{ t(`${k}.waitAnomaly`) }}
          </p>
        </section>

        <section v-else class="w-full flex flex-col items-center gap-2 border-2 border-amber-500 rounded-xl p-3 text-center">
          <AppeauIcon :index="SPACE_APPEAU" class="h-20 w-20" />
          <b>{{ t(`${k}.done`) }}</b>
        </section>

        <div class="w-full flex gap-2">
          <UiButton v-if="appeau.tier > 0" variant="tonal" tone="neutral" native-type="button" class="flex-1" @click="caseModal.open()">
            {{ t(`${k}.openCase`) }}
          </UiButton>
          <UiButton v-if="appeau.tier > 4" variant="ghost" tone="neutral" native-type="button" class="flex-1" @click="contest = true">
            {{ t(`${k}.replay`) }}
          </UiButton>
        </div>
      </template>
    </div>
  </PanelPoiDialogFlow>
</template>
