#!/usr/bin/env node
/**
 * Construit le site pour l'APK Android, allège `dist/` puis le copie dans le projet natif.
 * `dist/` n'est alors plus déployable sur le web : relancer `pnpm build` pour ça.
 */
import { execSync } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { appBundle } from './bundle.mjs'

const run = cmd => execSync(cmd, { stdio: 'inherit' })
const dist = 'dist'

run('pnpm build')

const { files, removed } = appBundle(dist)
for (const path of removed)
  rmSync(join(dist, path), { force: true })
for (const [path, { content }] of files) {
  if (content)
    writeFileSync(join(dist, path), content)
}
// Empreintes des fichiers embarqués : l'appli ne retélécharge que ce qui en diffère.
writeFileSync(join(dist, 'ota-builtin.json'), JSON.stringify(Object.fromEntries([...files].map(([path, f]) => [path, f.sha256]))))
console.log(`APK : ${files.size} fichiers embarqués, ${removed.length} retirés`)

run('pnpm exec cap sync android')
