// Vestiaire : chaque joueur attend un rôle à la hauteur de son niveau dans l'effectif.
// S'il joue moins que prévu, sa frustration monte. Un joueur frustré demande à te voir ;
// au bout du compte, il peut demander son transfert. Les entretiens individuels permettent
// de discuter, de promettre (et il faudra tenir) ou de fermer la porte.

import { attributCoach } from './coach';
import { multFrustration } from './groupe';
import { publier } from './actualites';
import { Aleatoire, hacher } from './rng';
import { jourDeadline } from './trades';
import { notifier } from './notifications';
import type { Ligue } from './saison';
import type { Joueur, RaisonTransfert } from './types';
import { valeurMarche } from './contrats';
import { personnalite } from './freeagency';

export type SujetEntretien = 'tempsDeJeu' | 'moral' | 'transfert';
export type OptionEntretien = 'promettre' | 'expliquer' | 'fermer' | 'encourager' | 'exiger' | 'convaincre' | 'accepter' | 'refuser';

export interface Promesse {
  joueurId: string;
  type: 'minutes' | 'transfert';
  saison: number;
  /** jour de la promesse */
  jour: number;
  /** jour où l'on vérifie */
  echeance: number;
  /** minutes par match promises */
  minutes?: number;
  /** secondes et matchs joués au moment de la promesse (pour mesurer la suite) */
  secAvant?: number;
  mjAvant?: number;
}

export interface EtatVestiaire {
  promesses: Promesse[];
  /** dernier entretien de chaque joueur : clé saison*1000 + jour */
  derniersEntretiens: Record<string, number>;
  /** journal des entretiens récents */
  journal: { saison: number; jour: number; joueurId: string; nom: string; texte: string }[];
}

export function etatVestiaire(ligue: Ligue): EtatVestiaire {
  return (ligue.vestiaire ??= { promesses: [], derniersEntretiens: {}, journal: [] });
}

const cle = (saison: number, jour: number) => saison * 1000 + jour;
export const DELAI_ENTRETIEN = 21;
/** Frustration à partir de laquelle le joueur demande à te voir, puis son transfert. */
export const SEUIL_ENTRETIEN = 60;
export const SEUIL_TRANSFERT = 85;
/** Après un entretien, un joueur patiente avant de redemander à te voir (jours), et avant de réclamer son transfert. */
export const PATIENCE_DEMANDE = 45;
export const PATIENCE_TRANSFERT = 30;

/** Jours depuis ton dernier entretien avec ce joueur (Infinity s'il n'y en a pas eu). */
function joursDepuisEntretien(ligue: Ligue, j: Joueur): number {
  const d = etatVestiaire(ligue).derniersEntretiens[j.id];
  return d === undefined ? Infinity : cle(ligue.saison, ligue.jour) - d;
}

function borne(x: number, min: number, max: number) {
  return Math.max(min, Math.min(max, x));
}

function moral(j: Joueur, d: number) {
  j.moral = borne(j.moral + d, 20, 95);
}

function frustration(j: Joueur, d: number, raison?: RaisonTransfert) {
  j.frustration = borne((j.frustration ?? 0) + d, 0, 100);
  if (raison && d > 0) {
    const g = (j.griefs ??= {});
    g[raison] = (g[raison] ?? 0) + d;
  }
}

export const LIBELLE_RAISON: Record<RaisonTransfert, { court: string; texte: string }> = {
  tempsDeJeu: { court: 'temps de jeu', texte: 'frustré par son temps de jeu' },
  ambiance: { court: 'mal-être', texte: 'il ne se sent plus bien dans le groupe' },
  ambitions: { court: 'ambitions', texte: 'les ambitions du club ne correspondent plus aux siennes' },
  salaire: { court: 'salaire', texte: 'il s’estime sous-payé' },
};

/** Ce qui pèse le plus dans sa frustration. */
export function raisonPrincipale(j: Joueur): RaisonTransfert {
  const g = j.griefs ?? {};
  return ((Object.keys(g) as RaisonTransfert[]).sort((a, b) => (g[b] ?? 0) - (g[a] ?? 0))[0] ?? 'tempsDeJeu') as RaisonTransfert;
}

