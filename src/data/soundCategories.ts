import type { SfxId } from '~/data/sfx'
import type { HitSfxKind } from '~/utils/hitSfx'
import type { LabSfxKind } from '~/utils/laboratorySfx'
import type { PcSfxKind } from '~/utils/pcSfx'
import type { ShopSfxKind } from '~/utils/shopSfx'
import type { SynthSfxKind } from '~/utils/synthSfx'
import type { VfSfxKind } from '~/utils/villageF/sfx'

/**
 * Every sound effect belongs to one category, which the player can mute on its
 * own (Settings > Audio > choose the sounds). Music is not concerned.
 */
export const SOUND_GROUPS = [
  {
    id: 'rare',
    icon: 'i-carbon-star',
    categories: ['shiny', 'rarity'],
  },
  {
    id: 'battle',
    icon: 'i-carbon-lightning',
    categories: [
      'combat',
      'clicks',
      'capture',
      'potions',
    ],
  },
  {
    id: 'progress',
    icon: 'i-carbon-growth',
    categories: ['evolution', 'rewards'],
  },
  {
    id: 'interface',
    icon: 'i-carbon-notification',
    categories: ['notifications', 'dialogs', 'navigation'],
  },
  {
    id: 'places',
    icon: 'i-carbon-store',
    categories: ['shops', 'village', 'casino', 'tv'],
  },
  {
    id: 'pc',
    icon: 'i-carbon-screen',
    categories: ['pcSystem', 'pcGames'],
  },
  {
    id: 'space',
    icon: 'i-carbon-rocket',
    categories: [
      'spaceFire',
      'spaceShips',
      'spaceLoot',
      'spaceWorkshop',
    ],
  },
] as const

export type SoundGroupId = typeof SOUND_GROUPS[number]['id']
export type SoundCategory = typeof SOUND_GROUPS[number]['categories'][number]

export const SOUND_CATEGORIES: readonly SoundCategory[] = SOUND_GROUPS.flatMap(g => [...g.categories])

/** Ready-made profiles: the categories each one keeps. */
export const SOUND_PRESETS = {
  all: SOUND_CATEGORIES,
  noBattle: SOUND_CATEGORIES.filter(c => c !== 'combat' && c !== 'clicks'),
  calm: [
    'shiny',
    'rarity',
    'evolution',
    'rewards',
    'notifications',
  ],
  idle: ['shiny', 'rarity', 'notifications'],
  shinyOnly: ['shiny'],
  hunter: ['shiny', 'rarity', 'capture'],
  space: [
    'spaceFire',
    'spaceShips',
    'spaceLoot',
    'spaceWorkshop',
  ],
  pc: ['pcSystem', 'pcGames'],
  games: [
    'village',
    'casino',
    'pcSystem',
    'pcGames',
  ],
} satisfies Record<string, readonly SoundCategory[]>

export type SoundPresetId = keyof typeof SOUND_PRESETS

/** Profile matching exactly what is muted, if any. */
export function matchingPreset(muted: readonly SoundCategory[]): SoundPresetId | null {
  const kept = SOUND_CATEGORIES.filter(c => !muted.includes(c))
  return (Object.keys(SOUND_PRESETS) as SoundPresetId[]).find((id) => {
    const preset: readonly SoundCategory[] = SOUND_PRESETS[id]
    return preset.length === kept.length && kept.every(c => preset.includes(c))
  }) ?? null
}

/** Category of a recorded effect, from its path under `public/audio/sfx`. */
export function fileSfxCategory(id: SfxId): SoundCategory {
  if (/^(?:arena|shop|mini-game)-(?:enter|leave)$/.test(id))
    return 'navigation'
  if (id === 'shiny')
    return 'shiny'
  if (id === 'rarity-100')
    return 'rarity'
  if (id === 'evolution' || id === 'evolued')
    return 'evolution'
  if (id === 'die' || id === 'kill')
    return 'combat'
  if (id === 'trainer-win')
    return 'rewards'
  if (id.startsWith('capture-'))
    return 'capture'
  if (id.startsWith('items-'))
    return 'potions'
  if (id.startsWith('toast-'))
    return 'notifications'
  if (id.startsWith('mini-game-'))
    return 'village'
  if (id.startsWith('buy-'))
    return 'shops'
  if (id.startsWith('couch-'))
    return 'tv'
  if (id.startsWith('laboratory-'))
    return 'spaceFire'
  // confirm, dialog-back, typing-*
  return 'dialogs'
}

