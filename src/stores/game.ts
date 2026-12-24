import type { MoneyKind } from '~/utils/statsLog'
import { defineStore } from 'pinia'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { useQuestsStore } from '~/stores/quests'
import { formatCompact } from '~/utils/formatCompact'

const fmtAmount = (n: number) => formatCompact(n, i18n.global.locale.value)

export const useGameStore = defineStore('game', () => {
  const shlagidolar = ref(0)
  const shlagidiamond = ref(0)
  const shlagpur = ref(0)
  /** Total de Schlags purs gagnés depuis le début (jamais dépensé). */
  const shlagpurEarned = ref(0)

  interface CurrencyOptions {
    toast?: boolean
    /** Catégorie pour l'écran de statistiques. */
    source?: MoneyKind
  }

  function addShlagidolar(amount: number, options: CurrencyOptions = {}) {
    const before = shlagidolar.value
    shlagidolar.value = Math.ceil(shlagidolar.value + amount)
    useStatsStore().recordMoney(shlagidolar.value - before, options.source)
    if (amount > 0 && options.toast) {
      toast.success(i18n.global.t('stores.game.toast.shlagidolar', {
        amount: fmtAmount(amount),
      }), { category: 'money', level: 0 })
    }
  }

  /** Rend le prix d'un achat annulé. */
  function refundShlagidolar(amount: number, options: CurrencyOptions = {}) {
    shlagidolar.value = Math.ceil(shlagidolar.value + amount)
    useStatsStore().recordRefund(amount, options.source)
  }

  function addShlagidiamond(amount: number, options: CurrencyOptions = {}) {
    shlagidiamond.value += amount
    if (amount > 0 && options.toast) {
      toast.success(i18n.global.t('stores.game.toast.shlagidiamond', {
        amount: fmtAmount(amount),
      }), { category: 'money', level: 0 })
    }
  }

  function addShlagpur(amount: number, options: CurrencyOptions = {}) {
    shlagpur.value += amount
    if (amount > 0) {
      shlagpurEarned.value += amount
      useQuestsStore().trackDaily({ kind: 'purs', n: amount })
    }
    if (amount > 0 && options.toast) {
      toast.success(i18n.global.t('stores.game.toast.shlagpur', {
        amount: fmtAmount(amount),
      }), { category: 'money', level: 0 })
    }
  }

  function reset() {
    shlagidolar.value = 0
    shlagidiamond.value = 0
    shlagpur.value = 0
    shlagpurEarned.value = 0
  }

  return {
    shlagidolar,
    shlagidiamond,
    shlagpur,
    shlagpurEarned,
    addShlagidolar,
    refundShlagidolar,
    addShlagidiamond,
    addShlagpur,
    reset,
  }
}, {
  persist: true,
})
