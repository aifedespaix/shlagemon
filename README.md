<p align="center">
  <img src="public/logo.png" alt="Logo" width="240" />
</p>

<p align="center">
  <a href="https://shlagemons.aifedespaix.com/">
    <img src="https://img.shields.io/badge/Jouer%20maintenant-shlagemons.aifedespaix.com-10b981?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Jouer maintenant – shlagemons.aifedespaix.com" />
  </a>
  <br />
  <sub>👉 Cliquez pour lancer le jeu</sub>
</p>

# Shlagémon

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/S6S61IX3R2)

Plongez dans un univers délirant peuplé de Shlagémons totalement barrés. Capturez-les, faites-les combattre et remplissez votre Shlagedex pour devenir le dresseur ultime et rafler les précieux _Shlagidolar_. Le projet utilise les dernières versions de **Vue&nbsp;3** et suit les meilleures pratiques de la doc officielle pour une expérience fluide, que ce soit sur mobile ou sur grand écran.

<p align="center">
  <img src="public/shlagemons/carapouffe/carapouffe.png" alt="Carapouffe" width="160" />
  <img src="public/shlagemons/salamiches/salamiches.png" alt="Salamiches" width="160" />
  <img src="public/shlagemons/bulgrosboule/bulgrosboule.png" alt="Bulgrosboule" width="160" />
  <img src="public/characters/prof-merdant/prof-merdant.png" alt="Prof Merdant" width="160" />
</p>

## Aperçu

<p align="center">
  <img src="public/screenshots/wide-combat.jpg" alt="Combat et capture d'un Shlagémon sauvage" width="49%" />
  <img src="public/screenshots/wide-map.jpg" alt="Carte du monde et zones à explorer" width="49%" />
</p>
<p align="center">
  <img src="public/screenshots/wide-detail.jpg" alt="Fiche détaillée d'un Shlagémon (thème sombre)" width="49%" />
  <img src="public/screenshots/wide-village.jpg" alt="Un village et ses lieux (thème sombre)" width="49%" />
</p>
<p align="center">
  <img src="public/screenshots/narrow-combat.jpg" alt="Combat sur mobile" width="23%" />
  <img src="public/screenshots/narrow-map.jpg" alt="Carte sur mobile" width="23%" />
  <img src="public/screenshots/narrow-dex.jpg" alt="Shlagédex sur mobile (thème sombre)" width="23%" />
  <img src="public/screenshots/narrow-detail.jpg" alt="Fiche d'un Shlagémon sur mobile" width="23%" />
</p>

## Concept

Chaque Shlagémon a ses propres statistiques et appartient à une poignée de types complètement improbables. On en croise 170, de zone sauvage en village, et chacun est à capturer, entraîner, faire évoluer et ranger dans le _Shlagédex_. Le jeu se joue autant au doigt sur mobile qu'à la souris sur grand écran, en clair comme en sombre.

## Fonctionnalités clés

### Dans le jeu

- **Combat et capture** : on tape pour attaquer, on affaiblit l'ennemi puis on lance une ball dont les chances dépendent de sa vie restante et de son niveau.
- **Carte interactive** (Leaflet) : voyage entre les zones sauvages et les villages, fiche de zone avec progression, types à privilégier et Shlagémons à trouver.
- **Rois, arènes et boss** pour passer d'une zone à la suivante, **Multi-EXP**, fatigue et auberge, élevage, dojo, poulailler et laboratoire d'expéditions.
- **Villages** : boutique, auberge, Émmosüce, cybercafé avec ses mini-jeux de PC, casino, bourse, marché noir… et des personnages un peu trop bavards.
- **Succès**, **loot boxes** et récompenses quotidiennes, **journal de notifications**.
- **Quatre palettes de couleur** au choix, thèmes **clair** et **sombre**, jeu en **français** et en **anglais**.

### Stack technique

- **Vue&nbsp;3 + Vite + TypeScript** pour un développement moderne et rapide.
- **Pinia** et **pinia-plugin-persistedstate** pour une gestion d'état fiable avec persistance.
- **UnoCSS** en mode _attributify_ pour un design mobile first et réactif sans feuilles de style dédiées.
- **Auto-imports** des composants, stores et composables pour un code concis.
- Routing **basé sur les fichiers** et génération statique grâce à `vite-ssg`.
- **PWA** installable (service worker, manifest avec captures, mode hors-ligne) et l'**internationalisation** via **Vue I18n**.
- Tests unitaires (Vitest) et end‑to‑end (Cypress) intégrés.

## Installation

1. Clonez ce dépôt.
2. Installez les dépendances :
   ```bash
   pnpm install
   ```

## Utilisation

### Lancement en développement

```bash
pnpm dev
```

Ouvrez <http://localhost:3333> pour voir l'application.

### Construction pour la production

```bash
pnpm build
```

Les fichiers prêts à être servis se trouvent dans le dossier `dist`.

### Tests

- Avant de lancer les tests, exécutez `pnpm install` pour installer les dépendances.

- Tests unitaires : `pnpm test:unit`
- Tests end‑to‑end : `pnpm test:e2e`

Depuis le jeu, rendez-vous au village **Sux-Mais-Bouls** et cliquez sur « Mini-jeu » pour lancer une partie de Tic Tac Toe.

- Supprimer une sauvegarde vide le stockage local puis recharge automatiquement l'application.

### Générer le fichier d'évolutions

Ce script parcourt les données de chaque Shlagémon pour générer un tableau ordonné par niveau. Le fichier `evolutions.csv` indique la tranche de niveau à laquelle on rencontre chaque monstre et, s'il existe, son niveau d'évolution.

```bash
pnpm evolutions:csv
```

Le fichier est ensuite disponible à la racine du projet.

## Structure du projet

```
├─ public/            # ressources statiques (images, icônes...)
├─ src/
│  ├─ components/     # petits composants réutilisables
│  ├─ layouts/        # structures de pages
│  ├─ pages/          # routage automatique
│  ├─ stores/         # Pinia
│  └─ ...
└─ uno.config.ts      # configuration d'UnoCSS
```

Le style par défaut vise les écrans mobiles. Les variantes `sm:`, `md:`, `lg:` etc. ajustent l'affichage pour les résolutions supérieures. Pour des besoins spécifiques, on peut ajouter du CSS interne aux composants.

## Contribution

Les contributions sont les bienvenues ! N'hésitez pas à ouvrir une _issue_ ou une _pull request_ pour signaler un bug ou proposer une amélioration.

## Licence

Ce projet est distribué sous licence [MIT](LICENSE).
