# Avancement du projet

Dernière mise à jour : 25 décembre 2026.

## Feuille de route (section 13 du cahier des charges)

| Étape | Contenu | État |
| --- | --- | --- |
| 1 | Base jouable : 30 équipes, notes, moteur de match, saison, classements, play-in, playoffs | ✅ Faite (+ éditeur de notes, profils, récompenses et MVP ladder) |
| 2 | Construction d'effectif : salary cap, contrats, draft, loterie, free agency, trades | ✅ Faite (contrats, cap, draft, free agency, trades) — reste : demandes de transfert, visions 2/5/10 ans (avec le proprio, étape 3) |
| 3 | Ton coach et ton club : création du coach, tactiques, délégation, staff, G-League, proprio | ✅ Faite (coach, tactiques, staff, proprio, entraînement, G-League, délégation) |
| 4 | Expansion : Las Vegas, Seattle, expansion draft, conférences 16-16, formats de saison | ✅ Faite |
| 5 | Événements : cérémonie des awards, All-Star Weekend, Hall of Fame, historique | ✅ Faite |
| 6 | Côté FM : presse, actualités, causeries, entretiens, training camp, réunion annuelle, vie perso | Fait |
| 7 | International : Coupe du monde, JO, EuroBasket, sélections | En cours (7a compétitions de l’été faite) |

## Étape 1 — ce qui est fait

### Données (`src/data/`)
- 30 équipes réelles (ville, nom, conférence, division, couleurs).
- 530 joueurs (effectifs réels 2026-27 de 15 à 18 joueurs, contrats two-way compris), importés de
  Basketball-Reference début décembre 2026 par `scripts/importer-bbref.mjs` : poste, âge, taille,
  expérience, draft, pays, université/club formateur, salaire 2026-27 et stats de référence par match.
- Draft 2026 (75 rookies, dont AJ Dybantsa n°1 aux Wizards), free agency et transferts de l'été 2026 intégrés
  (ex. : Trae Young et Anthony Davis aux Wizards, Giannis Antetokounmpo au Heat, LeBron James et Jaylen Brown
  aux 76ers, Kawhi Leonard aux Raptors).
- Stats de référence = mélange pondéré par les matchs joués : 2026-27 (×1,6), 2025-26 (×1), et 2024-25
  (×0,6) seulement pour les joueurs ayant peu joué récemment. Un joueur transféré en cours de saison est
  rattaché à sa dernière équipe. Rookies sans match : projection selon le rang de draft ; rookies avec peu
  de matchs : mélange de leurs stats et de cette projection.
