/**
 * Rename the keys of a saved record that carry a retired id, so a save made
 * before a character was renamed keeps its progress.
 */
export function renameLegacyKeys<T extends Record<string, unknown>>(
  record: T,
  renames: Readonly<Record<string, string>>,
): T {
  const next: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(record)) {
    let renamed = key
    for (const [from, to] of Object.entries(renames)) {
      if (renamed.includes(from))
        renamed = renamed.replaceAll(from, to)
    }
    next[renamed] = value
  }
  return next as T
}

/** Ids retired by a rename: Patrick Balkanaille became Patrick Balkanusse. */
export const RENAMED_IDS = { 'patrick-balkanaille': 'patrick-balkanusse' } as const
