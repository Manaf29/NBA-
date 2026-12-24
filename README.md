# Front Office 27 · Basketball Manager

Jeu de simulation NBA en texte, inspiré de Football Manager, jouable directement dans le navigateur
(ordinateur, Chromebook, tablette, téléphone), sans installation et sans serveur.

Le cahier des charges complet est dans [`docs/CAHIER_DES_CHARGES.md`](docs/CAHIER_DES_CHARGES.md),
l'avancement dans [`docs/AVANCEMENT.md`](docs/AVANCEMENT.md).

## Jouer

Une fois GitHub Pages activé (voir plus bas), le jeu est en ligne à l'adresse :

**https://manaf29.github.io/NBA-/**

La partie est sauvegardée automatiquement dans le navigateur (IndexedDB). Elle reste sur l'appareil :
si tu changes d'ordinateur ou de navigateur, tu repars d'une nouvelle partie.

## Ce que contient l'étape 1 (base jouable)

- Les 30 franchises NBA et leurs effectifs réels 2026-27 (530 joueurs, rookies de la draft 2026 et
  transferts de l'été compris, importés de Basketball-Reference), avec ~20 attributs notés sur 99, une note
  générale, un potentiel et un profil de jeu (playmaker, rebondeur, 3&D, protecteur de cercle…).
- Un **éditeur de notes** sur l'écran d'accueil, avant de lancer une partie : tu changes la note générale, le potentiel, le profil ou n'importe quel
  attribut d'un joueur. Tes retouches sont gardées pour toutes tes parties (export/import en fichier possible).
- Les récompenses en cours de saison : joueur de la semaine (chaque lundi), joueur du mois et rookie du mois
  par conférence, et un **MVP ladder** (top 10) publié chaque mois par un journaliste d'un grand média
  (ESPN, The Athletic, NBA.com, L'Équipe…), jusqu'au ladder final.
- Un moteur de match possession par possession : fatigue, forme, moral, avantage du terrain,
  duels individuels, rotations, fautes, prolongations.
- Une saison de 82 matchs au format NBA (division, conférence, inter-conférence), classements,
  play-in et playoffs au meilleur des 7 matchs.
- Les box scores de chaque match, les classements par conférence et division, les leaders et un
  tableau de stats triable, les fiches équipes et joueurs.
- Simulation au jour, à la semaine, au mois, jusqu'à ton prochain match ou jusqu'à la fin de la phase.

## Activer la publication sur GitHub Pages (à faire une seule fois)

1. Sur GitHub, ouvre le dépôt **Manaf29/NBA-** → **Settings** → **Pages**.
2. Dans **Build and deployment** → **Source**, choisis **GitHub Actions**.
3. Fusionne la branche de travail dans `main` (pull request puis « Merge »). Chaque mise à jour de
   `main` lance le workflow **Publier sur GitHub Pages** : il exécute les tests, construit le jeu et le
   met en ligne en 1 à 2 minutes.
4. Suis l'avancement dans l'onglet **Actions**. Quand c'est vert, le lien ci-dessus fonctionne.

Tu peux aussi relancer une publication à la main : **Actions** → **Publier sur GitHub Pages** →
**Run workflow**.

## Pour les développeurs

Prérequis : Node.js 20 ou plus.

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

- `npm run notes` affiche les notes calculées des meilleurs joueurs (`npm run notes -- BOS` pour une équipe).

### Organisation du code

| Dossier | Rôle |
| --- | --- |
| `src/data/` | Données JSON : `equipes.json`, `joueurs.json` (une ligne par joueur, facile à corriger) |
| `src/moteur/` | Moteur en TypeScript pur, sans interface : notes, match, calendrier, classements, saison, stats |
| `src/sauvegarde/` | Sauvegarde locale IndexedDB |
| `src/ui/` | Interface React |
| `.github/workflows/` | Tests automatiques et publication GitHub Pages |

### Mettre à jour les effectifs

Les effectifs viennent de Basketball-Reference (stats des saisons 2026-27, 2025-26 et 2024-25, rosters,
salaires, draft 2026). Pour les rafraîchir (il faut un accès internet à basketball-reference.com) :

```bash
node scripts/importer-bbref.mjs --telecharger
```

Le script réécrit `src/data/joueurs.json` en gardant les champs `profil` et `ajustements` déjà saisis.
Une partie déjà commencée garde ses effectifs : lance une nouvelle partie pour avoir les nouveaux.

### Modifier un joueur

Le plus simple : le bouton **Ouvrir l'éditeur de notes** sur l'écran d'accueil, avant de lancer une partie. Pour corriger les données elles-mêmes : dans `src/data/joueurs.json`, chaque joueur a ses stats de référence (moyennes par match des
dernières saisons). Les notes sont calculées à partir de ces stats au lancement d'une nouvelle partie.
Pour forcer une note, ajoute un champ `ajustements`, par exemple :

```json
{"id":"rudy-gobert", "...": "...", "ajustements": {"defInt": 95}}
```

Pour changer un joueur d'équipe, modifie son champ `equipe` (code à 3 lettres de `equipes.json`).
Les changements de données s'appliquent aux nouvelles parties.

Jeu à usage personnel. Les noms d'équipes et de joueurs appartiennent à leurs propriétaires respectifs.
