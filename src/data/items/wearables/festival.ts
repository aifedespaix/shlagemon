import type { Item } from '~/type/item'

/**
 * Un objet exclusif par fête, offert par son coffre (voir `data/festivals`).
 * Unique, sans prix : ni boutique, ni boîte, ni échange.
 */
// @unocss-include
export const xmasSweater: Item = {
  id: 'xmas-sweater',
  name: 'data.items.wearables.festival.xmasSweater.name',
  description: 'data.items.wearables.festival.xmasSweater.description',
  details: 'data.items.wearables.festival.xmasSweater.details',
  category: 'utilitaire',
  icon: 'i-game-icons:santa-hat',
  iconClass: 'text-red-600 dark:text-red-400',
  unique: true,
  wearable: true,
  perks: { xp: 20, dollars: 20, loot: 0.5 },
}

export const partyHorn: Item = {
  id: 'party-horn',
  name: 'data.items.wearables.festival.partyHorn.name',
  description: 'data.items.wearables.festival.partyHorn.description',
  details: 'data.items.wearables.festival.partyHorn.details',
  category: 'utilitaire',
  icon: 'i-game-icons:party-popper',
  iconClass: 'text-purple-600 dark:text-purple-400',
  unique: true,
  wearable: true,
  perks: { attack: 20, xp: 25 },
}

export const redEnvelope: Item = {
  id: 'red-envelope',
  name: 'data.items.wearables.festival.redEnvelope.name',
  description: 'data.items.wearables.festival.redEnvelope.description',
  details: 'data.items.wearables.festival.redEnvelope.details',
  category: 'utilitaire',
  icon: 'i-game-icons:envelope',
  iconClass: 'text-red-600 dark:text-red-400',
  unique: true,
  wearable: true,
  perks: { dollars: 40 },
}

export const stationRose: Item = {
  id: 'station-rose',
  name: 'data.items.wearables.festival.stationRose.name',
  description: 'data.items.wearables.festival.stationRose.description',
  details: 'data.items.wearables.festival.stationRose.details',
  category: 'utilitaire',
  icon: 'i-game-icons:rose',
  iconClass: 'text-pink-600 dark:text-pink-400',
  unique: true,
  wearable: true,
  perks: { shiny: 100, capture: 10 },
}

export const gumClover: Item = {
  id: 'gum-clover',
  name: 'data.items.wearables.festival.gumClover.name',
  description: 'data.items.wearables.festival.gumClover.description',
  details: 'data.items.wearables.festival.gumClover.details',
  category: 'utilitaire',
  icon: 'i-game-icons:shamrock',
  iconClass: 'text-emerald-600 dark:text-emerald-400',
  unique: true,
  wearable: true,
  perks: { crit: 10, shiny: 50 },
}

export const eggshellHelmet: Item = {
  id: 'eggshell-helmet',
  name: 'data.items.wearables.festival.eggshellHelmet.name',
  description: 'data.items.wearables.festival.eggshellHelmet.description',
  details: 'data.items.wearables.festival.eggshellHelmet.details',
  category: 'utilitaire',
  icon: 'i-game-icons:cracked-shield',
  iconClass: 'text-amber-600 dark:text-amber-400',
  unique: true,
  wearable: true,
  perks: { defense: 35, xp: 10 },
}

export const backFish: Item = {
  id: 'back-fish',
  name: 'data.items.wearables.festival.backFish.name',
  description: 'data.items.wearables.festival.backFish.description',
  details: 'data.items.wearables.festival.backFish.details',
  category: 'utilitaire',
  icon: 'i-game-icons:fishing-lure',
  iconClass: 'text-sky-600 dark:text-sky-400',
  unique: true,
  wearable: true,
  perks: { dodge: 15 },
}

export const stolenSpeaker: Item = {
  id: 'stolen-speaker',
  name: 'data.items.wearables.festival.stolenSpeaker.name',
  description: 'data.items.wearables.festival.stolenSpeaker.description',
  details: 'data.items.wearables.festival.stolenSpeaker.details',
  category: 'utilitaire',
  icon: 'i-game-icons:speaker',
  iconClass: 'text-indigo-600 dark:text-indigo-400',
  unique: true,
  wearable: true,
  perks: { xp: 30, crit: 5 },
}

export const duckFloat: Item = {
  id: 'duck-float',
  name: 'data.items.wearables.festival.duckFloat.name',
  description: 'data.items.wearables.festival.duckFloat.description',
  details: 'data.items.wearables.festival.duckFloat.details',
  category: 'utilitaire',
  icon: 'i-game-icons:wave-surfer',
  iconClass: 'text-cyan-600 dark:text-cyan-400',
  unique: true,
  wearable: true,
  perks: { vitality: 40, fatigue: 30 },
}

export const marketMortar: Item = {
  id: 'market-mortar',
  name: 'data.items.wearables.festival.marketMortar.name',
  description: 'data.items.wearables.festival.marketMortar.description',
  details: 'data.items.wearables.festival.marketMortar.details',
  category: 'utilitaire',
  icon: 'i-game-icons:firework-rocket',
  iconClass: 'text-blue-600 dark:text-blue-400',
  unique: true,
  wearable: true,
  perks: { attack: 25, crit: 10 },
}

export const newSchoolbag: Item = {
  id: 'new-schoolbag',
  name: 'data.items.wearables.festival.newSchoolbag.name',
  description: 'data.items.wearables.festival.newSchoolbag.description',
  details: 'data.items.wearables.festival.newSchoolbag.details',
  category: 'utilitaire',
  icon: 'i-game-icons:school-bag',
  iconClass: 'text-orange-600 dark:text-orange-400',
  unique: true,
  wearable: true,
  perks: { xp: 45, defense: 10 },
}

export const trashCostume: Item = {
  id: 'trash-costume',
  name: 'data.items.wearables.festival.trashCostume.name',
  description: 'data.items.wearables.festival.trashCostume.description',
  details: 'data.items.wearables.festival.trashCostume.details',
  category: 'utilitaire',
  icon: 'i-game-icons:ghost',
  iconClass: 'text-slate-600 dark:text-slate-300',
  unique: true,
  wearable: true,
  perks: { dodge: 10, shiny: 100 },
}

export const wineCubi: Item = {
  id: 'wine-cubi',
  name: 'data.items.wearables.festival.wineCubi.name',
  description: 'data.items.wearables.festival.wineCubi.description',
  details: 'data.items.wearables.festival.wineCubi.details',
  category: 'utilitaire',
  icon: 'i-game-icons:jerrycan',
  iconClass: 'text-rose-700 dark:text-rose-400',
  unique: true,
  wearable: true,
  perks: { attack: 45, dollars: 15, defense: -15 },
}
