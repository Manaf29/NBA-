# Cahier des charges — Jeu de simulation NBA (mode GM)

Version du 3 décembre 2026 · Auteur : Manaf IGAMA
Document de référence : https://claude.ai/artifact/4M37fG1WBchyfduZXydhMF

## 1. Vision et périmètre

Un jeu de simulation NBA en texte (sans 3D ni 2D), pour usage personnel, inspiré de Football Manager. La priorité est le mode carrière GM : tu diriges une franchise existante ou une franchise d'expansion, et tu en es à la fois le GM et le head coach.

- **Plateforme** : web app jouable dans le navigateur (compatible Chromebook), sauvegarde locale sur l'appareil, aucun serveur au départ.
- **Réalisme d'abord** : stats crédibles, IA cohérente, awards mérités à la saison, trades sans arnaque.
- **Univers unique** : chaque joueur a un historique (high school, college, international) pour brancher plus tard les modes college, carrière joueur et commissaire.
- **Hors périmètre de la v1** : mode joueur, mode college, mode commissaire, mode histoire, mode élimination.

## 2. Univers et données

Le jeu reprend les vrais noms d'équipes, de joueurs et les vrais logos, importés depuis des sources publiques de stats NBA (usage personnel uniquement).

- **Départ conseillé** : franchise d'expansion **Las Vegas** (nom et logo créés par le joueur). Seattle revient sous le nom SuperSonics.
- **Année d'expansion au choix** : 2027 ou 2028. Dans la réalité, la NBA a voté en mars 2026 l'exploration de ces deux villes, avec une arrivée visée en 2028-29.
- **Expansion draft** : les 30 équipes protègent une partie de leurs joueurs, puis les deux nouvelles franchises choisissent dans le reste.
- **Conférences** : 32 équipes, 16 par conférence. Las Vegas et Seattle vont à l'Ouest, Memphis ou Minnesota passe à l'Est.
- **Historique** : chaque joueur réel garde son vrai parcours ; chaque joueur généré reçoit un parcours crédible (lycée, fac ou club étranger).

## 3. Ton personnage : GM, head coach et sa vie

Tu es GM et head coach : tu construis l'effectif et tu fais toi-même les tactiques. Tu peux confier certains matchs à tes assistants.

**Création du coach (façon FM)**

- Nom, nationalité, âge, apparence.
- Passé au choix : ancien joueur NBA, ancien joueur international, ancien assistant, ou aucun passé. Tu es diplômé dans tous les cas ; le passé fixe seulement ta réputation de départ.
- Points à répartir dans tes attributs : tactique, motivation, développement des joueurs, négociation, détection de talents.

**Réputation et popularité**

- Elles montent ou baissent selon tes résultats, tes transactions et ton image dans la presse.
- Elles déterminent les offres que tu reçois (autres franchises, sélections nationales).

**Historique du coach**

- Palmarès complet : titres, saisons, bilans, et classement aux awards (vainqueur, 2e, 3e, finaliste…).
- Figurer dans le vote du Coach de l'année ou du GM de l'année est inscrit comme un accomplissement.

**Vie personnelle**

- Salaire et bonus (objectifs atteints, titre, awards).
- Achats : maison, voitures, investissements.
- Vacances : pendant ton absence, ton staff gère l'équipe selon tes consignes.

## 4. Organigramme du club

Le proprio te recrute et fixe la vision ; toi, GM et head coach, tu recrutes et diriges quatre pôles.

```
Proprio (vision, budget, objectifs)
└── Toi : GM + head coach (effectif, tactiques, délégation)
    ├── Staff sportif : assistant attaque, assistant défense, préparateur physique,
    │                   kiné / médical, psychologue (moral), coach développement
    ├── Scouting et analyse : recruteurs (repèrent les talents), analystes (rapports, développement)
    ├── G-League : coach G-League, assistant G-League (jeunes et joueurs sans temps de jeu)
    └── Administration : directeur marketing (sponsors, contrats), directeur financier (budget, gestion)
```

