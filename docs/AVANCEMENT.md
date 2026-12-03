# Avancement du projet

Dernière mise à jour : 3 décembre 2026.

## Feuille de route (section 13 du cahier des charges)

| Étape | Contenu | État |
| --- | --- | --- |
| 1 | Base jouable : 30 équipes, notes, moteur de match, saison, classements, play-in, playoffs | ✅ Faite (voir réserves sur les données) |
| 2 | Construction d'effectif : salary cap, contrats, draft, loterie, free agency, trades | À faire |
| 3 | Ton coach et ton club : création du coach, tactiques, délégation, staff, G-League, proprio | À faire |
| 4 | Expansion : Las Vegas, Seattle, expansion draft, conférences 16-16, formats de saison | À faire |
| 5 | Événements : cérémonie des awards, All-Star Weekend, Hall of Fame, historique | À faire |
| 6 | Côté FM : presse, actualités, causeries, entretiens, training camp, réunion annuelle, vie perso | À faire |
| 7 | International : Coupe du monde, JO, EuroBasket, sélections | À faire |

## Étape 1 — ce qui est fait

### Données (`src/data/`)
- 30 équipes réelles (ville, nom, conférence, division, couleurs).
- 417 joueurs (12 à 15 par équipe) avec poste, âge, taille et stats de référence par match
  (minutes, points, rebonds, passes, interceptions, contres, pertes, % aux tirs, 3 pts réussis et %, % LF).
