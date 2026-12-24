<script setup lang="ts">
/**
 * L'objet d'un dresseur adverse : il ne s'en sert qu'une fois par combat, au
 * moment qui l'arrange, et l'annonce en travers de la scène.
 */
const props = defineProps<{
  kind: 'grenade' | 'lid' | 'kebab' | null
  name: string
  enemyId: string
  /** PV restants de l'adversaire, de 0 à 1. */
  ratio: number
  /** Combat en cours, hors capture. */
  active: boolean
  /** Fait exploser la grenade et rend les dégâts subis. */
  blast: () => number
}>()
const emit = defineEmits<{ (e: 'used'): void }>()

const GRENADE_DELAY_MS = 5000
const LID_AT = 0.7
const KEBAB_AT = 0.5
const BANNER_MS = 2400

const { t } = useI18n()
const { fmt } = useNumberFormat()
const throws = useThrowStore()
const audio = useAudioStore()

const banner = ref<{ kind: string, text: string } | null>(null)
const { start: hide } = useTimeoutFn(() => (banner.value = null), BANNER_MS, { immediate: false })

function announce(kind: 'grenade' | 'lid' | 'kebab', damage = 0) {
  banner.value = {
    kind,
    text: t(`components.battle.FoeItem.${kind}`, {
      name: props.name,
      n: fmt(damage),
    }),
  }
  hide()
}

const { start: arm, stop: disarm } = useTimeoutFn(() => {
  if (props.kind !== 'grenade' || !props.active)
    return
  announce('grenade', props.blast())
  audio.playSynthSfx('lootBoom')
  emit('used')
}, GRENADE_DELAY_MS, { immediate: false })

watch(() => props.kind === 'grenade' && props.active, (ready) => {
  if (ready)
    arm()
  else
    disarm()
}, { immediate: true })

watch(() => [props.kind, props.active, props.ratio] as const, ([kind, active, ratio]) => {
  if (!active || ratio <= 0)
    return
  if (kind === 'lid' && ratio < LID_AT)
    throws.foeShield = { id: props.enemyId, hits: 3 }
  else if (kind === 'kebab' && ratio < KEBAB_AT)
    throws.foeKebab = props.enemyId
  else
    return
  announce(kind)
  audio.playSynthSfx('lootSparkle')
  emit('used')
}, { immediate: true })
</script>

<template>
  <div class="pointer-events-none absolute inset-x-2 top-[30%] z-110 flex justify-center" role="status" aria-live="polite">
    <Transition name="foe-item">
      <p v-if="banner" class="banner" data-test="foe-item">
        <span class="shrink-0 text-3xl" :class="`i-shlag:${banner.kind}`" aria-hidden="true" />
        <span>{{ banner.text }}</span>
      </p>
    </Transition>
  </div>
</template>

<style scoped>
.banner {
  display: flex;
  max-width: 20rem;
  margin: 0;
  align-items: center;
  gap: 0.6rem;
  border: 2px solid #ef4444;
  border-radius: 0.75rem;
  background: #2a1113;
  color: #fff;
  padding: 0.5rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.25;
}
.foe-item-enter-active,
.foe-item-leave-active {
  transition:
    opacity 0.25s,
    transform 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.4);
}
.foe-item-enter-from,
.foe-item-leave-to {
  opacity: 0;
  transform: translateY(-0.75rem) scale(0.9);
}
:global(html.reduce-motion .banner) {
  transition: none;
}
</style>
