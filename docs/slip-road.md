# Slip Road (deep web du cybercafé de Clito Land)

Marché noir parodique, dans le PC du cybercafé de **Clito Land** (village 80, avant-dernière ville). On y paie en Shlagémons, jamais en argent.

- **Découverte** : mail de François Filou (`filou-oignon`, à Clito Land) puis fichier `oignon-portable.exe` dans la corbeille. « Lancer » met `slipRoad.discovered` à vrai : Oignon est alors installé sur **tous** les PC de village (icône sur chaque bureau). Le logiciel est installé une fois, le marché est le même partout et les échanges sont possibles depuis n'importe quel cybercafé. Seuls le mail et le fichier de la corbeille restent propres à Clito Land.
- **Données** : `src/data/slipRoad.ts` (annonces, règles de prix, stock quotidien), textes dans `src/data/slipRoad.i18n.yml`.
- **Règles** : `src/utils/slipRoad.ts` (éligibilité, « le plus fort », confirmation renforcée), `src/stores/slipRoad.ts` (`trade` : tout est validé, retiré, remis et enregistré d'un bloc, avant l'animation).
- **Garde-fous** : jamais le dernier Shlagémon, pas d'occupés, case des conditions + bouton à maintenir 1,5 s ; principal, chromatique, rareté 100, « le plus fort » ou lot : recopier le nom + maintien 3 s.
- **Wem** : contre le Shlagémon libre qui a le plus d'attaque ; arrive niveau 1. Annonce masquée si on a déjà le Wem.
- **Arnaques** : objets `slip-*` (`src/data/items.ts`, `slipItems`). La description est celle du vendeur, `details` dit la vérité. Effets dans `src/utils/slipEffects.ts` (ATQ/DÉF à 1 via `mon.sabotage`, niveau 1, désévolution, rareté 1, épuisé 24 h, XP gelée 24 h via `xpFrozenUntil`). Modale : `inventory/SlipItemModal.vue`.
- **Après coup** : « Mes dépôts » et, 20 h plus tard, un avis de recherche (notification du PC, une seule fois par dépôt).
- **Musique** : `utils/slipRoadScore.ts` + `composables/useSlipRoadScore.ts`, même principe que `useAnomalyScore` (berceuse désaccordée, cœur qui accélère pendant le maintien).
