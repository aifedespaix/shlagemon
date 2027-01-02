<script setup lang="ts">
import type { VfDrawing } from '~/stores/villageF'
import type { TagCut } from '~/utils/villageF/tag/cuts'
import { VF_STENCIL_GROUPS } from '~/data/villageFTags'
import { VF_DRAWING_CHARS, VF_DRAWINGS_MAX } from '~/stores/villageF'
import { TAG_FONTS } from '~/utils/villageF/tag/cuts'

/** Choisir son pochoir : rien, un texte, un dessin à soi, ou la collection par famille. */
const props = defineProps<{
  /** Toute la collection, dans la langue du joueur. */
  stencils: TagCut[]
  current: TagCut
  signatures: TagCut[]
  /** Le détournement de l'affiche en cours, quand elle en a un. */
  special?: TagCut | null
  /** Étoiles cumulées : elles débloquent les pochoirs. */
  total: number
  name: (cut: TagCut) => string
}>()
const emit = defineEmits<{ pick: [cut: TagCut] }>()
const open = defineModel<boolean>({ required: true })

const k = 'components.villageF.Tags'
const { t } = useI18n()
const store = useVillageFStore()
const audio = useAudioStore()

type Group = typeof VF_STENCIL_GROUPS[number]['id'] | 'sign' | 'mine'
const GROUPS: Group[] = [
  'mine',
  ...VF_STENCIL_GROUPS.map(g => g.id),
  'sign',
]
const view = ref<'list' | 'text' | 'draw'>('list')
const group = ref<Group>('face')
const message = ref('')
const erasing = ref('')

const byId = computed(() => new Map(props.stencils.map(s => [s.id, s])))
/** Un pochoir enregistré, prêt à poser. */
function toCut(d: VfDrawing): TagCut {
  return {
    ...d,
    size: d.text ? 0.9 : 0.66,
    need: 0,
  }
}
const mine = computed(() => store.drawings.map(toCut))
const shown = computed(() => group.value === 'mine'
  ? mine.value
  : group.value === 'sign'
    ? props.signatures
    : VF_STENCIL_GROUPS.find(g => g.id === group.value)!.items.map(id => byId.value.get(id)!))

watch(open, (on) => {
  if (!on)
    return
  view.value = 'list'
  message.value = ''
  erasing.value = ''
  const id = props.current.id
  group.value = VF_STENCIL_GROUPS.find(g => g.items.includes(id))?.id
    ?? (id.startsWith('draw-')
      ? 'mine'
      : group.value)
})

function pick(cut: TagCut) {
  open.value = false
  emit('pick', cut)
}
function tap(cut: TagCut) {
  if (cut.need > props.total) {
    message.value = t(`${k}.locked`, {
      n: cut.need - props.total,
      name: props.name(cut),
    })
    audio.playSynthSfx('vfDeny')
  }
  else {
    pick(cut)
  }
}
function tab(next: Group) {
  group.value = next
  message.value = ''
  erasing.value = ''
  audio.playSynthSfx('vfTap')
}
function show(next: 'list' | 'text' | 'draw') {
  if (next !== 'list' && store.drawings.length >= VF_DRAWINGS_MAX) {
    group.value = 'mine'
    message.value = t(`${k}.drawingsFull`, { n: VF_DRAWINGS_MAX })
    audio.playSynthSfx('vfDeny')
    return
  }
  view.value = next
  audio.playSynthSfx('vfTap')
}

/** Deux appuis pour effacer un dessin. */
function erase(id: string) {
  if (erasing.value === id) {
    store.removeDrawing(id)
    erasing.value = ''
  }
  else {
    erasing.value = id
  }
  audio.playSynthSfx('vfTap')
}
function drawn(shape: { d: string, line?: number }) {
  const drawing = {
    ...shape,
    d: shape.d.slice(0, VF_DRAWING_CHARS),
    id: `draw-${Date.now().toString(36)}`,
  }
  if (store.addDrawing(drawing))
    pick(toCut(drawing))
}

