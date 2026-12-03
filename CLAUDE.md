# Jeu de simulation NBA — consignes pour Claude

- Le cahier des charges complet est dans `docs/CAHIER_DES_CHARGES.md`. Lis-le avant toute tâche et respecte-le.
- Le propriétaire du projet (Manaf) parle français : messages, commits et textes du jeu en français.
- Il joue et teste sur un Chromebook : le jeu doit tourner dans le navigateur, sans installation.
- On avance étape par étape selon la feuille de route (section 13). Chaque étape doit finir par une version jouable.

## Choix techniques

- TypeScript + React + Vite, web app 100 % côté navigateur.
- Sauvegarde locale (IndexedDB), pas de serveur.
- Le moteur de simulation (matchs, saison, IA) est du TypeScript pur, séparé de l'interface, avec des tests (Vitest).
- Les données (équipes, joueurs, notes) sont des fichiers JSON dans `src/data/`, faciles à mettre à jour.

## Règles de réalisme à ne jamais casser

- Les résultats ne dépendent jamais seulement de la note moyenne : forme, moral, fatigue, tactique et terrain comptent.
- Les stats doivent rester proches des vraies moyennes NBA.
- Les awards se basent sur les stats de la saison et le bilan de l'équipe, jamais sur la note générale.
- Une seule logique de valeur pour les trades, la même pour le joueur et pour l'IA.

## Suivi

- Tenir à jour `docs/AVANCEMENT.md` : ce qui est fait, ce qui reste, les décisions prises.