- Profils optionnels : `star` (leadership, sang-froid) et `defenseur` (défenseur d'élite que les stats captent mal).
- Champ `ajustements` pour corriger à la main n'importe quelle note.

### Notes (`src/moteur/notes.ts`)
- 20 attributs sur 99 (attaque, défense, physique, mental), calculés par des formules lisibles à partir
  des stats ramenées sur 36 minutes. Les petits temps de jeu sont « rétrécis » vers un niveau de remplaçant
  pour éviter les notes gonflées sur petit échantillon.
- Note générale = 45 % attributs pondérés selon le poste (recentrés par poste) + 55 % score de production
  (type PER) + confiance du coach (minutes), étalonnée pour que les meilleurs soient vers 92-97.
- Potentiel selon l'âge et l'éthique de travail.
- Tendances de jeu tirées des vraies stats : usage, part de tirs à 3 pts, tirs au cercle, fautes provoquées,
  création (passes).

### Moteur de match (`src/moteur/match.ts`)
- Possession par possession : perte de balle / interception, faute hors tir (pénalité après 4 fautes d'équipe
  par quart-temps), tir (cercle, mi-distance, 3 pts), faute sur tir et and-one, contre, rebond offensif ou
  défensif, passe décisive, secondes chances, prolongations.
- Ce qui pèse sur chaque tir : attributs du tireur contre son défenseur direct et l'aide intérieure,
  fatigue (énergie qui baisse sur le terrain et remonte sur le banc), forme, moral, « soirée » du jour
  (régularité), avantage du terrain, sang-froid en fin de match serrée, qualité des passeurs, présence de
  créateurs sur le terrain, talent global.
- Rotations automatiques : cinq équilibré, minutes cibles selon le rang et l'endurance, changements selon la
  fatigue, joueurs clés en fin de match serré, remplaçants en fin de match plié, exclusion à 6 fautes.
- Back-to-back : énergie de départ réduite. Playoffs : rotation resserrée.
- Moyennes obtenues sur 600 matchs : ~116 pts, 47 % aux tirs, ~36 tirs à 3 pts à 35-36 %, ~21 LF,
  ~47 rebonds, ~26 passes, ~7 interceptions, ~5 contres, ~14 pertes par équipe (proche de la NBA 2025-26).
- Hasard contrôlé : une équipe privée de sa star perd plus souvent mais gagne encore 20 à 40 % des matchs
  selon l'importance de la star.

### Saison (`src/moteur/calendrier.ts`, `classement.ts`, `saison.ts`)
- Calendrier de 82 matchs au format NBA réel : 4 matchs contre chaque équipe de la division, 4 contre 6
  équipes de la conférence et 3 contre les 4 autres (grille tournante), 2 contre chaque équipe de l'autre
  conférence. 41 matchs à domicile. Jamais deux matchs le même jour, jamais trois jours d'affilée,
  back-to-backs possibles. Saison du 20 octobre à mi-avril.
- Classements par conférence et division avec domicile/extérieur, conférence, division, 10 derniers, série,
  points pour/contre. Départage : confrontations directes, bilan en conférence, différence de points
  (simplification des règles NBA).
- Play-in : 7e-8e, 9e-10e, puis match décisif pour la 8e place.
- Playoffs : tableau 1-8, 4-5, 3-6, 2-7, séries au meilleur des 7 en 2-2-1-1-1, avantage du terrain au
  meilleur classement (au meilleur bilan pour les Finales).
- États du moment : forme (selon les performances), moral (selon les résultats), blessures (fréquence selon
  les minutes et l'âge, durée de 1 jour à une saison entière pour une rupture).
- Enchaînement sur la saison suivante (mêmes effectifs, un an de plus) avec palmarès conservé.

### Stats (`src/moteur/stats.ts`)
- Moyennes, %, TS%. Leaders avec minimum de matchs (~80 %, soit 65 sur 82 comme en NBA) et minimum de
  tentatives pour les pourcentages. Stats de playoffs séparées.

### Interface (`src/ui/`)
- Accueil : reprendre une partie (plusieurs sauvegardes possibles) ou en créer une en choisissant sa franchise.
- Tableau de bord, calendrier (par jour / par équipe), classements (conférences / divisions), leaders et
  tableau de stats triable, effectifs, fiche joueur (20 attributs avec jauges), box score, play-in & playoffs.
- Simulation : jour suivant, semaine, mois, jusqu'à mon prochain match, jusqu'à la fin de la phase.
- Adapté aux petits écrans (Chromebook, téléphone).

### Sauvegarde et tests
- Sauvegarde automatique dans IndexedDB après chaque simulation ; la dernière partie se rouvre seule.
- 25 tests Vitest : données, notes, calendrier, réalisme des stats de match, hasard, fatigue/forme,
  saison complète (82 matchs, play-in, 15 séries, leaders crédibles, blessures), sauvegarde/rechargement.
- Publication automatique sur GitHub Pages à chaque mise à jour de `main` (tests + construction avant mise en ligne).

## Réserves sur les données (à vérifier)

Le conteneur de développement n'avait pas accès aux sites de stats ni à Wikipédia : les effectifs et les
stats de référence ont été saisis de mémoire, à partir de l'état de la NBA connu vers le milieu de l'année
2026. Concrètement :

- **Effectifs** : basés sur les rosters 2025-26 après la trade deadline de février 2026. La draft 2026,
  la free agency de l'été 2026 et les transferts de l'intersaison 2026 **ne sont pas intégrés**
  (ex. : les rookies 2026 manquent, les joueurs en fin de contrat sont restés dans leur équipe).
- **Transferts de la deadline 2026 retenus** (à confirmer) : Trae Young aux Wizards (CJ McCollum et
  Corey Kispert aux Hawks), Anthony Davis aux Wizards (Khris Middleton, Marvin Bagley III et AJ Johnson
  aux Mavericks), James Harden aux Cavaliers contre Darius Garland, Ivica Zubac aux Pacers (Bennedict
  Mathurin et Isaiah Jackson aux Clippers), Jonathan Kuminga et Buddy Hield aux Hawks contre Kristaps
  Porzingis, Jaren Jackson Jr. au Jazz (Walter Clayton Jr., Kyle Anderson, Taylor Hendricks aux Grizzlies),
  Jaden Ivey aux Bulls (Kevin Huerter et Dario Saric aux Pistons), Nikola Vucevic aux Celtics contre
  Anfernee Simons, Cam Thomas aux Bucks.
- **Stats de référence** : moyennes approximatives des dernières saisons (souvent 2025-26, ou 2024-25 pour
  les joueurs blessés une bonne partie de 2025-26 : Tatum, Haliburton, Lillard, Irving). Les âges sont
  approximatifs pour la saison 2026-27.
- Tout se corrige facilement dans `src/data/joueurs.json` (une ligne par joueur). Prochaine action conseillée :
  mettre à jour les effectifs 2026-27 réels dès que l'accès à une source (Wikipédia, Basketball-Reference)
  est possible.

## Décisions prises

- **Notes calculées à partir des stats**, pas saisies à la main : cohérent avec le cahier des charges et
  facile à mettre à jour ; correction manuelle possible via `ajustements`.
- **Les résultats ne dépendent pas de la note générale seule** : le moteur utilise les attributs, les
  tendances (rôle), la fatigue, la forme, le moral, la régularité et le terrain. La note générale n'intervient
  que comme petit terme de « talent global » sur la qualité des tirs.
- **Pas de tactiques ni de rotation manuelle à l'étape 1** : le cinq et les minutes sont automatiques. Les
  tactiques arrivent à l'étape 3 (prévues dans le moteur via les tendances et les constantes).
- **Pas de progression des joueurs entre deux saisons** pour l'instant (seul l'âge augmente) : l'évolution
  arrive avec l'étape 2/3.
- **Logos** : pastilles aux couleurs des équipes en attendant les vrais logos (le cahier des charges les
  prévoit, à ajouter plus tard).
- **Hasard déterministe** (graine sauvegardée) : une partie rechargée continue exactement de la même façon,
  ce qui facilite les tests.
- **Une seule page, sans routeur** : navigation interne avec bouton retour ; le jeu se sert depuis n'importe
  quel sous-dossier (`base: './'`), ce qui convient à GitHub Pages.

## Ce qui reste (prochaines étapes)

- Étape 2 : salary cap 2026-27 (164,961 M$…), contrats, draft et loterie, free agency, trades avec une valeur unique.
- Mettre à jour les effectifs réels 2026-27 (draft 2026, free agency, transferts de l'été).
- Écran de match en direct (commentaire action par action, vitesses x1/x4/x16) : prévu en section 7, à
  ajouter avec les tactiques (étape 3).