const text = ref('')
const font = ref<typeof TAG_FONTS[number]>('Bombe')
/** Deux ou trois lignes équilibrées, sans couper les mots. */
function wrap(value: string) {
  const parts = value.trim().split(/\s+/)
  const count = Math.min(3, Math.max(1, Math.ceil(value.length / 10)))
  const lines = ['']
  for (const word of parts) {
    const line = lines.at(-1)!
    if (line && `${line} ${word}`.length > value.length / count + 2 && lines.length < count) {
      lines.push(word)
    }
    else {
      lines[lines.length - 1] = line
        ? `${line} ${word}`
        : word
    }
  }
  return lines
}
function cutText() {
  const value = text.value.trim().toUpperCase()
  if (!value)
    return
  const lines = wrap(value)
  // les mêmes mots dans la même écriture ne sont gardés qu'une fois
  const saved = store.drawings.find(d => d.font === font.value && d.text?.join(' ') === lines.join(' '))
  const drawing = saved ?? {
    id: `draw-${Date.now().toString(36)}`,
    text: lines,
    font: font.value,
  }
  if (saved || store.addDrawing(drawing))
    pick(toCut(drawing))
}
const title = computed(() => view.value === 'list'
  ? t(`${k}.pick`)
  : view.value === 'text'
    ? t(`${k}.mine`)
    : t(`${k}.draw`))
</script>

<template>
  <UiModal v-model="open" size="md" :title="title">
    <div v-if="view === 'list'" class="pick">
      <div class="pick__first">
        <button type="button" class="pick__tile" :aria-pressed="!!current.free" data-test="vf-tags-none" @click="pick({ id: 'free', free: true, size: 0, need: 0 })">
          <span class="i-carbon:paint-brush text-2xl" aria-hidden="true" />
          {{ t(`${k}.none`) }}
        </button>
        <button type="button" class="pick__tile" data-test="vf-tags-mine" @click="show('text')">
          <b class="pick__abc" aria-hidden="true">Abc</b>
          {{ t(`${k}.write`) }}
        </button>
        <button type="button" class="pick__tile" data-test="vf-tags-draw" @click="show('draw')">
          <span class="i-carbon:pen text-2xl" aria-hidden="true" />
          {{ t(`${k}.draw`) }}
        </button>
      </div>
      <button v-if="special" type="button" class="pick__tile pick__special" :aria-pressed="current.id === special.id" data-test="vf-tags-twist" @click="pick(special)">
        {{ name(special) }}
      </button>
      <div class="pick__tabs" role="tablist">
        <button v-for="g in GROUPS" :key="g" type="button" role="tab" :aria-selected="group === g" :data-test="`vf-tags-group-${g}`" @click="tab(g)">
          {{ t(`${k}.groups.${g}`) }}
        </button>
      </div>
      <p class="pick__msg" aria-live="polite">
        {{ message || (group === 'mine' && !mine.length ? t(`${k}.noDrawing`) : '') }}
      </p>
      <div class="pick__grid">
        <div v-for="(cut, i) in shown" :key="cut.id" class="pick__cell">
          <button
            type="button"
            class="pick__tile pick__tile--cut"
            :class="{ 'pick__tile--shut': cut.need > total }"
            :aria-pressed="current.id === cut.id"
            :aria-label="group === 'mine' && !cut.text ? `${t(`${k}.drawing`)} ${mine.length - i}` : name(cut)"
            :data-test="`vf-tags-cut-${cut.id}`"
            @click="tap(cut)"
          >
            <VillageFStencilArt :cut="cut" :class="{ pick__sig: cut.stamp }" />
            <em v-if="cut.need > total">★ {{ cut.need }}</em>
          </button>
          <button v-if="group === 'mine'" type="button" class="pick__erase" :class="{ 'pick__erase--sure': erasing === cut.id }" :aria-label="t(`${k}.erase`)" @click="erase(cut.id)">
            <template v-if="erasing === cut.id">
              {{ t(`${k}.eraseSure`) }}
            </template>
            <span v-else class="i-carbon:close" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>

    <form v-else-if="view === 'text'" class="flex flex-col gap-2" @submit.prevent="cutText">
      <input v-model="text" maxlength="28" class="min-h-11 w-full border-2 rounded-lg bg-transparent px-3 text-lg font-bold" :placeholder="t(`${k}.text`)" :aria-label="t(`${k}.text`)">
      <div class="grid grid-cols-2 gap-2">
        <button v-for="f in TAG_FONTS" :key="f" type="button" class="pick__tile pick__font" :style="{ fontFamily: `'${f}'` }" :aria-pressed="font === f" :aria-label="t(`${k}.font`, { name: f })" @click="font = f">
          {{ text || f }}
        </button>
      </div>
      <div class="flex justify-between gap-2">
        <UiButton variant="outline" tone="neutral" native-type="button" @click="view = 'list'">
          {{ t(`${k}.back`) }}
        </UiButton>
        <UiButton native-type="submit" :disabled="!text.trim()">
          {{ t(`${k}.cut`) }}
        </UiButton>
      </div>
    </form>

    <div v-else class="flex flex-col gap-2">
      <VillageFDrawPad @cut="drawn" />
      <UiButton variant="ghost" tone="neutral" native-type="button" @click="view = 'list'">
        {{ t(`${k}.back`) }}
      </UiButton>
    </div>
  </UiModal>