export const SYNTH_SFX_CATEGORY: Record<SynthSfxKind | HitSfxKind | PcSfxKind | ShopSfxKind | VfSfxKind, SoundCategory> = {
  click: 'clicks',
  playerAttack: 'combat',
  playerStrong: 'combat',
  playerWeak: 'combat',
  playerCrit: 'combat',
  enemyAttack: 'combat',
  enemyStrong: 'combat',
  enemyWeak: 'combat',
  enemyCrit: 'combat',
  hitMiss: 'combat',
  ballOpen: 'combat',
  hpRefill: 'combat',
  duelCall: 'combat',
  versus: 'combat',
  heartbeat: 'combat',
  levelUp: 'evolution',
  hitClick: 'clicks',
  hitClickBig: 'clicks',
  cardFlip: 'navigation',
  cry0: 'village',
  cry1: 'village',
  cry2: 'village',
  cry3: 'village',
  whistle0: 'village',
  whistle1: 'village',
  whistle2: 'village',
  whistle3: 'village',
  whistle4: 'village',
  whistle5: 'village',
  whistle6: 'village',
  whistle7: 'village',
  whistle8: 'village',
  whistle9: 'village',
  whistle10: 'village',
  whistleShort: 'village',
  whistleLong: 'village',
  capThrow: 'capture',
  capSuck: 'capture',
  capShake1: 'capture',
  capShake2: 'capture',
  capShake3: 'capture',
  capCatch: 'capture',
  capDupe: 'capture',
  capFail: 'capture',
  capLock: 'capture',
  capShiny: 'shiny',
  craftHammer: 'village',
  craftDone: 'village',
  lootGrab: 'rewards',
  lootStep0: 'rewards',
  lootStep1: 'rewards',
  lootStep2: 'rewards',
  lootStep3: 'rewards',
  lootCard: 'rewards',
  lootCollect: 'rewards',
  lootAll: 'rewards',
  lootTally: 'rewards',
  lootTick: 'rewards',
  lootCharge: 'rewards',
  lootChargeBig: 'rewards',
  lootBurst: 'rewards',
  lootSparkle: 'rewards',
  lootNormal: 'rewards',
  lootRare: 'rewards',
  lootEpic: 'rewards',
  lootLegendary: 'rewards',
  lootBoom: 'rewards',
  odorSpray: 'potions',
  odorAura: 'potions',
  drinkHiccup: 'potions',
  drinkBurp: 'potions',
  pcBoot: 'pcSystem',
  pcLogin: 'pcSystem',
  pcShutdown: 'pcSystem',
  pcClick: 'pcSystem',
  pcOpen: 'pcSystem',
  pcClose: 'pcSystem',
  pcNotify: 'pcSystem',
  shPay: 'pcSystem',
  slDeal: 'pcSystem',
  slCash: 'pcSystem',
  gTap: 'pcGames',
  gMark: 'pcGames',
  gToggle: 'pcGames',
  gSlide: 'pcGames',
  gPush: 'pcGames',
  gWrong: 'pcGames',
  gWin: 'pcGames',
  gLose: 'pcGames',
  gBoom: 'pcGames',
  gChessMove: 'pcGames',
  gChessTake: 'pcGames',
  gCoin: 'pcGames',
  slotLever: 'casino',
  slotTick: 'casino',
  slotStop: 'casino',
  slotWin: 'casino',
  slotJackpot: 'casino',
  slotLose: 'casino',
  czTab: 'casino',
  czPick: 'casino',
  czStep: 'casino',
  czExchange: 'casino',
  czCashOut: 'casino',
  czBuy: 'casino',
  czDeny: 'casino',
  rouSpin: 'casino',
  rouBall: 'casino',
  rouDrop: 'casino',
  rouSweep: 'casino',
  czEnter: 'casino',
  trTrump: 'casino',
  trKing: 'casino',
  trTrick: 'casino',
  pkKnock: 'casino',
  pkAllIn: 'casino',
  pkFold: 'casino',
  pkPot: 'casino',
  bjDeal: 'casino',
  bjFlip: 'casino',
  bjChip: 'casino',
  bjWin: 'casino',
  bjNatural: 'casino',
  bjPush: 'casino',
  bjLose: 'casino',
  stepA: 'navigation',
  boatHorn: 'navigation',
  boatStroke: 'navigation',
  stepB: 'navigation',
  barClink: 'shops',
  shCoins: 'shops',
  shDeny: 'shops',
  emBuy: 'shops',
  emRare: 'shops',
  emDonate: 'shops',
  fxImplant: 'shops',
  fxUpgrade: 'shops',
  djStart: 'shops',
  djDone: 'shops',
  brStart: 'shops',
  brEgg: 'shops',
  innBed: 'shops',
  innCricket: 'village',
  innSnore: 'village',
  innWake: 'shops',
  egSet: 'evolution',
  lbBuy: 'spaceWorkshop',
  lbUpgrade: 'spaceWorkshop',
  lbLaunch: 'spaceWorkshop',
  lbReturn: 'spaceWorkshop',
  vfTap: 'village',
  vfDeny: 'village',
  vfWalkUp: 'village',
  vfTalk: 'village',
  vfStampYes: 'village',
  vfStampNo: 'village',
  vfRight: 'village',
  vfWrong: 'village',
  vfContact: 'village',
  vfPerfect: 'village',
  vfZoom: 'village',
  vfBarrier: 'village',
  vfShiftEnd: 'village',
  vfFired: 'village',
  vfFlag: 'village',
  vfPlaceIn: 'navigation',
  vfPlaceOut: 'navigation',
  vfDock: 'navigation',
  vfLock: 'village',
  vfLost: 'village',
  vfTick: 'village',
  vfStick: 'village',
  vfPeel: 'village',
  vfWallDone1: 'village',
  vfWallDone2: 'village',
  vfWallDone3: 'village',
}

