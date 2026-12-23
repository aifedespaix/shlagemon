---
name: verifier-en-jeu
description: Lancer le jeu dans Chromium, démarrer une partie et capturer un écran sur petit mobile, mobile et PC, clair et sombre. À utiliser pour vérifier à l'écran tout changement d'interface, d'animation ou de parcours.
---

# Vérifier en jeu

1. Serveur (en arrière-plan) : `pnpm dev`, soit <http://localhost:3333>.
2. `node .claude/skills/verifier-en-jeu/capture.mjs /tmp/captures [scenario.mjs]`
3. Regarder les six images produites.

Le script démarre une partie avec Carapouffe et s'arrête sur l'écran de combat de la première zone. Pour un autre écran, écrire un scénario hors du repo :

```js
export default async (page) => {
  await page.evaluate(async () => {
    const { useShlagedexStore } = await import('/src/stores/shlagedex.ts')
    // préparer la partie voulue (mons, objets, zone…) via les stores
  })
  await page.getByRole('button', { name: 'Carte' }).click()
}
```

## Pièges connus

- `Cannot set properties of undefined (setting 'bufferSource')` : erreur intermittente du son (Howler) en headless, sans rapport avec le changement.
- Des boutons pulsent en continu : `click({ force: true })`.
- Carte en 0×0 ou voyage bloqué : `Document.prototype.startViewTransition = undefined` avant le chargement (`page.addInitScript`).
- Espèces de départ et légendaires dans `src/data/shlagemons/*.ts`, les autres dans les sous-dossiers ; `dex.createShlagemon(base)` puis `dex.markAllSeen()`.
