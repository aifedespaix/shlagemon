<script setup lang="ts">
/** Un joueur d'une équipe : son rôle, et ses points de donne une fois le décompte fait. */
export interface TeamMember {
  p: number
  name: string
  id?: string
  role?: 'taker' | 'ally'
  delta?: number
}

/**
 * Bandeau des équipes du tarot : l'attaque (preneur et allié) face à la défense, avec les
 * points de chacune et le contrat à atteindre. Il se replie en une ligne sur mobile.
 * Tant que l'allié n'est pas connu, seul le preneur est montré et le camp adverse reste caché.
 */
const props = defineProps<{
  attack: TeamMember[]
  defense: TeamMember[]
  attackPts: number
  defensePts: number
  needed: number
  oudlers: number
  /** L'allié n'a pas encore été révélé. */
  hidden: boolean
  /** Décompte final : le verdict remplace la progression. */
  done: boolean
  /** Camp du joueur : bleu pour le sien, rouge pour l'autre, comme à la table. */
  mySide: 'attack' | 'defense'
}>()
const open = defineModel<boolean>('open', { default: true })
const { t } = useI18n()

const made = computed(() => props.attackPts >= props.needed)
/** Barre scindée : points de l'attaque à gauche, de la défense à droite, repère = points à atteindre. */
const aW = computed(() => Math.min(100, props.attackPts / 91 * 100))
const dW = computed(() => props.hidden
  ? 0
  : Math.min(100 - aW.value, props.defensePts / 91 * 100))
const mark = computed(() => props.needed / 91 * 100)
function fmt(n: number) {
  return Number.isInteger(n)
    ? String(n)
    : n.toFixed(1)
}
</script>

<template>
  <section class="teams" :class="hidden ? '' : `mine-${mySide}`" :aria-label="t('components.casino.TarotTeams.title')">
    <button type="button" class="head" :aria-expanded="open" @click="open = !open">
      <span class="font-bold" :class="done ? (made ? 'text-amber-200' : 'text-red-200') : ''">
        {{ t('components.casino.TarotTeams.sum', { a: fmt(attackPts), need: needed, d: hidden ? '?' : fmt(defensePts) }) }}
      </span>
      <span class="chev" :class="open ? 'i-mdi:chevron-up' : 'i-mdi:chevron-down'" aria-hidden="true" />
    </button>
    <div class="bar" role="img" :aria-label="t('components.casino.TarotTeams.barAria', { a: fmt(attackPts), need: needed })">
      <span class="fill" :style="{ width: `${aW}%` }" />
      <span class="fill-d" :style="{ width: `${dW}%` }" />
      <span class="mark" :style="{ left: `${mark}%` }" />
    </div>
    <div v-if="open" class="cols">
      <div class="team attack">
        <p class="t-title">
          {{ t('components.casino.TarotTeams.attack') }}
          <b class="t-pts">{{ fmt(attackPts) }}</b>
        </p>
        <p class="t-goal">
          {{ t('components.casino.TarotTeams.goal', { need: needed, n: oudlers }) }}
        </p>
        <ul class="members">
          <li v-for="m in attack" :key="m.p">
            <span class="face"><CharacterImage v-if="m.id" :id="m.id" :alt="m.name" class="object-cover object-top" /><span v-else class="i-mdi:account h-4 w-4" aria-hidden="true" /></span>
            <span class="min-w-0 flex-1 truncate">{{ m.name }}<small v-if="m.role"> · {{ t(`components.casino.TarotTeams.${m.role}`) }}</small></span>
            <b v-if="m.delta !== undefined" :class="m.delta >= 0 ? 'text-amber-200' : 'text-red-200'">{{ m.delta > 0 ? '+' : '' }}{{ m.delta }}</b>
          </li>
          <li v-if="hidden" class="muted">
            {{ t('components.casino.TarotTeams.allyHidden') }}
          </li>
        </ul>
      </div>
      <div class="team defense">
        <p class="t-title">
          {{ t('components.casino.TarotTeams.defense') }}
          <b class="t-pts">{{ hidden ? '?' : fmt(defensePts) }}</b>
        </p>
        <p class="t-goal">
          {{ hidden ? t('components.casino.TarotTeams.defHidden') : t('components.casino.TarotTeams.defGoal', { n: Math.floor(92 - needed) }) }}
        </p>
        <ul class="members">
          <li v-for="m in defense" :key="m.p">
            <span class="face"><CharacterImage v-if="m.id" :id="m.id" :alt="m.name" class="object-cover object-top" /><span v-else class="i-mdi:account h-4 w-4" aria-hidden="true" /></span>
            <span class="min-w-0 flex-1 truncate">{{ m.name }}</span>
            <b v-if="m.delta !== undefined" :class="m.delta >= 0 ? 'text-amber-200' : 'text-red-200'">{{ m.delta > 0 ? '+' : '' }}{{ m.delta }}</b>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.teams {
  border-radius: 0.75rem;
  background: #0b4a31;
  border: 1px solid #ffffff33;
  padding: 0.3rem 0.5rem 0.4rem;
  font-size: 0.8rem;
}
.head {
  display: flex;
  min-height: 1.75rem;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  color: #fff;
}
.chev {
  height: 1.25rem;
  width: 1.25rem;
}
.bar {
  position: relative;
  display: flex;
  height: 0.5rem;
  overflow: hidden;
  border-radius: 9999px;
  background: #ffffff22;
}
.fill {
  display: block;
  height: 100%;
  background: #ffe27a;
  transition: width 0.4s;
}
.fill-d {
  height: 100%;
  margin-left: auto;
  background: #7ab8ff;
  transition: width 0.4s;
}
.mark {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: #fff;
}
.cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
  margin-top: 0.4rem;
}
.team {
  min-width: 0;
}
.t-title {
  display: flex;
  justify-content: space-between;
  font-weight: 800;
  color: #ffe27a;
}
.t-pts {
  color: #fff;
  font-size: 1rem;
}
.t-goal {
  font-size: 0.7rem;
  opacity: 0.8;
}
.members {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  margin-top: 0.25rem;
}
.members li {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.3rem;
}
.members .muted {
  font-size: 0.7rem;
  opacity: 0.7;
  font-style: italic;
}
.face {
  display: flex;
  height: 1.6rem;
  width: 1.6rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 9999px;
  border: 1px solid #d4a017;
  background: #0f6b45;
}
.mine-attack .fill,
.mine-defense .fill-d {
  background: #7ab8ff;
}
.mine-attack .fill-d,
.mine-defense .fill {
  background: #ff8a8a;
}
.mine-attack .attack .t-title,
.mine-defense .defense .t-title {
  color: #7ab8ff;
}
.mine-attack .defense .t-title,
.mine-defense .attack .t-title {
  color: #ff8a8a;
}
html.reduce-motion .fill,
html.reduce-motion .fill-d {
  transition: none;
}
</style>
