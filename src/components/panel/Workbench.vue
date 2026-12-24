<script setup lang="ts">
import type { CraftOutcome } from '~/stores/workbench'
import type { DialogNode } from '~/type/dialog'
import { elizabethHomeless } from '~/data/characters/elizabeth-homeless'

/**
 * « L'Établi », la caravane-laboratoire d'Elizabeth Homeless à Fiente-sur-Mer :
 * quatre ateliers autour de la même machine. Sur un panneau assez large,
 * Elizabeth se tient à côté, en pied.
 */
const panel = useMainPanelStore()
const workbench = useWorkbenchStore()
const { t } = useI18n()

const TABS = [
  { id: 'riddles', icon: 'i-carbon-help' },
  { id: 'melt', icon: 'i-game-icons:magic-potion' },
  { id: 'armory', icon: 'i-game-icons:grenade' },
  { id: 'rings', icon: 'i-game-icons:diamond-ring' },
] as const
type Tab = typeof TABS[number]['id']

const tab = ref<Tab>('riddles')
/** La stat demandée en touchant une hyper sur l'étagère de « Fondre ». */
const armoryStart = ref<number>()
const outcome = ref<CraftOutcome | null>(null)
const said = ref('')
const hint = ref('')
const mixing = ref(false)

const QUIPS = 3
const welcome = 1 + Math.floor(Math.random() * QUIPS)
const quip = computed(() => {
  if (mixing.value)
    return t('components.panel.Workbench.quips.mixing')
  // L'énoncé reste sous les yeux : avant, pendant qu'on verse, et après un essai.
  if (tab.value === 'riddles') {
    return said.value
      ? `${said.value} « ${hint.value} »`
      : `« ${hint.value} »`
  }
  if (said.value)
    return said.value
  if (outcome.value)
    return t(`components.panel.Workbench.quips.${outcome.value.kind}`)
  return tab.value === 'melt'
    ? t(`components.panel.Workbench.quips.welcome${welcome}`)
    : t(`components.panel.Workbench.quips.${tab.value}`)
})

function say(text: string) {
  said.value = text
}
function done(value: CraftOutcome | null) {
  outcome.value = value
  said.value = ''
}
function busy(value: boolean) {
  mixing.value = value
  if (value)
    said.value = ''
}
function show(id: Tab) {
  if (mixing.value)
    return
  tab.value = id
  armoryStart.value = undefined
  outcome.value = null
  said.value = ''
}
function toArmory(stat: number) {
  show('armory')
  armoryStart.value = stat
  say(t('components.panel.Workbench.quips.tooHigh'))
}

const rulesOpen = ref(false)

function createIntro(next: () => void): DialogNode[] {
  return [1, 2, 3].map(step => ({
    id: `intro${step}`,
    text: t(`components.panel.Workbench.intro${step}`),
    responses: [
      {
        label: t(`components.panel.Workbench.answer${step}`),
        type: 'primary' as const,
        ...(step < 3
          ? { nextId: `intro${step + 1}` }
          : {
              action: () => {
                workbench.meet()
                next()
              },
            }),
      },
    ],
  }))
}
// L'histoire ne se raconte qu'à la première visite.
const intro = workbench.met
  ? undefined
  : createIntro
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.Workbench.title')"
    :character="elizabethHomeless"
    :create-intro="intro"
    :play-character-track="false"
    @exit="panel.showVillage()"
  >
    <div class="lab mx-auto max-w-5xl min-h-0 w-full flex flex-1 flex-col overflow-hidden rounded-2xl text-sm">
      <div class="room">
        <div class="eliza">
          <div class="face">
            <CharacterImage :id="elizabethHomeless.id" :alt="elizabethHomeless.name" class="face-img" />
          </div>
          <p class="bubble tiny-scrollbar" role="status" aria-live="polite" data-test="bubble">
            <span class="sr-only">{{ elizabethHomeless.name }} :</span>
            {{ quip }}
          </p>
          <button type="button" class="help" :aria-label="t('components.panel.Workbench.rulesTitle')" @click="rulesOpen = true">
            ?
          </button>
        </div>

        <div class="tabs" role="tablist">
          <button
            v-for="entry in TABS"
            :key="entry.id"
            type="button"
            role="tab"
            :aria-selected="tab === entry.id"
            :data-tab="entry.id"
            @click="show(entry.id)"
          >
            <span :class="entry.icon" class="tab-icon" aria-hidden="true" />
            {{ t(`components.panel.Workbench.tabs.${entry.id}`) }}
          </button>
        </div>

        <div class="bench">
          <WorkbenchBench v-if="tab === 'riddles'" @done="done" @mixing="busy" @say="say" @hint="hint = $event" />
          <WorkbenchMelt v-else-if="tab === 'melt'" @done="done" @mixing="busy" @say="say" @armory="toArmory" />
          <WorkbenchArmory v-else-if="tab === 'armory'" :start="armoryStart" @melt="show('melt')" @done="done" @mixing="busy" @say="say" />
          <WorkbenchRings v-else @done="done" @mixing="busy" @say="say" />
        </div>
      </div>
    </div>

    <UiModal v-model="rulesOpen" :title="t('components.panel.Workbench.rulesTitle')" size="sm">
      <p class="text-sm">
        {{ t('components.panel.Workbench.rules') }}
      </p>
      <p class="mt-2 text-xs op-70">
        {{ t('components.panel.Workbench.barTip') }}
      </p>
    </UiModal>
  </PanelPoiDialogFlow>