Chaque membre du staff a ses propres notes, et chaque note agit sur un domaine précis : progression, blessures, moral, qualité des rapports, revenus. Avec le proprio, tu discutes vision et objectifs, puis tu les répercutes à chaque pôle.

### Fiches du staff

Chaque membre du staff a une fiche qu'on ouvre en cliquant sur lui : son parcours, ce qu'il a fait au club, son humeur et son contrat. On peut lui donner des consignes qui changent vraiment la simulation, et discuter avec lui (faire le point, féliciter, recadrer, prolonger).

### Salles et finances

- Chaque équipe joue dans sa vraie salle, avec son vrai nom, sa capacité, son année d'ouverture et une photo. Les Las Vegas Scorpions jouent au Las Vegas Museum Arena.
- L'affluence de chaque match dépend des résultats, des stars, du confort et de l'état de la salle, du prix des billets et du marché. Les playoffs remplissent la salle.
- Les revenus du club : billetterie, sponsors (dont les droits de nom de la salle), droits TV, boutique. Le directeur marketing gère les sponsors et la billetterie, le directeur financier le budget.
- On peut rénover la salle, ou construire une nouvelle salle avec l'accord du proprio. Si la ville participe, les habitants votent.
- On peut demander à déménager la franchise dans une autre ville. Le proprio doit être d'accord, puis la NBA vote à la fin de la saison : il faut les 3/4 des propriétaires.

### Droits de nom de la salle

Le directeur marketing apporte des offres de sponsors pour le nom de la salle, dès la première saison. On signe ou on refuse. Un contrat a une durée, et le sponsor actuel peut proposer de prolonger pendant sa dernière saison. Le contrat fini, de nouvelles offres arrivent. Las Vegas est un marché riche : juste sous New York, Los Angeles et Golden State, devant Detroit, Denver ou Phoenix.

### Maillots retirés et franchise player

- Chaque club a ses maillots retirés au plafond de sa salle : les vrais d'avant 2026-27, puis ceux de la partie. Quand un joueur raccroche, les clubs où il a marqué l'histoire retirent son numéro, avec une cérémonie pour les grands. Pour ton club, c'est toi qui décides (avec ou sans cérémonie).
- Chaque joueur porte un numéro (le vrai pour les stars connues), unique dans son club et jamais un numéro retiré. Il est affiché sur sa fiche et dans l'effectif ; pour ses propres joueurs, on peut le changer en voyant les numéros libres, pris et retirés.
- Le franchise player n'est pas imposé : chaque club de l'IA revoit le sien à chaque saison et n'en a que s'il a une vraie star ou un jeune au gros potentiel. Toi, tu désignes le tien quand tu le sens, ou personne.

### Après la carrière des joueurs

Des joueurs retraités restent dans le basket : assistants, head coachs, GM, dirigeants (marketing), consultants télé. Les plus malins et les meneurs d'hommes y vont plus souvent, et les légendes (LeBron…) ne disparaissent pas. On les retrouve dans les staffs, sur les bancs et dans les bureaux des clubs, et on peut les embaucher.

## 5. Identité et vision des équipes

Chaque franchise a un statut, un objectif de saison et une vision à long terme, et l'IA prend toutes ses décisions en fonction.

| Statut | Objectif de saison typique | Comportement de l'IA |
| --- | --- | --- |
| Contender | Titre, finale minimum | Achète du rendement immédiat, garde ses stars |
| Prétendant | Finale de conférence | Cherche la pièce manquante |
| Challenger | Playoffs, 2e tour | Équilibre présent et avenir |
| Équipe moyenne | Play-in ou playoffs | Prudente, opportuniste |
| Rebuild | Développer les jeunes | Accumule picks et jeunes, vend ses vétérans |

- **Vision à 2, 5 et 10 ans** pour chaque équipe (ex. : « titre dans 5 ans »), affichée sur sa fiche.
- **Franchise player** : chaque équipe construit autour de lui ou le cherche ; elle ne s'en sépare pas sans raison forte.
- **Ta vision** se négocie avec le proprio et sert de base à ton évaluation.
- Statuts et visions évoluent à chaque intersaison selon les résultats.

