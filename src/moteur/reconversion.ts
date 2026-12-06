// Après la carrière : certains joueurs retraités restent dans le basket. Ils deviennent assistants,
// head coachs, GM ou dirigeants (marketing), d'autres consultants à la télé. Les plus malins et les
// meneurs d'hommes y vont plus souvent. On les retrouve ensuite dans les staffs, sur les bancs et
// dans les bureaux des clubs de l'IA, et tu peux en embaucher dans ton staff.

import { publier } from './actualites';
import { ajouterCoachLibre, registreCoachs } from './coachsia';
import { ORIGINES_US } from './noms';
import { palmaresJoueur } from './palmaresJoueur';
import { Aleatoire, hacher } from './rng';
import type { Ligue } from './saison';
import { salaireStaff, type MembreStaff, type RoleStaff } from './staff';
import type { Joueur } from './types';
import type { Retraite } from './intersaison';

export type VoieReconversion = 'coach' | 'assistant' | 'gm' | 'dirigeant' | 'consultant';

export interface PosteReconversion {
  type: 'staff' | 'coach' | 'gm' | 'media' | 'bureau';
  equipeId?: string;
  role?: RoleStaff;
  libelle: string;
  depuis: number;
}

export interface Reconversion {
  joueurId: string;
  nom: string;
  voie: VoieReconversion;
  /** saison de la retraite */
  depuis: number;
  /** âge cette saison */
  age: number;
  /** résumé de la carrière de joueur */
  resume: string;
  /** dernière équipe comme joueur */
  equipeId: string;
  /** talent dans son nouveau métier (40-90) */
  note: number;
  /** rôle visé dans un staff (assistant, développement, marketing) */
  role: RoleStaff;
  /** saison à partir de laquelle il peut prendre un poste de head coach ou de GM */
  pret: number;
  poste?: PosteReconversion;
  /** saison où il reprend du service (certains soufflent un ou plusieurs étés avant de retrouver un poste) */
  attente?: number;
  historique: { saison: number; texte: string }[];
}

