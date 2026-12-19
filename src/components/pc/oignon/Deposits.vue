<script setup lang="ts">
/** « Mes dépôts » : ce que le site garde de chaque remise. Pas grand-chose. */
const { t } = useI18n()
const slip = useSlipRoadStore()
const now = useNow({ interval: 60_000 })

function resold(at: number) {
  return Math.min(3, Math.floor((now.value.getTime() - at) / (6 * 3_600_000)))
}
</script>

<template>
  <div>
    <h2 class="m-0 text-base tracking-wide uppercase">
      {{ t('components.pc.Oignon.deposits.title') }}
    </h2>
    <p class="mb-3 mt-1 text-xs text-[#8d8696]">
      {{ t('components.pc.Oignon.deposits.subtitle') }}
    </p>
    <p v-if="!slip.deposits.length" class="border border-[#2b2530] rounded-lg bg-[#141116] p-3 text-xs text-[#9a93a3]">
      {{ t('components.pc.Oignon.deposits.empty') }}
    </p>
    <ul class="m-0 list-none p-0">
      <li v-for="d in slip.deposits" :key="d.id" class="mb-2 border border-[#2b2530] rounded-lg bg-[#141116] p-3">
        <div class="flex items-center gap-3">
          <ShlagemonImage :id="d.baseId" :alt="t(d.name)" :shiny="d.shiny" class="aspect-1 shrink-0 grayscale max-w-14!" />
          <div class="min-w-0 text-xs text-[#9a93a3]">
            <b class="text-sm text-[#d9d2c3]">{{ t(d.name) }}</b> · {{ t('components.pc.Oignon.deposits.lot', { id: d.id.replace('SR-', '') }) }}<br>
            {{ t('components.pc.Oignon.deposits.status') }}
            <i>{{ resold(d.at) > 0 ? t('components.pc.Oignon.deposits.resold', { n: resold(d.at) }, resold(d.at)) : t('components.pc.Oignon.deposits.transferred') }}</i>
          </div>
        </div>
        <div v-if="d.wantedShown" class="mt-2 flex gap-2.5 rounded bg-white p-2.5 text-[13px] text-[#222]">
          <ShlagemonImage :id="d.baseId" :alt="t(d.name)" class="aspect-1 shrink-0 rounded bg-gray-200 grayscale max-w-11!" />
          <div>
            <b class="block">{{ t('components.pc.Oignon.wanted.author') }}</b>
            {{ t('components.pc.Oignon.wanted.text', { name: t(d.name) }) }}
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>