## 6. Notes des joueurs

Chaque joueur a environ 20 attributs notés sur 99 et un potentiel ; la note générale est calculée selon son poste.

| Groupe | Attributs |
| --- | --- |
| Attaque | Tir à 3 pts, mi-distance, finition au cercle, lancers francs, passe, dribble |
| Défense | Défense extérieure, défense intérieure, interception, contre, rebond |
| Physique | Vitesse, détente, force, endurance |
| Mental | QI basket, sang-froid en fin de match, régularité, leadership, éthique de travail |

- **Joueurs réels** : notes de départ calculées à partir de leurs stats des dernières saisons, ajustables dans un éditeur.
- **Potentiel caché** : visible seulement en partie, affiné par les rapports des recruteurs et analystes.
- **Évolution** : progression et déclin selon l'âge, les minutes, l'entraînement, l'éthique de travail et le staff de développement.
- **États du moment** : forme, moral, fatigue et blessures, suivis match après match.

## 7. Moteur de match, tactiques et écran de simulation

Le match est simulé possession par possession, et le résultat ne dépend jamais seulement de la moyenne des notes : une équipe moins forte mais bien coachée doit gagner environ 1 match sur 3.

**Ce qui pèse sur chaque possession**

- Les notes des joueurs (la base).
- La forme, le moral, la fatigue et l'avantage du terrain.
- La tactique et les contres tactiques (ex. : une zone contre une équipe qui shoote mal à 3 pts).
- Les duels individuels et une part de hasard contrôlée.

**Tactiques**

- Attaque : rythme, isolation, pick & roll, motion offense, jeu intérieur, volume de tirs à 3 pts.
- Défense : individuelle, zone (2-3, 3-2), press, switch, prise à deux sur la star adverse.
- Rotation : cinq de départ, minutes cibles, joueurs clés en fin de match.
- Délégation : avant chaque match, « je dirige » ou « je délègue ». L'assistant applique ta tactique ; sa note décide de la qualité de ses ajustements.

**Réalisme des stats**

- Les stats viennent des minutes, du rôle (usage) et de la tactique, calées sur les vraies moyennes NBA.
- 40 points de moyenne reste exceptionnel ; une star dans un système collectif peut voir ses chiffres baisser.

**Écran de simulation**

- Trois vitesses : résultat instantané, résumé rapide, match en direct.
- En direct : commentaire texte action par action, vitesse x1, x4 ou x16, pause, temps morts, remplacements, changement de tactique.
- À l'écran : score, feuille de stats en temps réel, barre de momentum, fautes et fatigue.
- Hors match : simuler un jour, une semaine ou jusqu'à une date précise.

## 8. Saison, calendrier et All-Star Weekend

La saison suit le cycle NBA réel, sans Summer League, et sa longueur se règle dans les paramètres.

**Formats de saison (32 équipes)**

| Format | Matchs par équipe | Minimum pour les awards (≈ 80 %) |
| --- | --- | --- |
| NBA classique | 82 | 65 |
| Saison courte | 65 | 52 |
| Format « foot » : aller-retour contre les 31 autres | 62 | 50 |
| Aller-retour dans sa conférence seulement | 30 | 24 (réglable, ex. 20) |

**Cycle d'une saison**