</template>

<style scoped>
/* La paroi de la caravane : claire ou sombre comme le reste du jeu. */
.lab {
  --wall: #cfdde6;
  --rib: #c3d3de;
  --panel: #ffffff;
  --panel2: #e9f0f5;
  --metal: #7b93a5;
  --line: #9fb4c4;
  --text: #14202a;
  --soft: #4c6272;
  --wood: #a8703f;
  --mint: rgb(var(--brand-solid));
  container: lab / size;
  background: repeating-linear-gradient(90deg, var(--wall) 0 46px, var(--rib) 46px 50px);
  color: var(--text);
}
:global(html.dark .lab) {
  --wall: #1d2a33;
  --rib: #21303a;
  --panel: #111a21;
  --panel2: #1a2630;
  --line: #33485a;
  --text: #eef4f7;
  --soft: #a9bdcb;
  --wood: #8a5a36;
}
.room {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.375rem;
}
.eliza {
  display: flex;
  flex: none;
  align-items: center;
  gap: 0.375rem;
}
.face {
  width: 2.75rem;
  height: 2.75rem;
  flex: none;
  overflow: hidden;
  border: 2px solid var(--line);
  border-radius: 0.7rem;
  background: var(--panel2);
}
.face-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
}
.bubble {
  display: flex;
  min-width: 0;
  min-height: 2.75rem;
  max-height: 4rem;
  flex: 1;
  align-items: center;
  overflow-y: auto;
  margin: 0;
  border-radius: 0.25rem 0.85rem 0.85rem;
  background: var(--panel);
  padding: 0.25rem 0.7rem;
  font-size: 0.75rem;
  line-height: 1.25;
}
.help {
  width: 2.5rem;
  height: 2.5rem;
  flex: none;
  border-radius: 0.7rem;
  background: var(--panel);
  font-weight: 900;
  cursor: pointer;
}
.tabs {
  display: grid;
  flex: none;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.2rem;
  border-radius: 0.75rem;
  background: var(--panel);
  padding: 0.2rem;
}
.tabs button {
  display: flex;
  min-width: 0;
  min-height: 2.5rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 0.55rem;
  color: var(--soft);
  font-size: 0.7rem;
  font-weight: 800;
  cursor: pointer;
}
.tab-icon {
  display: none;
}
.tabs button[aria-selected='true'] {
  background: var(--panel2);
  box-shadow: inset 0 -3px 0 rgb(var(--brand-solid));
  color: var(--text);
}
.bench {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
}
@container lab (min-height: 560px) {
  .tab-icon {
    display: block;
    font-size: 1rem;
  }
  .face {
    width: 3.5rem;
    height: 3.5rem;
  }
  .bubble {
    min-height: 3.5rem;
    max-height: 5rem;
    font-size: 0.8rem;
  }
}
@container lab (min-width: 880px) {
  .room {
    display: grid;
    grid-template-columns: 13rem minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }
  .tabs {
    grid-area: 1 / 1 / 2 / 3;
  }
  .eliza {
    grid-area: 2 / 1;
    min-height: 0;
    flex-direction: column;
  }
  .help {
    order: -1;
    align-self: flex-end;
  }
  .bubble {
    flex: none;
    width: 100%;
    max-height: 10rem;
  }
  .face {
    width: 100%;
    height: auto;
    min-height: 0;
    flex: 1;
    border: 0;
    background: none;
  }
  .face-img {
    object-fit: contain;
    object-position: bottom;
  }
  .face {
    order: 1;
  }
  .bench {
    grid-area: 2 / 2;
  }
}
@container lab (max-height: 500px) {
  .room {
    gap: 0.25rem;
    padding: 0.25rem;
  }
  .face {
    width: 2.25rem;
    height: 2.25rem;
  }
  .help {
    width: 2.25rem;
    height: 2.25rem;
  }
  .bubble {
    min-height: 2.25rem;
    max-height: 2.25rem;
    font-size: 0.68rem;
    line-height: 1.15;
  }
  .tabs button {
    min-height: 2rem;
  }
}
</style>