/** Effectif réellement en NBA (sans les joueurs envoyés en G-League ni les two-way). */
function rotation(ligue: Ligue, equipe: string): Joueur[] {
  return Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === equipe && !j.gLeague && j.contrat?.type !== 'twoWay')
    .sort((a, b) => b.general - a.general);
}

/** Minutes par match qu'un joueur estime mériter, selon son rang dans l'effectif. */
export function minutesAttendues(ligue: Ligue, j: Joueur): number {
  const r = rotation(ligue, j.equipeId).findIndex((x) => x.id === j.id);
  if (r < 0) return 0;
  const base = r <= 1 ? 30 : r <= 4 ? 25 : r <= 7 ? 17 : r <= 9 ? 10 : 0;
  // Les jeunes et les vétérans acceptent plus facilement un rôle réduit.
  const souplesse = j.age <= 22 || j.age >= 34 ? 4 : 0;
  return Math.max(0, base - souplesse);
}

export function minutesReelles(ligue: Ligue, j: Joueur): number | null {
  const s = ligue.stats.saison[j.id];
  if (!s || s.mj < 6 || s.equipeId !== j.equipeId) return null;
  return s.sec / 60 / s.mj;
}

/** Après un match de ton équipe : le temps de jeu nourrit ou apaise la frustration. */
export function humeurApresMatch(ligue: Ligue): void {
  const moi = ligue.equipeJoueur;
  const k = multFrustration(ligue);
  const b = bilansSaison(ligue)[moi];
  for (const j of rotation(ligue, moi)) {
    if (j.blessure) continue;
    const reel = minutesReelles(ligue, j);
    if (reel === null) continue;
    const ecart = minutesAttendues(ligue, j) - reel;
    let griefs = 0;
    // Patience : on ne juge son temps de jeu qu'après une douzaine de matchs, et un petit écart passe.
    if (ecart > 5 && (ligue.stats.saison[j.id]?.mj ?? 0) >= 12) {
      frustration(j, ecart * 0.15 * k, 'tempsDeJeu');
      moral(j, -Math.min(0.5, ecart * 0.03));
      griefs++;
    }
    // Mal-être : un moral au plus bas finit par donner envie d'aller voir ailleurs.
    if (j.moral < 35) {
      frustration(j, 0.5 * k, 'ambiance');
      griefs++;
    }
    const perso = personnalite(j);
    // Ambitions : un joueur installé qui veut gagner supporte mal une équipe qui perd.
    if (b && b.v + b.d >= 15 && b.v / (b.v + b.d) < 0.4 && j.general >= 78 && j.age >= 26 && perso.ambition > 0.55) {
      frustration(j, 0.35 * perso.ambition * k, 'ambitions');
      griefs++;
    }
    // Salaire : bien en dessous de sa valeur, un joueur attaché à l'argent le fait savoir.
    if (j.contrat && j.general >= 74 && perso.argent > 0.55 && j.contrat.type !== 'rookie' && j.contrat.salaire < valeurMarche(j, ligue.saison) * 0.6) {
      frustration(j, 0.2 * perso.argent * k, 'salaire');
      griefs++;
    }
    if (!griefs) {
      frustration(j, -1);
      // Les griefs s'effacent quand tout va bien.
      if (j.griefs) for (const r of Object.keys(j.griefs) as RaisonTransfert[]) j.griefs[r] = Math.max(0, (j.griefs[r] ?? 0) - 1);
    }
  }
}

/** Joueurs de ton équipe qui demandent un entretien. */
export function demandesEntretien(ligue: Ligue): Joueur[] {
  return rotation(ligue, ligue.equipeJoueur).filter((j) => {
    if (j.demandeTransfert) return true;
    // Déjà reçu récemment : il laisse le temps aux choses de changer avant de revenir frapper à ta porte.
    return (j.frustration ?? 0) >= SEUIL_ENTRETIEN && joursDepuisEntretien(ligue, j) >= PATIENCE_DEMANDE;
  });
}

