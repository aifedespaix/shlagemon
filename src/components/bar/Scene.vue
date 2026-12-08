<script setup lang="ts">
import type { BarSeat } from '~/stores/bar'

/**
 * Illustrated bar room: the patrons stand at the counter, the player taps one
 * to talk. A marker above the head flags a new talk or a tip for the player.
 */
const props = defineProps<{
  /** Patrons at the bar, in the order they stand. */
  seats: readonly BarSeat[]
}>()
const emit = defineEmits<{
  /** The player wants to talk to a patron. */
  (e: 'talk', seat: BarSeat): void
}>()
const { t } = useI18n()

function status(seat: BarSeat): 'tip' | 'new' | 'heard' {
  if (!seat.unheard)
    return 'heard'
  return seat.relevant ? 'tip' : 'new'
}

function label(seat: BarSeat): string {
  return t(`components.bar.Scene.status.${status(seat)}`, {
    name: seat.patron.character.name,
    teaser: t(seat.patron.teaser),
  })
}
</script>

<template>
  <div class="bar-scene relative min-h-72 w-full flex-1 overflow-hidden rounded-2xl">
    <ul
      class="tiny-scrollbar absolute inset-x-0 bottom-0 top-0 flex snap-x snap-mandatory items-end gap-1 overflow-x-auto overflow-y-hidden px-2 pb-2"
      md="gap-3 px-4 pb-3"
      :aria-label="t('components.bar.Scene.patrons')"
    >
      <li
        v-for="seat in props.seats"
        :key="seat.patron.id"
        class="h-full w-32 flex shrink-0 flex-col snap-center items-center justify-end"
        md="w-40"
        :data-patron="seat.patron.id"
      >
        <button
          type="button"
          class="group relative h-full w-full flex flex-col items-center justify-end gap-1 rounded-xl p-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 motion-reduce:transition-none"
          :aria-label="label(seat)"
          @click="emit('talk', seat)"
        >
          <span
            v-if="status(seat) !== 'heard'"
            class="bar-marker absolute left-1/2 top-2 z-10 h-8 w-8 flex items-center justify-center rounded-full text-lg font-black shadow-md -translate-x-1/2"
            :class="status(seat) === 'tip'
              ? 'bg-amber-400 text-amber-950'
              : 'bg-sky-400 text-sky-950'"
            aria-hidden="true"
          >
            <span v-if="status(seat) === 'tip'" class="i-carbon:idea h-5 w-5" />
            <template v-else>!</template>
          </span>
          <span class="min-h-0 w-full flex-1 transition group-active:translate-y-0 motion-reduce:transition-none group-hover:-translate-y-1">
            <CharacterImage
              :id="seat.patron.character.id"
              :alt="seat.patron.character.name"
              :icon="seat.patron.character.icon"
              class="drop-shadow-[0_6px_6px_rgba(0,0,0,0.45)]"
            />
          </span>
          <span class="max-w-full rounded-lg bg-gray-950/85 px-2 py-1 text-center text-white shadow ring-1 ring-white/10">
            <span class="block truncate text-sm font-bold leading-tight">{{ seat.patron.character.name }}</span>
            <span class="line-clamp-2 block text-[11px] text-gray-300 leading-snug italic">{{ t(seat.patron.teaser) }}</span>
            <span v-if="seat.unlockedCount > 1" class="mt-0.5 flex justify-center gap-0.5" aria-hidden="true">
              <span
                v-for="i in seat.unlockedCount"
                :key="i"
                class="h-1.5 w-1.5 rounded-full"
                :class="i <= seat.heardCount ? 'bg-amber-300' : 'bg-white/30'"
              />
            </span>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.bar-scene {
  background-color: #3b1f6b;
  background-image: url('/bar/interior.webp');
  background-image: image-set(url('/bar/interior.avif') type('image/avif'), url('/bar/interior.webp') type('image/webp'));
  background-position: center bottom;
  background-size: cover;
  background-repeat: no-repeat;
}
.bar-marker {
  animation: bar-marker-bob 1.6s ease-in-out infinite;
}
@keyframes bar-marker-bob {
  0%,
  100% {
    transform: translate(-50%, 0);
  }
  50% {
    transform: translate(-50%, -4px);
  }
}
</style>
