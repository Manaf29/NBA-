// Mon calendrier : où on en est vraiment (la préparation et l'été ont leurs dates) et tous les événements de mon club.
import { jourAllStar, villeAllStar } from './allstar';
import { etapeFinSaison } from './finsaison';
import { freeAgencyEnCours } from './freeagency';
import { dernierJourSaison, enPreparation, etapesPreparation, prochaineEtape, type Ligue } from './saison';
import { jourDeadline } from './trades';
import { demandesEntretien } from './vestiaire';

export type GenreEvenement = 'etape' | 'amical' | 'ligue' | 'club' | 'sante' | 'perso';

export interface EvenementPerso {
  jour: number;
  titre: string;
  genre: GenreEvenement;
  /** déjà passé ou fait */
  fait: boolean;
  /** feuille de match à ouvrir */
  matchId?: string;
}

/** Dates de l'avant-saison (jours avant le coup d'envoi). */
export const DATES_AVANT_SAISON = { proprio: -24, camp: -21, presaison: [-15, -13, -11, -9], reunion: -2, effectif: -1, coupEnvoi: 0 } as const;
/** Dates de l'été, en jours après la fin des Finales. */
const DATES_ETE = { ceremonie: 2, loterie: 5, draft: 10, freeagency: 15 } as const;

/**
 * Le jour où on en est. En saison c'est le jour de la partie ; pendant la préparation, la date de l'étape en cours
 * (chaque match amical fait avancer) ; l'été, la date de la cérémonie, de la loterie, de la draft ou de la free agency.
 */
export function jourCourant(ligue: Ligue): number {
  if (enPreparation(ligue)) {
    const e = prochaineEtape(ligue);
    if (!e) return 0;
    if (e.id !== 'presaison') return e.jour;
    const p = ligue.presaison?.saison === ligue.saison ? ligue.presaison : null;
    return p?.matchs.find((m) => m.pour === undefined)?.jour ?? e.jour;
  }
  if (ligue.phase === 'terminee') {
    const etape = etapeFinSaison(ligue);
    return ligue.jour + (etape === 'validation' ? 0 : DATES_ETE[etape]);
  }
  if (ligue.phase === 'intersaison') return ligue.jour + DATES_ETE.freeagency + Math.max(0, (freeAgencyEnCours(ligue)?.jour ?? 1) - 1);
  return ligue.jour;
}

/** Tous les événements de la saison pour mon club, hors matchs officiels, du plus tôt au plus tard. */
export function mesEvenements(ligue: Ligue): EvenementPerso[] {
  const moi = ligue.equipeJoueur;
  const ici = jourCourant(ligue);
  const l: EvenementPerso[] = [];
  const ajouter = (jour: number, titre: string, genre: GenreEvenement, fait = jour < ici, matchId?: string) => l.push({ jour, titre, genre, fait, matchId });

  // Avant-saison : les étapes restent au calendrier une fois faites.
  const etapes = etapesPreparation(ligue);
  if (etapes.length) {
    for (const e of etapes) if (e.id !== 'presaison') ajouter(e.jour, e.titre, 'etape', e.faite);
  } else {
    ajouter(DATES_AVANT_SAISON.proprio, 'Rendez-vous avec le proprio', 'etape');
    ajouter(DATES_AVANT_SAISON.camp, 'Training camp', 'etape');
    ajouter(DATES_AVANT_SAISON.reunion, 'Réunion d’équipe', 'etape');
    ajouter(DATES_AVANT_SAISON.coupEnvoi, 'Coup d’envoi', 'etape', true);
  }
  const camp = (ligue.camps ?? []).find((c) => c.saison === ligue.saison);
  camp?.matchs.forEach((m, i) => ajouter(DATES_AVANT_SAISON.camp + 1 + i, `Camp : ${m.nom} (${m.pour}-${m.contre})`, 'amical', true));
  const pre = ligue.presaison?.saison === ligue.saison ? ligue.presaison : null;
  if (pre) {
    for (const x of pre.matchs)
      if (x.jour !== undefined)
        ajouter(
          x.jour,
          `Amical ${x.domicile ? 'vs' : '@'} ${x.adversaire}${x.pour !== undefined ? ` (${x.pour}-${x.contre})` : ''}`,
          'amical',
          x.pour !== undefined,
          x.resultat?.id,
        );
  } else if (etapes.length) for (const j of DATES_AVANT_SAISON.presaison) ajouter(j, 'Match de présaison', 'amical', false);

  // La saison de la ligue.
  const fin = dernierJourSaison(ligue);
  ajouter(jourDeadline(ligue), 'Trade deadline', 'ligue');
  ajouter(jourAllStar(ligue), `All-Star (${villeAllStar(ligue, ligue.saison)})`, 'ligue');
  ajouter(fin, 'Fin de saison régulière', 'ligue');
  const sansPlayIn = ligue.reglages?.playin === false;
  if (!sansPlayIn) ajouter(Math.min(fin + 2, ...ligue.calendrier.filter((m) => m.phase === 'playin').map((m) => m.jour)), 'Play-in', 'ligue');
  const premiers = ligue.calendrier.filter((m) => m.phase === 'playoffs').map((m) => m.jour);
  if (premiers.length) ajouter(Math.min(...premiers), 'Début des playoffs', 'ligue');
  if (ligue.phase === 'terminee' || ligue.phase === 'intersaison') {
    ajouter(ligue.jour + DATES_ETE.ceremonie, 'Cérémonie des awards', 'ligue');
    ajouter(ligue.jour + DATES_ETE.loterie, 'Loterie de la draft', 'ligue');
    ajouter(ligue.jour + DATES_ETE.draft, 'Draft', 'ligue');
    ajouter(ligue.jour + DATES_ETE.freeagency, 'Ouverture de la free agency', 'ligue');
  }

  // Mon club et moi.
  for (const c of ligue.maillots?.prevues ?? []) if (c.equipeId === moi && c.saison === ligue.saison) ajouter(c.jour, `Maillot retiré : ${c.nom}`, 'club');
  for (const m of ligue.maillots?.retires ?? [])
    if (m.equipeId === moi && m.saison === ligue.saison && m.ceremonie) ajouter(m.ceremonie.jour, `Maillot retiré : ${m.nom}`, 'club');
  for (const j of Object.values(ligue.joueurs))
    if (j.equipeId === moi && j.blessure && ici + j.blessure.joursRestants <= fin + 70)
      ajouter(ici + j.blessure.joursRestants, `Retour de ${j.nom}`, 'sante', false);
  const enSaison = ligue.phase === 'saison' || ligue.phase === 'playin' || ligue.phase === 'playoffs';
  if (enSaison && !etapes.length) {
    if (ligue.presse?.enAttente.length) ajouter(ici, 'Conférence de presse', 'club', false);
    for (const j of demandesEntretien(ligue)) ajouter(ici, `${j.nom} veut te voir`, 'club', false);
  }
  const v = ligue.viePerso?.vacances;
  if (v && v.saison === ligue.saison) {
    ajouter(v.debut, 'Départ en vacances', 'perso');
    ajouter(v.fin, 'Retour de vacances', 'perso');
  }
  return l.sort((a, b) => a.jour - b.jour);
}