/** Chaque jour : demandes de transfert (ton équipe et stars de l'IA en perdition), promesses échues. */
export function journeeVestiaire(ligue: Ligue): void {
  const moi = ligue.equipeJoueur;
  const rng = new Aleatoire(hacher(`vestiaire-${ligue.id}-${ligue.saison}-${ligue.jour}`));
  for (const j of rotation(ligue, moi)) {
    if (j.demandeTransfert || (j.frustration ?? 0) < SEUIL_TRANSFERT || j.general < 72) continue;
    if (joursDepuisEntretien(ligue, j) < PATIENCE_TRANSFERT) continue;
    if (!rng.chance(0.1)) continue;
    const raison = raisonPrincipale(j);
    j.demandeTransfert = { saison: ligue.saison, jour: ligue.jour, raison };
    for (const c of rotation(ligue, moi)) if (c.id !== j.id) moral(c, -1);
    publier(ligue, {
      type: 'rumeur',
      titre: `${j.nom} demande officiellement son transfert`,
      texte: `${j.nom} a fait savoir qu’il souhaitait quitter les ${nomEq(ligue, moi)} : ${LIBELLE_RAISON[raison].texte}. Tout le monde sait désormais qu’il veut s’en aller.`,
      equipes: [moi],
      joueurs: [j.id],
      importance: 3,
    });
  }
  // Stars de l'IA dans une équipe qui coule.
  // Comme en vrai, une star reste et construit : elle ne demande à partir qu'après plusieurs saisons ratées
  // (au moins deux saisons perdantes de suite avant celle-ci), et c'est rare.
  if (ligue.phase === 'saison' && rng.chance(0.006)) {
    const bilans = bilansSaison(ligue);
    const candidats = Object.values(ligue.joueurs).filter((j) => {
      if (j.equipeId === moi || j.demandeTransfert || j.general < 82 || j.age < 27 || !bilans[j.equipeId]) return false;
      const b = bilans[j.equipeId];
      return b.v + b.d >= 30 && b.v / (b.v + b.d) < 0.33 && saisonsRatees(ligue, j.equipeId) >= 2;
    });
    if (candidats.length) {
      const j = candidats[Math.floor(rng.suivant() * candidats.length)];
      j.demandeTransfert = { saison: ligue.saison, jour: ligue.jour, raison: 'ambitions' };
      publier(ligue, {
        type: 'rumeur',
        titre: `${j.nom} veut quitter les ${nomEq(ligue, j.equipeId)}`,
        texte: `Lassé des défaites, ${j.nom} a demandé son transfert. Les équipes qui jouent le titre sont à l’affût.`,
        equipes: [j.equipeId],
        joueurs: [j.id],
        importance: 3,
      });
    }
  }
  verifierPromesses(ligue);
}

/** Nombre de saisons perdantes de suite (moins de 40 % de victoires) juste avant celle-ci. */
export function saisonsRatees(ligue: Ligue, equipeId: string): number {
  const archives = [...(ligue.bilansSaisons ?? [])].sort((a, b) => b.saison - a.saison);
  let n = 0;
  for (const a of archives) {
    const b = a.bilans[equipeId];
    if (!b || b.v + b.d === 0 || b.v / (b.v + b.d) >= 0.4) break;
    n++;
  }
  return n;
}

function bilansSaison(ligue: Ligue): Record<string, { v: number; d: number }> {
  const b: Record<string, { v: number; d: number }> = {};
  for (const r of Object.values(ligue.resultats)) {
    if (r.phase !== 'saison') continue;
    const dom = (b[r.domicile] ??= { v: 0, d: 0 });
    const ext = (b[r.exterieur] ??= { v: 0, d: 0 });
    if (r.scoreDom > r.scoreExt) {
      dom.v++;
      ext.d++;
    } else {
      ext.v++;
      dom.d++;
    }
  }
  return b;
}

const nomEq = (ligue: Ligue, id: string) => ligue.equipes.find((e) => e.id === id)?.nom ?? id;

