import type { PcLockedApp } from '~/data/pc/unlocks'
import { createSharedComposable } from '@vueuse/core'
import { villageGames } from '~/data/pc/games'
import { PC_APP_OF_STAT, PC_APP_VILLAGE, PC_LOCKED_APPS } from '~/data/pc/unlocks'
import { zonesData } from '~/data/zones'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { usePcAppsStore } from '~/stores/pcApps'
import { usePcSecretsStore } from '~/stores/pcSecrets'
import { featureAchievementValues } from '~/utils/featureAchievementValues'
import { nearestTravelAction } from '~/utils/notificationActions'

/** Ouvre les applications du PC au fil des villages, et les annonce. */
export const usePcApps = createSharedComposable(() => {
  const store = usePcAppsStore()
  const dex = useShlagedexStore()
  const achievements = useAchievementsStore()
  const secrets = usePcSecretsStore()
  const { accessibleZones } = useZoneAccess(toRef(dex, 'highestLevel'))

  /** Les villages à PC, du premier au dernier. */
  const villages = Object.keys(villageGames)

  const open = computed<PcLockedApp[]>(() => {
    const furthest = Math.max(-1, ...accessibleZones.value.map(z => villages.indexOf(z.id)))
    // Une ancienne partie garde ce dont elle s'est déjà servie (parts, notes, dessins…).
    const values = featureAchievementValues(achievements.counters.tallies)
    const used = new Set<PcLockedApp>()
    for (const [stat, app] of Object.entries(PC_APP_OF_STAT)) {
      const value = values[stat]?.() ?? achievements.counters.tallies[stat] ?? 0
      if (app && value > 0)
        used.add(app)
    }
    if (secrets.infected.length || achievements.counters.tallies.virus)
      used.add('antivirus')
    return PC_LOCKED_APPS.filter(id => used.has(id) || villages.indexOf(PC_APP_VILLAGE[id]) <= furthest)
  })

  function announce(fresh: readonly PcLockedApp[]) {
    if (!fresh.length)
      return
    const { t } = i18n.global
    toast(t('stores.pcApps.arrived', {
      apps: fresh.map(id => t(`components.pc.Screen.apps.${id}`)).join(', '),
    }, fresh.length), {
      category: 'achievement',
      level: 1,
      action: nearestTravelAction('bar'),
    })
  }

  function sync() {
    announce(store.record(open.value))
  }

  function start() {
    watch(() => open.value.join(), sync, { immediate: true })
  }

  /** « Paint arrive sur les PC avec Clitoland » ; rien quand l'application est là. */
  function lockedReason(app: PcLockedApp | undefined): string | undefined {
    if (!app || store.isOpen(app))
      return undefined
    const { t } = i18n.global
    const village = zonesData.find(z => z.id === PC_APP_VILLAGE[app])
    return t('stores.pcApps.locked', {
      app: t(`components.pc.Screen.apps.${app}`),
      village: village
        ? t(village.name)
        : '',
    })
  }

  return { start, sync, lockedReason }
})