export const LAB_SFX_CATEGORY: Record<LabSfxKind, SoundCategory> = {
  labShot: 'spaceFire',
  labShotFrenzy: 'spaceFire',
  labBurst: 'spaceFire',
  labTurret: 'spaceFire',
  labBoom: 'spaceFire',
  labDeflect: 'spaceFire',
  labFrenzyOn: 'spaceFire',
  labFrenzyOff: 'spaceFire',
  labFrenzyRenew: 'spaceFire',
  labFrenzyTick: 'spaceFire',
  labPower: 'spaceFire',
  labNukeArm: 'spaceFire',
  labNukeFire: 'spaceFire',
  labNuke: 'spaceFire',
  labHoleArm: 'spaceFire',
  labHoleFire: 'spaceFire',
  labHoleStart: 'spaceFire',
  labHoleEnd: 'spaceFire',
  labAlert: 'spaceShips',
  labRiser: 'spaceShips',
  labWhoosh: 'spaceShips',
  labFlyby: 'spaceShips',
  labRadio: 'spaceShips',
  labAlarm: 'spaceShips',
  labHum: 'spaceShips',
  labBossHit: 'spaceShips',
  labBossDie: 'spaceShips',
  labSegment: 'spaceShips',
  labPodBreak: 'spaceShips',
  labShieldDown: 'spaceShips',
  labFighterDie: 'spaceShips',
  labLock: 'spaceShips',
  labLocked: 'spaceShips',
  labGold: 'spaceLoot',
  labRelic: 'spaceLoot',
  labChain: 'spaceLoot',
  labWin: 'spaceLoot',
  labLootPing: 'spaceLoot',
  labLootFanfare: 'spaceLoot',
  labLootItem: 'spaceLoot',
}