function noterJournal(ligue: Ligue, j: Joueur, texte: string) {
  const v = etatVestiaire(ligue);
  v.journal.push({ saison: ligue.saison, jour: ligue.jour, joueurId: j.id, nom: j.nom, texte });
  if (v.journal.length > 60) v.journal.splice(0, v.journal.length - 60);
  notifier(ligue, { cat: 'vestiaire', titre: `Vestiaire : ${j.nom}`, texte, joueurId: j.id, page: 'vestiaire' });
}

/** Promesses arrivées à échéance : tenues ou non. */
export function verifierPromesses(ligue: Ligue): void {
  const v = etatVestiaire(ligue);
  const restantes: Promesse[] = [];
  for (const p of v.promesses) {
    const j = ligue.joueurs[p.joueurId];
    if (!j) continue;
    // Le joueur est parti (échangé) : promesse de transfert tenue, les autres tombent.
    if (j.equipeId !== ligue.equipeJoueur) continue;
    const echue = p.saison < ligue.saison || ligue.jour >= p.echeance;
    if (!echue) {
      restantes.push(p);
      continue;
    }
    if (p.type === 'minutes') {
      const s = ligue.stats.saison[j.id];
      const mj = p.saison === ligue.saison && s ? s.mj - (p.mjAvant ?? 0) : 0;
      const mpm = mj > 0 ? (s!.sec - (p.secAvant ?? 0)) / 60 / mj : 0;
      if (mj >= 3 && mpm >= (p.minutes ?? 0) - 1.5) {
        moral(j, 4);
        frustration(j, -10);
        noterJournal(ligue, j, `Promesse tenue : ${j.nom} a eu ses minutes (${mpm.toFixed(1).replace('.', ',')} par match).`);
      } else if (mj === 0 && j.blessure) {
        noterJournal(ligue, j, `${j.nom} était blessé : la promesse de minutes est reportée sans rancune.`);
      } else {
        moral(j, -6);
        frustration(j, 15, 'tempsDeJeu');
        noterJournal(
          ligue,
          j,
          `Promesse non tenue : ${j.nom} attendait ${p.minutes} minutes, il n’en a eu que ${mpm.toFixed(1).replace('.', ',')}. Il est déçu.`,
        );
      }
    } else {
      // Promesse de transfert non tenue : le joueur est toujours là.
      moral(j, -6);
      frustration(j, 12, j.demandeTransfert?.raison ?? 'tempsDeJeu');
      for (const c of rotation(ligue, ligue.equipeJoueur)) if (c.id !== j.id) moral(c, -1);
      noterJournal(ligue, j, `Tu avais promis à ${j.nom} de l’échanger : il est toujours là, et tout le vestiaire le sait.`);
    }
  }
  v.promesses = restantes;
}

// ---------------------------------------------------------------------------
// Entretiens

export interface ChoixEntretien {
  option: OptionEntretien;
  libelle: string;
  /** ce que le joueur risque de ressentir (indication donnée au coach) */
  indice: string;
}

export const LIBELLE_SUJET: Record<SujetEntretien, string> = {
  tempsDeJeu: 'Son rôle et son temps de jeu',
  moral: 'Sa forme et son état d’esprit',
  transfert: 'Sa demande de transfert',
};

