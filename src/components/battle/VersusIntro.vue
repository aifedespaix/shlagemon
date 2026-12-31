<script setup lang="ts">
import type { Character } from '~/type/character'
import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Face-à-face avant un combat de dresseur : les deux camps arrivent chacun de son
 * côté, le « VS » claque au milieu, puis tout s'efface.
 */
const props = defineProps<{
  title: string
  mon: DexShlagemon
  trainer: Character
}>()

const { t } = useI18n()
</script>

<template>
  <div class="versus" role="status">
    <strong class="title">{{ props.title }}</strong>
    <div class="side ally">
      <!-- En miroir, comme dans la scène : les images regardent à gauche, et l'adversaire est à droite. -->
      <ShlagemonImage :id="props.mon.base.id" :alt="t(props.mon.base.name)" :shiny="props.mon.isShiny" :ultra="props.mon.isUltra" class="art -scale-x-100" />
      <b>{{ t(props.mon.base.name) }}</b>
    </div>
    <span class="vs" aria-hidden="true">VS</span>
    <div class="side foe">
      <AnomalyAura :active="props.trainer.aura" class="art">
        <CharacterImage :id="props.trainer.id" :alt="props.trainer.name" :icon="props.trainer.icon" class="object-contain" />
      </AnomalyAura>
      <b>{{ props.trainer.name }}</b>
    </div>
  </div>
</template>

<style scoped>
.versus {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: grid;
  grid-template-rows: auto 1fr 1fr;
  overflow: hidden;
  background: rgb(15 23 42 / 0.92);
  color: #fff;
  text-align: center;
  pointer-events: none;
  animation: versus-out 1.5s ease both;
}
.title {
  padding: 10px 12px 4px;
  font-size: 20px;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.side {
  display: flex;
  min-height: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 6px;
  font-weight: 800;
}
.side .art {
  min-height: 0;
  width: 100%;
  flex: 1;
  object-fit: contain;
}
.side :deep(img) {
  max-height: 100%;
  object-fit: contain;
}
.ally {
  grid-row: 3;
  background: #1d4ed8;
  clip-path: polygon(0 18%, 100% 0, 100% 100%, 0 100%);
  padding-top: 24px;
  animation: from-left 0.3s cubic-bezier(0.2, 0.8, 0.3, 1.2) both;
}
.foe {
  grid-row: 2;
  background: #b91c1c;
  clip-path: polygon(0 0, 100% 0, 100% 82%, 0 100%);
  padding-bottom: 24px;
  animation: from-right 0.3s cubic-bezier(0.2, 0.8, 0.3, 1.2) both;
}
.vs {
  position: absolute;
  top: 55%;
  left: 50%;
  z-index: 1;
  translate: -50% -50%;
  font-size: 56px;
  font-style: italic;
  font-weight: 900;
  -webkit-text-stroke: 3px #0f172a;
  paint-order: stroke fill;
  animation: stamp 0.25s 0.38s ease-out both;
}
/* Grand écran : les deux camps face à face, de gauche à droite. */
@container scene (min-width: 700px) {
  .versus {
    grid-template-columns: 1fr 1fr;
    grid-template-rows: auto 1fr;
  }
  .title {
    grid-column: 1 / -1;
  }
  .ally {
    grid-area: 2 / 1;
    clip-path: polygon(0 0, 100% 0, 88% 100%, 0 100%);
    padding: 12px 48px 12px 12px;
  }
  .foe {
    grid-area: 2 / 2;
    clip-path: polygon(12% 0, 100% 0, 100% 100%, 0 100%);
    padding: 12px 12px 12px 48px;
  }
  .vs {
    font-size: 88px;
  }
}
@keyframes from-left {
  from {
    transform: translateX(-100%);
  }
}
@keyframes from-right {
  from {
    transform: translateX(100%);
  }
}
@keyframes stamp {
  from {
    opacity: 0;
    scale: 2.6;
  }
}
@keyframes versus-out {
  85% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
html.reduce-motion .side,
html.reduce-motion .vs {
  animation: none;
}
</style>
