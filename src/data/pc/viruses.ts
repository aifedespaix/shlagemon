/**
 * The harmless viruses of the cybercafé computers. They only live on the fake
 * PC: nothing is lost, the antivirus removes them.
 *
 * - `pubware`: advertising windows come back all the time.
 * - `toolbar`: thick search bars stack at the top of the desktop.
 * - `patriot`: a worm that pushes propaganda notifications.
 */
export const PC_VIRUS_IDS = ['pubware', 'toolbar', 'patriot'] as const
export type PcVirusId = typeof PC_VIRUS_IDS[number]

/** Fake advertising windows; the button of an ad installs its virus. */
export const PC_ADS = [
  { id: 'visitor', character: 'bernard-tapi-vert', virus: 'pubware' },
  { id: 'formation', character: 'androu-tarte', virus: 'toolbar' },
  { id: 'exclu', character: 'siphanus', virus: 'pubware' },
  { id: 'family', character: 'charles-manoir', virus: 'patriot' },
  { id: 'pardon', character: 'donald-trompe', virus: 'patriot' },
  { id: 'download', character: 'etron-muscle', virus: 'toolbar' },
] as const satisfies readonly { id: string, character: string, virus: PcVirusId }[]
export type PcAd = typeof PC_ADS[number]

/** Senders of the worm's notifications. */
export const PC_PATRIOT_SPEAKERS = [
  'Marine Lahaine',
  'Pascal Proute',
  'Éric Zemmerde',
] as const