- `medias.json` : 7 grands médias (ESPN, The Athletic, Bleacher Report, NBA.com, Sports Illustrated,
  L'Équipe, BasketUSA) avec un journaliste et ses préférences (stats, victoires, défense, efficacité).
- Profils optionnels : `star` (leadership, sang-froid) et `defenseur` (défenseur d'élite que les stats captent mal).
- Champ `ajustements` pour corriger à la main n'importe quelle note.

### Notes (`src/moteur/notes.ts`)
- 20 attributs sur 99 (attaque, défense, physique, mental), calculés par des formules lisibles à partir
  des stats ramenées sur 36 minutes. Les petits temps de jeu sont « rétrécis » vers un niveau de remplaçant
  pour éviter les notes gonflées sur petit échantillon.
- Note générale = 45 % attributs pondérés selon le poste (recentrés par poste) + 55 % score de production
  (type PER) + confiance du coach (minutes), étalonnée pour que les meilleurs soient vers 92-97.
- Potentiel selon l'âge et l'éthique de travail.
- **Échelle des notes (validée par Manaf, décembre 2026)** : superstars 90-99, All-Stars 85-90, titulaires
  78-85, rotation 72-78, fin de banc 65-72. La note brute (attributs + production) passe par une échelle
  d'affichage (`echelle()` dans `notes.ts`). Résultat : Wemby 99, Jokić 94, médiane de la ligue 71.
- **Rookies** : leur 1re saison est mélangée avec la note attendue selon le rang de draft (`noteDraft`) :
  n°1 vers 82, n°3 vers 80, loterie dans les 70, fin de 1er tour vers 65-68, 2e tour dans les 60
  (3/4 draft + 1/4 stats, sauf s'il fait mieux sur le terrain). Leurs attributs suivent en partie.
  Ex. : Dybantsa 80, Peterson 80, Boozer 81. Les potentiels gardent la hiérarchie validée par Manaf.
  Repère pour les futures draftées : un talent générationnel arrive vers 83-85 (Wemby 83-84, Flagg 82-83).
- **Note d'équipe** : tout l'effectif compte (1er ×1,6, 2e ×1,3, 3e-5e ×1, 6e-8e ×0,6, 9e-10e ×0,35,
  les autres ×0,15), étirée autour de 78 : de ~72 (SAC, BKN) à ~81 (CLE, MIN).
- Le moteur de match a été recalé sur la nouvelle échelle (terme de talent, pénalité sans créateur).

### Éditeur de notes (`src/moteur/editeur.ts`, bouton « Ouvrir l'éditeur de notes » sur l'écran d'accueil)
- Tu peux changer la note générale, le potentiel, le profil (archétype) et chacun des 20 attributs.
- Option « les attributs suivent la note générale » (activée par défaut) : monter un joueur de 90 à 95 monte
  ses attributs de jeu jusqu'à ce que la note calculée fasse exactement 95 (il joue vraiment mieux en match).
  Sinon seule la note affichée change.
- Les **attributs clés** du poste sont affichés avec leur poids (%) dans la note, et la note calculée bouge en
  direct quand on les change.
- Les retouches faites avant la nouvelle échelle sont converties automatiquement.
- Boutons « Recalculer la note depuis les attributs » et « Réinitialiser ».
- L'éditeur s'ouvre depuis l'écran d'accueil, **avant** de lancer une partie (pas pendant une partie, à la
  demande de Manaf). Les retouches sont gardées dans le navigateur (magasin `reglages`) et appliquées à chaque
  nouvelle partie ; une partie déjà commencée garde ses notes. Export/import en fichier JSON.

### Profils de joueurs (`src/moteur/profils.ts`)
- 15 archétypes : meneur organisateur, meneur scoreur, scoreur, shooteur d'élite, 3&D, slasheur, défenseur
  extérieur, ailier polyvalent, intérieur shooteur, intérieur offensif, protecteur de cercle, rebondeur,
  pivot créateur, licorne, joueur de rôle. Calculés depuis les attributs et le rôle, modifiables dans l'éditeur.
- Style (offensif / défensif / équilibré, comparé aux joueurs du même gabarit), étiquettes (Playmaker,
  Option n°1, Shooteur, Rebondeur, Contreur, Défenseur, Finisseur, Clutch, Leader), description avec points
  forts et points à améliorer.

### Récompenses et médias (`src/moteur/recompenses.ts`, onglet « Récompenses & médias »)
- Joueur de la semaine (chaque lundi), joueur du mois et rookie du mois (le 1er du mois), un par conférence.
  Choix sur les stats de la période (game score) et les victoires de l'équipe, jamais sur la note.
  Octobre est fusionné avec novembre (comme en NBA) ; le dernier mois est publié à la fin de la saison régulière.
- MVP ladder mensuel (top 10, à partir du 1er décembre) signé par un journaliste d'un média qui change chaque
  mois, avec titre, introduction, évolution des places et commentaire pour chaque joueur, puis un ladder final
  à la fin de la saison régulière. Chaque média a ses préférences (certains valorisent plus les victoires,
  d'autres les stats ou la défense). Minimum de matchs joués pour être classé.
- Tout est conservé d'une saison à l'autre et visible sur la fiche du joueur et le tableau de bord.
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
- 35 tests Vitest : données, notes, calendrier, réalisme des stats de match, hasard, fatigue/forme,
  saison complète (82 matchs, play-in, 15 séries, leaders crédibles, blessures), récompenses et MVP ladder,
  éditeur et profils, sauvegarde/rechargement et ajustements.
- Les sauvegardes de la version précédente sont mises à niveau automatiquement (version 2), mais elles gardent
  les anciens effectifs : il faut une nouvelle partie pour avoir les effectifs 2026-27 réels.
- Publication automatique sur GitHub Pages à chaque mise à jour de `main` (tests + construction avant mise en ligne).

## Réserves sur les données

- Les effectifs sont ceux de Basketball-Reference début décembre 2026 : les mouvements après cette date ne
  sont pas intégrés (relancer le script d'import pour mettre à jour).
- Les stats de référence mélangent le début de saison 2026-27 et 2025-26 : un joueur en forme exceptionnelle
  (ou en difficulté) sur ces premières semaines pèse plus que dans une note « à froid ». L'éditeur sert à
  corriger les notes qui ne te conviennent pas.
- Les journalistes des MVP ladders sont fictifs (les médias sont réels).

## Décisions prises

- **Notes calculées à partir des stats**, pas saisies à la main : cohérent avec le cahier des charges et
  facile à mettre à jour ; correction manuelle dans le jeu (éditeur) ou via `ajustements` dans le JSON.
- **Éditeur de notes** : les retouches sont stockées à part (ajustements par joueur), pas dans les données,
  pour qu'une mise à jour des effectifs ne les efface pas.
- **Récompenses et ladders sur les stats et le bilan**, jamais sur la note générale (règle du cahier des charges).
- **Journalistes fictifs** dans des médias réels, pour ne pas prêter de propos à de vraies personnes.
- **Médias : seuls le MVP ladder et les récompenses sont faits.** Les conférences de presse, le fil d'actualités,
  les articles, reportages et portraits (section 11 du cahier des charges) sont prévus à l'étape 6 (côté FM).
- **GitHub Pages** : le dépôt est privé ; avec un compte GitHub gratuit, Pages n'est disponible que pour les
  dépôts publics (ou avec GitHub Pro).
- **Les résultats ne dépendent pas de la note générale seule** : le moteur utilise les attributs, les
  tendances (rôle), la fatigue, la forme, le moral, la régularité et le terrain. La note générale n'intervient
  que comme petit terme de « talent global » sur la qualité des tirs.
- **Pas de tactiques ni de rotation manuelle à l'étape 1** : le cinq et les minutes sont automatiques. Les
  tactiques arrivent à l'étape 3 (prévues dans le moteur via les tendances et les constantes).
- **Pas de progression des joueurs entre deux saisons** pour l'instant (seul l'âge augmente) : l'évolution
  arrive avec l'étape 2/3.
- **Logos** : logos officiels via le CDN d'ESPN, pastille de couleur en secours.
- **Hasard déterministe** (graine sauvegardée) : une partie rechargée continue exactement de la même façon,
  ce qui facilite les tests.
- **Une seule page, sans routeur** : navigation interne avec bouton retour ; le jeu se sert depuis n'importe
  quel sous-dossier (`base: './'`), ce qui convient à GitHub Pages.

## Plan de travail validé par Manaf (3 décembre 2026)

Consigne : avancer dans l'ordre, **pousser sur `main` après chaque morceau terminé** (le jeu se publie tout seul),
puis continuer sans attendre. Manaf corrige au fur et à mesure.

1. ✅ Nouvelle échelle des notes, rookies selon la draft, note d'équipe sur tout l'effectif, attributs clés dans l'éditeur.
2. ✅ **Progression et déclin des joueurs** (`src/moteur/progression.ts`, page « Progressions ») (inspiré de FM / 2K / BBGM) : dépend de l'âge, du temps de jeu, de
   l'entraînement, de l'éthique de travail, du potentiel (plafond, pas garantie), de la forme de la saison et plus
   tard du staff. Un joueur qui ne joue pas peut progresser un peu en s'entraînant, mais jouer compte. Déclin à
   partir de ~31 ans mais variable : un trentenaire qui domine décline peu (-1, parfois rien). Le physique baisse
   d'abord, le QI tient plus longtemps. À la fin de la saison : une page/notification « progressions et déclins ».
   Fait : à l'intersaison (bouton « Lancer la saison suivante »), tendance selon l'âge (+4 à 20 ans, ~0 à 27-28,
   -2 à 32, -4 à 35), multipliée par le temps de jeu (55 % sans jouer), + éthique, + saison réalisée (comparée à
   la ligue), ralentie près du potentiel, hasard (3 % d'« explosions » chez les ≤ 24 ans). Les jeunes gagnent en
   technique, les anciens perdent d'abord vitesse/détente/endurance. Le rôle (usage) suit la progression. Bilan
   affiché automatiquement + carte sur le tableau de bord + ligne sur la fiche joueur (3 derniers étés gardés).
   Pas encore : progression en cours de saison, effet du staff (étape 3), retraites (étape 2).
3. ✅ **Médias, début de saison** (`src/moteur/previsions.ts`) : avant chaque saison, un rédacteur en chef (média
   qui change chaque année) publie champion, finale, classements prévus avec bilans, top 5 MVP, rookie et défenseur
   de l'année, révélation et déception. Visible sur le tableau de bord les 3 premières semaines et dans
   « Récompenses & médias », avec la place actuelle de chaque équipe pour comparer.
4. Finir l'étape 1 :
   - ✅ Match en direct : bouton « ▶ Mon match en direct » les jours où ton équipe joue. Commentaire action par
     action (paniers, passes, contres, interceptions, fautes, lancers, rebonds offensifs, changements), score et
     horloge, barre de momentum (3 dernières minutes), box score en direct avec fautes et énergie, vitesses x1
     (temps réel), x4, x16, résumé rapide (x64), pause, résultat final. Le moteur note les actions sans aucun tirage
     en plus : le match est identique qu'on le regarde ou non. Le déroulé n'est pas sauvegardé (trop lourd).
     Temps morts, changements manuels et tactiques en cours de match : avec les tactiques (étape 3).
   - ✅ Simuler jusqu'à une date précise (champ date dans la barre).
   - ✅ Potentiel partiellement caché : affiché en fourchette (ex. 84-92), large pour les jeunes des autres
     équipes, serrée (2 points) pour tes joueurs, exact à partir de 27 ans. Les recruteurs et analystes de l'étape 3
     l'affineront. La valeur exacte reste visible et modifiable dans l'éditeur de notes.
   - ✅ Vrais logos : chargés depuis le CDN d'ESPN (usage personnel). Si l'image ne charge pas, la pastille aux
     couleurs de l'équipe s'affiche à la place.
   - Réglages de longueur de saison : avec les formats de l'étape 4.
5. Étape 2 : contrats et salary cap, loterie, **draft** (classes de prospects inventés : n°1 vers 77-82, générationnel
   jusqu'à 84-85 mais rare, loterie dans les 70, fin de 1er tour vers 65, 2e tour dans les 60, quelques pépites
   oubliées vers 68-69 au 2e tour) ; **l'IA drafte selon ses recruteurs, sa vision et ses besoins** (pas de bon
   meneur → elle vise un meneur) ; free agency ; trades à valeur unique.
   - ✅ **2a. Contrats et salary cap** (`src/moteur/contrats.ts`) : chaque joueur a un contrat (salaire réel
     2026-27, années restantes estimées, type rookie / standard / max / minimum / two-way, option sur la dernière
     année). Seuils 2026-27 : cap 165,0 M$, plancher 148,5 M$, taxe 200,4 M$, 1er apron 209,0 M$, 2e apron
     221,7 M$ ; +7 % par saison. Valeur de marché selon la note, l'âge et le potentiel (sert aux prolongations,
     aux signatures et servira aux trades). Fiche équipe : masse salariale, jauge cap/taxe/aprons, taxe estimée,
     colonnes salaire et contrat. Fiche joueur : contrat.
   - ✅ **Intersaison, 1re partie** (`src/moteur/intersaison.ts`, onglet « Transactions ») : retraites (l'âge et
     le niveau décident : un vétéran encore fort continue), décompte des contrats (+5 %/an), fins de contrat
     (l'équipe prolonge selon le rang du joueur, son âge, son prix et sa masse salariale ; les bons rookies sont
     presque toujours prolongés), marché des agents libres (chaque équipe vise d'abord son poste le plus faible,
     avec son espace sous le cap, la mid-level ou le minimum). Sauvegarde v5 (les anciennes parties reçoivent
     leurs contrats automatiquement). Pour l'instant ton équipe signe aussi automatiquement : la négociation
     arrive avec la free agency.
   - ✅ **2b. Loterie et draft** (`src/moteur/draft.ts`, onglet « Draft ») : à la fin des playoffs, une classe de
     75 à 90 prospects inventés (college, international, lycée/prépa ; noms, pays et clubs variés). Notes visées :
     n°1 vers 80, générationnel rare (10 % des classes) à 83-85, loterie dans les 70, fin de 1er tour vers 65,
     2e tour dans les 60 avec 1 à 3 pépites oubliées à 67-69 et quelques paris lointains dans les 50. Chaque
     prospect part du profil d'un vrai joueur du même poste et de niveau proche, ajusté à la note voulue.
     Potentiel caché ; les recruteurs (consensus) n'en voient qu'une estimation, avec des erreurs : des flops
     et des pépites. Loterie au choix : 2019 (défaut), ancien système, « 3-2-1 » à 16 équipes (version du jeu,
     les règles exactes de la NBA n'étant pas encore publiées : 2 boules pour les 3 pires, 3 pour les suivantes,
     puis 2 et 1). Deux tours, 60 choix. Tu draftes toi-même (ou tu laisses simuler) ; l'IA choisit selon ses
     recruteurs (erreur propre à chaque équipe), sa vision (une équipe faible mise sur le potentiel, une forte
     sur le talent immédiat) et ses besoins (poste le plus faible, priorité au meneur si elle n'en a pas de bon).
     Contrats : échelle rookie au 1er tour (4 ans, option équipe), minimum ou two-way au 2e tour. Les 15
     meilleurs non draftés deviennent agents libres. Si tu lances la saison sans faire la draft, elle se joue
     toute seule. Intersaison complétée : effectifs ramenés à 15 contrats (coupes), 3 places two-way par
     équipe, agents libres trop faibles partant à l'étranger. Sauvegarde v6.
   - ✅ **2c. Free agency avec négociation** (`src/moteur/freeagency.ts`, onglet « Free agency ») : après la
     draft, « Passer à la free agency » lance l'été (progressions, retraites, fins de contrat). Tes joueurs en
     fin de contrat deviennent agents libres et tu peux les re-signer avec leurs Bird rights (au-dessus du cap).
     L'été dure 10 jours : tu fais des offres (salaire, durée 1-5 ans, option joueur/équipe, rôle promis :
     titulaire, rotation, fin de banc) et le joueur réagit tout de suite (très intéressé → pas intéressé). Chaque
     jour, l'IA fait ses offres puis chaque joueur compare toutes les siennes avec **la même règle** : argent
     (selon sa personnalité), durée, option, rôle (crédible ou non selon l'effectif), ambition (vétérans et stars
     veulent gagner), grand marché, fidélité à son ancienne équipe. Ses exigences baissent de 5 % par jour.
     Budget réel : espace sous le cap, mid-level exception (une fois, réduite au-dessus du 1er apron, aucune
     au-dessus du 2e), minimum, Bird rights. « Lancer la saison » termine l'été (jours restants simulés,
     effectifs ramenés à 13-15, places two-way). Les two-way devenus bons (70+) obtiennent un vrai contrat.
   - ✅ **2d. Trades** (`src/moteur/trades.ts`, onglet « Échanges ») : **une seule fonction de valeur** pour tout
     le monde. Valeur d'un joueur = niveau (échelle exponentielle : une star vaut bien plus que deux joueurs
     moyens) mélangé à son niveau futur selon le projet de l'équipe qui juge, + bonus/malus de contrat (payé
     moins ou plus que sa valeur de marché), malus des blessés longs. Valeur d'un choix = le prospect attendu à
     sa position probable (selon la force actuelle de l'équipe d'origine, plus incertain s'il est lointain).
     Choix des 4 prochaines drafts échangeables (2 tours), suivis jusque dans la draft (« via »). Règles :
     salaires (au-dessus du cap, 125 % de ce qu'on envoie, 100 % au-dessus du 1er apron), effectifs 12-15.
     L'IA accepte si elle gagne l'échange de son point de vue ; un joueur franchise vaut 60 % de plus quand on
     veut le lui prendre. Bouton « Que demandent-ils ? » : l'IA complète l'offre (salaires et valeur).
     Trade deadline vers le 5 février ; échanges rouverts à l'intersaison. L'IA fait aussi des échanges entre
     elle (un prétendant récupère un vétéran chez une équipe qui reconstruit, contre jeunes et choix).
   - ✅ **2e. Statuts d'équipe** : prétendant, playoffs, milieu de tableau, reconstruction (force de l'effectif
     et âge des meilleurs joueurs) + joueur franchise, affichés sur la fiche équipe et utilisés par l'IA
     (draft, valeur des échanges). Les visions à 2/5/10 ans viendront avec le propriétaire (étape 3).
   - À venir plus tard : demandes de transfert des stars, échanges à 3 équipes.
   - ✅ **Stabilité sur plusieurs saisons** (vérifiée sur 5 saisons simulées d'affilée) : garde-fou contre
     l'inflation des notes (le niveau moyen des 150 meilleurs joueurs reste celui du début de partie ; seule
     l'échelle est recalée, la hiérarchie et les progressions restent), discipline financière de l'IA
     (au-delà de la taxe et du 2e apron elle ne prolonge que l'essentiel), plancher salarial (une équipe en
     dessous paie la différence à ses joueurs), potentiel des prospects un peu adouci. Sauvegarde v8.
6. Étape 3 — Ton coach et ton club :
   - ✅ **3a. Tactiques** (`src/moteur/tactiques.ts`, onglet « Tactique ») : rythme (lent, normal, rapide),
     attaque (équilibrée, isolation, pick & roll, motion offense, jeu intérieur), volume de tirs à 3 pts,
     défense (individuelle, zone 2-3, zone 3-2, press, switch), prise à deux sur la star adverse ; rotation :
     cinq de départ, minutes cibles, joueurs de fin de match. Chaque réglage agit sur chaque possession avec
     des contres (zone redoutable contre les mauvais shooteurs et punie par les bons, switch qui casse le
     pick & roll mais ouvre l'isolation, press qui fatigue, raquette encombrée en jeu intérieur sans vrai
     intérieur…). L'IA choisit sa tactique selon son effectif et adapte sa défense à l'adversaire. Mode
     automatique (conseil du staff) tant que tu ne prends pas la main. Moyennes NBA inchangées (117 pts,
     37 tirs à 3 pts, 26,5 passes décisives par équipe).
   - ✅ **3b. Ton coach** (`src/moteur/coach.ts`, écran de création en nouvelle partie, onglet « Mon coach ») :
     nom, nationalité, âge, apparence, passé (ancien joueur NBA, international, assistant ou aucun : fixe
     seulement la réputation de départ), 100 points à répartir sur 5 attributs (base 40, max 90). Chaque
     attribut agit vraiment : **tactique** (petit bonus de réussite en match), **motivation** (moral qui tient
     dans les mauvaises séries), **développement** (progression de tes joueurs à l'intersaison),
     **négociation** (agents libres et GM de l'IA plus conciliants), **détection** (estimations des prospects
     plus justes et fourchettes de potentiel plus serrées). Réputation et popularité évoluent à chaque fin de
     saison selon tes résultats face aux prévisions des médias, les playoffs et le titre ; historique complet
     (saisons, bilans, résultats). Anciennes parties : coach « Coach » par défaut. Sauvegarde v9.
   - ✅ **3c. Staff du club** (`src/moteur/staff.ts`, onglet « Staff ») : 12 postes en 4 pôles (staff sportif,
     scouting et analyse, G-League, administration), chacun avec sa note, son âge, son salaire et son contrat.
     Effets réels : assistants attaque/défense (réussite en match), préparateur (fatigue et blessures),
     médical (durée des blessures), psychologue (moral), coach développement (progression des 25 ans et
     moins), coach et assistant G-League (progression des jeunes qui jouent peu), recruteur (estimations de
     la draft) et analyste (fourchettes de potentiel) — la détection effective est la moyenne de ton attribut
     et de la note du staff. Marketing et financier serviront avec le proprio (revenus, budget). Chaque
     saison, 5 candidats par poste (de 42 à 92) ; les meilleurs coûtent cher et le budget staff (9 M$ pour
     l'instant) limite les embauches. Poste vacant = effet négatif. Les équipes de l'IA ont un staff neutre
     (60). Sauvegarde v10.
   - ✅ **3d. Le proprio** (`src/moteur/proprio.ts`, onglet « Proprio », carte sur le tableau de bord) : nom et
     caractère (gagnant, patient, économe, flambeur), confiance de 0 à 100. **Objectif de la saison** fixé au
     lancement de la saison d'après le statut de l'équipe (de « développer les jeunes : 35 % des minutes aux
     24 ans et moins » jusqu'à « gagner le titre »), corrigé par la vision. **Vision** à 2, 5 ou 10 ans : tu en
     proposes une par saison (intersaison ou avant le 1er match) ; le proprio refuse si elle n'est pas assez
     ambitieuse pour son club (une bonne négociation fait passer un projet un cran plus patient). **Évaluation**
     à la fin des playoffs : objectif (dépassé, atteint, manqué), vision réalisée ou échue, finances (taxe de
     luxe pour un proprio économe, grosses pertes). **Renvoi** sous 25 de confiance : la réputation baisse et
     1 à 3 clubs te proposent leur banc selon ta réputation (clubs faibles pour une réputation basse, clubs
     forts pour une réputation haute) ; tu dois en choisir un avant l'intersaison. Après une saison réussie
     avec une bonne réputation, d'autres clubs peuvent t'appeler (accepter ou rester). Changer de club =
     nouveau proprio, nouveau staff. **Finances** : revenus (marché, victoires, playoffs, popularité, directeur
     marketing), salaires, taxe, staff ; **budget staff** de l'an prochain selon le caractère du proprio, sa
     confiance et le directeur financier. Sauvegarde v11.
   - ✅ **3e. Entraînement, G-League et délégation** (`src/moteur/entrainement.ts`, onglet « Entraînement ») :
     - **Délégation** avant chaque match (choix par défaut + choix du prochain match, aussi sur le tableau de
       bord) : « je dirige » = ta tactique telle quelle avec ton sens tactique ; « je délègue » = tes
       assistants appliquent ta tactique et l'ajustent à l'adversaire (zone contre une équipe qui shoote mal,
       prise à deux sur une superstar, switch contre un gros pick & roll). Leur note décide de la qualité :
       un mauvais assistant passe à côté ou se trompe (zone contre de bons shooteurs, press épuisant). Le
       dernier ajustement est affiché.
     - **Entraînement** les jours sans match : intensité (légère, normale, intense) et thème (équilibré, tir,
       défense, physique, jeu collectif), ou séances confiées au staff (légères entre deux matchs rapprochés,
       thème sur le point faible si le coach développement est bon). Effets : forme et moral au quotidien,
       blessures et fatigue en match selon l'intensité, cohésion offensive (jeu collectif) et défense en match
       selon les thèmes, progression des 28 ans et moins à l'intersaison selon la charge de travail, progrès
       ciblés sur les attributs travaillés.
     - **G-League** : tes joueurs avec 3 saisons ou moins (ou en two-way) peuvent y être envoyés : ils ne jouent
       plus en NBA mais progressent davantage (vrai temps de jeu + staff G-League). Tout le monde rentre à
       l'intersaison.
   - L'étape 3 est terminée. Reste pour plus tard : demandes de transfert des stars, conférences de presse.
7. ✅ **Étape 4 — Expansion** (`src/moteur/expansion.ts`, `src/moteur/calendrier.ts`, onglet « Expansion ») :
   - **Nouvelle partie** : format de saison, expansion (non, dès 2026-27, ou en 2027-28 après une saison à 30),
     équipe qui passe à l'Est (Memphis ou Minnesota), création de la franchise de **Las Vegas** (nom,
     2 couleurs, logo parmi des symboles). **Seattle SuperSonics** en vert et or. Las Vegas est le départ
     conseillé ; on peut aussi prendre Seattle. Les franchises d'expansion n'ont pas de logo officiel : pastille.
     Par défaut, Las Vegas s'appelle les **Scorpions** (noir et or) avec un vrai logo dessiné en SVG
     (`src/ui/LogoScorpions.tsx` : écusson rond, scorpion, ballon, « LAS VEGAS / SCORPIONS »). Les anciennes
     parties avec les « Jackpots » sont renommées automatiquement.
   - **Conférences 16-16**, 4 divisions de 4 par conférence (Atlantique, Centre-Est, Central, Sud-Est ;
     Pacifique, Désert, Nord-Ouest, Sud-Ouest).
   - **Draft d'expansion** : chaque équipe protège 8 joueurs (l'IA protège ceux qui ont le plus de valeur selon
     la logique des trades ; toi, tu coches les tiens) ; rookies de la dernière draft et two-way exemptés ;
     Las Vegas et Seattle choisissent à tour de rôle (pile ou face pour le 1er choix), 14 joueurs chacune, au
     plus un joueur pris par équipe. Si tu diriges une franchise d'expansion, tu choisis toi-même (ou ton staff
     termine). En 2026-27 elle a lieu avant le premier match ; en 2027-28, au début de l'intersaison, juste
     avant la free agency. Les nouvelles franchises reçoivent leurs choix de draft futurs.
   - **Formats de saison** : NBA (82), saison courte (65 à 32 équipes, 64 à 30), « foot » aller-retour contre
     tout le monde (62 / 58), aller-retour dans la conférence (30 / 28). Le vrai calendrier NBA est gardé à
     30 équipes en 82 matchs ; sinon grille générique (2 matchs contre chacun + matchs en plus dans la
     conférence, d'abord contre la division), domicile/extérieur équilibrés. Le format se règle à la nouvelle
     partie et à chaque intersaison. Durée du calendrier, trade deadline, minimum de matchs pour les leaders
     et prévisions des médias suivent le format.
   - Draft classique à 32 équipes : 64 choix, classe de prospects agrandie.
8. ✅ **Étape 5 — Événements**
   - ✅ **5a. Awards de fin de saison et cérémonie** (`src/moteur/awards.ts`, onglet « Awards ») : MVP
     (production × bilan de l'équipe), DPOY (interceptions, contres, rebonds défensifs, impact, défense de
     l'équipe), Rookie de l'année (performance seule), MIP (progression par rapport à la saison précédente ;
     la 1re saison, par rapport aux stats réelles), 6e homme (titulaire moins d'un match sur deux), Coach de
     l'année (victoires face aux prévisions), GM de l'année (progression, transactions, bilan), All-NBA
     (3 équipes : 2 arrières, 2 ailiers, 1 pivot), All-Defensive (2 équipes), All-Rookie (2 équipes). Minimum
     de 80 % des matchs. **100 journalistes** votent avec leur part de subjectivité (barème 10-7-5-3-1 pour
     le MVP, 5-3-1 pour les autres) : détail complet (points, votes de 1re place, top 10). **Cérémonie** du
     plus petit award jusqu'au MVP : nominés, finalistes, gagnant révélé d'un clic (animation), top 10 ;
     équipes dévoilées de la 3e à la 1re ; cérémonies des saisons passées consultables.
   - ✅ **Historique de carrière** : chaque saison de chaque joueur (stats de saison et de playoffs) est
     archivée, même après sa retraite ; fiche joueur : tableau « Carrière » et « Palmarès » (vainqueur, 2e,
     3e… jusqu'au top 10). Coach et GM de l'année dans l'historique de ton coach. Bilans des équipes archivés.
   - ✅ **5b. All-Star Weekend** (`src/moteur/allstar.ts`, onglet « All-Star ») vers 70 % de la saison (après la
     trade deadline) : 12 All-Stars par conférence. Titulaires (2 arrières, 3 intérieurs) élus par les fans
     (stats de la saison + notoriété : stats passées, sélections précédentes, grand marché), remplaçants par
     les coachs (stats et bilan, 2 arrières, 3 intérieurs, 2 jokers), blessés remplacés par le commissaire.
     Coach : celui du meilleur bilan de chaque conférence. Résultats provisoires du vote des fans avant
     l'événement. Match des rookies (rookies contre sophomores), concours à 3 points (8 tireurs, finale à 3),
     concours de dunk (4 athlètes, 5 juges, finale à 2, dunks décrits), All-Star Game avec feuille de match
     et MVP. Sélections et titres inscrits au palmarès du joueur ; une sélection remonte le moral.
   - ✅ **5c. Hall of Fame et histoire** (`src/moteur/halloffame.ts`, onglet « Histoire ») : **MVP des Finales**
     (meilleur joueur du champion sur la série finale). **Hall of Fame** : éligible 3 saisons après la retraite,
     élu à 75 % des voix, 10 ans maximum sur le bulletin (un peu plus de voix chaque année), 6 élus par an au
     plus. Le score compte le palmarès d'avant la partie (vrai palmarès approximatif des joueurs réels, fichier
     `src/data/palmares_reels.json`, modifiable) et celui gagné dans la partie (MVP, titres, MVP des Finales,
     All-NBA, All-Star, DPOY, ROY, points). Exemple sur 5 saisons simulées : LeBron, Durant, Kawhi, Lillard,
     Curry, Harden… élus ; DeRozan et Horford restent sous les 75 %. **Histoire** : palmarès par saison
     (champion, finaliste, MVP des Finales, MVP, DPOY, ROY, meilleur bilan), Hall of Fame et dernier scrutin,
     records de la partie (carrière et meilleures saisons). Fiche équipe : historique de la franchise. Fiche
     joueur : titres et MVP des Finales au palmarès.
   - Coachs au Hall of Fame : branché à l'étape 6g.
   - L'étape 5 est terminée.
9. **Étape 6 — Côté FM**, découpée en morceaux jouables :
   - ✅ **6a. Actualités et conférences de presse** (`src/moteur/actualites.ts`, `src/moteur/presse.ts`,
     onglet « Actualités », cartes « À la une » et « Conférence de presse » au tableau de bord).
     **Fil d'actualités** tiré de ce qui se passe vraiment dans la partie : résumé de chaque match de ton
     équipe, grosses performances (40 pts, triple-doubles, 10 paniers à 3 pts…), blessures sérieuses,
     trades et grosses signatures, séries de victoires/défaites, séries de playoffs et champion, All-Star
     Game, MVP. Rumeurs (stars d'équipes en difficulté, joueurs mécontents de ton équipe). Les médias
     publient chaque semaine un portrait, un reportage (l'équipe qui surprend le plus par rapport aux
     pronostics) ou un power ranking ; bilan du mercato et pronostics à la rentrée. Filtres : à la une, mon
     équipe, performances, blessures, transactions, rumeurs, magazines, presse. 600 actualités gardées.
     **Conférences de presse** : à la rentrée (objectif, star, recrue de l'été, pression du proprio), avant
     les gros matchs (choc au sommet, play-in, match 1 et matchs couperets de playoffs), après ces matchs et
     après chaque fin de série, à l'arrivée d'une recrue (note ≥ 78). Quatre tons : confiant, prudent,
     combatif, esquiver. Effets : moral du groupe ou du joueur visé, motivation de l'adversaire (une pique le
     motive), popularité, confiance du proprio. Promettre la victoire engage : +2/+3 de popularité si elle
     vient, −2/−3 et du moral en moins sinon. Une conférence ignorée est assurée par l'assistant (−1 de
     popularité, « le coach boude la presse » dans les news).
   - ✅ **6b. Vestiaire, entretiens individuels et demandes de transfert** (`src/moteur/vestiaire.ts`, onglet
     « Vestiaire », bouton « Entretien individuel » sur la fiche de tes joueurs, carte « Le vestiaire gronde »).
     Chaque joueur attend des minutes selon son rang dans l'effectif (≈30 pour les deux meilleurs, 25, 17, 10,
     rien au-delà du 10e ; jeunes et vétérans plus souples). Après chaque match, l'écart avec ses minutes
     réelles fait monter une **frustration** (0-100) et baisser le moral ; à 40 il demande à te voir, à 75 un
     joueur de note ≥ 72 peut **demander son transfert** (news, moral du groupe −1). Avec la rotation
     automatique, le vestiaire reste calme : la frustration vient de tes choix. **Entretiens** (un tous les
     10 jours par joueur) : temps de jeu (promettre des minutes, expliquer qu'il doit gagner sa place,
     rappeler que c'est toi qui décides), état d'esprit (encourager, exiger plus), demande de transfert
     (convaincre de rester, promettre un échange avant la deadline, refuser). Les réussites dépendent de ta
     motivation, de ta popularité, des résultats, de l'âge et de la forme. **Promesses** vérifiées à
     l'échéance : tenue (moral +4), non tenue (moral −15, frustration +35 ; échange promis non fait : tout le
     vestiaire le sait). Les **stars de l'IA** dans une équipe qui coule (≥ 82, 26 ans et plus, moins de 35 %
     de victoires) demandent aussi leur transfert (2 ou 3 par saison). **Une seule logique de valeur** : un
     joueur qui demande son transfert vaut 15 % de moins dans `valeurJoueur`, pour toi comme pour l'IA ;
     l'échange efface la demande (moral +15). La fiche joueur montre aussi ses dernières actualités.
   - ✅ **6c. Causeries, réunion de rentrée et capitaine** (`src/moteur/groupe.ts`, carte « Causerie
     d'avant-match » au tableau de bord les jours de match, « Réunion de début de saison » dans le Vestiaire).
     **Causeries** : 4 tons (motivant, exigeant, calme, détendu) ; le jeu donne le contexte (enjeu, favori ou
     outsider, série, moral du groupe, discours répétés). L'effet dépend du ton ET du contexte (motivant
     porte dans les gros matchs ou en outsider ; exigeant relance après des défaites mais crispe un groupe
     fragile ; détendu fait remonter un moral en berne mais relâche un favori ; calme aide dans les matchs à
     enjeu) et s'use si on répète le même discours. Elle agit juste avant le match sur le moral et la forme
     (donc sur le moteur de match), amplifiée par ta motivation. **Réunion de rentrée** (une par saison,
     l'été ou les 14 premiers jours) : objectif annoncé (réaliste +3, ambitieux +2, irréaliste −1, trop
     modeste : les cadres sont déçus), règles du groupe (stricte : moral −2/−4 mais frustration ×0,8 ;
     souple : moral +3 mais frustration ×1,2), capitaine (leadership selon âge, expérience et niveau ; la
     star vexée s'il n'a pas le brassard ; un capitaine sans expérience vexe les vétérans). Le capitaine aide
     le moral à remonter après chaque match (−3 à +3 selon son leadership). Présenter les rôles fait baisser
     la frustration de 10.
   - ✅ **6d. Training camp** (`src/moteur/trainingcamp.ts`, onglet « Training camp », carte au tableau de bord
     pendant l'été). Une fois par été, avant de lancer la saison : à domicile (moral +3, pas de voyage) ou en
     tournée sur un continent choisi sur une carte (Europe, Asie, Océanie, Amérique latine, Afrique) face à
     3 ou 4 clubs locaux choisis dans `src/data/clubs_internationaux.json` (Real Madrid, Fenerbahçe,
     Olympiacos, Monaco, Sydney Kings, Flamengo, Petro de Luanda…, niveau modifiable). Tournée : groupe soudé
     (moral +2, frustration −8), popularité +2, proprio +1, joueurs originaires du continent fêtés (moral
     +6), mais forme −0,5 à −1,5 selon le voyage ; une défaite contre un petit club fait rire les médias.
     Jusqu'à 3 agents libres invités à l'essai : leur vrai potentiel est révélé (partout dans le jeu) et on
     peut les signer pour un an à 90 % de leur demande (dans les limites du cap). News de la tournée.
   - ✅ **6e. Réunion annuelle du commissaire** (`src/moteur/commissaire.ts`, onglet « Règles de la ligue »,
     carte au tableau de bord l'été). Le commissaire met chaque été deux changements au vote (pas les mêmes
     règles que l'année d'avant) et tu peux en proposer un : loterie de la draft (2019, ancien système,
     3-2-1), format de la saison (82 matchs, courte, « foot », conférence), date de la trade deadline
     (avancée, début février, fin février), play-in (avec ou sans : sans, les 8 premiers vont directement en
     playoffs). Il faut les trois quarts des voix. Chaque propriétaire vote selon l'intérêt de son club
     (les équipes en reconstruction défendent la loterie qui aide le tanking, les équipes de la « bulle »
     tiennent au play-in, personne ne veut perdre des matchs donc des recettes…) avec une part d'humeur ;
     ta réputation et ta popularité convainquent les indécis pour ta proposition (adoptée : réputation +2).
     Tu votes pour ton club (sinon ton assistant vote selon son intérêt). La réunion se tient au plus tard au
     lancement de la saison ; les règles adoptées s'appliquent dès cette saison. Résultats et détail des
     votes consultables, news publiées.
   - ✅ **6f. Vie perso** (`src/moteur/vieperso.ts`, onglet « Vie perso »). **Salaire** selon ta réputation
     (≈ 1,5 à 10 M$), versé en fin de saison avec les **primes** (objectif du proprio +15 %, playoffs, titre,
     Coach ou GM de l'année). Argent de départ selon ton passé. **Achats** : appartement, villa, manoir,
     berline, voiture de sport, de collection (confort, popularité à l'achat, revente à 70 %).
     **Placements** : sans risque (3 %), bourse, restaurant (popularité +1), start-up (très risqué) ;
     rendements chaque été. **Bien-être** du coach (0-100) : les défaites l'usent, les victoires le portent,
     il revient vers un niveau relevé par ton confort (maison + voiture), l'été et les vacances le
     regonflent. Il module ta **motivation** (−5 à +5), donc le moral du vestiaire en match. **Vacances**
     (une fois par saison, 4 ou 7 jours) : ton staff dirige les matchs (délégation) et l'entraînement selon ta
     consigne d'intensité, ton plan revient au retour ; les conférences manquées ne coûtent rien ; partir en
     pleine série de défaites fâche le proprio (−3) et fait jaser.
   - ✅ **6g. Carrière des coachs de l'IA** (`src/moteur/coachsia.ts`, onglet Histoire → « Coachs », fiche
     équipe). Chaque équipe de l'IA a un vrai coach : âge, attributs (tactique, motivation, développement,
     ≈ 60 ± 8) qui jouent vraiment en match et sur la progression des joueurs, une carrière d'avant la partie
     inventée selon l'âge, puis un bilan saison par saison, titres et trophées de Coach de l'année. En fin de
     saison : **licenciements** selon les victoires par rapport aux attentes des médias et les saisons ratées
     (jamais le champion ni le coach de l'année ; ≈ 5-6 changements par saison avec les retraites),
     **retraites** à partir de 66 ans, postes pourvus par un coach libre expérimenté ou un jeune assistant,
     avec actualités. L'été, les jeunes coachs progressent, les vieux déclinent, les coachs sans poste depuis
     3 ans raccrochent. **Hall of Fame des coachs** : l'été qui suit la retraite, score = titres × 12 + Coach
     de l'année × 6 + victoires / 60 + playoffs, élu à 40 points, deux au plus par an. Les retraités non élus
     sont effacés (sauvegarde légère). Les noms des coachs des parties en cours sont conservés.
   - L'étape 6 est terminée.
10. **Étape 7 — International**, découpée en morceaux jouables :
   - ✅ **7a. Compétitions de l'été** (`src/moteur/international.ts`, `src/data/selections.json`, onglet
     « International »). 64 nations (zone, niveau des joueurs locaux, noms). Calendrier : Coupe du monde FIBA
     (2027, 2031… · 32 équipes, 8 poules, huitièmes), JO (2028, 2032… · 12 équipes, 3 poules, quarts),
     EuroBasket (2029, 2033… · 24 équipes, 4 poules de 6, huitièmes) ; chacune s'active ou se désactive sur la
     page. Hôtes : Qatar 2027, Los Angeles 2028, Grèce 2029, Brisbane 2032, puis tirés au sort. Quotas par
     zone, l'hôte qualifié d'office. **Convocations** : les joueurs NBA par pays (blessés longs exclus),
     certains déclinent (âge, stars, longue campagne de playoffs ; les stars américaines boudent souvent la
     Coupe du monde, peu les JO), complétés par des joueurs locaux inventés (stables sur 4 ans). **Force
     d'une sélection** : notes de la rotation, fatigue des playoffs, moral, âge, cohésion (joueurs déjà
     ensemble au tournoi précédent), habitude du jeu FIBA ; en match s'ajoutent terrain (+2,5) et forme du
     tournoi. Scores FIBA (~80 pts), stats des joueurs (rebonds et passes d'après leurs vraies stats), MVP et
     cinq idéal, actualités. Calibrage (40 tirages) : USA ≈ 45 % d'or en Coupe du monde, ≈ 85 % aux JO à
     domicile ; France favorite de l'EuroBasket (≈ 50 %). **Effets** à la reprise : moral (+8 l'or, +5 une
     médaille, −2 une sortie en poules), forme (+1 médaille, −1 long tournoi), rares blessures en sélection.
     Fiche joueur : « En sélection » (tournois, médailles, stats). Tableau de bord : carte de la compétition
     avec tes joueurs convoqués. Si tu ouvres l'intersaison sans la suivre, elle se joue d'elle-même.
   - 7b ✅ (`selection.ts`, carte « Ta sélection nationale » dans International) : offres dès le départ puis
     chaque été (résultats récents, puis réputation ; ton pays te fait davantage confiance), sélectionneur ou
     assistant, choix des 12 (sélectionneur), bonus de coaching (tactique, motivation) sur les matchs, réputation
     et popularité selon le rang et le prestige du tournoi, renvoi possible si le rang est bien pire que prévu.

### Retours de Manaf (lots A à D, voir `docs/PLAN_RETOURS.md`)

- **Lot A — réalisme** ✅ : retraites au cas par cas, coachs jusqu'à 76 ans, demandes de transfert (−5 %,
  4 raisons), promesses plus douces, draft de l'IA (philosophie, rang), playoffs 5-5-7-7, All-Star (vote,
  concours à 3 pts, ville choisie par Adam Silver), noms des propriétaires, 15 contrats au lancement, option
  sans blessures, vrai cycle FIBA.
- **Lot B — nouvelles fonctions** ✅ :
  - Fiche joueur : « Le mettre sur le marché » (ce que les autres proposent) ou « Que demandent-ils ? »
    (`rechercherPreneurs`, `rechercherPrix` dans `trades.ts`), puis « Négocier » ouvre l'écran d'échange.
  - G-League (`gleague.ts`, onglet G-League) : vraies équipes affiliées, classement, stats des joueurs
    envoyés et des two-way, playoffs à 8, champion, palmarès.
  - Draft : classe de 75 à 90 prospects visible dès le début de saison (liste élargie des 60 premiers), big board du média « Draft Insider » mis à
    jour chaque semaine (flèches de tendance), stats des prospects, estimation des experts et de tes scouts ;
    la classe est révélée après la saison. Potentiels exacts pour les joueurs déjà en NBA.
  - Devenir propriétaire (`rachat.ts`) : environ une franchise à vendre tous les 8 étés (annoncée dans les
    actualités), valeur 4-9 G$ selon le marché et les résultats. Tu montes un groupe d'investisseurs (ton
    apport × la confiance liée à ta réputation et ta popularité, réputation 60 minimum) ; un groupe
    concurrent peut l'emporter. Projet d'expansion possible (Seattle / Las Vegas) tant qu'elles ne sont pas
    entrées. Propriétaire = GM, plus de renvoi possible ; ta part compte dans ton patrimoine. Sinon un autre
    groupe rachète (nouveau nom de propriétaire).
  - Paramètres de nouvelle partie : format des playoffs, play-in, blessures, compétitions internationales,
    date limite des échanges (en plus du format de saison et de l'expansion). Blessures et format des
    playoffs modifiables ensuite (onglet Règles de la ligue).
  - Vie perso : destinations de vacances (en saison et l'été), nouveaux achats (penthouse, chalet, montre,
    art, cave, bateau, jet), petits plaisirs, fondation (dons → popularité).
- **Lot C — interface** ✅ : navigation par rubriques (menu latéral, onglets en haut), bouton « Continuer »
  (`continuer.ts`), Mon calendrier (`MonCalendrier.tsx`), match en direct interactif (`Intervention` dans
  `match.ts`, `simulerMatchDirect` et `simulerJour(…, resultatImpose)` dans `saison.ts`), magazine
  (`Magazine.tsx`), cérémonie animée, tableau de bord refait, « Envoyer mon assistant » en conférence de presse.
- **Lot D — cahier des charges** ✅ : difficulté des échanges, comparaisons des prospects, présaison, étape 7b.

## Retours de Manaf (4 décembre 2026) ✅

- **Classes de draft de 75 à 90 candidats sérieux** (`tailleClasse` dans `draft.ts`), selon les années, et
  proportionnellement plus avec l'expansion. Seuls 2 par équipe sont draftés.
- **Non draftés** (`terminerDraft`) : les 10 meilleurs restent agents libres, puis environ 3 sur 4 jusqu'au 20e,
  et un peu moins d'un sur deux au-delà. Les autres partent à l'étranger.
- **Joueurs à l'étranger** (`ligue.etranger`, `envoyerEtranger`, `retoursEtranger` dans `intersaison.ts`) :
  - les agents libres qui quittent la NBA sont suivis au lieu d'être effacés ;
  - chaque été, ils progressent et vieillissent ;
  - ceux qui percent reviennent sur le marché (actu « revient d'un passage en Espagne… ») ;
  - ils disparaissent après 31 ans ou 6 saisons.
- **Agents libres dès le début de la partie** (`agentsLibresDepart`) :
  - 22 à 28 vétérans sans contrat (inventés : le vrai marché change chaque semaine) ;
  - les non draftés 2026 encore libres.
- **Signatures en cours de saison**, en saison régulière (`signerEnSaison`, `demandeEnSaison` dans `freeagency.ts`) :
  - les exigences baissent au fil des semaines ;
  - le joueur juge l'offre avec la même règle que l'été ;
  - l'IA complète aussi ses effectifs chaque semaine (`signaturesIAEnSaison`) : places libres, blessés.
- **Training camp** : les invitations aux agents libres existaient déjà ; la liste contient maintenant ces
  nouveaux joueurs.
- **Sauvegardes manuelles** (menu « 💾 Sauvegardes », `Sauvegardes.tsx`, magasin `copies` dans `db.ts`) :
  - jusqu'à 10 copies par partie, à revenir quand on veut ;
  - export de la partie en fichier, et import depuis l'écran d'accueil.
- **Progression** : +12 au plus en un été, même en cas d'explosion.
- **À surveiller** : une équipe très faible peut finir à 5 victoires selon la graine. Sur 5 graines, les Clippers
  sans star font de 5 à 21 victoires. Le seuil du test est passé de 6 à 5.

## Retours de Manaf (4 décembre 2026, 2e partie) ✅

- **Fiche joueur refaite** (`FicheJoueur.tsx`) :
  - le haut de la fiche montre les stats de la saison en cours, sans avoir à descendre (sinon la dernière saison ou ses moyennes réelles) ;
  - le reste est rangé en onglets : aperçu, statistiques et carrière, attributs.
- **Palmarès regroupé** (`palmaresJoueur.ts`) :
  - chaque récompense n'apparaît qu'une fois, avec le nombre et les années (« 2× MVP : 2029 · 2028 ») ;
  - joueur et rookie du mois : avec les mois ;
  - joueur de la semaine : replié par défaut, à ouvrir ;
  - plus de places dans les votes ni de MVP ladder ;
  - le palmarès réel d'avant 2026-27 est sur une ligne à part.
- **Calendrier** :
  - clic sur un jour à venir : la partie simule jusqu'à ce jour, les jours défilent et les scores apparaissent, avec un bouton Arrêter ;
  - clic sur un score : le box score.
- **Continuer après un match, façon FM** (`continuer.ts` `matchJoue`, `suite` dans `App.tsx`) :
  - on s'arrête juste après mon match, sur le box score ;
  - ensuite, toujours le même jour : conférence de presse et news, puis tableau de bord, puis on repart ;
  - le bouton affiche la prochaine étape.
- **Échanges** :
  - la proposition (ce que chaque équipe donne) est en haut, et les listes complètes en dessous ;
  - « Le mettre sur le marché » reste discret : aucun effet sur le moral ;
  - les échanges à 3 équipes ne sont pas encore gérés.
- **Transactions** :
  - chaque échange montre ce que chaque équipe reçoit (`Transaction.echange`) ;
  - le filtre « Mon équipe » inclut les échanges.
- **Style magazine partout** :
  - titres en serif, filet sous les titres de carte ;
  - actualités : une à la une et des cartes ;
  - classements des médias : couverture du ladder et cartes des lauréats ;
  - prévisions refaites (finale annoncée avec les logos), et version complète lisible depuis le magazine ;
  - causerie et presse refaites dans le même style.
- **Articles lisibles en entier** :
  - `Actu.corps` est rédigé à la publication avec les vrais chiffres du moment (stats du joueur, bilan et rang de l'équipe) ;
  - `Lecteur.tsx` les affiche en mise en page magazine.
- **Potentiels** :
  - moins de gros potentiels dans les classes de draft : environ 1 prospect à 90+ par classe au lieu de 3, et 95+ seulement pour un
    générationnel ;
  - sur 5 saisons simulées, la ligue garde 6 à 8 joueurs à 90+ et 1 ou 2 à 95+.
- **Dépasser son potentiel** : un joueur de 28 ans au plus, qui a atteint son plafond mais continue de cartonner, peut le repousser.
  C'est 1 à 3 points pour les 24 ans et moins, 1 point au-delà. Ça touche environ 10 à 15 joueurs par été.
- **Historique des drafts** (`ligue.historiqueDrafts`, onglet Draft) :
  - chaque draft jouée est gardée : choix, équipe, note à la draft, note actuelle, et ce que le joueur est devenu ;
  - un tri « re-draft » reclasse la classe selon ce que les joueurs sont devenus.
- **Progressions** : filtre par équipe (la mienne ou une autre).
- **Notes retouchées par Manaf** : elles sont dans le navigateur de son Chromebook, pas dans le projet. Pour les intégrer au jeu de
  base, il faut qu'il les exporte (Éditeur → « Exporter mes notes ») et m'envoie le fichier.

## Retours de Manaf (4 décembre 2026, 3e partie) ✅

- **Salles** (`src/data/salles.json`, `src/moteur/salles.ts`, page Club → « Salle et finances ») :
  - les 30 vraies salles (nom 2026-27, capacité, ouverture, rénovation, taille du marché), Seattle au Climate Pledge Arena et
    Las Vegas au **Las Vegas Museum Arena** (inventée) ;
  - photo : la vraie photo de l'article Wikipédia, cherchée par le navigateur et gardée en cache. Sans connexion ou pour une salle
    inventée, une salle dessinée aux couleurs du club ;
  - affluence de chaque match (`ResultatMatch.affluence`, affichée dans le box score). Elle dépend des résultats, des stars, du
    confort et de l'état de la salle, du prix des billets et du marché, plus un bonus pour une salle neuve, une expansion ou les playoffs.
    Une saison simulée donne 86 à 100 % de remplissage selon les clubs ;
  - prix des billets réglable (pas chers, prix du marché, chers).
- **Finances refaites** (`finances` dans `proprio.ts`) :
  - revenus : billetterie (62 à 224 M$ selon les clubs), sponsors et droits de nom, droits TV, boutique, prime de playoffs ;
  - dépenses : salaires, taxe, staff, entretien de la salle et remboursement des travaux ;
  - le proprio râle si la salle sonne creux (moins de 80 %).
- **Projets de salle** :
  - rénovation légère ou grands travaux, faits pendant l'été ;
  - nouvelle salle : nom (ou un sponsor qui paie pour le nom), capacité, emplacement, part payée par la ville. Il faut l'accord du
    proprio ; si la ville paie, les habitants votent 30 jours plus tard. Chantier de 3 saisons ;
  - déménagement : 16 villes candidates avec leur vraie salle (Seattle, Las Vegas, Kansas City, Louisville, Vancouver, Montréal,
    Mexico…). On garde le nom ou on en choisit un nouveau. Il faut l'accord du proprio, puis le vote de la NBA à l'intersaison
    (3/4 des voix). La NBA ne lâche pas un grand marché ;
  - les clubs de l'IA entretiennent leur salle et en construisent parfois une nouvelle. Les vrais projets d'Oklahoma City (2030) et
    de Philadelphie (2032) sont prévus.
- **Staff : fiches et consignes** (`profilStaff.ts`, `FicheStaff.tsx`) :
  - clic sur un membre : parcours avant le club, saisons avec toi, chiffres de son domaine, humeur, contrat ;
  - consignes qui agissent vraiment sur la simulation :
    - marketing : remplir la salle, sponsors ou image ;
    - financier : prudence, équilibre ou investir ;
    - préparateur : prévention ou performance ;
    - médical : retour prudent ou rapide ;
    - développement : priorité aux jeunes ou tout le groupe ;
    - psychologue : sérénité ou exigence ;
  - discuter avec lui :
    - « faire le point » donne un rapport chiffré et un conseil ;
    - féliciter fait monter son humeur ;
    - le recadrer peut le faire progresser, mais le vexe ;
    - on peut prolonger son contrat ;
  - l'humeur compte : jusqu'à ±2 sur sa note, et un membre mécontent part à la fin de son contrat.
- **Après la carrière** (`src/moteur/reconversion.ts`, Histoire → onglet « Après-carrière ») :
  - à la retraite, une partie des joueurs reste dans le basket : assistant, head coach, GM, dirigeant marketing ou consultant
    télé. Les joueurs avec du QI basket, du leadership et une longue carrière y vont plus souvent ;
  - des légendes ont leur voie : LeBron et Durant visent un poste de GM, Chris Paul un banc, Curry un poste de dirigeant ;
  - les futurs head coachs passent 1 à 3 ans comme assistants, puis entrent dans le vivier des coachs de l'IA ;
  - les GM des clubs de l'IA ont maintenant un registre (`ligue.gmsIA`). Ils peuvent être remerciés, et d'anciens joueurs les
    remplacent ;
  - les anciens joueurs apparaissent parmi les candidats du staff.

## Retours de Manaf (4 décembre 2026, 4e partie) ✅

- **Droits de nom de la salle** (`offresNaming`, `signerNaming`, `refuserNaming` dans `salles.ts`, carte « Nom de la salle et sponsor ») :
  - sans contrat, ou pendant la dernière saison du contrat : 3 offres du marketing. Elles se présentent ainsi :
    - nouveau nom, contrat long ;
    - nouveau nom, contrat court et mieux payé ;
    - « Nom actuel by Sponsor », moins cher ;
    - plus la prolongation du sponsor actuel s'il y en a un ;
  - on signe (le nom change tout de suite) ou on refuse (nouvelles offres la saison suivante) ;
  - les salles réelles ont leur contrat qui court encore 2 à 6 saisons ;
  - une actu au début de chaque saison quand des offres attendent ;
  - le directeur marketing en parle quand on fait le point avec lui.
- **Las Vegas, marché riche** : grand marché avec un coefficient de prestige ×1,25 sur les billets, les sponsors et les droits de nom. Prix de
  base ≈ 156 $, juste sous New York, les Lakers et Golden State (175 $), devant les marchés moyens. Les anciennes parties sont mises à jour.
- **Maillots retirés** (`src/data/maillots_retires.json`, `src/moteur/maillots.ts`, carte sur la fiche d'équipe) :
  - les vrais maillots retirés de chaque club, en bannières au plafond de la salle ;
  - à la retraite d'un joueur, chaque club de l'IA où il a marqué l'histoire programme une cérémonie pendant la saison qui suit. Le
    score tient compte des saisons, des points, des titres, des MVP et des All-Star avec le club. Les légendes actuelles ont leurs
    clubs (LeBron : Cleveland, Lakers, Miami) ;
  - ton club : les candidats apparaissent, et tu choisis avec cérémonie (au prochain match à domicile), sans cérémonie, ou non ;
  - la cérémonie : article avec le récit et le discours, salle pleine ce soir-là, popularité en hausse. On peut la revivre en cliquant sur la
    bannière ;
  - numéro de maillot : le vrai pour les stars connues, sinon un numéro stable par joueur.
- **Franchise player** (`trades.ts`) :
  - plus imposé pour ton club : tu le désignes (ou personne) sur la fiche d'équipe. L'élu gagne du moral, celui à qui on retire le
    titre en perd ;
  - les clubs de l'IA n'en ont que s'ils ont une vraie star (84+, 32 ans au plus) ou un jeune au très gros potentiel (23 ans au plus,
    potentiel 88+). Ils le revoient à chaque début de saison et l'annoncent dans les actus.

## Ce qui reste à faire (d'après le cahier des charges)

**Manques de l'étape 1** : vrais logos (pastilles de couleur pour l'instant) ; écran de match en direct
(commentaire action par action, x1/x4/x16, pause, temps morts, momentum) et résumé rapide ; simuler jusqu'à
une date précise ; potentiel caché (affiché en entier pour l'instant) ; progression/déclin des joueurs entre
les saisons ; longueur de saison réglable.

- **Étape 2 — Construction d'effectif** : contrats (salaire, durée, options) ; salary cap 2026-27, plancher,
  taxe, aprons et règles (exceptions, rookie scale, max, Bird rights) ; loterie (2019 par défaut, ancien
  système, « 3-2-1 ») ; classes de draft inventées, 2 tours, non draftés ; free agency avec négociation ;
  trades avec une seule logique de valeur ; statuts d'équipe (contender → rebuild), franchise player,
  visions 2/5/10 ans ; trade deadline ; demandes de transfert des stars.
- **Étape 3 — Ton coach et ton club** : création du coach (passé, attributs, réputation) ; tactiques
  (attaque, défense, rotation) et délégation ; staff avec notes ; scouting ; G-League ; proprio, objectifs,
  budget ; entraînements.
- **Étape 4 — Expansion** : Las Vegas et Seattle, expansion draft, conférences 16-16, formats 82/65/62/30.
- **Étape 5 — Événements** : awards de fin de saison (MVP, DPOY, ROY, MIP, 6e homme, coach, GM, All-NBA,
  All-Defensive) avec ~100 votants et détail des votes ; cérémonie animée ; All-Star Weekend ; Hall of Fame ;
  historique complet.
- **Étape 6 — Côté FM** : conférences de presse, fil d'actualités, articles/reportages/portraits, entretiens,
  causeries, réunion de début de saison, training camp à l'étranger, réunion annuelle, vie perso.
- **Étape 7 — International** : Coupe du monde, JO, EuroBasket, sélections nationales.
- **Questions ouvertes (réglées dans le jeu)** : le nom, les couleurs et le logo de Las Vegas se créent à la
  nouvelle partie ; le choix Memphis ou Minnesota à l'Est aussi (Memphis par défaut).

### Numéros des joueurs
- Chaque joueur a un numéro (`Joueur.numero`) : le vrai numéro pour les stars connues, sinon un numéro stable tiré des numéros courants.
- Numéros uniques dans chaque club, jamais un numéro retiré (ni le 6 de Bill Russell) : `attribuerNumeros` tourne au lancement, chaque jour, après un échange, une signature et à l'intersaison. En cas de conflit, celui qui avait choisi son numéro le garde.
- Affiché sur la fiche joueur (#23) et dans l'effectif (colonne N°).
- Pour mes joueurs : bouton « Numéro » → grille 0, 00, 1–99 avec libres / portés par un coéquipier / retirés par le club.

### Correctif publication
- Les 3 dernières publications GitHub Pages avaient échoué : le long test des salles bloquait Vitest sur la machine lente de GitHub (« Timeout calling onTaskUpdate »), donc le site restait sur une ancienne version. Les simulations longues des tests rendent maintenant la main par tranches.

### Préparation de la saison (avant le coup d'envoi)
- Une partie (et chaque nouvelle saison) ne démarre plus d'un coup : feuille de route « Avant le coup d'envoi » sur le tableau de bord, et le bouton orange du bandeau mène toujours à l'étape suivante.
- Étapes : draft d'expansion (si elle a lieu) → training camp (facultatif) → 4 matchs de présaison, puis les pronostics des médias → réunion d'équipe (facultatif) → coup d'envoi (conférence de presse de rentrée, actus, saison régulière).
- Si on simule directement, tout ce qui reste se fait automatiquement (`coupEnvoi`).
- Calendrier : la saison dure ~170 jours quel que soit le nombre de matchs. Saison de 65 matchs : 9 back-to-back par équipe au lieu de 18, ~2,6 jours entre deux matchs. 82 matchs : back-to-back limités (~19-21).
- 32 équipes : on garde 82 (ou 65) matchs par équipe, comme la NBA le ferait ; 65 = aller-retour contre les 31 adversaires + 3 matchs de conférence.

### Retours après la première partie à 32 équipes
- Préparation : rendez-vous avec le proprio après la draft d'expansion (objectif fixé d'après l'effectif, vision négociable), dates indicatives des étapes, ton équipe ne joue jamais le soir du coup d'envoi.
- Sélections nationales : boutons « Refuser » et « Tout refuser ».
- Statut d'équipe : un effectif incomplet (franchise en pleine draft d'expansion) compte ses places vides comme des joueurs de remplacement → plus de « prétendant au titre » à tort.
- Draft classique pour Las Vegas et Seattle : tous leurs choix dès le départ, loterie normale (les 16 équipes hors playoffs à 32).
- Draft d'expansion : derniers choix en haut de page, choix des deux franchises dans un panneau à côté de la liste.
- Fiche joueur : carte « Contrat » (salaire par saison avec +5 %/an, % du plafond, option joueur/équipe, RFA/UFA, Bird rights).
- Presse : réglage « mon assistant y va » pour l'avant-match, l'après-match et les recrues ; bouton 🎤 sur un match précis pour y aller soi-même. La conférence de rentrée reste pour toi.
- Fiche équipe en onglets : Aperçu (derniers et prochains matchs, projet du club, palmarès), Effectif, Calendrier (par mois, scores cliquables, bilan dom/ext), Historique (bilan, rang, titre de division, playoffs, coach), Trophées (armoire : titres NBA réels jusqu'en 2025 + ceux de la partie, conférence, division, meilleur bilan, récompenses individuelles), Club (vision du proprio, GM, salle, maillots, masse salariale).
- Les bilans archivés gardent maintenant rang, division, résultat des playoffs et coach (`BilanArchive`).

### Négociation de l'objectif, aperçu des joueurs, note de l'équipe
- Objectif de la saison négociable avec le proprio (page Propriétaire), une fois par saison avant ton premier match : développer les jeunes, « gagner au moins N matchs » (20 % à 60 % des matchs), play-in, playoffs… jusqu'au titre. Il accepte (et apprécie l'ambition), propose un juste milieu (tu acceptes ou tu gardes son objectif), ou refuse. Tolérance selon son caractère, sa confiance, ton sens de la négociation, et « développer » passe mieux avec un effectif jeune.
- Nouvel objectif « victoires » jugé sur le nombre de matchs gagnés (`Proprio.cibleVictoires`).
- Aperçu façon FM au survol du nom d'un joueur (ordinateur) : numéro, club, poste, âge, taille, note, potentiel, profil, contrat, stats, récompenses, les 20 attributs. Au toucher, un appui ouvre la fiche.
- Note de l'équipe affichée juste après le nom (bandeau, tableau de bord, fiche équipe).

### Les prospects de la draft dans les médias
- Big board : toute la classe est affichée dès le début de saison (80 à 96 prospects à 32 équipes), au lieu des 60 premiers seulement (moins que les 64 choix). C'est le classement du média Draft Insider : il bouge chaque semaine (estimations qui se rapprochent peu à peu de la vérité, avec du bruit) ; la classe devient officielle à la fin de la saison régulière.
- Historique des rangs semaine par semaine (`ClasseDraft.historique`).
- Cote médiatique 0-100 (`buzzProspect`, `src/moteur/prospectsMedias.ts`) : rang, dynamique sur un mois, stats, nombre d'articles. Affichée en 🔥 dans le big board.
- Chaque semaine : mock draft (toutes les 4 semaines, ordre projeté selon les bilans), grosses montées au big board, portraits et interviews des plus chauds (tirés selon leur cote), une de magazine pour le n°1 (une ou deux par saison).
- Portrait complet d'un prospect en cliquant sur son nom (big board et draft) : identité, saison, estimations des experts et de tes recruteurs, points forts / à travailler, comparaison, évolution au big board, articles.

### Training camp sans invité
- Les invitations d'agents libres sont facultatives et repliées par défaut ; le bouton « Partir en tournée / Lancer le camp (sans invité) » est juste sous la carte, avant la liste.
- Le résultat du camp s'affiche aussi pendant la préparation (avant le coup d'envoi), au lieu du seul message « déjà eu lieu ».

### Staff : changer de poste
- Menu « Changer de poste… » sur chaque membre (page Staff) : sa note au nouveau poste dépend des affinités entre métiers (assistant G-League → coach G-League 96 %, attaque ↔ défense 92 %, recruteur ↔ analyste 90 %…, 70 % sinon). Si le poste est occupé, les deux échangent. Promotion (poste mieux payé) : +15 de satisfaction et salaire revalorisé ; rétrogradation : −15.

### Joueurs favoris
- Étoile ☆/★ à côté du nom sur la fiche joueur ; page Club → « ⭐ Mes favoris » avec la liste (équipe, note, potentiel, contrat, stats), retrait d'un clic. Sauvegardé dans la partie (`ligue.favoris`).

### Stats du training camp
- Chaque match du camp (ou 3 scrimmages à domicile) produit une feuille de stats (`TrainingCamp.stats`) : minutes larges de présaison (stars ~25 min), points, rebonds, passes, interceptions et contres selon les attributs, avec de l'aléa. Les invités jouent aussi.
- Page du camp : meilleur joueur du camp, top 5 points / rebonds / passes, tableau de tous les joueurs (moyennes par match, tri par colonne).

### Présaison match par match et historique de mes matchs
- Présaison : 4 matchs programmés (dates avant le coup d'envoi), joués un par un avec ta tactique et tes minutes du moment (pour faire tourner l'effectif), feuille de match gardée (`MatchPresaison.resultat`). Bouton « Simuler les matchs restants ». Les pronostics des médias sortent après le dernier match. Rien ne compte au classement.
- Page Accueil → « Mes matchs » : tous tes matchs de la saison (présaison comprise, matchs à venir en option), filtres victoires / défaites / domicile / extérieur / présaison / playoffs, tris (récents, écarts, points), bilan, plus large victoire, plus lourde défaite, record de points, meilleur marqueur de chaque match ; un clic ouvre la feuille de match.
- Saisons passées : tes matchs sont archivés à chaque changement de saison (`ligue.archiveMatchs`, feuilles comprises) et consultables dans la même page (sélecteur de saison). `trouverResultat` retrouve un match en cours, de présaison ou archivé.

### Tactique : terrain
- Page Tactique et minutes : carte « Cinq de départ et minutes » avec un demi-terrain (meneur, arrière, ailier, ailier fort, pivot), le banc à côté ; clic sur un poste puis sur un remplaçant (ou l'inverse) pour échanger ; minutes réglables avec − / + (pas de 2, double-clic = automatique). Le tableau de rotation reste en dessous.

### Retours lot A : réalisme
- Stars de l'IA : demande de transfert seulement après au moins deux saisons perdantes de suite (moins de 40 %), équipe sous 33 %, 27 ans et plus, et rarement. Rumeurs « sur le marché » plus rares, équipes qui coulent depuis au moins une saison (`saisonsRatees`).
- Coachs de l'IA jugés en proportion de l'objectif (victoires / victoires attendues) : à 80 % presque jamais renvoyés ; un top club (60 % de victoires attendues) qui rate nettement peut virer son coach ; club moyen : seconde chance ; trois saisons ratées de suite comptent ; un nouveau coach a du temps.
- Confiance du proprio (toi) : sanction proportionnelle à l'écart (`sanctionProportionnelle`) : à 90 % −1, à 80 % −2, puis de plus en plus fort jusqu'à −20. Objectif de playoffs manqué d'un tour : −3.
- Objectifs combinés : « Développer les jeunes et gagner au moins N matchs » (fixé souvent par le proprio d'une équipe en reconstruction, et proposable dans la négociation), jugé sur les deux.
- Articles : portrait d'un joueur NBA toutes les 5 semaines (au lieu de 3) ; prospects : mock draft toutes les 6 semaines, portrait ou interview environ une fois par mois, montées seulement si +8 places.

### Retours lot B : récompenses
- Nouvelle stat : points encaissés quand le joueur est sur le terrain (`pc`), pour mesurer l'impact défensif avec / sans lui.
- DPOY : l'impact sur le terrain (points encaissés par 48 min avec lui comparés à sans lui) pèse le plus, puis contres, interceptions, rebonds défensifs, défense de l'équipe.
- MIP : joueurs de rotation (20 min ou plus) ; points ~60 %, rebonds et passes ~28 %, le reste interceptions, contres, efficacité. Une star installée (25 pts ou plus) n'est presque jamais élue.
- 6e homme : remplaçant avec de vraies minutes, poids selon le classement (top 6 de conférence plein, 7-8 un peu moins, au-delà fortement réduit).
- Coach : réservé au top 8 de la ligue ; surprise par rapport aux prévisions, bonus si entrée inattendue dans le top 8, bonus de domination pour le meilleur bilan.
- GM : progression, attentes remplies, apport réel des recrues de la saison (échanges, signatures), bilan.
- MVP : bonus « saison historique » (triple-double de moyenne, 33-9, 35 pts…) si l'équipe est dans le top 4 de sa conférence (moitié en 5-6).
- La cérémonie reprend là où on l'a quittée (`ceremoniePos`).

### Retours lot C : messages et navigation
- Boîte de messages (`moteur/notifications.ts`) : blessures et retours (staff médical), rumeurs, transactions, performances, vestiaire, récompenses, bilan du proprio, contrats en fin de saison (rappel à mi-saison et en fin de saison). Carte sur le tableau de bord (non lus d'abord) et page « Messages » avec filtres.
- Le filtre « Mon équipe » des actualités existe déjà.
- Navigation : le bouton Retour ramène au même onglet (fiche équipe, fiche joueur, actualités, histoire, transactions, mes matchs) et à la même position dans la page (`useEtatVue`, mémoire attachée à chaque écran de l'historique).

### Retours lot D : avancer événement par événement
- « Continuer » fait défiler les jours un par un jusqu'au prochain événement.
- Jour de match : le bouton devient « 🏀 Jour de match » (ouvre le direct), avec « Simuler » à côté. Plus de bandeau « Jour de match ».
- Après un match (simulé ou en direct) : feuille de match, puis conférence / « news du jour » (toutes les news depuis la veille, nouveau filtre « Du jour »), puis tableau de bord.
- Fin de saison étape par étape (`moteur/finsaison.ts`) : cérémonie des awards (ou « Passer »), loterie (news « telle équipe a le 1er choix » et message sur ton rang), draft (ou « Draft auto »), puis free agency.
- Mon calendrier : matchs amicaux, et jours sans match marqués « Entraînement » ou « Repos » (lendemain de match).
- Compétitions internationales quand on n'est pas sélectionneur : mis de côté (facultatif).

### Retours lot E : direct, analyste, échanges
- Direct : stats en direct avec onglets « Box score » (tirs, 3 pts, LF, rebonds, passes, int., contres, BP, fautes, +/-, énergie, pour les deux équipes) et « Équipes » (face-à-face : % au tir, à 3 pts, LF, rebonds, passes…).
- Direct : changement d'un seul joueur (le sortant puis l'entrant), en plus du changement des 5.
- Direct : conseils des assistants, revus toutes les 3 minutes de jeu (adresse adverse à 3 pts, raquette, rebond, pertes de balle, fatigue, fautes, joueur adverse en feu, joueur maladroit, écart).
- Rapport de l'analyste (`moteur/analyste.ts`) : cinq probable, menace n°1, absents, points forts et faibles (rangs dans la ligue), classement, forme, conseil. Sur le tableau de bord la veille et le jour du match, et avant l'entre-deux en direct. Plus l'analyste est bon, plus le rapport est complet.
- Échanges : les offres reçues (« Le mettre sur le marché ») montrent les joueurs cliquables avec aperçu, et restent affichées quand on revient sur la fiche.
- Bug corrigé : un échange fait par le joueur entre deux journées n'était jamais annoncé dans les actualités (`publierTransactionsEnAttente`, publié tout de suite).

### Retours lot F : All-Star en vrai événement
- Calendrier des annonces : titulaires (vote des fans) 17 jours avant, avec news, message si un de tes joueurs est élu et invitation à voter ; remplaçants (vote des coachs) 10 jours avant.
- Ton vote de coach : 7 remplaçants par conférence sur la page All-Star ; ton vote compte comme celui d'un des 30 coachs.
- Le jour J, « Continuer » ouvre l'écran All-Star (ville, année, animation), même sans joueur sélectionné. On vit le week-end épreuve par épreuve : match des rookies (équipes, puis match et feuille de match), concours à 3 pts (1er tour puis finale), concours de dunk (1er tour puis finale), All-Star Game (équipes, puis match et feuille de match). Reprise là où on s'est arrêté (`etape`), bouton « Tout voir ».
- Bug corrigé : un rookie ou sophomore déjà All-Star ne joue plus le match des rookies.
- Score du All-Star Game ramené vers les vraies valeurs (~190-215 points par équipe).

### Retours lot G : appli Android et affichage mobile
- Appli Android avec Capacitor (`capacitor.config.json`, icône dans `assets/icon.png`). Le projet `android/` n'est pas versionné : GitHub Actions (`.github/workflows/android.yml`) le génère, construit l'APK à chaque mise à jour de main et le publie dans la release « android » : https://github.com/Manaf29/NBA-/releases/download/android/nba-gm.apk (lien aussi sur l'écran d'accueil du jeu).
- Signature toujours identique (`mobile/debug.keystore`, clé de debug sans valeur secrète) et numéro de version croissant : les mises à jour s'installent par-dessus sans perdre la partie.
- Bouton retour du téléphone : ferme la fenêtre ouverte, sinon revient à l'écran précédent (appli mise en arrière-plan au premier écran).
- Affichage mobile revu : en-tête compact avec un gros bouton d'action, sous-onglets qui défilent au doigt, barre du bas avec libellés et au-dessus du contenu (bug : le contenu bloquait les clics), plus aucun débordement horizontal (fiche équipe corrigée), cartes sur une colonne, boutons plus grands.
- Limite connue : dans l'appli, l'export de sauvegarde en fichier peut ne pas fonctionner (téléchargements de la WebView) ; les parties de l'appli et du navigateur sont séparées.

### Retours lot H : appli et messages
- Appli : au premier écran, le bouton retour du téléphone propose de revenir à l'écran d'accueil (la partie est sauvegardée). Page « Partie » : carte « Quitter la partie ».
- Pastille du nombre de messages non lus sur l'icône Accueil et sur l'onglet Messages.
- Sur téléphone, Messages affiche simplement tous les messages, sans filtres ni catégories (le PC garde les filtres).

### Retours lot I : progressions maîtrisées
- Progression graduelle : tendance d'âge (+3/+4 vers 19-20 ans, +1,5 vers 24 ans), débloquée par le temps de jeu et la saison réalisée, freinée près du potentiel.
- Temps de jeu : un jeune sans minutes gagne +1 à +3 seulement s'il a du potentiel et qu'il bosse (éthique, staff, G-League) ; celui qui ne joue jamais et ne travaille pas stagne. Petit rôle (moins de 18 min) : +4 au plus.
- +5 arrive chez quelques jeunes (ou joueurs encore en progression) qui jouent et performent : 2 à 5 par saison. Au-delà de +5, chaque point est bien plus dur : +6/+7 sont rares, +7 est le maximum absolu (fini les +8/+10/+11).
- Déclin progressif avec l'âge (−0,7 à 30 ans, −2 à 33, −3 à 35, −4 après 37). Un joueur qui joue encore beaucoup et produit décline à peine (souvent 0 ou −1, −3 au plus) ; on ne le juge plus sur ses chiffres d'il y a dix ans mais sur sa production réelle. −5 au maximum, pour un vieux joueur qui n'assure plus.
- Le recalage anti-inflation de la ligue ne touche plus les trentenaires en déclin ni les évolutions déjà marquées.
- Mesuré sur des saisons simulées : 32 ans et plus qui jouent entre 0 et −3, 2 à 5 joueurs à +5, un +6 de temps en temps.

### Retours lot J : récompenses cohérentes
- MVP : la performance individuelle d'abord (production à la puissance 1,5), le bilan ensuite (facteur doux : top 6 de la conférence, puis 7-10, puis le reste). Un joueur à 32 points dans une équipe 5e reste dans le haut du vote.
- All-NBA et All-Defensive : construits dans l'ordre du vote MVP et du vote DPOY (puis les dossiers suivants). Sans postes fixes comme la NBA depuis 2024, mais 3 joueurs d'un même poste au plus par équipe. La 1re équipe All-NBA, ce sont les 5 premiers du MVP.
- DPOY : interceptions un peu plus valorisées, contres et rebonds un peu moins (moins de pivots partout).
- 6e homme : uniquement les remplaçants des équipes du top 6 de leur conférence ; le classement pèse fort (à stats proches, le remplaçant du 2e passe devant celui du 5e).
- ROY : les stats d'abord (points en tête), +4 % seulement pour un rookie qui porte une équipe du top 5.
- GM de l'année : recrues qui apportent, développement des joueurs (progressions de l'été), réussite de la draft, attentes remplies ; les victoires ne sont plus qu'une partie (une équipe qui perd beaucoup gagne rarement).
- All-Rookie : suit l'ordre du vote ROY.

### Retours lot K : draft, retraites, commissaire, salles
- Draft : onglets « Prochaine draft » / « Drafts passées ». Les drafts passées se choisissent année par année (la dernière par défaut) avec, pour chaque choix, ses stats de la saison en cours (MJ, minutes, points, rebonds, passes ; avant les premiers matchs, celles de la dernière saison jouée), sa note actuelle et le re-draft.
- Retraites : les stars actuelles (joueurs réels du début de partie à 79+ ou 17+ points de référence) jouent au moins deux saisons de plus, plus de vague de départs au premier été ; les joueurs de rôle partent normalement.
- Les retraites des grands joueurs font la une (« la fin d'une légende » pour 5× All-Star, All-Star + titre, ou 85+), les autres bons joueurs ont leur brève.
- Reconversions moins immédiates : 4 retraités sur 10 trouvent un poste tout de suite (5 sur 10 pour les légendes), les autres profitent de leur retraite 1 à 3 ans avant de revenir.
- Fiche d'un joueur retraité, consultable partout où son nom apparaît : identité, retraite (saison, âge, dernier club), note finale, ce qu'il fait aujourd'hui et son parcours depuis, carrière de coach (bilan saison par saison) ou de GM, palmarès, clubs, stats saison par saison avec le club, moyennes réelles d'avant la partie.
- Fiche joueur : le club apparaît aussi sur les lignes « Saison régulière » et « Playoffs » de la saison en cours (la carrière avait déjà la colonne Équipe).
- Réunion des propriétaires : le commissaire ne propose plus systématiquement deux changements (aucun 3 ans sur 10, un le plus souvent, rarement deux), avec un motif affiché. Les propriétaires tiennent au statu quo : la plupart des propositions sont rejetées (plus de trade deadline déplacée sans raison). Tu y représentes ton propriétaire et tu votes à sa place ; un message t'avertit quand la réunion est convoquée.
- Salles des clubs de l'IA : chaque nom suit un contrat de sponsor ; à son terme, le sponsor prolonge le plus souvent (7 fois sur 10), sinon un nouveau nom arrive (avec une brève). Plus de changement sans raison.
- Ta salle : après un refus de toutes les offres, les sponsors reviennent deux saisons plus tard (plus chaque été). Nouveau : « Rendre hommage à une légende » — la salle prend le nom d'une légende du club (maillot retiré, réel ou de la partie, ou Hall of Fame), possible sans contrat en cours ou pendant sa dernière saison ; plus de droits de nom tant que l'hommage dure, +3 de popularité, bouton pour rouvrir aux sponsors.

### Retours lot L : articles, classement, actions obligatoires

- **Articles personnalisés** (`src/moteur/redaction.ts`) :
  - Titre NBA : adversaire et score de la finale (4-1, 4-2, 4-3…), parcours en playoffs tour par tour, bilan et rang en saison régulière, la star de la finale (ses stats) et son lieutenant, le meilleur adversaire, favori ou surprise (selon les prévisions), premier titre ou disette, doublé.
  - Séries de playoffs : têtes de série, exploit d'un outsider, meilleurs marqueurs des deux camps.
  - Récompenses (MVP, DPOY, ROY, 6MOY, MIP, coach, GM) : moyennes de la saison, rang de l'équipe dans sa conférence, 2e et 3e du vote avec leurs stats, vote unanime ou serré, lauréat inattendu signalé.
  - Les articles d'awards sont publiés au moment de la cérémonie (ou si on la passe) : plus de spoiler du MVP avant.
- **Classements** : nouvel onglet « Ligue » (tableau complet), et en vue Conférences, le classement de la ligue est affiché à côté (en dessous sur petit écran).
- **Actions obligatoires (comme FM)** (`src/moteur/actions.ts`) : tant que le vote des coachs pour les remplaçants All-Star ou le vote à la réunion des propriétaires n'est pas fait, « Continuer » ne fait pas avancer le temps et ramène à la page de l'action. Une carte d'alerte s'affiche sur toutes les pages, avec « Y aller » ou « Laisser mon assistant voter ».

### Lot M : mes joueurs repérables partout

- `NomJoueur` porte la classe `mon-joueur` (joueur de mon équipe) et `NomEquipe` la classe `mon-equipe`.
- Sur toutes les pages « ligue » (classements, stats, résultats, awards, cérémonie, All-Star, médias, draft, transactions, fiches des autres équipes…), toute ligne de tableau où apparaît un de mes joueurs ou mon équipe est surlignée en orange (barre à gauche) ; hors tableau, le nom est dans un bandeau orange et les cartes (nominés, prix du mois, MVP ladder) ont un cadre orange.
- Pas de surlignage sur les pages qui ne parlent que de mon équipe (Mon équipe, Moi, mes matchs, mon calendrier, proprio, ma salle, échanges, box score, direct, fiche de mon joueur) ni dans les cartes « mon équipe » du tableau de bord (`Carte classe="sans-surlignage"`).
- Vote All-Star des coachs : mes joueurs ont un bouton cerclé d'orange.

### Appli Android : mise à jour automatique

- Plus besoin de réinstaller l'APK à chaque version : l'appli embarque `@capgo/capacitor-updater` en mode autonome (aucun serveur Capgo, pas de statistiques envoyées).
- Chaque publication sur GitHub Pages contient `version.json` (le commit publié) et `app.zip` (le jeu construit). Au lancement et au retour dans l'appli, `src/ui/MiseAJour.tsx` compare avec sa propre version (`__VERSION_JEU__`, injectée par Vite), télécharge le paquet si besoin et l'installe au prochain lancement, ou tout de suite avec le bouton « Mettre à jour ».
- La partie est gardée : le jeu reste servi depuis l'appli (même adresse), donc la base IndexedDB ne change pas.
- Il faut installer une dernière fois l'APK à la main (par-dessus l'ancienne, même signature) pour avoir ce système. Ensuite, seule une évolution native (nouveau plugin) demandera un nouvel APK.

### Notes par défaut revues par Manaf

- `src/data/ajustements.json` : les notes corrigées par Manaf dans l'éditeur (attributs de 199 joueurs, potentiel de 211), exportées depuis l'éditeur. Elles s'appliquent dans `chargerJoueurs()` à toutes les nouvelles parties ; les retouches personnelles de l'éditeur passent toujours par-dessus. Pour les mettre à jour : exporter depuis l'éditeur et remplacer ce fichier.
- Tests ajustés à ces notes (Hauser, contre de Wembanyama) ; billetterie max des gros marchés portée à 300 M$.

### Loterie : vrai tirage

- La loterie de la draft n'est plus fixée d'avance par la graine de la partie : elle est tirée au hasard au moment où elle a lieu. Recharger une sauvegarde d'avant la loterie donne un nouveau tirage (demande de Manaf). Les matchs restent liés à la graine (mêmes conditions = même match), mais la forme, la fatigue, les tactiques et les minutes changent les conditions.

### Appli Android : signature fixe corrigée

- Les APK étaient signés avec une clé générée au hasard à chaque construction (le fichier copié dans ~/.android n'était pas pris par Gradle sur le serveur) : Android refusait d'installer une nouvelle version par-dessus l'ancienne (installation qui tourne sans fin).
- La clé du dépôt (`mobile/debug.keystore`) est maintenant déclarée explicitement dans Gradle, et le workflow vérifie l'empreinte de la signature de l'APK. Il faut désinstaller une dernière fois l'ancienne appli ; ensuite, les nouvelles versions s'installent par-dessus et la mise à jour automatique prend le relais.

### Jours off, vacances, menu

- Jour off (`jourDeRepos`) : le lendemain d'un match quand au moins deux jours sans match suivent. Pas de séance ; forme et moral remontent un peu, et les joueurs arrivent frais au match suivant (fatigue et risque de blessure d'une séance légère). Assez rare en pleine saison, la coupure du All-Star en donne un.
- Vacances (`saisonFinie`) : dès que la saison de mon équipe est finie (pas qualifiée, éliminée au play-in ou en playoffs), plus d'entraînement ; les blessés guérissent deux fois plus vite, le moral remonte, un mauvais passage de forme s'efface. À l'intersaison, tout le monde repart guéri et à zéro.
- Mon calendrier affiche « Entraînement », « Repos » ou « Vacances » (sans détail d'intensité). Menu Accueil : « Mon calendrier » avant « Mes matchs ».

### Corrections de postes

- Ousmane Dieng : ailier (SF) au lieu de pivot. `CORRECTIONS_POSTE` (saison.ts) applique aussi la correction aux parties déjà commencées au chargement (note générale recalculée pour le nouveau poste). Pour corriger un autre joueur : changer son poste dans `joueurs.json` et l'ajouter à `CORRECTIONS_POSTE`.

### Rapport d'équipe
- Nouvelle page « Rapport d’équipe » dans Mon équipe, juste après Tactique et minutes (`src/moteur/rapportEquipe.ts`, `RapportEquipeVue.tsx`).
- 15 domaines (tir à 3, mi-distance, finition, lancers francs, passe, dribble, défense extérieure, protection du cercle, interceptions, rebond, athlétisme, force, endurance, QI, mental) : moyenne de la rotation (9 meilleurs joueurs valides, le cinq pèse plus), classée parmi les 30 équipes.
- Points forts / points faibles (haut et bas du classement), profondeur du banc, meilleurs joueurs par domaine, stats en match avec rang après 3 matchs, conseils tactiques simples et choix que ferait le staff.

### Rapport de présaison
- Après les matchs de présaison, un « Rapport de la présaison » apparaît dans Mes matchs (déjà visible match après match, avec « après X matchs ») : `src/moteur/bilanPresaison.ts`, `src/ui/BilanPresaisonVue.tsx`.
- Comme au training camp : meilleur joueur, top 5 marqueurs / rebondeurs / passeurs, stats de tous les joueurs (triables), stats d’équipe comparées aux adversaires, et ce que retient le staff (bilan, bonne surprise du banc, star maladroite, adresse à 3 pts, défense, rebond, pertes).
- Le rapport reste consultable pour les présaisons passées (archives) et un bouton y mène depuis la carte Présaison du tableau de bord.

### Appli Android : export de fichiers et mise à jour
- Mise à jour automatique : le module exige l’empreinte SHA-256 du paquet ; `version.json` la publie (`checksum`) et l’appli la transmet.
- Export de partie / des notes dans l’appli : le lien « télécharger » ne marche pas dans la WebView. Nouveau `src/ui/fichier.ts` : fichier écrit dans Documents › NBA-GM (plugin @capacitor/filesystem) + bouton « Partager » (plugin @capacitor/share). Navigateur : téléchargement classique inchangé. Nouveaux plugins natifs = APK à réinstaller une fois.

### Lot N : carrière du GM
- `src/moteur/carriereGM.ts` (+ tests) et `src/ui/pages/CarriereGM.tsx`.
- **Contrat de GM** (`ligue.contratGM`) : salaire et durée (3 saisons au départ, au salaire du marché). Le salaire de fin de saison vient du contrat. À l’échéance (fin de la dernière saison, été, avant le 1er match) : renégociation avec le proprio (hausse 0 à +50 %, 1 à 5 ans). Il accepte selon sa confiance, ta négociation, ta saison, tes distinctions et les offres d’autres clubs ; sinon contre-proposition (3 essais, chaque refus −1 de confiance). Sans accord : prolongation d’un an aux mêmes conditions au coup d’envoi. Rappel en fin de saison et carte sur le tableau de bord.
- **Offres des autres franchises** : la chance dépend de la réputation, de la saison réussie, des places dans les votes GM/Coach de l’année et de la fin de contrat. Les offres donnent un salaire (souvent plus haut) et une durée, avec une notification ; elles servent aussi de levier pour renégocier.
- **Budgets** (fin de saison et été) : hausse du budget staff (+10/20/30 %, contre-proposition possible) appliquée à la saison suivante, et feu vert pour la taxe de luxe (le proprio ne la reproche plus à son bilan). Une demande de chaque par été.
- **Distinctions** sur la fiche Moi : places dans le top 5 des votes de GM et de Coach de l’année, même sans victoire.
- Sauvegarde de Manaf (LVG) : proprio remplacé par Reggie Knox (ancien proprio de Seattle, « Flambeur »), confiance 100 ; Caleb Reed passe à Seattle.

### Tableau de bord réorganisé + rapport de l'analyste enrichi
- Ordre : rapport de l'analyste (pleine largeur, dès qu'un match est programmé), causerie d'avant-match, prochains matchs, prévisions des médias, à la une, puis les cartes d'action (conférence, offres, contrat…), l'équipe, derniers résultats, classement, récompenses, leaders, et le proprio en bas.
- La carte Présaison n'apparaît plus qu'avant le coup d'envoi ; la boîte Messages est retirée (page Messages).
- Rapport de l'analyste : points forts / faibles de l'effectif adverse par domaine (rang dans la ligue, joueur clé) + ceux vus en match, banc, et tactique probable de leur coach (rythme, attaque, volume à 3 pts, défense, style en clair, ajustements attendus contre toi). Le nombre de points vus dépend de la note de l'analyste.

### Vote All-Star, patience du vestiaire, carrière à jour
- Vote de coach All-Star : aperçu du joueur au survol sur chaque candidat.
- Vestiaire plus patient : temps de jeu jugé après 12 matchs et au-delà de 5 min d'écart (frustration plus lente), seuils 60 (entretien) et 85 (transfert), pas de nouvelle demande d'entretien dans les 45 jours après un entretien ni de demande de transfert dans les 30 jours, chance quotidienne de demande de transfert 10 % (au lieu de 25 %).
- Fiche joueur, « Carrière dans la partie » : la saison en cours apparaît (badge « en cours », mise à jour après chaque match), colonnes Tit., BP, LF% ajoutées, ligne Total (moyennes de carrière pondérées).

### Mes matchs : stats de la saison + statistiques de la ligue en top 20
- « Mes matchs » affiche en premier les stats de **mes joueurs sur la saison régulière**, recalculées après chaque match : meilleur joueur, top 5 marqueurs / rebondeurs / passeurs, stats d'équipe contre adversaires, tableau complet de l'effectif (triable). Onglets Saison régulière / Playoffs / Présaison quand plusieurs existent ; marche aussi pour les saisons passées.
- Le rapport de présaison réutilise le même composant (`BilanPresaisonVue` avec une `periode`).
- Statistiques de la ligue : chaque catégorie montre le top 5, avec « Voir le top 20 » par carte et un bouton « Voir le top 20 partout ».
- Vote All-Star des coachs : bouton 📊 à côté de chaque candidat. Il ouvre en bas de l'écran une fiche rapide (stats de la saison, bilan et rang de son équipe, attributs) sans quitter la page ; pratique sur téléphone où le survol n'existe pas. L'aperçu au survol affiche aussi le bilan de l'équipe.
- Aperçu au survol : il réagit à la souris elle-même (événements pointeur) au lieu de `(hover: hover)`, qui était faux sur un Chromebook à écran tactile et coupait l'aperçu sur PC.

### Plans de jeu enregistrés
- Page Tactique : carte « 💾 Mes plans de jeu ». On enregistre la tactique actuelle sous un nom (réglages, cinq de départ, minutes, fin de match), on la recharge en un clic, on la met à jour ou on la supprime (12 plans max). Le plan en cours est affiché, avec « modifié depuis » si on a retouché.
- Un joueur parti depuis l'enregistrement est retiré au chargement ; le moteur complète le cinq automatiquement. Le plan enregistré n'est pas modifié.
- Avant-match : le rapport de l'analyste propose « Plan de jeu pour ce match » pour charger un plan sans changer de page.
- Moteur : `src/moteur/plansTactiques.ts` (testé), stocké dans `ligue.plansTactiques` / `ligue.planActif`.
- G-League : un joueur envoyé en G-League disparaît de la page Tactique (terrain, rotation, minutes, fin de match) et sort de ma tactique ; il revient dès qu'il est rappelé. Les plans de jeu le comptent comme indisponible et le retirent au chargement.
- Tactique : le banc (« Cinq de départ et minutes ») et le tableau Rotation sont classés par minutes jouées (titulaires d'abord dans le tableau) ; sans minutes réglées, par note.

### All-Star break et dates clés
- Calendrier : un All-Star break de 6 jours sans aucun match de saison régulière vers 70 % de la saison, avec le All-Star Game au 4e jour. On garde 82 matchs par équipe et la trade deadline reste avant la pause. Ça s'applique aux calendriers générés à partir de maintenant (nouvelle partie ou nouvelle saison) ; les anciens calendriers gardent le calcul à 70 %.
- `jourAllStar` trouve le milieu de la pause dans le calendrier. Nouvelle fonction `pendantPauseAllStar`.
- Toute simulation (Continuer, un jour, une semaine, un mois, jusqu'à la fin de la phase, jusqu'à une date) s'arrête aux dates clés (`arretCalendrier`) : veille de la trade deadline, début de l'All-Star break, jour du All-Star Game.
- Palmarès joueur (fiche, aperçu, fiche de retraité) : « Rising Stars (match des rookies) » avec l'année et le camp (rookies/sophomores), « MVP du Rising Stars », participants aux concours à 3 points et de dunk (en plus des vainqueurs). Les remplaçants des blessés comptent comme All-Stars. Testé (`palmaresJoueur.test.ts`).
- Statistiques de la ligue : la catégorie 3 pts devient « Paniers à 3 pts inscrits », classée au total de la saison (pas à la moyenne, sans minimum de matchs), avec la moyenne entre parenthèses. Fonction `totalSaison`, option `total` dans `CATEGORIES`.
- Play-in et playoffs : têtes de série affichées en badge (composant `Seed`) dans le tableau des séries, au play-in, en Finales (« 1 Est ») et sur chaque ligne de match de play-in / playoffs de la saison en cours.

### Prolongations de contrat
- Mes joueurs peuvent être prolongés à partir de 2 saisons de la fin de leur contrat (pas les two-way). La négociation se fait dans la carte « Contrat » de la fiche joueur : demande de l'agent, salaire, 1 à 5 ans, réaction probable en direct, bouton Proposer.
- Logique de valeur : la même que la free agency (`demandeInitiale` sur la saison où démarre le nouveau contrat, `evaluerOffre`), avec la fidélité et le moral en plus. Un joueur mécontent demande plus cher. La demande est plafonnée au contrat max. Un joueur qui a demandé son transfert refuse. Après 3 refus, il coupe la discussion pendant 30 jours.
- Une fois signée, la prolongation est enregistrée sur le contrat (`contrat.prolongation`) et devient le nouveau contrat à la fin de l'ancien (`finsDeContrat`) : le joueur ne passe pas par la free agency. Elle suit le joueur s'il est échangé.
- Page équipe (onglets Aperçu et Effectif) : carte « ✍️ Contrats à prolonger » avec la fin de contrat, la demande et un bouton Négocier.
- Moteur : `src/moteur/prolongations.ts` (testé).
- Options de contrat :
  - La prolongation peut mettre la dernière année en option joueur (le joueur aime) ou en option équipe (il aime moins), même effet que dans `evaluerOffre`. Il faut au moins 2 ans pour une option.
  - Les options sont maintenant vraiment traitées à l'intersaison (`optionsDeContrat`, avant `finsDeContrat`). Option joueur : il la refuse s'il vaut plus de 110 % de son salaire sur le marché (sauf à 34 ans et plus). Option équipe : je décide sur la fiche (« Lever » / « Refuser », levée par défaut) ; l'IA la lève si le joueur vaut au moins 85 % de son salaire. Si l'option est refusée, il devient agent libre (Bird rights conservés).
  - La fiche prévient quand une option joueur risque d'être refusée.
- Playoffs tour par tour : le bouton de fin de phase devient « Fin du 1er tour », « Fin des demi-finales de conférence », etc., et simule seulement le tour en cours. Toute simulation (Continuer, une semaine…) s'arrête à la fin de chaque tour, même quand je suis éliminé, et ouvre le tableau des playoffs (`tourEnCours`, arrêts dans `arretCalendrier`, testé dans `playoffsTours.test.ts`).
- Palmarès joueur : un joueur classé 2e à 5e d'un award individuel (MVP, DPOY, ROY, 6e homme, MIP) voit une ligne « Top 5 MVP » (etc.) avec l'année et son rang, par exemple « 2026-27 (3e) ». Le vainqueur garde sa ligne de titre.
- Palmarès joueur, leaders statistiques des saisons terminées (calculés à partir de `ligue.carrieres`, avec au moins 79 % des matchs) :
  - Points, rebonds, passes : « Meilleur marqueur / rebondeur / passeur de la saison » pour le 1er, et « Top 5 au scoring / au rebond / aux passes » avec le rang et la moyenne pour les 2e à 5e.
  - Interceptions, contres, paniers à 3 pts (au total) : seulement le 1er.
  - L'archive de saison garde désormais le total de paniers à 3 pts (`LigneCarriere.tpm`), donc le titre à 3 pts compte à partir des saisons archivées maintenant.
- Cérémonie des awards : nouvel ordre 6e homme, MIP, ROY, Coach, GM, DPOY, **MVP**, puis All-Rookie, All-Defensive et All-NBA (les équipes All-NBA suivent le classement du MVP).
- Draft :
  - Correction des rangs. `majBigBoard` recalculait `rangExperts` chaque semaine sans retrier la liste, donc la draft affichait les prospects dans l'ordre du premier classement, avec les numéros du dernier. La liste est maintenant triée à chaque mise à jour, et `prospectsDisponibles` trie par rang, ce qui corrige aussi les anciennes sauvegardes. Le « Big board des experts » prend les 30 vrais premiers.
  - Tri par note ou par potentiel. Pendant la draft, on clique sur les en-têtes « Rang / Note est. / Pot. est. » (estimations de mes recruteurs). Sur le Big Board, des boutons « Rang du big board / Meilleures notes / Meilleurs potentiels » permettent de trier selon mes recruteurs ou selon les experts.
- Joueurs de la ligue (Club → 🔎 Joueurs de la ligue) : la liste de tous les joueurs.
  - Recherche par nom (sans tenir compte des accents) et filtres : poste, équipe (toutes, autres équipes, la mienne, agents libres, une équipe précise), âge, note minimum, type de contrat.
  - Tri en cliquant sur les colonnes : note, potentiel (celui que voit mon staff), âge, salaire, années de contrat, stats de la saison (Pts / Reb / Pas). Les filtres restent en place quand on revient sur la page.
  - Bouton ➕ sur chaque joueur pour le mettre dans l'**échange en préparation**, sans attendre une proposition de l'IA. Le même bouton existe sur la fiche joueur (« ➕ Mettre dans l'échange »). Mes joueurs vont dans « Tu envoies », ceux d'une autre équipe dans « Tu reçois ». Ajouter un joueur d'une autre équipe change de partenaire : ce qu'on demandait à l'ancienne équipe est retiré, ce que j'envoie reste.
  - L'échange en préparation (`src/ui/brouillonEchange.ts`) est partagé avec la page Échanges, qui le reprend à l'ouverture et le met à jour à chaque modification. Un encadré en haut de la liste résume l'échange en cours, avec « Ouvrir l'échange » et « Vider ». La page Échanges a un bouton « 🔎 Chercher dans tous les joueurs ».
- Équilibrage des classes de draft (rookies trop forts) :
  - Les classes ont un niveau. Environ 3 sur 10 sont faibles, 5 moyennes et 2 fortes, avec un peu de variation autour.
  - L'échelle des notes baisse. Dans une classe moyenne, le n°1 vise 76 (au lieu de 80), le n°3 74, la loterie autour de 70 et la fin du 1er tour vers 63. Sur 200 classes simulées, le meilleur rookie a 77 en moyenne, et un rookie à 80 ou plus n'arrive qu'environ une draft sur cinq.
  - Le potentiel est plafonné à **95** pour tous les rookies (`POTENTIEL_MAX_ROOKIE`), générationnels compris. Au-delà de 86, il est compressé : environ une classe sur neuf a un 90 ou plus.
  - Les générationnels deviennent plus rares : environ une draft sur quinze au lieu d'une sur dix. Ils ont 80 à 83 de note et 93 à 95 de potentiel.
  - Anciennes sauvegardes : `reequilibrerClassesEnCours`, appelée dans `migrerLigue`, corrige une seule fois la classe en cours si sa draft n'a pas commencé. Ce sont les mêmes joueurs dans le même ordre : leur note baisse de l'écart entre l'ancienne et la nouvelle échelle à leur rang, leur potentiel garde la même marge puis suit les nouveaux plafonds, et les estimations des experts sont décalées d'autant. Le drapeau `reequilibree` est posé sur `ClasseDraft`.
- Rapport de l'analyste (tableau de bord et avant un match en direct) : sous le choix du plan de jeu, un nouveau bloc.
  - « 🗣️ Le conseil de ton assistant pour ce match » (`src/moteur/conseilTactique.ts`) : il recommande un rythme, une attaque, un volume de tirs à 3 pts, une défense et une prise à deux, chacun avec une phrase d'explication. Le conseil dépend de l'écart de niveau, de la vitesse, de l'adresse, de la polyvalence, des manieurs de balle et de la tactique probable de l'adversaire. Les raisons suivent les contres tactiques du moteur de match. Un bouton « Appliquer ses conseils » ne touche pas au cinq ni aux minutes.
  - « 🎛️ Ta tactique pour ce match » : des menus pour le rythme, l'attaque, les tirs à 3 pts, la défense et la prise à deux. Le choix de l'assistant est marqué ✓, et « conseil : … » s'affiche quand on choisit autre chose. La tactique reste en place pour les matchs suivants.
  - Les estimations des experts (`potVue`) et les fourchettes des recruteurs (`Fourchette`) sont aussi plafonnées à 95. Vérifié sur la sauvegarde LVG 2028 (jour 29) : la classe 2028 passe de 3 potentiels à 90 et un rookie à 82 de note à aucun potentiel au-dessus de 86 et un n°1 à 78. Exemple : Amari Fields passe de 82/90 à 78/86, et l'estimation des experts de 99 à 95.

### Records (ligue, joueurs, franchises) et évolution du coach

- **Records de la ligue** (NBA → 🏅 Records) : sur un match (pts, reb, ast, int, ctr, 3 pts), sur une saison (moyennes), en carrière (totaux), équipes (points marqués/encaissés par match, victoires, défaites, séries, plus gros écarts) et titres/trophées (équipes et joueurs les plus titrés, MVP, MVP des Finales…).
- Les records sur un match sont suivis à partir du début de la partie (`ligue.records`, mis à jour après chaque match ; un nouveau record de la ligue fait une actu). Les records saison/carrière se calculent depuis `carrieres` et les bilans archivés.
- La saison en cours n'entre dans les « meilleures saisons » (joueurs et points par match d'équipe) qu'à partir de la mi-saison ; les séries comptent tout de suite.
- **Fiche joueur** : carte « Records perso » (meilleur match dans chaque stat, meilleure saison).
- **Fiche équipe** : onglet « Records » de la franchise (meilleure/pire saison, meilleurs scoreurs et passeurs all-time et sur une saison, meilleurs matchs, titres).
- **Coach** : notes remises à 70 partout (migration des parties où tout était à 60). Les notes évoluent à chaque fin de saison selon les résultats : tactique (victoires vs attendu, playoffs), motivation (moral du vestiaire), développement (progression des jeunes), négociation (échanges et signatures), détection (réussite des choix de draft). Progression lente avec fractions cumulées, plus dure près de 90, baisse légère après 58 ans, bornes 30–90. Historique et explication dans « Mon coach ».
- Parties déjà commencées : réputation et popularité du GM mises une fois au maximum de l'échelle (100), à la demande du joueur (drapeau `coach.notorieteMax`).

### Vote All-Star réel et All-NBA équilibrées

- **Titulaires All-Star** comme en NBA : dans chaque secteur (arrières / intérieurs), rang au vote des fans (50 %), des joueurs (25 %) et des médias (25 %) ; le score pondéré le plus bas gagne, les fans départagent. 2 arrières + 3 intérieurs. Les rangs de chaque titulaire sont affichés sur la page All-Star.
- Fans : stats, bilan et popularité (notoriété, sélections passées, grand marché). Joueurs, médias et coachs (remplaçants) : mérite pur, sans popularité — production de la saison avec un bonus au scoring, un filtre « remarquable » (moins de 20 pts par match pénalise) et un poids fort du bilan de l'équipe (×0,45 + % victoires × 1,1).
- **All-NBA / All-Defensive** sans poste fixe mais équilibrées : 2 ou 3 arrières, 2 ou 3 intérieurs, 2 pivots au plus par équipe (fini les équipes à 3 pivots).

### Fil d'actus dans l'ordre, récompenses annoncées

- Bug corrigé : pendant l'intersaison, les news étaient rangées dans la saison suivante avec un jour de l'ancien calendrier (ex. jour 217), elles restaient donc en tête du fil et dans « Du jour » toute la saison. Elles sont maintenant rangées dans leur saison (`saisonCalendrier`), les parties existantes sont corrigées au chargement (`corrigerSaisonActus`), et le fil trie par ordre de publication réel.
- La une (Actualités et Magazine) est toujours récente : gros titre de moins de 10 jours (ton équipe d'abord dans le magazine), sinon article important des 3 derniers jours.
- Joueurs de la semaine, joueurs du mois et rookies du mois : une news à chaque désignation (le mois fait la une, ou dès qu'un de tes joueurs est élu) et une notification « récompense » quand c'est un de tes joueurs.
- Page All-Star avant l'annonce : cinq projeté selon le vote combiné (rangs fans / joueurs / médias), puis le vote des fans.
- Test de draft assoupli (le n°1 d'une classe faible peut être sous 70), il bloquait la publication du site.
- Formule de production des votes (MVP, All-NBA, All-Star, MVP ladder, prévisions) : un point vaut 1,2 et une passe 1,0 (avant : 1 et 1,4), rebond 0,9 inchangé. Décision du joueur : pas de bonus « leader de l'équipe », seules les stats et le bilan comptent.
- All-Star : un sélectionné n'est remplacé que s'il ne sera pas rétabli le jour du match (`absentAllStar`) ; un joueur qui guérit ce jour-là ou simplement mis au repos par son équipe y va.
- Bug corrigé : les 2 jokers des remplaçants All-Star sont les deux meilleurs restants (avant, un arrière écarté parce que les places d'arrières étaient prises n'était jamais reconsidéré). Sauvegarde du 13/12 recalculée : `sauvegardes/nba-gm-LVG-2028-2026-12-13-allstar-corrige.json`.
- Correction : réputation et popularité du GM ramenées à 75 (le joueur voulait 75, pas le maximum), une seule fois (`coach.notoriete75`).
- Classements (conférences, ligue, divisions) : colonnes points marqués et encaissés par match visibles partout (aussi sur mobile), dans l'ordre V, D, %, écart, pts marqués, pts encaissés, diff., 10 derniers, série, puis dom./ext./conf./div.
- All-Star break : pendant une longue coupure (4 jours ou plus sans match), repos tous les jours sauf la veille de la reprise (entraînement) ; tes All-Stars ne récupèrent pas la veille et le jour du All-Star Game.
- Ville du All-Star figée une fois choisie (`ligue.hotesAllStar`) : elle dépendait de la graine du jour et changeait d'un jour à l'autre (page All-Star et calendrier pouvaient différer). La page All-Star distingue la prochaine édition de l'édition précédente.

### Grands moments en plein écran, MVP des finales de conférence

- **Annonces plein écran** (`annonces.ts`, `AnnonceEcran.tsx`) : le jour du All-Star, au début des playoffs et au début des Finales NBA, un écran animé s'affiche où que tu sois, même pendant une simulation (elle s'arrête). Boutons « Entrer dans la salle » (page All-Star, le week-end commence), « Entrer en playoffs », « Place aux Finales », ou « Plus tard ». Chaque annonce n'apparaît qu'une fois par saison (`ligue.annoncesVues`).
- **MVP des finales de conférence** (trophées Larry Bird à l'Est, Magic Johnson à l'Ouest) : meilleur joueur de l'équipe qualifiée sur la série, même calcul que le MVP des Finales. News, notification si c'est ton joueur, affichage dans la série, palmarès du joueur, historique de l'équipe et page Histoire.
- MVP des Finales : production cumulée sur la série (1,2·pts + 0,9·reb + passes + 1,8·int. + 1,5·contres − 1,4·balles perdues) du meilleur joueur du champion. Calcul automatique, pas de vote.
- Page All-Star : l'édition passée n'est plus affichée en grand quand une nouvelle saison commence. Les éditions précédentes sont dans une liste repliée, on clique pour voir les résultats.

### Play-in, série en cours, retraites annoncées, badge All-Star

- **Play-in** : annonce plein écran au début du play-in (les 4 affiches), puis, quand il est fini, ses résultats s'affichent avant l'annonce des playoffs (« Voir le tableau des playoffs »). Sur la page Playoffs, le play-in passe en premier tant que les séries n'ont pas commencé.
- **Tableau de bord en playoffs** : la série en cours (« Demi-finale de conférence vs Nuggets : tu mènes 3-1 ») et le numéro du prochain match. La date du bandeau affiche l'année.
- **Fiche joueur, onglet Stats** : la ligne « Référence réelle » est retirée, seules les stats de la partie restent.
- **Retraites** : chaque été, un article « Ils raccrochent » liste toutes les retraites (et les départs à l'étranger), les plus grandes carrières en tête. Les articles individuels ont un vrai texte. Tes joueurs qui raccrochent arrivent en message. Les cérémonies de maillot programmées sont annoncées tout de suite.
- **Maillots de ton club** : un message te prévient quand un ancien joueur peut être honoré (Mon équipe › Club). La carte explique la règle tant qu'il n'y a personne (3 saisons au moins chez toi, ou légende du club).
- **Badge All-Star** : petite étoile dorée à côté du nom de tout joueur déjà All-Star (avec le nombre de sélections), partout où un nom de joueur apparaît. Les favoris passent de l'étoile au cœur ♥.
- **Messages** : chaque MVP ladder arrive en message. Un bouton principal mène à la bonne page : le bon onglet des récompenses (semaine, mois, rookie), l'onglet Club, ou l'article d'origine. Le joueur cité dans une transaction est le bon.

### Nouveau calcul du MIP (validé avec le joueur)

- Points gagnés par tranches : 0,8 par point sous 12 pts, 1 de 12 à 18, 1,25 au-delà (passer de 15 à 25 pts est plus dur que de 5 à 15). Rebonds et passes 0,47, interceptions et contres 1,2 chacun, adresse inchangée.
- +5 % pour une toute première sélection au All-Star la saison du MIP.
- Classement de l'équipe : ×1,08 dans le top 6 de la conférence, ×1 de 7 à 10, ×0,92 au-delà (départage sans voler le trophée).
- Stars déjà installées : aucune pénalité jusqu'à 22 pts l'an dernier ; dès 23 pts, le joueur ne garde que 10 % de son score, puis 2,5 % de moins par point (minimum 2 %).
- Écartés après discussion : bonus « devient titulaire » et bonus « devient meilleur marqueur de son équipe ».

### Habitudes de tir cohérentes avec les notes

- Bug : un prospect copiait les habitudes de tir d'un vrai joueur « modèle » ; Trey White (ailier, 76 à 3 pts) avait copié un joueur qui ne tirait jamais à 3 pts et n'en tentait aucun.
- Les prospects prennent maintenant surtout la part de tirs à 3 pts que leur note laisse attendre (`part3Attendue` : environ 37 % pour un extérieur à 76, moins pour un ailier fort ou un pivot).
- Chaque été, la part de 3 pts suit l'évolution de la note à 3 pts, et ne descend jamais sous la moitié de la part attendue.
- Parties existantes corrigées une fois au chargement (`correctifs: ['part3']`) : Trey White tente maintenant environ 37 % de ses tirs à 3 pts.

### Projets du joueur : retraite envisagée et après-carrière (façon FM)

- Nouvelle carte « Projets » sur la fiche du joueur (onglet Aperçu), calculée dans `src/moteur/projets.ts`.
- **Retraite** :
  - Avant 29 ans : « Ne pense pas à la retraite ».
  - Ensuite, on fait vieillir le joueur saison après saison avec la même chance de retraite que l'été (âge, longévité, niveau, contrat). On affiche l'année où il a plus d'une chance sur deux d'avoir raccroché : « Retraite envisagée vers 2030 (à 38 ans) ». Le niveau baisse dans la projection : rien jusqu'à 30 ans, −1,5 par an de 31 à 33, −2,5 ensuite. La projection bouge chaque saison.
  - Plus d'une chance sur deux cette saison : « Envisage d'arrêter à la fin de la saison ».
  - Contrôle sur 6 saisons simulées : la retraite réelle tombe à ±1 an de l'année annoncée dans la grande majorité des cas.
- **Tournée d'adieu** :
  - En début de saison, une star (3 All-Star, 2 titres ou 82+ de note) qui envisage d'arrêter l'annonce environ 2 fois sur 3. Cela donne une news importante : « X annonce que ce sera sa dernière saison ».
  - L'annonce est gardée dans `ligue.dernieresSaisons`, et il prend sa retraite à coup sûr à la fin de la saison.
- **Message** : quand un de mes joueurs envisage d'arrêter à la fin de la saison (ou annonce sa tournée d'adieu), je reçois un message en début de saison avec un bouton vers sa fiche.
- **Après-carrière** :
  - Le projet vient du caractère (QI, leadership, éthique) et du palmarès, avec les mêmes formules que les reconversions. Il est déterministe : il ne change pas d'un affichage à l'autre, seulement quand la carrière évolue.
  - Métiers possibles : entraîneur, assistant ou développement, GM, dirigeant, consultant télé. Hors basket : famille, affaires, fondation.
  - Le projet est vague chez les jeunes (« Pas encore d'idée précise »), se dessine entre 26 et 30 ans, puis devient arrêté.
- **À la retraite**, le joueur suit son projet 8 fois sur 10 (`reconversions`). Sinon, c'est le tirage habituel. Les légendes gardent leur voie connue.

### Awards revus avec le joueur : 6e homme, MVP, DPOY

- **6e homme** :
  - Pour être éligible : remplaçant (titulaire moins d'un match sur deux), au moins 10 pts et 15 min, dans une équipe du top 10 de sa conférence (play-in compris).
  - Petit bonus ×1,08 pour une équipe du top 6.
  - Le score repose surtout sur les points (1,5 par point). Rebonds (0,45) et contres (0,8) pèsent moins qu'ailleurs.
  - Aucune pénalité de minutes : dès 15 min par match, on a les mêmes chances qu'un remplaçant à 22 min.
  - Sur la saison 2027-28 de Manaf, plus aucun finaliste n'est à 6-9 pts : Klay Thompson, Miles Bridges et Dillon Brooks.
- **MVP** :
  - Les points pèsent un peu plus : production + 0,3 × points, avant la puissance 1,5.
  - Sur la même saison, Shai (29,3 pts, 2e de l'Ouest) passe devant Jokić (22,5/11,1/8,5, 1er), et Cunningham est 2e.
  - Le minimum de matchs reste à 79 % de la saison (65 sur 82 ; 49 sur 62 ; 81 sur 102).
- **DPOY** :
  - La note de défense n'est plus regardée du tout : seulement l'impact (points encaissés avec et sans lui, poids 0,55 → 0,7), les stats défensives et les minutes.
  - La défense de l'équipe pèse un peu moins (0,8 → 0,6), sans disparaître : le DPOY vient d'une des meilleures défenses.
  - Sur la même saison, Wembanyama, Naz Reid et Kalkbrenner sont au coude-à-coude.

### Pas de spoiler avant la cérémonie, bouton retour flottant, records des playoffs

- **Awards secrets jusqu'à la cérémonie** :
  - `awardsPublies` cache les awards de la saison qui vient de finir tant que la cérémonie n'est pas terminée (ou passée). C'est utilisé par le palmarès des fiches joueurs, l'aperçu au survol, `palmaresDe` et l'Histoire.
  - Les messages « X élu : … » pour mes joueurs partent à la fin de la cérémonie (`publierAwards`, sans doublon) et non plus dès la fin des playoffs.
- **Bouton retour flottant** :
  - Rond ←, toujours visible en bas à gauche du contenu dès qu'on peut revenir en arrière ; sur mobile, juste au-dessus de la barre du bas.
  - Plus besoin de remonter en haut de la page.
- **Records des playoffs** :
  - Les records sur un match sont tenus séparément : la racine pour la saison régulière (et le play-in), `records.po` pour les playoffs.
  - Une partie existante passe en version 3 au chargement : chaque perf déjà enregistrée est rangée selon sa phase, et les matchs de playoffs de la saison en cours sont recomptés.
  - Un record battu en playoffs donne une news « Record des playoffs ».
  - Les meilleurs parcours en playoffs (moyennes, 6 matchs au moins) et les totaux en carrière en playoffs viennent des carrières archivées (`po`, qui garde maintenant aussi interceptions, contres et 3 pts) et de la saison en cours.
  - Un choix « Saison régulière / 🏆 Playoffs » est ajouté sur la page Records de la ligue (match, saison, carrière, équipes), sur les records de chaque franchise et sur les records perso de la fiche joueur.

### Étoiles All-Star de la partie seulement, export Android réparé

- Le badge ★ à côté des noms ne compte plus que les sélections au All-Star **dans la partie** (le vrai palmarès d'avant la partie n'y entre plus). Le palmarès réel reste visible dans la fiche, et compte toujours pour le Hall of Fame et la popularité au vote.
- **Export sur l'appli Android** : l'appli se fermait.
  - Cause probable : la sauvegarde (~10 Mo) était envoyée d'un seul bloc au téléphone, deux fois de suite, ce qui dépassait la mémoire de l'appli.
  - Maintenant, le fichier est écrit par morceaux de 256 Ko dans le cache, sans couper un caractère. Le téléphone le copie ensuite lui-même dans Documents › NBA-GM (sinon, écriture par morceaux là aussi).
  - `android:largeHeap` est ajouté dans le manifeste ; il prend effet avec le prochain APK.

### Progressions : plus de point retiré après coup

- **Avant** : une fois les évolutions de l'été faites, la ligue « recalait » les notes en enlevant un point à une partie du top 300 si le niveau moyen avait monté. Exemple : Sharpe, après une grosse saison, finissait à −1.
- **Test sur 10 saisons** (top 150 / top 10 / joueurs 90+ / points par équipe et par match ; au départ 81,2 / 91,8 / 6) :
  - sans aucun recalage : 83,2 / 94,6 / 20 / 121,9. Les notes s'emballent.
  - avec l'ancien recalage : 81,4 / 94,1 / 15 / 112,3.
  - avec le nouveau système (2 graines) : 82,1 / 92,5 / 14 / 118,4 et 82,0 / 91,8 / 12 / 118,1.
- **Nouveau système** (`progression.ts`) :
  - Correction douce **dans** l'évolution de chaque joueur (`correctionNiveau`) : si la ligue est plus forte que la référence de départ, chaque évolution perd un peu (au plus 1,2 point), et l'inverse si elle est plus faible.
  - Plus on est haut, plus monter est dur : une progression est multipliée par 0,75 à partir de 85, par 0,5 à partir de 88 et par 0,3 à partir de 92.
  - Une **grosse saison** (perf > 0,15, assez de temps de jeu, 29 ans ou moins) ne peut plus finir en baisse.
  - Le recalage d'après-coup ne sert plus que de sécurité : il ne se déclenche que si le niveau dépasse la référence de plus de 2 points (`DERIVE_MAX`), et ne touche jamais un joueur qui vient de progresser.
- Observation à suivre (non traitée) : le nombre de joueurs à 75+ baisse avec le temps (203 → ~160), quel que soit le système. C'est un problème de profondeur des effectifs, pas des progressions.
- Sauvegarde LVG 2029 : l'été 2028 a été rejoué avec ce système. Chaque joueur est remis à sa note d'avant l'été, puis on refait son évolution avec les stats de la saison 2028. Sur 636 joueurs, on passe de 199 baisses à 162. Shaedon Sharpe est mis à 83 de note et 86 de potentiel, à la demande de Manaf.
- **Gros bonds des jeunes freinés** (demande de Manaf : Nolan Traoré +6 en atteignant d'un coup son potentiel, c'était trop) :
  - au-delà de +4, chaque point compte environ trois fois moins ;
  - sans grosse saison (perf ≤ 0,15), +4 au plus ;
  - on ne comble pas plus de 70 % de sa marge (potentiel − note) en un été. Avec 6 de marge, ça fait +4.
  - +5 reste possible pour une grosse saison avec beaucoup de marge ; +6 ou +7 seulement sur un « énorme été de travail » (2 % des jeunes qui jouent et réussissent).
  - Sur 10 saisons simulées : 2 à 14 joueurs à +4 par été, 0 à 3 à +5, aucun à +6 ; le niveau du top 150 reste entre 81,3 et 81,8.
- Sauvegarde LVG 2029 rejouée avec cette règle : Traoré 75 → 79.
- Réglages à la main demandés par Manaf : Sharpe 83 (pot. 86), Risacher 78, Beringer 80 (pot. 80), Isaiah Jackson 74, Jordan Poole 77, Grayson Allen 75.
- **Profondeur de la ligue protégée** (demande de Manaf : trop de baisses, et la profondeur fondait) :
  - Diagnostic sur 10 saisons : le haut restait stable, mais les joueurs classés 151 à 300 passaient de 73,5 à 70,9 de moyenne, et les 75+ de 203 à 155. Il y avait plus de 200 baisses par été. Les jeunes (23 ans et moins) ne prenaient que +0,8 en moyenne.
  - Correction séparée pour chaque joueur (`correctionJoueur`) : les 82+ suivent le niveau du top 150 (référence de départ), les 77 et moins suivent la profondeur (`niveauProfondeur`, référence 73,5), avec un passage progressif entre les deux. Le freinage anti-inflation ne pénalise donc plus les joueurs de rotation.
  - Jusqu'à 27 ans, une saison dans la norme avec un vrai rôle ne fait plus reculer.
  - Les jeunes qui jouent peu progressent un peu plus (`0,4 + 0,6 × temps de jeu` au lieu de `0,25 + 0,75 ×`).
  - La correction du haut de la ligue est un peu plus ferme (0,8 × l'écart au lieu de 0,5).
  - Sur 10 saisons, 2 graines : top 150 à 81,7-81,8 (départ 81,2), top 10 à 91,0-91,5 (91,8), profondeur à 72,9 (73,5), 75+ à 189-195 (203), 90+ à 7-8 (6). Il reste environ 180 baisses par été, dont 75 % chez les 31 ans et plus (déclin naturel). Les 27 ans et moins ne baissent presque plus.
  - À surveiller : les points par équipe et par match montent à 117-122 selon les saisons (vraie NBA : environ 115).

### Points par match tenus entre 115 et 119

- **Problème** : les points par équipe montaient jusqu'à 120-122 avec les saisons (vraie NBA : environ 115 ; Manaf vise 115-119, idéalement 117-118). L'attaque pèse 3 à 4 fois plus que la défense dans la réussite des tirs, et les notes étaient prises en valeur brute : quand la ligue progresse, les pourcentages montent.
- **Tirs jugés par rapport à la ligue** (`etalonLigue`, match.ts) : on mesure l'écart des 300 meilleurs avec le début de partie pour le tir à 3 pts, le mi-distance, la finition, la défense extérieure et intérieure, le contre, la passe et la note générale. Chaque attribut est jugé avec cet écart retiré. Un bon shooter reste au-dessus des autres, mais l'efficacité moyenne de la ligue ne gonfle plus.
- **Volume à 3 pts** : si toute la ligue s'est mise à tirer de loin (part moyenne des tirs à 3 pts), la sélection de tirs est un peu ramenée (±15 % au plus).
- **Thermostat** (`ajustementPoints`) : après 60 matchs de saison régulière, si la moyenne de la saison s'écarte de 117,5, la réussite s'ajuste un peu (0,3 % par point d'écart, ±2 % au plus). Le calcul se fait uniquement à partir de l'état de la partie, sans cache, pour qu'une partie rechargée continue à l'identique.
- **Base un peu plus basse** : 63,55 % au cercle, 43,6 % à mi-distance, 38,1 % à 3 pts.
- **Correctif** : une possession ne peut plus dépasser la fin du quart-temps (quelques secondes de temps de jeu en trop dans certains matchs).
- **Sur 10 saisons, 3 graines** (30 saisons) : de 114,8 à 118,9 points, environ 117 en moyenne. FG 46-47 %, 3 pts 36-37,5 % (38-44 tentés), lancers francs 19-20, rebonds 46-48, passes 26-28, balles perdues 14.
- **Tests** : deux seuils de tests trop serrés (ils dépendaient du tirage) ont été mesurés et élargis.
  - Équipe affaiblie qui gagne : environ 10 % sur 6 000 matchs ; le test passe à 1 000 matchs avec un seuil de 7 %.
  - Titulaires blessés longtemps : 5 à 16 par saison ; le seuil passe à 4.

### Page « Équipes de la ligue » et effectifs à 16

- **Nouvelle page Club › 🏀 Équipes de la ligue** (`ListeEquipes.tsx`) :
  - Les 30+ franchises sont rangées par statut : 🏆 Contenders, ⚔️ Challengers, ⚖️ Entre-deux, 🧱 En reconstruction. C'est le même statut que celui utilisé par les GM de l'IA pour juger un échange (`statutEquipe`).
  - Pour chaque équipe : note, bilan, meilleur joueur et franchise player, âge moyen des 8 meilleurs, masse salariale, place sous le cap (ou dépassement), situation (sous le cap, taxe, aprons) et nombre de contrats.
  - Un bouton « Toutes » affiche une seule liste. On peut trier par note, bilan, masse salariale, place sous le cap ou jeunesse.
- **Effectif maximum : 16 contrats standard** au lieu de 15 (les two-way ne comptent pas). La règle est centralisée dans `EFFECTIF_MAX` (contrats.ts) et vaut pour la free agency, les échanges, l'IA et le début de saison.
- **Test des finances** : borne de revenus passée de 520 à 560 M$. Un gros marché qui va en finale de conférence dépasse 520 M$ (matchs à domicile en plus).

### Mode Commissaire — étape 1 : le siège de la ligue

- **Nouveau mode de jeu** (au choix en créant une partie) : 🏛️ Commissaire de la NBA. Tu n'as aucune équipe et tu diriges la ligue depuis le siège. Point de départ : la NBA d'aujourd'hui (2026-27), difficulté normale.
- **Moteur sans équipe** : `equipeJoueur = ''` et `ligue.mode = 'commissaire'`.
  - Pas de présaison, de conférences de presse, de rendez-vous avec le proprio ni de bilan de coach.
  - Les messages d'équipe sont filtrés : en mode Commissaire, seuls arrivent ceux du siège (nouvelle catégorie 🏛️) et ceux de la ligue.
  - Il n'y a plus d'action obligatoire. Draft, free agency et été se jouent comme d'habitude, toutes les équipes sont gérées par l'IA. Des saisons complètes ont été simulées sans erreur.
- **Le siège** (`siege.ts`) : neuf départements, chacun avec son directeur.
  - Les départements : cabinet (chef de cabinet), opérations basket, arbitrage, finances, médias et droits TV, calendrier et événements, international, juridique et syndicat, communication.
  - Chaque directeur a un nom, un âge, un parcours, une personnalité (prudent, audacieux, diplomate, franc, innovant), une compétence, un moral, un salaire et un contrat.
  - On peut le prolonger, le remercier (indemnité) ou recruter un des 3 candidats du poste (renouvelés chaque été). Un poste vacant est tenu par intérim, en moins bien.
  - Le budget du siège (45 M$ par an) paie les salaires et les missions.
- **Dossiers** : les directeurs apportent les dossiers avec leur recommandation et leur avis.
  - La recommandation dépend de leur compétence (un directeur moyen se trompe plus souvent) et de leur personnalité.
  - Chaque option affiche ses effets attendus en flèches. Sans décision à l'échéance, le cabinet applique la recommandation.
  - Un directeur dont on ignore l'avis perd le moral ; trop bas, il démissionne.
  - Liste des dossiers : affiches de Noël (les matchs sont vraiment déplacés au 25 décembre quand c'est possible), match délocalisé (Paris, Londres, Mexico…), ville hôte de l'All-Star dans 2 ans (vraiment appliquée), bagarres (vraies suspensions), polémiques d'arbitrage (après un match serré), tanking, star au repos un soir de match télévisé, paris sportifs, partage des revenus, taxe de luxe, offre de streaming, diffuseur national, NBA Cares, critique des arbitres par une star, plan Afrique (BAL), propriétaires de clubs européens (projet NBA Europe), santé des joueurs avec la NBPA (moins de blessures dans toute la ligue si on accepte), revenus et plafond.
- **Missions** : on peut en confier une à chaque directeur.
  - Exemples : audit des finances, sponsors, formation des arbitres, droits TV à l'étranger, réseaux sociaux, rencontre avec le syndicat, sondage des propriétaires, étude NBA Europe, tournée Afrique/Asie, étude d'un changement de règle, calendrier optimisé, note de synthèse.
  - La réussite dépend de la compétence. Chaque mission se termine par un rapport.
- **Indicateurs** : audiences, propriétaires, joueurs (NBPA), image, arbitrage, popularité mondiale, plus les revenus de la ligue (12,4 G$ au départ).
  - Chaque semaine, ils évoluent vers une cible qui dépend du suspense du classement, de la compétence du département concerné et des projets.
  - Les départements agissent aussi seuls, avec de bons ou de mauvais coups selon leur compétence.
- **Agenda et rapports** : le chef de cabinet tient l'agenda (Opening Night, Noël, Global Game, deadline, All-Star, playoffs, Finales, draft, évaluation du Board, free agency, réunion des propriétaires, échéances des dossiers, fins de mission) et envoie chaque semaine un rapport (indicateurs, classement, stars blessées, actions des départements, ce qui t'attend).
- **Mandat** : 5 ans, avec une évaluation du Board chaque fin de saison (note sur 100, 50 = saison moyenne). Deux saisons sous 42 entraînent un vote de défiance. À la fin du mandat, il est renouvelé si la note atteint 50.
  - Test sur 5 saisons : en choisissant toujours la pire option, on est renvoyé au bout du mandat (44 à 55 par saison).
  - En suivant de bons conseils et en menant des missions : 69 à 74 par saison, et le mandat est renouvelé.
- **Réunion des propriétaires** : c'est le commissaire qui fixe l'ordre du jour (jusqu'à 3 règles, même en pleine saison pour l'été suivant). Le directeur juridique donne le pointage des voix avant le vote. Le poids politique dépend de la confiance des propriétaires et de la compétence du juridique. Une proposition rejetée coûte un peu de crédit.
- **Interface** : menu Siège (bureau, dossiers, agenda, rapports, équipe de direction, messages), Ligue (résultats, classements, équipes, joueurs, stats, playoffs, transactions, free agency, draft, progressions, All-Star, awards, records, histoire), Règles, Médias, International.
  - « Continuer » s'arrête à chaque nouveau dossier, au rapport de la semaine, aux rendez-vous de l'agenda et aux changements de phase.
- **Correctif** : la page Awards plantait avant la première cérémonie (aussi en mode GM).
- **Reste à faire (étapes suivantes)** : économie et convention collective (lock-out), droits TV et calendrier détaillé, expansion et déménagements pilotés par le commissaire, discipline et crises plus riches, NBA Europe (réunions avec les propriétaires européens, invitation de clubs), ligues africaines, scénarios.

### Mode Commissaire — étape 2 : audiences, droits TV, expansion pilotée, NBA Europe, NBA Africa

- **Audiences** (`moteur/audiences.ts`) : chaque équipe a une popularité (0-100 : marché, histoire, stars, résultats ; une « base de fans » qui grandit lentement avec les titres). Chaque match a une audience en millions de téléspectateurs : les chaînes nationales prennent les meilleures affiches du soir selon les lots des contrats TV, les autres passent en local / League Pass. L'audience dépend de la popularité, des stars, des bilans, des rivalités, du suspense, de la chaîne, de Noël et du tour de playoffs. Calibrage : ~1,5 M en moyenne nationale, 0,2-0,4 M en local, Finales ~9-15 M. Elle s'affiche dans le box score, dans le rapport de la semaine (top 5, moyenne, flop), et sur la page « Audiences et popularité » (tableau des équipes triable, plus grosses audiences de la saison, historique). La moyenne nationale fait bouger l'indicateur « audiences ».
- **Droits TV** (`moteur/droitsTV.ts`) : les vrais contrats de 2026-27. Aux États-Unis, ESPN/ABC (2,6 G$), NBC/Peacock (2,5 G$) et Prime Video (1,8 G$) jusqu'en 2036, chacun avec ses soirées, Noël, le play-in, les playoffs, les finales de conférence et les Finales. À l'étranger, un contrat par marché (Tencent en Chine, Sportsnet au Canada, beIN en France, Sky au Royaume-Uni, DAZN…), et trois marchés sans diffuseur (Brésil, Inde, Moyen-Orient). La satisfaction de chaque diffuseur suit ses audiences par rapport à l'objectif. Appels d'offres (dossiers des médias) : 2 saisons avant la fin aux États-Unis, la dernière saison à l'étranger, ou à la demande. On peut relancer les enchères (au plus deux fois). Il y a aussi des nouveaux venus (Netflix, YouTube, Apple, CBS, FOX…), un 4e lot streaming le dimanche, la prolongation anticipée d'un diffuseur ravi, la demande de baisse d'un diffuseur mécontent et la clause de sortie d'un diffuseur furieux. Les montants comptent dans les revenus de la ligue (hausse annuelle de 3 à 3,5 %), et la couverture des marchés pèse sur la popularité mondiale.
- **Expansion pilotée** (`moteur/expansionSiege.ts`) : en mode Commissaire, Seattle et Las Vegas visent 2027-28. Le commissaire fixe le droit d'entrée (4 / 5,5 / 7 G$, ou un report), choisit le groupe de propriétaires de chaque ville (fortune, solidité, ancrage local, risque d'image, salle), l'identité de Las Vegas (dossier ou création libre) et le réalignement (Memphis ou Minnesota à l'Est). Le Board vote ensuite et il faut les 3/4 des voix ; un rejet entraîne un nouveau vote la saison suivante. Une fois approuvée, l'expansion suit le circuit existant (`activerExpansion`, draft d'expansion). À la création d'une partie Commissaire, le choix d'expansion n'est plus proposé.
- **NBA Europe et NBA Africa League** (`moteur/liguesInter.ts`) :
  - Lancement : le projet est lancé depuis la page ou par un dossier. Le commissaire fixe les conditions (droit d'entrée, part des revenus pour la NBA, places permanentes).
  - Rencontres : 3 rendez-vous par semaine avec les propriétaires. Europe : 23 clubs, dont Londres, Manchester et Rome en nouvelles franchises. Afrique : 18 clubs, dont Lagos, Nairobi, Lomé, Kinshasa, Accra et Johannesburg. Chacun répond selon ses moyens, sa personnalité, sa fidélité à l'EuroLeague ou à la BAL, et l'effet d'entraînement.
  - Démarrage : on invite les clubs, puis on lance la ligue (12 clubs minimum en Europe, 10 en Afrique).
  - Saison : une journée par semaine, quarts de finale en 5 matchs, Final Four, palmarès.
  - Revenus et dossiers : la ligue rapporte des revenus annuels à la NBA et fait monter la popularité mondiale. Dossiers : contre-attaque de la ligue concurrente, club en faillite, candidat qui veut entrer.
- **Interface** : pages « Audiences et popularité » et « Droits TV » (Siège), « Expansion (pilotage) » (Ligue), « NBA Europe et NBA Africa » (International). Le bureau affiche un résumé des grands chantiers.
- Tests : `siegeEtape2.test.ts` (audiences, appel d'offres, expansion sur une saison, NBA Europe sur deux saisons).

### Ajustements (Messages, Afrique, droits TV)

- **Messages** : juste après « Mon bureau » dans la rubrique Siège.
- **NBA Africa League = projet de développement** : la NBA n'y gagne pas d'argent, elle investit (1, 3 ou 6 M$ par club et par an, droit d'entrée symbolique de 0 à 5 M$). Plus l'investissement est fort, plus les clubs modestes sont partants. Chaque saison : les clubs gagnent en popularité, en moyens et en revenus (suivis club par club), les académies forment des jeunes, les recruteurs NBA repèrent des prospects et une « révélation » fait la une. Effets : image, rayonnement mondial et joueurs en hausse, propriétaires un peu réticents (coût). Les anciennes parties passent automatiquement à ce modèle.
- **Droits TV** : les contrats en place (ESPN, NBC, Amazon et les contrats étrangers) se terminent après 2 saisons (2028 ; la France après 2027). Les appels d'offres s'ouvrent pendant la dernière saison d'un contrat, étalés (un nouveau tous les 8 jours à partir du jour 30, les plus gros d'abord). Durées proposées : 3 à 6 ans aux États-Unis, 2 à 4 ans à l'étranger. Les anciennes parties sont migrées (contrats de départ ramenés à 2028).
- **Menu Siège** : la page « 🏗️ Expansion » (pilotage Seattle / Las Vegas) est passée de la rubrique Ligue (fin de liste) au menu du Siège, après Droits TV.
- **Budget du siège** : 50 M$ par an (au lieu de 45), y compris dans les parties en cours.
- **Mon bureau** : une phrase explique les notes (0 à 100 = satisfaction ou confiance de chaque groupe, 50 = neutre) et chaque note a son explication sous la jauge.
- **Création d'une partie Commissaire** : le menu déroulant de l'expansion est de retour (« Pilotée par moi » par défaut, ou « déjà décidée » dès 2026-27 / en 2027-28, avec l'identité de Las Vegas et le choix de l'équipe qui passe à l'Est).
- **Loterie (Commissaire)** : c'est le commissaire qui procède au tirage sur la page Draft. Tirage dans les règles, ou « arrangé » en secret : il choisit qui obtient le n°1 (et les suivants s'il veut), le reste est tiré au hasard. L'annonce est la même, personne ne le sait.
- **Awards (Commissaire)** : les journalistes votent, le commissaire n'y touche pas. L'enveloppe des résultats arrive sur son bureau (« Résultats des votes des awards »). Il valide, puis choisit : cérémonie, ou communiqué de presse direct.
- **Droits TV** : au coup d'envoi de chaque saison, le département des médias ouvre un dossier pour les contrats à qui il reste un an (lancer les appels d'offres tout de suite, seulement le plus gros, ou attendre), et prévient pour ceux qui vivent leur dernière saison.
- **Vie perso du commissaire** : rubrique « 👤 Moi » dans le menu. Salaire de 10 M$ par an (+1 M$ par renouvellement de mandat), prime du Board selon la note (+10 % bonne saison, +25 % excellente), 8 M$ de départ. Le bien-être baisse quand les dossiers s'empilent ou que le Board gronde ; il pèse un peu sur l'image de la ligue. Vacances : le chef de cabinet tient la maison (pas de consigne d'entraînement) ; partir quand les propriétaires grondent agace le Board. Achats, placements, fondation, petits plaisirs comme en mode GM.
- **Menu Commissaire** : « 👔 Équipe de direction » devient une rubrique du menu, juste après Siège.
- **Menu Commissaire** : « 🏗️ Expansion » devient une rubrique du menu de gauche, juste avant International (pilotage Seattle / Las Vegas + draft d'expansion).

### Commissaire : calendrier, matchs à l'étranger, contrats de la direction

- **Calendrier de la saison** (`moteur/calendrierSiege.ts`, page « 📅 Calendrier de la saison » du Siège) : chaque été, le directeur du calendrier et des événements propose le calendrier complet (proposition n°1). Le commissaire le consulte équipe par équipe (back-to-backs, 4 matchs en 5 soirs, plus long déplacement, Opening Night), peut demander une autre version (priorité santé des joueurs / équilibré / compact, saison resserrée / normale / étalée) tant qu'aucun match n'est joué, déplacer un match à une autre date (±14 jours, les deux équipes libres, jamais 3 matchs en 3 soirs), puis valider. Sans validation, la proposition s'applique au premier match. Effet sur les joueurs selon le nombre de back-to-backs (référence ≈ 21 par équipe).
- **Matchs à l'étranger** (`moteur/etranger.ts`, page « ✈️ Matchs à l'étranger » d'International) : de 1 à 4 matchs par saison (2 par défaut, la NBPA grogne au-delà). Chaque saison, 5 à 10 villes candidates (parmi 17 : Paris, Londres, Mexico, Berlin, Madrid, Milan, Belgrade, Istanbul, Abu Dhabi, Tokyo, Manille, Shanghai, Melbourne, Lagos, Dakar, Rio, Johannesburg) avec leur demande, leurs revenus, leur effet mondial et la longueur du voyage. Le commissaire choisit la ville, puis l'affiche parmi celles qu'elle réclame (popularité, stars, joueurs du pays, rivalité) ; le directeur international conseille, sans rien imposer. Le match prévu entre les deux équipes est déplacé dans la fenêtre de la ville et se joue sur terrain neutre (pas d'avantage du terrain, lieu affiché sur le box score). Revenus pour la ligue, popularité mondiale, un peu de fatigue et de mécontentement des joueurs.
- **Contrats de la direction** : tous les contrats des directeurs se terminent à la fin de la saison en cours (parties en cours migrées : fini les contrats jusqu'en 2030 et les grosses indemnités). Virer coûte une demi-saison de salaire. En fin de saison, un dossier propose de prolonger tout le monde (2 ans), seulement les satisfaits, ou de décider au cas par cas ; sans décision, les satisfaits restent un an et les autres partent.
- Le « Global Game » unique d'autrefois disparaît, remplacé par les matchs à l'étranger.

## Refonte « Front Office 27 » (décembre 2026)

Nom du jeu validé : **Front Office 27 · Basketball Manager** (une version par an : 27, 28…).

### Refonte 1 — thème façon jeu de gestion ✅
- Polices embarquées (fonctionnent hors ligne et dans l'APK) : Barlow Condensed (titres), Inter (texte), Source Serif 4 (articles seulement).
- Nouvelles couleurs (fond sombre, accent orange), barre latérale à gauche avec icônes au trait, logo de l'équipe en haut.
- Gros bouton **Continuer** en bas à gauche ; la touche **Espace** l'actionne (sauf dans un champ).
- Barre de recherche (joueurs, équipes) en haut ; « Tableau de bord » devient « Accueil ».

### Refonte 2 — lancement ✅
- Intro animée (logo FO qui se dessine, « Cliquez pour commencer », respecte « réduire les animations »).
- Menu principal : Carrière GM (disponible), Commissaire (« Bientôt »), Reprendre la dernière partie, Charger, Importer, Pack de données, Options, Crédits.
- Nouvelle carrière en étapes : franchise classée par défi (Facile / Moyen / Difficile / Reconstruction, d'après la note de l'effectif), réglages de la ligue, puis profil du GM.
- **Mode créateur** (réservé à Manaf) : 5 clics rapides sur le logo du menu, ou l'adresse `?createur`. Il débloque l'éditeur de notes et le mode Commissaire.
- Au lancement du jeu on passe par l'intro et le menu ; un simple rechargement de page en pleine partie reprend la partie.

### Refonte 3 — ligue fictive ✅
- Les villes restent, les noms de franchises sont des jeux de mots proches (Lakerz, Celtix, Kniks…), les joueurs ont des noms proches (LeBrun Jaymes…), légendes, salles, médias, clubs étrangers et diffuseurs aussi.
- Logos : initiales aux couleurs de l'équipe (plus aucun logo officiel).
- Nom de la ligue provisoire : **PBL** (modifiable dans `src/moteur/marque.ts`), ligue de développement : « Ligue de développement ».
- Les notes ne changent pas : le champ `graine` garde le tirage d'origine de chaque joueur.
- **Pack de données** (`src/moteur/packNoms.ts`) : un fichier JSON importé depuis le menu remplace les noms (ligue, équipes, joueurs, salles, médias, clubs). Il s'applique aussi aux parties en cours, sauf les noms changés à la main ; on peut revenir à la ligue fictive. Exemple : `packs/pack-noms-reels.json` (non inclus dans le jeu).
- Les anciennes sauvegardes (vrais noms) restent telles quelles.

### Refonte 4 — pages principales ✅ (première passe)
- Toutes les pages prennent le nouveau thème (polices, couleurs, cartes, onglets).
- Émojis retirés des titres de cartes et de rubriques (135 titres), des étapes de la préparation et des compétitions internationales.
- **Mon équipe** s'ouvre sur l'effectif façon jeu de gestion : vues Général / Statistiques / Contrats, note en pastille pleine, forme en 5 cases, moral en mots, étiquettes STAR / ROOKIE / JEUNE / BLESSÉ, chiffres clés (joueurs, masse salariale, marge sous la taxe, note d'équipe).
- Avatars à initiales pour le GM et le propriétaire (plus d'émoji), choix d'« apparence » retiré de la création du GM.
- Le rond « retour » flottant n'apparaît plus que sur téléphone (sur ordinateur, la flèche des onglets suffit).

### Refonte 5 — fidélité aux maquettes validées (en cours)
- Barre latérale comme la maquette : « FO Front Office 27 » en haut, écusson carré de l'équipe avec bilan et rang, rubriques en police normale, date et nombre de messages au-dessus du bouton Continuer.
- En-tête : titre de la rubrique en grand (ACCUEIL, MON ÉQUIPE…).
- Accueil refait comme la maquette : Prochain match (affiche, forme des 5 derniers, boutons rapport / tactique / conférence), Ma saison (bilan, objectif, confiance du proprio, moral du vestiaire), Classement de la conférence, Messages, « À la une » sur papier (Le Parquet).
- Fiche joueur refaite d'après la maquette validée (« tout d'un coup d'œil ») : bandeau compact (numéro, nom, poste, âge, taille, pays, équipe ; tuiles Note, Potentiel, Forme, Moral, État ; boutons Entretien, Proposer en échange, Mettre sur le marché, Numéro, favori). Onglet Profil en 3 colonnes : les 20 attributs toujours visibles (code couleur), profil, points forts et faibles ; stats de la saison avec rangs dans la ligue et course au MVP ; 5 derniers matchs ; contrat (part du plafond), palmarès, humeur et rôle. Onglets de détail : Statistiques et carrière, Contrat, Matchs (tous), Palmarès et médias.
- Moi refait comme la maquette : carte d'identité (âge, réputation en 5 segments, contrat, salaire, parcours, confiance du proprio, renégociation), tuiles Saisons / Bilan / Playoffs / Titres, carrière saison par saison, attributs de coach, objectifs de la saison avec jauges (objectif du proprio, taxe de luxe, vision), récompenses, vie perso.
- Club « Salle et finances » refait comme la maquette : masse salariale avec plafond, taxe et 1er tablier sur la barre, marge sous la taxe, taxe à payer, contrats qui finissent ; salle (affluence, prix moyen, recette par match, état, prix des billets) ; revenus de la saison ; propriétaire (confiance, objectif, rendez-vous). Le détail (droits de nom, finances, projets, historique) reste en dessous.
- Ligue « Classements » refait comme la maquette : deux conférences compactes côte à côte (traits verts et jaunes pour playoffs et play-in), légende, course au MVP. Le tableau complet est dans « Détaillé ».
- Médias « Le magazine » refait comme la maquette : une page de journal sur papier (Le Parquet, date et numéro), la une avec le score, deux ou trois articles, « En bref ».
- International refait comme la maquette : prochaine compétition, mes joueurs appelés avec un bouton Refuser (nouveau dans le moteur : le joueur protégé reste au club cet été-là, testé), classement des nations.
- Toutes les autres pages : même habillage que les maquettes (cartes, titres, tableaux à en-tête foncé, boutons, champs, onglets soulignés), noms de joueurs en blanc (les miens en orange), la serif réservée aux articles.
- Émojis retirés de toute l'interface (sauf drapeaux) : remplacés par du texte (humeur « bon / moyen », médailles « Or / Argent / Bronze », catégories des messages) ou par des pictogrammes sobres.

### Reste à faire
- Retouches au fil des retours de Manaf (pages à refaire plus en profondeur si besoin).
- ~~Choisir le nom définitif de la ligue~~ : fait, voir « Nom de la ligue ».

## Retours de Manaf sur PC (23 décembre 2026) ✅

- Messages : une croix efface un message, « Effacer les lus » et « Vider » (avec confirmation). Un clic sur un message mène directement à l’écran où agir (et descend jusqu’au bon endroit, avec un halo). Nouvelles catégories : Marketing (droits de nom de la salle, qui ouvre directement le choix du sponsor) et Sélections.
- Étape par étape : plus de liste « Avant le coup d’envoi ». Les étapes s’affichent dans le calendrier et le bouton Continuer mène à chacune. Le training camp et la réunion d’équipe n’apparaissent (accueil, vestiaire, page du camp) que quand le jeu y arrive.
- Accueil : « Derniers résultats » et la conférence du bas retirés. « Mes matchs » montre les 5 derniers résultats puis les matchs suivants, dans une liste qui défile. Sous-pages renommées « Calendrier » et « Statistiques ».
- Effectif : l’étiquette STAR en jaune (plus la même couleur que le nom). Palmarès de la fiche joueur en vitrine compacte.
- International : les convocations arrivent dans la messagerie ; une fois envoyées (ou la compétition jouée), plus de bouton Refuser.
- Vestiaire : l’entretien s’ouvre dans une fenêtre, là où on est ; venir d’un « veut te voir » descend jusqu’au joueur et ouvre l’entretien.
- Options d’équipe : plus rien n’est levé tout seul. Avant la free agency, une action obligatoire demande pour chaque joueur : lever l’option, refuser, ou lui proposer un nouveau contrat (ou laisser le staff décider). Les messages d’options disent clairement qui a décidé quoi. Testé.
- Partie et Quitter déplacés en haut, à côté de la recherche ; Quitter demande confirmation (« Sauvegarder et quitter »).
- Menu principal : Carrière GM gratuite 4 saisons (passé de 3 à 4 à la demande de Manaf) ; Commissaire et Expansion draft affichés avec leur prix (plan Pro, débloqué pour toujours). Au-delà de 4 saisons, « Lancer la saison » ouvre la fenêtre du plan Pro. Prix 5 $ (décidé par Manaf, en dollars comme les versements Gumroad) (constante `PRIX_PRO` dans `src/ui/Pro.tsx`).
- Crédits : « Un jeu de Manaf ». « Options » devient « Communauté » (Reddit, Discord à venir, packs de données).

## Paiement du plan Pro : Gumroad (23 décembre 2026)

- Lemon Squeezy n’accepte plus de nouveaux comptes (fermeture le 31 mars 2027) : choix de Manaf, Gumroad (vend en son nom, gère la TVA européenne, paie par PayPal ou virement, fabrique un code de licence par achat). Paddle écarté pour la sortie (validation du vendeur, site exigé, pas de codes intégrés).
- Dans le jeu (`src/ui/Pro.tsx`) : « Acheter le plan Pro » ouvre la page Gumroad ; le joueur colle le code reçu par e-mail, le jeu le vérifie (API des licences Gumroad) : achat remboursé ou contesté refusé, 3 appareils au plus par code. Le Pro reste ensuite débloqué hors ligne ; une vérification discrète par semaine retire un code remboursé.
- Produit Gumroad « Front Office 27 Pro » créé : `GUMROAD.productId` rempli. `GUMROAD.lienAchat` rempli (https://frontoffice.gumroad.com/l/olnstw) : le bouton « Acheter le plan Pro » est actif. Tant qu’ils sont vides, le bouton d’achat affiche « le paiement ouvre très bientôt ».
- Android : `CapacitorHttp` activé pour que l’appel au serveur de licences passe dans l’appli.
- Mode créateur : plus de 5 clics sur le logo ni de `?createur` dans l’adresse. Il s’active avec un code créateur tapé dans « Plan Pro » (seule son empreinte est dans le jeu) ; le badge « Mode créateur ✕ » permet de le quitter.
- Lu sur l’aide Gumroad : frais 10 % + 0,50 $ + frais de carte (2,9 % + 0,30 $) par vente directe (30 % via leur vitrine Discover) ; TVA européenne ajoutée au prix au paiement (Gumroad est revendeur officiel) ; versement par banque (pays listés) ou PayPal (en dollars, 2 % de frais), à partir de 100 $ ; appel de vérification possible depuis le navigateur (testé : le serveur répond).
- Non testé ici : la vérification d’un vrai code Gumroad (le produit n’existe pas encore et le serveur n’est pas joignable depuis l’environnement de développement).

## Retours de Manaf : logo, arrivée au club, rapport, navigation, sélections (23 décembre 2026) ✅

- Logo d’ouverture : l’intro passe à chaque lancement du jeu (avant, une seule fois par session). Le logo apparaît tout de suite et un clic trop rapide ne le saute plus. Conséquence : recharger la page ramène à l’intro puis au menu (« Reprendre » rouvre la partie).
- Prise de fonction (`src/ui/PriseDeFonction.tsx`) : animation plein écran aux couleurs du club (logo, nom, salle, note, joueur vedette), en début de carrière et quand on signe dans un autre club. Un clic la passe.
- Rapport de l’analyste refait : bandeau de l’adversaire, consigne de l’analyste, cinq probable avec notes, « À surveiller » / « Où les attaquer » avec le rang, duel en chiffres, façon de jouer. La préparation de la tactique se déplie en bas.
- Navigation précise (`src/ui/ancres.ts`) : chaque carte porte son titre en repère ; messages, actions requises, bandeau « Voir », préparation et raccourcis descendent jusqu’à la carte concernée (halo orange) ou ouvrent directement la fiche, l’onglet ou l’article.
- International : les joueurs appelés n’apparaissent plus en début de saison. Ils sortent à la fin de la saison régulière, les années de compétition, avec un message ; on peut refuser jusqu’à la fin des playoffs. Testé.

## Le jeu en anglais (23 décembre 2026) ✅

- Choix « Français / English » en haut à droite du menu et dans la page « Partie ». Le changement est immédiat, dans les deux sens, même en cours de partie : la sauvegarde n’est pas touchée.
- Langue par défaut : français pour ceux qui ont déjà joué ; sinon la langue de l’appareil (français si l’appareil est en français, anglais dans les autres cas).
- Fonctionnement : le jeu reste écrit en français. En anglais, `src/i18n/langue.ts` traduit ce qui s’affiche à l’écran avec le dictionnaire `src/i18n/en.json` (paires français → anglais, les parties variables notées {0}, {1}…) et les règles de `src/i18n/traducteur.ts` (montants, dates, rangs, pourcentages). Le dictionnaire n’est chargé qu’en anglais.
- Un texte sans traduction reste en français. **Après chaque ajout de texte** : `node scripts/extraire-textes.cjs` liste les textes sans traduction, à ajouter dans `en.json`.
- Un élément à ne jamais traduire porte `data-sans-traduction`. Les noms de joueurs, d’équipes et de salles ne changent pas.
- Vérifié en anglais dans un navigateur : menu, nouvelle carrière, préparation, saison, match en direct, échanges, playoffs, intersaison, mode Commissaire. Tests : `src/i18n/traducteur.test.ts`.
- Écran d’ouverture : plus besoin de cliquer, le logo s’affiche environ 3,5 secondes puis le menu s’ouvre tout seul (même chose à l’arrivée dans un club, environ 4 secondes).
- Au passage, le rang « 1e » est devenu « 1er » partout en français.

## Nom de la ligue : NLB (23 décembre 2026) ✅

- Choix de Manaf : **National League of Basketball (NLB)**, à la place de PBL. Défini dans `src/moteur/marque.ts` ; affiché partout (Finales NLB, champion NLB, All-NLB, NLB Europe, NLB Africa), nom complet sur l’écran d’ouverture et dans les crédits.
- Parties déjà commencées : les anciens messages, articles et palmarès sont corrigés une fois au chargement. Testé.

## Version PC à télécharger (23 décembre 2026) ✅

- Priorité donnée par Manaf : **le PC**. La version mise en ligne est la version PC ; plus de travail sur Android ni le mobile pour l’instant.
- Un seul fichier : `FrontOffice27-PC.exe` (Windows 10 et 11, 64 bits). Double-clic : le jeu s’installe, crée un raccourci sur le bureau et se lance dans sa propre fenêtre. Jouable sans internet.
- Dossier `pc/` (Electron) : `main.cjs` (fenêtre, sauvegardes, mises à jour), `preload.cjs`, `icone.png` (logo FO), `essai.mjs` (essai automatique). Côté jeu : `src/ui/pc.ts`. Ajouts propres au PC : F11 plein écran, « Quitter le jeu » dans le menu, exports dans Téléchargements, liens ouverts dans le navigateur.
- Sauvegardes dans `%APPDATA%\Front Office 27` : gardées quand on met à jour, réinstalle ou désinstalle.
- Mise à jour automatique : au lancement, le jeu compare sa date à celle du site (`version.json`), télécharge `app.zip`, contrôle l’empreinte et propose « Mettre à jour ». Une version qui ne démarre pas est abandonnée au troisième lancement. **Dépend du site GitHub Pages** : si on le coupe, il faudra héberger ces deux fichiers ailleurs.
- Fabrication : `.github/workflows/pc.yml`, sur un vrai Windows, à chaque mise à jour de main. Le fichier est installé et essayé (carrière commencée, fermeture, relance, partie retrouvée) avant d’être mis dans les Releases, version « pc ».
- Fichier non signé : Windows affiche « Windows a protégé votre ordinateur » au premier lancement (Informations complémentaires › Exécuter quand même). Une signature payante enlèverait ce message.

## Versions Linux et Chromebook (23 décembre 2026) ✅

- `FrontOffice27-Linux.AppImage` (Linux, Steam Deck), `FrontOffice27-Chromebook.deb` (Chromebook Intel/AMD, Ubuntu, Debian) et `FrontOffice27-Chromebook-ARM.deb` (Chromebook ARM). Même jeu, mêmes sauvegardes et même mise à jour automatique que sous Windows (`~/.config/Front Office 27`).
- Fabriqués et essayés par `.github/workflows/pc.yml` comme la version Windows (tâche `linux`), et mis dans la même version « pc » des Releases.
- Mac : reporté (compte Apple payant nécessaire pour une ouverture sans blocage).

## Effectifs validés au coup d’envoi, cote de Randle (24 décembre 2026) ✅

- Un échange n’est plus jamais refusé parce qu’un club dépasserait 16 contrats. Les effectifs sont validés au **coup d’envoi** : nouvelle étape « Effectif à valider » de la préparation ; les clubs de l’IA font leur tri tout seuls. Avant le coup d’envoi, on peut aussi signer jusqu’à 21 contrats.
- Saison lancée : le club de l’IA qui dépasse coupe aussitôt ; toi, « Continuer » est bloqué jusqu’à ce que tu reviennes à 16.
- Tri (`src/moteur/effectif.ts`, `src/ui/DecisionsEffectif.tsx`) : couper, passer en two-way, ou envoyer en équipe de développement **sans contrat pro** (possible aussi pour un two-way). Il y joue jusqu’à la fin de la saison et peut re-signer en two-way (page Ligue de développement ou sa fiche) ; un autre club peut aussi le signer.
- Un contrat garanti (plus de deux fois le minimum) reste dans la masse salariale quand on coupe le joueur, pour toi comme pour l’IA.
- Valeur d’échange : la hausse liée aux récompenses, essayée pour tous, a été **retirée à la demande de Manaf**. Seul Julius Randle garde sa cote, dans la partie Las Vegas de Manaf (`coteRandle` dans `saison.ts`, jusqu’à la saison 2029-30). Tous les autres valent comme avant.
- « Mettre sur le marché » montre aussi les offres un peu sous la valeur du joueur, et seulement des offres que le club accepte telles quelles.
- Partie Las Vegas 2028-29 de Manaf : à sa demande, Golden State suit Julius Randle de près (`interetGoldenState` dans `saison.ts`), pour rendre possible Randle + Jović + un 2e tour contre Yaxel Lendeborg.
- « Proposer en échange » sur une fiche ouvre directement la page Échanges.

## Écrans compacts, raccourcis, calendrier vivant (24 décembre 2026) ✅

- Rapport de l’analyste : les suggestions de l’assistant sont **toujours visibles**, dans le même cadre (une ligne par réglage : mon choix, le conseil, la raison). Plus rien à déplier.
- Accueil : l’encadré de droite montre la presse. Le magazine n’y prend la place que pour une grosse nouvelle de moins de 3 jours (`couvertureDuJour` dans `actualites.ts` : gros transfert, rachat, record, 50 points, star blessée, portrait). Environ un jour sur trois sur 120 jours simulés.
- Tactique et minutes : en haut le cinq (terrain réduit), le banc et la tactique ; en bas les plans de jeu et la rotation.
- Raccourcis clavier (`src/ui/raccourcis.tsx`) : E effectif, T tactique, M messages, X échanges, C calendrier, V vestiaire, A accueil, N actualités, G magazine, D entraînement, R résultats, K classements, J joueurs, F free agency, S statistiques, ← retour, / recherche, ? liste. En direct : Espace pause, T tactique, C changements, P parler.
- Match en direct : points par quart-temps sous le score, mis à jour avec l’horloge (`quarts.ts`), sans dévoiler la suite.
- Feuille de match : un bandeau par équipe, cinq de départ et banc séparés, absents sur une ligne, comparaison des deux équipes en haut.
- Calendrier (`agendaPerso.ts`) : le curseur suit la préparation (proprio, camp, chaque amical, réunion, coup d’envoi) et l’été (cérémonie, loterie, draft, free agency) ; tous mes événements y sont, avec la liste « À venir ». L’avant-saison reste affichée une fois la saison lancée.
- Moteur : quand un titulaire manque et que les minutes sont réglées à la main, c’est le remplaçant qui a le plus de minutes qui débute (avant, un joueur à 0 minute pouvait être titulaire sans jouer).

## Retour de l’appli Android, au niveau du PC (24 décembre 2026) ✅

- Le mobile est de nouveau suivi : même jeu, même version que sur PC (à la demande de Manaf).
- L’appli s’appelle **Front Office 27**, avec l’icône « FO » et l’écran de démarrage de la version PC. L’identifiant et la signature n’ont pas changé : elle s’installe **par-dessus** l’ancienne, la partie est gardée. Fichier : `FrontOffice27-Android.apk` (page Releases « android » ; `nba-gm.apk` est le même fichier, pour l’ancien lien).
- Android 15 et plus : le jeu ne passe plus sous l’heure ni sous les boutons du téléphone (`adjustMarginsForEdgeToEdge`), fond sombre (`mobile/styles.xml`).
- Écran de téléphone (bloc « Téléphone » à la fin de `styles.css`) : en-tête sur une ligne ; Continuer, Simuler et ⋯ (un jour, une semaine, un mois, une date) sur une seule barre ; barre cachée pendant le direct ; duel de l’accueil, terrain, banc, calendrier, points par quart-temps et feuille de match revus ; le nom du joueur reste visible quand on fait glisser une feuille de match.
- Téléphone à l’horizontale : icônes à gauche, bouton Continuer toujours visible.
- Les touches du clavier ne s’affichent pas sur téléphone.

## MVP ladder plus logique (25 décembre 2026) ✅

- Erreur signalée par Manaf : des joueurs de complément (11 à 15 points) de la meilleure équipe étaient dans le top 10. L’ancienne formule multipliait la note par le bilan (jusqu’à ×1,5) et ajoutait un bonus d’adresse qui ne dépendait pas du nombre de tirs.
- Le ladder part maintenant des critères du vote de MVP (`src/moteur/mvp.ts`), mais reste **l’avis d’un seul journaliste** : ses goûts et son impression du mois. Mesuré : environ 9 noms sur 10 en commun avec les critères du vote, le même premier un peu plus d’une fois sur deux.
- Le vote de fin de saison n’a pas changé. Parties en cours : les ladders de la saison sont recalculés à leur date (`corrigerLadders`), avec leurs messages.
- Ne jamais révéler à Manaf un classement ou un vainqueur à venir de sa partie.