export function sujetsEntretien(ligue: Ligue, j: Joueur): { sujet: SujetEntretien; choix: ChoixEntretien[] }[] {
  const sujets: { sujet: SujetEntretien; choix: ChoixEntretien[] }[] = [];
  if (j.demandeTransfert)
    sujets.push({
      sujet: 'transfert',
      choix: [
        { option: 'convaincre', libelle: 'Le convaincre de rester', indice: 'Dépend de ta motivation, de ta popularité et des résultats de l’équipe.' },
        { option: 'accepter', libelle: 'Lui promettre de chercher un échange', indice: `Il se calme, mais il faudra l’échanger avant la trade deadline.` },
        { option: 'refuser', libelle: 'Refuser fermement', indice: 'Son moral et celui du vestiaire vont en pâtir.' },
      ],
    });
  const attendu = minutesAttendues(ligue, j);
  const reel = minutesReelles(ligue, j);
  sujets.push({
    sujet: 'tempsDeJeu',
    choix: [
      ...(peutPromettre(ligue, j)
        ? [
            {
              option: 'promettre' as const,
              libelle: `Lui promettre plus de minutes (${Math.round(promesseMinutes(attendu, reel))} par match)`,
              indice: 'Il retrouve le sourire, mais tu devras tenir parole sur les 15 prochains jours.',
            },
          ]
        : []),
      { option: 'expliquer', libelle: 'Lui expliquer qu’il doit gagner sa place', indice: 'Peut le motiver… ou le vexer.' },
      { option: 'fermer', libelle: 'Lui rappeler que c’est toi qui décides', indice: 'Il risque de mal le prendre.' },
    ],
  });
  sujets.push({
    sujet: 'moral',
    choix: [
      { option: 'encourager', libelle: 'L’encourager, lui dire ta confiance', indice: 'Bon pour le moral.' },
      { option: 'exiger', libelle: 'Exiger plus de lui', indice: 'Peut le piquer au vif s’il est en méforme, sinon il le vivra mal.' },
    ],
  });
  return sujets;
}

/** Promettre des minutes n'a de sens que pour un joueur qui joue moins qu'il ne l'espère. */
export function peutPromettre(ligue: Ligue, j: Joueur): boolean {
  const attendu = minutesAttendues(ligue, j);
  const reel = minutesReelles(ligue, j);
  return (j.frustration ?? 0) >= 20 || (reel === null ? attendu > 0 : reel < attendu - 2);
}

function promesseMinutes(attendu: number, reel: number | null) {
  return Math.min(36, Math.max(attendu - 2, (reel ?? 0) + 5, 12));
}

export function peutParler(ligue: Ligue, j: Joueur): string | null {
  if (j.equipeId !== ligue.equipeJoueur) return 'Ce joueur n’est pas dans ton effectif.';
  if (ligue.phase === 'intersaison' || ligue.phase === 'terminee') return 'Les entretiens individuels ont lieu pendant la saison.';
  const dernier = etatVestiaire(ligue).derniersEntretiens[j.id];
  if (dernier !== undefined && cle(ligue.saison, ligue.jour) - dernier < DELAI_ENTRETIEN)
    return `Tu as déjà parlé avec ${j.nom} récemment. Laisse passer quelques jours.`;
  return null;
}

