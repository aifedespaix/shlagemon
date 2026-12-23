---
name: ux-shlagemon
description: Règles d'UX du jeu, tirées des retours d'aife. À lire avant de créer ou retoucher tout ce que le joueur voit (écran, modale, bouton, liste, icône, animation, maquette), et à relire avant de livrer.
---

# UX de Shlagémon

aife trouve qu'il y a « beaucoup de choses à redire à chaque fois » sur les interfaces. Ces règles viennent de ses retours. Le joueur est d'abord au téléphone, au pouce.

## Méthode

1. **Regarder l'existant** dans le jeu (skill `verifier-en-jeu`) et écrire en une phrase ce que le joueur veut faire sur cet écran.
2. **Lister les états** : vide, verrouillé, disponible, en cours, terminé, pas assez d'argent ou d'objets, très grands nombres, noms longs, occupé (combat, dresseur, arène, dialogue). Chacun a un rendu voulu.
3. Pour une refonte ou un nouveau concept, **montrer une maquette** (2 ou 3 variantes sur de vraies captures, avec une recommandation) avant de coder, sauf si aife a déjà dit quoi faire.
4. Coder, puis **critiquer ses propres captures** avec la liste finale, corriger, recapturer. Ne pas livrer un défaut vu en espérant qu'il passe.

## Place à l'écran

- Le contenu d'abord : en-têtes, filtres, titres et marges aussi bas que possible. Une barre ajoutée qui mange de la place « pour rien » est refusée.
- Pas de défilement de page sur les écrans de jeu, à 320, 360 et 390 px. Si une liste est longue, elle défile dans son cadre.
- Rien ne recouvre ni ne pousse le reste : un bouton ou une info qui apparaît a sa place réservée.
- Action fréquente en bas, à portée de pouce. Retour ou Quitter aussi.
- Sur grand écran : contenu centré et agrandi, l'info reste collée à ce qu'elle décrit.

## Boutons et interactions

- Ce qui se touche se voit comme touchable ; ce qui n'est qu'une info n'a pas l'air d'un bouton.
- Discret mais trouvable : un bouton icône bien placé vaut mieux qu'un gros bouton qui prend la scène. Si l'icône seule ne se devine pas, ajouter un repère (pastille, chevron, infobulle).
- `UiButton` : `variant` = importance (`plain` une seule fois par vue, `tonal`, `outline`, `ghost`), `tone` = sens (`brand`, `neutral`, `danger`, `boss`, `ok`).
- Bouton indisponible : grisé, et le toucher dit pourquoi et ce qui manque.
- Manque de quelque chose : proposer d'y aller (« Aller en acheter »), pas seulement un refus.
- Chaque action répond tout de suite (état, animation courte, son). Un état activé ou désactivé se voit sans lire.

## Information

- Montrer l'essentiel, le détail au toucher : un bouton icône ouvre une sous-modale (énigme, fiche, types), plutôt que tout étaler.
- Infobulle avec `v-tooltip` (appui long au doigt), jamais `title=`. Toute icône a la sienne, même grisée. Un contenu riche ou à lire (types, faiblesses) va dans une modale.
- Une icône a un seul sens dans tout le jeu : étoile = favori, ✦ = shiny, la Shlagéball du jeu (jamais une Poké Ball).
- Ne pas afficher deux fois la même chose sur un écran.
- Peu de couleurs, chacune avec un sens : ennemi rouge, allié bleu, badges et accents dans la couleur principale choisie par le joueur (`brand`).
- Un seul style d'un bout à l'autre d'une zone : mêmes pastilles, mêmes bordures, mêmes modales que l'existant.

## Cohérence technique

- Modale : `UiModal` (feuille en bas sur mobile), toujours fermable par la croix, le fond et Échap. Pas de modale sur modale si le contenu peut remplacer le précédent ; une sous-modale reste permise pour un détail.
- Le geste retour du téléphone ferme la couche du dessus : tout panneau hors `UiModal` utilise `useBackLayer`.
- Quand on change de panneau, garder la taille et la position choisies par le joueur.
- Animations : montrer ce qui change (arriver, retourner, déplier, gagner). Pas d'effet décoratif en boucle, pas de zoom flou quand une zone s'agrandit.

## Avant de livrer

Captures en 320 ou 360 px, 390 px et PC, en clair et en sombre, avec les états listés à l'étape 2.

- [ ] L'action principale se trouve en moins de 2 secondes.
- [ ] Rien de coupé, superposé, hors cadre ou tronqué ; pas de défilement de page.
- [ ] Cibles tactiles d'au moins 40 px, texte lisible dans les deux thèmes.
- [ ] Aucune clé de traduction brute, en français comme en anglais.
- [ ] Les effets de bord sont vérifiés : ce qui ouvrait cet élément, et les autres écrans qui l'utilisent, marchent encore.

Pour une revue plus large, les skills `design:design-critique` et `design:accessibility-review` peuvent compléter ; en cas de désaccord, les règles ci-dessus l'emportent.