</template>

<style scoped>
.pick {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.pick__first {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
}
.pick__tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.125rem;
  min-width: 0;
  min-height: 3.5rem;
  overflow: hidden;
  padding: 0.25rem;
  border: 2px solid rgb(128 128 150 / 0.35);
  border-radius: 0.75rem;
  background: rgb(128 128 150 / 0.1);
  color: inherit;
  font-size: 0.8125rem;
  font-weight: 700;
  cursor: pointer;
}
.pick__tile[aria-pressed='true'] {
  border-color: #8b5cf6;
  background: rgb(139 92 246 / 0.2);
}
.pick__special {
  min-height: 2.75rem;
  border-style: dashed;
}
.pick__sig {
  font-size: clamp(0.75rem, 3.6vw, 1rem) !important;
  white-space: nowrap;
}
.pick__abc {
  font-family: 'Marqueur', system-ui;
  font-size: 1.25rem;
  line-height: 1.5rem;
}
.pick__tabs {
  display: flex;
  border-bottom: 2px solid rgb(128 128 150 / 0.3);
}
.pick__tabs button {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 2.5rem;
  margin-bottom: -2px;
  padding: 0 0.1875rem;
  white-space: nowrap;
  border: 0;
  border-bottom: 3px solid transparent;
  background: none;
  color: inherit;
  font-size: clamp(0.75rem, 3.5vw, 0.8125rem);
  font-weight: 700;
  opacity: 0.65;
  cursor: pointer;
}
.pick__tabs button[aria-selected='true'] {
  border-bottom-color: #8b5cf6;
  opacity: 1;
}
.pick__msg {
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 700;
  text-align: center;
}
.pick__msg:empty {
  display: none;
}
/* Quatre par ligne : la plus grosse famille tient en quatre lignes, sans défiler. */
.pick__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-content: start;
  gap: 0.375rem;
  /* la fenêtre garde sa taille d'un onglet à l'autre */
  min-height: min(20rem, 40vh);
}
.pick__cell {
  position: relative;
}
.pick__tile--cut {
  width: 100%;
  height: min(4.75rem, 9.5vh);
  min-height: 2.75rem;
  padding: 0.375rem;
}
.pick__tile--shut > :not(em) {
  opacity: 0.25;
}
/* la place des étoiles à atteindre, sous la forme ou le mot */
.pick__tile--shut {
  padding-bottom: 1rem;
}
.pick__tile em {
  position: absolute;
  bottom: 0.125rem;
  font-size: 0.75rem;
  font-style: normal;
  font-weight: 800;
}
.pick__erase {
  position: absolute;
  top: 0;
  right: 0;
  display: grid;
  place-items: center;
  min-width: 2rem;
  height: 2rem;
  padding: 0 0.375rem;
  border: 0;
  border-radius: 0 0.75rem;
  background: rgb(128 128 150 / 0.3);
  color: inherit;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
}
.pick__erase--sure {
  background: #b91c1c;
  color: #fff;
}
.pick__font {
  overflow: hidden;
  font-size: 1.25rem;
  white-space: nowrap;
}
</style>
