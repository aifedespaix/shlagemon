// Ouvre le jeu (serveur `pnpm dev` déjà lancé), démarre une partie avec un starter
// et capture petit mobile + mobile + PC, en clair et en sombre.
//   node .claude/skills/verifier-en-jeu/capture.mjs <dossier> [script.mjs]
// script.mjs (facultatif) : `export default async (page) => {}` pour amener l'écran voulu.
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')
const out = path.resolve(process.argv[2] ?? '/tmp/captures')
const scenario = process.argv[3]
  ? (await import(pathToFileURL(path.resolve(process.argv[3])))).default
  : null
const url = process.env.GAME_URL ?? 'http://localhost:3333/fr'
const viewports = {
  petit: { width: 360, height: 640 },
  mobile: { width: 390, height: 844 },
  pc: { width: 1440, height: 900 },
}

mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
let failed = false
for (const [name, viewport] of Object.entries(viewports)) {
  for (const colorScheme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport, colorScheme, hasTouch: name !== 'pc' })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    // La première compilation de Vite est lente.
    await page.goto(url, { timeout: 120_000 })
    await page.waitForLoadState('networkidle', { timeout: 120_000 })
    await page.evaluate(async () => {
      const { useShlagedexStore } = await import('/src/stores/shlagedex.ts')
      const { useGameStateStore } = await import('/src/stores/gameState.ts')
      const { useDialogStore } = await import('/src/stores/dialog.ts')
      const { carapouffe } = await import('/src/data/shlagemons/carapouffe.ts')
      const dex = useShlagedexStore()
      dex.setActiveShlagemon(dex.createShlagemon(carapouffe))
      useGameStateStore().setHasPokemon(true)
      useDialogStore().done.starter = true
    })
    // L'écran d'accueil : « Continuer » entre dans la partie.
    const resume = page.getByRole('button', { name: /^(Continuer|Continue)/ })
    await resume.click()
    // La récompense du jour s'ouvre avant d'entrer dans le jeu : Échap la ferme.
    await page.waitForTimeout(1000)
    await page.keyboard.press('Escape')
    await resume.waitFor({ state: 'hidden', timeout: 60_000 })
    await page.waitForTimeout(3000)
    await page.addStyleTag({ content: '.Toastify, .n-toasts { display: none !important }' })
    await page.waitForTimeout(1000)
    if (scenario) {
      await scenario(page)
      await page.waitForTimeout(1000)
    }
    const file = path.join(out, `${name}-${colorScheme}.png`)
    await page.screenshot({ path: file })
    console.log(file)
    if (errors.length) {
      failed = true
      console.error(`Erreurs JS (${name}, ${colorScheme}) :\n  ${errors.join('\n  ')}`)
    }
    await context.close()
  }
}
await browser.close()
process.exit(failed ? 1 : 0)
