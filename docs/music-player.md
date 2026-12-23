# Splotireichy, le lecteur de musique des PC

Appli de tous les cybercafés (`components/pc/Player.vue`), parodie d'un lecteur en ligne : logo (disque vert, trois arcs ratés dont une saucisse, un tréma) dans `player/Logo.vue` et `public/pc/splotireichy.svg`, thème sombre vert propre au lecteur, textes en français (le jeu de mots reste dans le nom, le logo et les pubs). Navigation Accueil / Artistes / Albums / Bibliothèque, barre de recherche toujours visible (sans accents, mots dans le désordre ; les titres verrouillés ne sont jamais lus), pochettes tirées des visuels du jeu (`data/musicArt.ts`, grisées tant que rien n’est débloqué), pages artiste, album et playlist, barre de lecture en bas (progression, volume = volume musique du jeu), menu « + » et « ⋯ » par titre (playlist, file d'attente), titres verrouillés affichés « ??? » avec une ligne d'explication. La société est fictive ; la satire vise l'entreprise et ses dirigeants (le pays « Ichraelle » est un pays inventé), jamais un peuple. Les publicités (carte « Publicité » de l'accueil) sont dans `Player.i18n.yml` (`ads`).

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

## Image d'une playlist

`player/CoverPicker.vue` ; la référence (`track:`, `mon:`, `wall:`, `file:`) est résolue par `utils/playlistCover.ts`. Seuls les visuels déjà rencontrés sont proposés. Un dessin supprimé ou à la corbeille rend la mosaïque automatique.

## Musique de l'anomalie

La cinématique la synthétise en direct (`utils/anomalyScore.ts`). Les deux fichiers `anomaly/*.ogg` en sont un rendu : `node scripts/anomaly-music/index.mjs` après un changement de partition. L'artiste reste caché tant que l'anomalie n'a pas frappé.