1. Loterie de la draft
2. Draft
3. Free agency
4. Training camp (éventuellement à l'étranger)
5. Présaison
6. Saison régulière
7. Trade deadline
8. All-Star Weekend
9. Fin de saison régulière
10. Play-in
11. Playoffs
12. Cérémonie des awards
13. Réunion annuelle avec le commissaire, puis nouvelle saison

**Calendrier du club**

- Jours de match, jours de repos et séances d'entraînement planifiées (délégables au staff).
- L'entraînement influe sur la progression, la forme et la fatigue.

**All-Star Weekend**

- Match des rookies, concours de dunk, concours à 3 points, All-Star Game.
- Titulaires choisis par le vote des fans (popularité + stats), remplaçants par les coachs.
- Un coach désigné pour chaque équipe All-Star, un MVP du All-Star Game.

## 9. Draft, loterie, salary cap, trades et free agency

Les règles de construction d'effectif reprennent la NBA réelle. Les trades suivent une seule logique de valeur, la même pour toi et pour l'IA.

**Draft**

- Chaque année, une classe de prospects inventés est générée : high school, college et international, avec un potentiel caché.
- Tes recruteurs et analystes dévoilent les prospects petit à petit : rapports, comparaisons, fourchette de potentiel.
- Deux tours de draft, puis les joueurs non draftés deviennent agents libres. Tu peux les inviter au training camp.

**Loterie**

- Par défaut : le système 2019 (14 % de chances pour chacune des 3 pires équipes, 4 premiers choix tirés au sort).
- Dans les paramètres : l'ancien système d'avant 2019, et la nouvelle « 3-2-1 Lottery » à 16 équipes, que la NBA appliquera dès la draft 2027.
- L'IA ne tanke pas volontairement.

**Salary cap (chiffres réels 2026-27)**

| Seuil | Montant |
| --- | --- |
| Salary cap | 164,961 M$ |
| Masse salariale minimum | 148,465 M$ |
| Seuil de la taxe de luxe | 200,428 M$ |
| Premier apron | 209,015 M$ |
| Second apron | 221,686 M$ |

- Toutes les règles réelles : exceptions (mid-level…), rookie scale, contrats max, Bird rights, restrictions des aprons.
- Le cap augmente chaque saison, et ses règles peuvent changer par vote à la réunion annuelle.

**Trades**

- Pas d'exigence de 50/50 : l'IA accepte un deal s'il l'aide selon sa situation. Une équipe en rebuild préfère les picks et les jeunes, un contender le rendement immédiat.
- Il y a des gagnants et des perdants. Tu peux faire de bons coups sans devoir surpayer en first picks.
- Les bots appliquent la même logique entre eux : pas de trades faciles entre IA.
- Les stars bougent rarement. Une star ne part que si son moral chute et qu'elle demande son transfert.
- Difficulté réglable dans les paramètres.

**Free agency**

- Négociation de contrat : salaire, durée, options, rôle promis.
- Le joueur choisit aussi selon l'ambition de l'équipe, son temps de jeu, le marché et ta réputation.

## 10. Awards et cérémonie

Les awards récompensent la saison réalisée, jamais la note générale : un joueur noté 68 qui tourne à 30 points peut tout gagner. Il faut avoir joué au moins 80 % des matchs (voir section 8).

**Critères par award**

| Award | Ce qui compte |
| --- | --- |
| MVP | Score de production individuelle (points, rebonds, passes, efficacité, impact) multiplié par le bilan de l'équipe |
| Défenseur de l'année (DPOY) | Interceptions, contres, rebonds défensifs, impact défensif, défense de l'équipe |
| Rookie de l'année | Performance individuelle uniquement, sans tenir compte de l'équipe |
| Meilleure progression (MIP) | Progression des stats par rapport à la saison précédente |
| 6e homme | Production des remplaçants seulement |
| Coach de l'année | Victoires comparées aux attentes d'avant-saison |
| GM de l'année | Progression de l'équipe et qualité des transactions |
| All-NBA (3 équipes) et All-Defensive | Même logique que MVP et DPOY, équipes composées par poste |

**Vote réaliste**

- Environ 100 journalistes virtuels votent, chacun avec ses petites préférences. Le meilleur score gagne le plus souvent, mais il y a de vrais débats et des surprises crédibles.
- Le détail des votes est consultable : points, votes de 1re place, classement complet.

**Cérémonie stylée**

- Révélation dans l'ordre, du plus petit award jusqu'au MVP.
- Pour chaque award : les nominés, puis les finalistes, puis le gagnant révélé d'un clic, avec animation.
- Après la révélation : le top 10 du vote, avec stats clés et points obtenus.
- Les classements (vainqueur, 2e, 3e, top 10) sont inscrits dans l'historique de chaque joueur et de chaque coach.

## 11. Le côté FM : presse, actualités, causeries, training camp, réunions

Autour des matchs, la vie du club passe par la presse, les discussions avec les joueurs et les réunions, comme dans FM.

- **Conférences de presse** : en début de saison, avant et après les gros matchs, pour présenter une recrue importante. Tes réponses influent sur le moral, la réputation et les relations.
- **Actualités** : un fil de news avec les gros titres de toute la ligue (trades, blessures, records, rumeurs), plus des magazines qui publient articles, reportages et portraits.
- **Entretiens individuels** : parler à un joueur (rôle, temps de jeu, contrat, moral). Une demande de transfert peut naître d'un moral dégradé.
- **Causeries** : avant les matchs importants, rappeler les enjeux pour booster le moral (l'effet dépend du ton et du contexte).
- **Réunion de début de saison** : objectifs, rôles, règles du groupe, choix du capitaine.
- **Training camp** : à domicile ou à l'étranger. Tu choisis un continent sur une carte, puis 3 ou 4 équipes locales à affronter. Tu peux inviter des agents libres pour les tester.
- **Proprio** : discussions sur la vision, le budget et les objectifs ; il te juge sur ces objectifs.
- **Réunion annuelle avec le commissaire** : les propriétaires et les GM proposent et votent des changements (salary cap, calendrier, règles).
- **Hall of Fame** : intronisations chaque année, pour les joueurs comme pour les coachs.

## 12. Compétitions internationales

La Coupe du monde FIBA, les Jeux olympiques et l'EuroBasket sont intégrés, et chacun s'active ou se désactive dans les paramètres.

- **Dès le départ** : tu peux choisir de coacher une sélection nationale en plus de ta franchise.
- **En cours de carrière** : les sélections te font des offres d'abord selon tes performances récentes (ex. : deux bonnes saisons d'affilée, une saison exceptionnelle), puis selon ta réputation.
- **Types d'offre** : head coach ou assistant de la sélection.
- **Calendrier** : les compétitions tombent l'été et se mêlent à ton intersaison.
- **Effets** : blessures, fatigue et moral de tes joueurs sélectionnés ; prestige et réputation pour toi.

## 13. Feuille de route et modes futurs

On construit par étapes : chaque étape donne une version jouable avant de passer à la suivante.

1. **Base jouable** : 30 équipes réelles, notes des joueurs, moteur de match, saison régulière, classements, play-in et playoffs.
2. **Construction d'effectif** : salary cap, contrats, draft et loterie, free agency, trades avec IA par statut d'équipe.
3. **Ton coach et ton club** : création du coach, tactiques et délégation, staff, G-League, proprio, objectifs et vision.
4. **Expansion** : Las Vegas et Seattle, expansion draft, conférences 16-16, formats de saison.
5. **Événements** : cérémonie des awards, All-Star Weekend, Hall of Fame, historique.
6. **Côté FM** : presse, actualités, causeries, entretiens, training camp à l'étranger, réunion annuelle, vie perso.
7. **International** : Coupe du monde, JO, EuroBasket, sélections nationales.

**Modes prévus plus tard**

- **Commissaire** : diriger la ligue (expansions, calendrier, salary cap, matchs à la TV nationale, règles).
- **College** : coacher une fac, suivre ses anciens joueurs en NBA, draftés ou non.
- **Carrière joueur** : lycée, offres de facs, college, draft, carrière NBA ou non-drafté.
- **Histoire** et **élimination** : démarrer depuis une saison passée (avec les drafts directes depuis le lycée), ou survivre saison après saison.

**Questions ouvertes**

- Nom et logo de la franchise de Las Vegas.
- Quelle équipe change de conférence : Memphis ou Minnesota ?