export interface DirigeantIA {
  nom: string;
  age: number;
  depuis: number;
  ancienJoueur?: string;
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export const LIBELLE_VOIE: Record<VoieReconversion, string> = {
  coach: 'Veut devenir head coach',
  assistant: 'Assistant coach',
  gm: 'Veut diriger un club (GM)',
  dirigeant: 'Dirigeant (marketing)',
  consultant: 'Consultant télé',
};

/** Les légendes ont un avenir tout tracé. */
const VOIES_CONNUES: Record<string, VoieReconversion> = {
  'lebron-james': 'gm',
  'chris-paul': 'coach',
  'stephen-curry': 'dirigeant',
  'kevin-durant': 'gm',
  'al-horford': 'assistant',
  'mike-conley': 'assistant',
  'kyle-lowry': 'coach',
  'draymond-green': 'consultant',
  'jrue-holiday': 'assistant',
  'russell-westbrook': 'dirigeant',
  'james-harden': 'consultant',
};

/** Résumé de la carrière : saisons, titres, All-Star (réels + dans la partie). */
export function resumeCarriere(ligue: Ligue, j: Pick<Joueur, 'id' | 'experience'>): { texte: string; titres: number; allStar: number; saisons: number } {
  const p = palmaresJoueur(ligue, j.id);
  const reel = (cle: string) => p.avantPartie.find((x) => x.libelle === cle)?.n ?? 0;
  const titres = reel('champion NBA') + (p.groupes.find((g) => g.cle === 'titre')?.details.length ?? 0);
  const allStar = reel('All-Star') + (p.groupes.find((g) => g.cle === 'allStar')?.details.length ?? 0);
  const mvp = reel('MVP') + (p.groupes.find((g) => g.cle === 'mvp')?.details.length ?? 0);
  const saisons = (j.experience ?? 0) + 1;
  const morceaux = [`${saisons} saison${saisons > 1 ? 's' : ''} en NBA`];
  if (titres) morceaux.push(`${titres}× champion`);
  if (mvp) morceaux.push(`${mvp}× MVP`);
  if (allStar) morceaux.push(`${allStar}× All-Star`);
  return { texte: morceaux.join(', '), titres, allStar, saisons };
}

function nomEquipe(ligue: Ligue, id?: string): string {
  const e = ligue.equipes.find((x) => x.id === id);
  return e ? `${e.ville} ${e.nom}` : '';
}

/** Retraites de l'été : qui reste dans le basket, et pour faire quoi. */
export function reconversions(ligue: Ligue, liste: Retraite[], joueurs: Record<string, Joueur>): void {
  const reg = (ligue.reconversions ??= {});
  for (const r of liste) {
    const j = joueurs[r.joueurId];
    if (!j || reg[j.id]) continue;
    const rng = new Aleatoire((hacher('reconv' + j.id) ^ ligue.graine) >>> 0);
    const a = j.attributs;
    const cerveau = (a.qi + a.leadership) / 2;
    const c = resumeCarriere(ligue, j);
    let voie: VoieReconversion | undefined = VOIES_CONNUES[j.id];
    if (!voie) {
      const p = clamp(0.08 + (cerveau - 60) / 70 + (c.saisons >= 10 ? 0.12 : c.saisons >= 6 ? 0.05 : -0.05) + c.allStar * 0.02, 0.03, 0.8);
      if (!rng.chance(p)) continue;
      const poids: [VoieReconversion, number][] = [
        ['assistant', 3],
        ['coach', 1 + Math.max(0, a.leadership - 65) / 8 + Math.max(0, a.qi - 70) / 10],
        ['gm', 0.5 + Math.max(0, a.qi - 72) / 8 + c.allStar * 0.15],
        ['dirigeant', 0.5 + c.allStar * 0.2],
        ['consultant', 0.6 + c.allStar * 0.25 + c.titres * 0.2],
      ];
      voie = poids[rng.indexPondere(poids.map((x) => x[1]))][0];
    }
    const note = Math.round(clamp(46 + (a.qi - 60) * 0.45 + (a.leadership - 60) * 0.35 + Math.min(15, c.saisons) * 0.6 + rng.normale(0, 5), 42, 88));
    const role: RoleStaff =
      voie === 'dirigeant'
        ? 'marketing'
        : a.defExt + a.defInt > a.tir3 + a.passe + 10
          ? 'assistantDefense'
          : rng.chance(0.25)
            ? 'developpement'
            : 'assistantAttaque';
    const rc: Reconversion = {
      joueurId: j.id,
      nom: j.nom,
      voie,
      depuis: r.saison,
      age: j.age,
      resume: c.texte,
      equipeId: j.equipeId,
      note,
      role,
      pret: r.saison + (voie === 'coach' ? rng.entier(1, 3) : voie === 'gm' ? rng.entier(1, 2) : 0),
      historique: [{ saison: r.saison, texte: `Prend sa retraite de joueur (${c.texte}).` }],
    };
    reg[j.id] = rc;
    // Tout le monde ne retrouve pas un poste tout de suite : certains profitent de leur retraite, d'autres attendent une place.
    if (!rng.chance(VOIES_CONNUES[j.id] ? 0.5 : 0.4)) {
      rc.attente = r.saison + rng.entier(2, 4);
      rc.historique.push({ saison: r.saison + 1, texte: 'Prend du recul et profite de sa retraite.' });
      continue;
    }
    premierPoste(ligue, rc, r.saison + 1, rng);
    if (c.allStar >= 3 || c.titres >= 2 || VOIES_CONNUES[j.id]) annoncerPoste(ligue, rc);
  }
}

/** Premier poste après la carrière : assistant dans un club, bureau d'un club (futur GM), télé ou marketing. */
function premierPoste(ligue: Ligue, rc: Reconversion, saison: number, rng: Aleatoire): void {
  const clubs = ligue.equipes.filter((e) => e.id !== ligue.equipeJoueur);
  const club = rng.chance(0.35) && clubs.some((e) => e.id === rc.equipeId) ? rc.equipeId : clubs[rng.entier(0, clubs.length - 1)].id;
  const { voie, role } = rc;
  if (voie === 'assistant' || voie === 'coach') {
    rc.poste = { type: 'staff', equipeId: club, role, libelle: `Assistant chez les ${nomEquipe(ligue, club)}`, depuis: saison };
  } else if (voie === 'gm') {
    rc.poste = { type: 'bureau', equipeId: club, libelle: `Conseiller de la direction des ${nomEquipe(ligue, club)}`, depuis: saison };
  } else if (voie === 'dirigeant') {
    rc.poste = { type: 'bureau', equipeId: club, role, libelle: `Responsable marketing des ${nomEquipe(ligue, club)}`, depuis: saison };
  } else {
    rc.poste = { type: 'media', libelle: 'Consultant télé', depuis: saison };
  }
  delete rc.attente;
  rc.historique.push({ saison, texte: rc.poste.libelle + '.' });
}

function annoncerPoste(ligue: Ligue, rc: Reconversion): void {
  if (!rc.poste) return;
  publier(ligue, {
    type: 'article',
    titre: `${rc.nom} : la suite après les parquets`,
    texte: `Retraité après ${rc.resume}, ${rc.nom} reste dans le basket : ${rc.poste.libelle.toLowerCase()}. ${rc.voie === 'coach' ? 'Objectif affiché : un banc de head coach.' : rc.voie === 'gm' ? 'Il veut un jour diriger une franchise.' : ''}`,
    equipes: rc.poste.equipeId ? [rc.poste.equipeId] : [],
    joueurs: [],
    importance: 2,
  });
}

/** Été : ils vieillissent, progressent, et les futurs coachs entrent sur le marché des head coachs. */
export function intersaisonReconversions(ligue: Ligue): void {
  const reg = ligue.reconversions;
  if (!reg) return;
  const coachs = registreCoachs(ligue);
  for (const rc of Object.values(reg)) {
    rc.age++;
    const rng = new Aleatoire((hacher('reconv-ete' + rc.joueurId + ligue.saison) ^ ligue.graine) >>> 0);
    if (ligue.saison - rc.depuis <= 8) rc.note = Math.min(90, rc.note + (rng.chance(0.6) ? 1 : 0));
    // Fin de la pause : il revient dans le basket.
    if (!rc.poste && rc.attente !== undefined && ligue.saison >= rc.attente) {
      premierPoste(ligue, rc, ligue.saison, rng);
      if (/(\d+)× (champion|All-Star)/.test(rc.resume)) annoncerPoste(ligue, rc);
    }
    if (rc.attente !== undefined) continue; // encore en pause
    // Un assistant qui s'est fait un nom peut viser un banc.
    if (rc.voie === 'assistant' && rc.note >= 66 && ligue.saison - rc.depuis >= 3 && rng.chance(0.2)) {
      rc.voie = 'coach';
      rc.pret = ligue.saison;
      rc.historique.push({ saison: ligue.saison, texte: 'Se sent prêt à devenir head coach.' });
    }
    if (rc.voie === 'consultant' && rng.chance(0.06)) {
      rc.voie = rng.chance(0.5) ? 'gm' : 'coach';
      rc.pret = ligue.saison;
      rc.historique.push({ saison: ligue.saison, texte: `Quitte la télé : ${rc.voie === 'gm' ? 'veut diriger un club' : 'veut coacher'}.` });
    }
    // Candidat head coach : il entre dans le vivier (une fois).
    const dejaCoach = Object.values(coachs.coachs).find((c) => c.ancienJoueur === rc.joueurId);
    if (rc.voie === 'coach' && !dejaCoach && ligue.saison >= rc.pret && rc.poste?.equipeId !== ligue.equipeJoueur) {
      ajouterCoachLibre(ligue, { nom: rc.nom, age: rc.age, moyenne: clamp(rc.note - 2, 48, 72), ancienJoueur: rc.joueurId });
      rc.historique.push({ saison: ligue.saison, texte: 'Candidat aux postes de head coach.' });
    }
    if (dejaCoach) {
      if (dejaCoach.equipeId && rc.poste?.type !== 'coach') {
        rc.poste = { type: 'coach', equipeId: dejaCoach.equipeId, libelle: `Head coach des ${nomEquipe(ligue, dejaCoach.equipeId)}`, depuis: ligue.saison };
        rc.historique.push({ saison: ligue.saison, texte: `Nommé head coach des ${nomEquipe(ligue, dejaCoach.equipeId)}.` });
      } else if (!dejaCoach.equipeId && rc.poste?.type === 'coach') {
        rc.poste = undefined;
        rc.historique.push({ saison: ligue.saison, texte: 'Sans banc pour le moment.' });
      }
    }
    // Les GM : vérifie s'il en est un.
    const gm = Object.entries(ligue.gmsIA ?? {}).find(([, g]) => g.ancienJoueur === rc.joueurId);
    if (gm && rc.poste?.type !== 'gm') {
      rc.poste = { type: 'gm', equipeId: gm[0], libelle: `GM des ${nomEquipe(ligue, gm[0])}`, depuis: gm[1].depuis };
    }
  }
}

/** Nom historique du GM d'une équipe (le même qu'avant l'apparition du registre). */
function nomGMHistorique(ligue: Ligue, equipeId: string): string {
  const rng = new Aleatoire((hacher('gm' + equipeId) ^ ligue.graine) >>> 0);
  const o = ORIGINES_US;
  return `${o.prenoms[rng.entier(0, o.prenoms.length - 1)]} ${o.noms[rng.entier(0, o.noms.length - 1)]}`;
}

/** GM d'une équipe de l'IA (registre créé à la demande). */
export function gmDe(ligue: Ligue, equipeId: string): DirigeantIA {
  const reg = (ligue.gmsIA ??= {});
  return (reg[equipeId] ??= {
    nom: nomGMHistorique(ligue, equipeId),
    age: 40 + (hacher('gmage' + equipeId) % 22),
    depuis: ligue.saison - (hacher('gmdepuis' + equipeId) % 6),
  });
}

/** Fin de saison : des GM de l'IA sont remerciés (résultats sous les attentes) ; d'anciens joueurs peuvent les remplacer. */
export function finDeSaisonGMs(ligue: Ligue, bilan: (equipeId: string) => { v: number; attendu: number; resultat: string }): void {
  const rng = new Aleatoire((hacher('gms' + ligue.saison) ^ ligue.graine) >>> 0);
  for (const e of ligue.equipes) {
    if (e.id === ligue.equipeJoueur) continue;
    const g = gmDe(ligue, e.id);
    const b = bilan(e.id);
    if (b.resultat === 'Champion' || ligue.saison - g.depuis < 2) continue;
    const p = 0.03 + clamp((b.attendu - b.v) * 0.012, 0, 0.3) + (g.age >= 68 ? 0.15 : 0);
    if (!rng.chance(p)) continue;
    const anciens = Object.values(ligue.reconversions ?? {}).filter(
      (rc) => rc.voie === 'gm' && ligue.saison >= rc.pret && rc.poste?.type !== 'gm' && rc.poste?.equipeId !== ligue.equipeJoueur,
    );
    let nouveau: DirigeantIA;
    if (anciens.length && rng.chance(0.45)) {
      const rc = anciens.sort((a, b) => b.note - a.note)[0];
      nouveau = { nom: rc.nom, age: rc.age, depuis: ligue.saison + 1, ancienJoueur: rc.joueurId };
      rc.poste = { type: 'gm', equipeId: e.id, libelle: `GM des ${e.ville} ${e.nom}`, depuis: ligue.saison + 1 };
      rc.historique.push({ saison: ligue.saison + 1, texte: `Nommé GM des ${e.ville} ${e.nom}.` });
    } else {
      const o = ORIGINES_US;
      nouveau = {
        nom: `${o.prenoms[rng.entier(0, o.prenoms.length - 1)]} ${o.noms[rng.entier(0, o.noms.length - 1)]}`,
        age: rng.entier(36, 55),
        depuis: ligue.saison + 1,
      };
    }
    ligue.gmsIA![e.id] = nouveau;
    publier(ligue, {
      type: 'transaction',
      titre: `${e.ville} ${e.nom} : ${g.nom} remercié, ${nouveau.nom} nouveau GM`,
      texte: nouveau.ancienJoueur
        ? `Ancien joueur NBA, ${nouveau.nom} passe dans les bureaux : il prend la direction sportive de la franchise.`
        : `La direction change de cap après une saison décevante.`,
      equipes: [e.id],
      joueurs: [],
      importance: nouveau.ancienJoueur ? 2 : 1,
    });
  }
}

/** Anciens joueurs qui peuvent rejoindre ton staff à ce poste (sauf s'ils sont head coach ou GM ailleurs). */
export function candidatsAnciens(ligue: Ligue, role: RoleStaff): MembreStaff[] {
  return Object.values(ligue.reconversions ?? {})
    .filter(
      (rc) =>
        rc.role === role && rc.voie !== 'consultant' && rc.poste?.type !== 'coach' && rc.poste?.type !== 'gm' && rc.poste?.equipeId !== ligue.equipeJoueur,
    )
    .filter((rc) => !ligue.staff.some((m) => m.ancienJoueur === rc.joueurId))
    .sort((a, b) => b.note - a.note)
    .slice(0, 2)
    .map((rc) => ({
      id: `ancien-${rc.joueurId}`,
      nom: rc.nom,
      role,
      note: rc.note,
      age: rc.age,
      salaire: Math.round((salaireStaff(role, rc.note) * 1.15) / 10_000) * 10_000,
      annees: 3,
      parcours: `Ancien joueur NBA (${rc.resume})`,
      ancienJoueur: rc.joueurId,
    }));
}

/** Tu embauches un ancien joueur : sa reconversion le note. */
export function noterEmbauche(ligue: Ligue, m: MembreStaff): void {
  const rc = m.ancienJoueur ? ligue.reconversions?.[m.ancienJoueur] : undefined;
  if (!rc) return;
  const e = ligue.equipes.find((x) => x.id === ligue.equipeJoueur)!;
  rc.poste = { type: 'staff', equipeId: e.id, role: m.role, libelle: `Dans ton staff (${e.ville} ${e.nom})`, depuis: ligue.saison };
  delete rc.attente;
  rc.historique.push({ saison: ligue.saison, texte: `Rejoint le staff des ${e.ville} ${e.nom}.` });
}

/** Tu te sépares d'un ancien joueur de ton staff. */
export function noterDepart(ligue: Ligue, m: MembreStaff): void {
  const rc = m.ancienJoueur ? ligue.reconversions?.[m.ancienJoueur] : undefined;
  if (!rc) return;
  rc.poste = undefined;
  rc.historique.push({ saison: ligue.saison, texte: 'Quitte ton staff.' });
}
