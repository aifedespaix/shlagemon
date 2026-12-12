# Splotireichy, le lecteur de musique des PC

Appli de tous les cybercafés (`components/pc/Player.vue`), parodie d'un lecteur en ligne, en faux allemand. La société est fictive ; la satire vise l'entreprise et ses dirigeants (le pays « Ichraelle » est un pays inventé), jamais un peuple. Les publicités qui défilent sous le titre sont dans `Player.i18n.yml` (`ads`).

## Données

- `data/musicCatalog.ts` : tous les .ogg de `public/audio/musics/`, rangés en artistes et albums inventés. Le test `musicCatalog.spec.ts` impose qu'**aucun fichier ne manque** et qu'**aucun artiste ni album n'ait un seul titre**. Ajouter un .ogg = l'ajouter dans `DEFS`.
- Déblocage (`MusicUnlock`) : une musique est écoutable quand le jeu l'a jouée, ou quand le joueur a découvert sa source (zone atteinte, roi combattable ou battu, contact Shlag Messenger, niveau pour les arènes). Voir `stores/musicLibrary.ts`.

## Stores

- `musicLibrary` (sauvegardé) : musiques entendues, historique (100 dernières écoutes), playlists (20 max).
- `musicPlayer` (non sauvegardé) : file de lecture, pause, aléatoire, répétition. La musique continue quand la fenêtre est fermée (la barre des tâches du PC montre pause/arrêt). Elle s'arrête en quittant le PC (`Screen.vue`, `onBeforeUnmount`) et la musique du jeu revient.
- `audio.playMusic(url, { loop, onEnd })` : `loop: false` sert à enchaîner les titres.

## Sons du PC et des jeux

`utils/pcSfx.ts` (synthèse Web Audio, pas de fichier), joués par `composables/usePcSfx.ts`.

## Composer un thème

`scripts/character-themes` (voir `render.py`). Moteur Python avec batterie GM (`song.drums()`).
