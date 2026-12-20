/**
 * Pictures that come with the computer, in the Images folder. They are files
 * of the game (not stored in the save): the player's drawings sit beside them.
 */
export interface PcAssetImage {
  id: string
  /** File name shown in the explorer. */
  name: string
  src: string
}

/** The wallpapers of the villages, as pictures the player can pick. */
export const pcAssetImages: readonly PcAssetImage[] = [
  'village-boule',
  'village-caca-boudin',
  'village-cassos-land',
  'village-clitoland',
  'village-giga-schlag',
  'village-paume',
  'village-veaux-du-gland',
].map(id => ({
  id,
  name: `${id.replace('village-', '')}.svg`,
  src: `/pc/wallpapers/${id}.svg`,
}))