/** Mène un entretien. Renvoie la réaction du joueur (ou une erreur). */
export function mener(ligue: Ligue, joueurId: string, sujet: SujetEntretien, option: OptionEntretien): { ok: boolean; texte: string } {
  const j = ligue.joueurs[joueurId];
  if (!j) return { ok: false, texte: 'Joueur introuvable.' };
  const refus = peutParler(ligue, j);
  if (refus) return { ok: false, texte: refus };
  const v = etatVestiaire(ligue);
  const rng = new Aleatoire(hacher(`entretien-${ligue.id}-${j.id}-${ligue.saison}-${ligue.jour}-${option}`));
  const motivation = attributCoach(ligue, ligue.equipeJoueur, 'motivation');
  const pop = ligue.coach.popularite;
  const f = j.frustration ?? 0;
  let texte = '';
  if (sujet === 'transfert') {
    if (!j.demandeTransfert) return { ok: false, texte: `${j.nom} n’a pas demandé à partir.` };
    if (option === 'convaincre') {
      const b = bilansSaison(ligue)[ligue.equipeJoueur];
      const pct = b && b.v + b.d ? b.v / (b.v + b.d) : 0.5;
      const p = borne(0.2 + (motivation - 60) / 100 + (pct - 0.5) * 0.8 + (pop - 50) / 250 - (f - 75) / 150, 0.05, 0.8);
      if (rng.chance(p)) {
        delete j.demandeTransfert;
        j.frustration = 30;
        moral(j, 10);
        texte = `${j.nom} retire sa demande de transfert. « OK coach, je vous fais confiance. Mais il faut que ça change. »`;
      } else {
        moral(j, -3);
        texte = `${j.nom} ne veut rien entendre. « Ma décision est prise. »`;
      }
    } else if (option === 'accepter') {
      moral(j, 6);
      frustration(j, -15);
      const deadline = jourDeadline(ligue);
      const echeance = ligue.phase === 'saison' && ligue.jour < deadline ? Math.ceil(deadline) : ligue.jour + 30;
      v.promesses = v.promesses.filter((p) => !(p.joueurId === j.id && p.type === 'transfert'));
      v.promesses.push({ joueurId: j.id, type: 'transfert', saison: ligue.saison, jour: ligue.jour, echeance });
      texte = `${j.nom} apprécie ta franchise. « Merci coach. Je resterai pro jusqu’au bout. » Tu as jusqu’à la trade deadline pour l’échanger.`;
    } else {
      moral(j, -10);
      for (const c of rotation(ligue, ligue.equipeJoueur)) if (c.id !== j.id) moral(c, -2);
      texte = `${j.nom} claque la porte. L’ambiance dans le vestiaire s’en ressent.`;
    }
  } else if (sujet === 'tempsDeJeu') {
    const attendu = minutesAttendues(ligue, j);
    const reel = minutesReelles(ligue, j);
    if (option === 'promettre') {
      if (!peutPromettre(ligue, j)) return { ok: false, texte: `${j.nom} joue déjà autant qu’il l’espère.` };
      const minutes = Math.round(promesseMinutes(attendu, reel));
      const s = ligue.stats.saison[j.id];
      v.promesses = v.promesses.filter((p) => !(p.joueurId === j.id && p.type === 'minutes'));
      v.promesses.push({
        joueurId: j.id,
        type: 'minutes',
        saison: ligue.saison,
        jour: ligue.jour,
        echeance: ligue.jour + 15,
        minutes,
        secAvant: s?.sec ?? 0,
        mjAvant: s?.mj ?? 0,
      });
      moral(j, 8);
      frustration(j, -25);
      texte = `${j.nom} repart rassuré. « ${minutes} minutes par match ? Je vais vous montrer que j’ai mérité ma place. » Tiens ta promesse sur les 15 prochains jours.`;
    } else if (option === 'expliquer') {
      const p = borne(0.45 + (motivation - 60) / 80 - (attendu - (reel ?? attendu)) / 40 + (j.age <= 23 ? 0.15 : 0), 0.1, 0.9);
      if (attendu === 0 || rng.chance(p)) {
        frustration(j, -15);
        moral(j, 2);
        texte = `${j.nom} hoche la tête. « Compris, je vais bosser encore plus. »`;
      } else {
        frustration(j, 10);
        moral(j, -4);
        texte = `${j.nom} n’est pas convaincu. « J’ai déjà prouvé ce que je valais. »`;
      }
    } else {
      if (attendu === 0 || (reel !== null && reel >= attendu - 2)) {
        texte = `${j.nom} accepte sans broncher.`;
      } else {
        frustration(j, 15);
        moral(j, -6);
        texte = `${j.nom} serre les dents. Il n’a pas apprécié le ton.`;
      }
    }
  } else {
    if (option === 'encourager') {
      moral(j, 5);
      j.forme = borne(j.forme + 1, -10, 10);
      texte = `${j.nom} est touché par ta confiance.`;
    } else {
      const p = borne(0.35 + (motivation - 60) / 70 + (j.forme < 0 ? 0.2 : -0.2) + (j.age >= 24 ? 0.1 : -0.1), 0.05, 0.85);
      if (rng.chance(p)) {
        j.forme = borne(j.forme + 3, -10, 10);
        moral(j, -2);
        texte = `${j.nom} est piqué au vif. « Vous allez voir. » Sa forme remonte.`;
      } else {
        moral(j, -6);
        frustration(j, 8);
        texte = `${j.nom} le prend mal. « Vous croyez que je ne fais pas d’efforts ? »`;
      }
    }
  }
  v.derniersEntretiens[j.id] = cle(ligue.saison, ligue.jour);
  noterJournal(ligue, j, texte);
  return { ok: true, texte };
}
