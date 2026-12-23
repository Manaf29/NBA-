import { LIGUE, LIGUE_DEV } from './marque';
// Organigramme du club (cahier des charges, section 4) : chaque membre du staff a sa note,
// et chaque note agit sur un domaine précis (progression, blessures, moral, rapports, revenus).
// Seul ton club a un staff détaillé ; les équipes de l'IA ont un staff « moyen » (neutre).

import { COLLEGES, ORIGINES_INTER, ORIGINES_US } from './noms';
import { publier } from './actualites';
import { Aleatoire, hacher } from './rng';
import { candidatsAnciens, noterDepart, noterEmbauche } from './reconversion';
import type { Ligue } from './saison';

export type RoleStaff =
  | 'assistantAttaque'
  | 'assistantDefense'
  | 'preparateur'
  | 'medical'
  | 'psychologue'
  | 'developpement'
  | 'recruteur'
  | 'analyste'
  | 'coachGLeague'
  | 'assistantGLeague'
  | 'marketing'
  | 'financier';

export interface MembreStaff {
  id: string;
  nom: string;
  role: RoleStaff;
  note: number;
  age: number;
  /** salaire annuel en dollars */
  salaire: number;
  /** années de contrat restantes */
  annees: number;
  parcours: string;
  /** consigne donnée par toi (voir DIRECTIVES) */
  directive?: string;
  /** satisfaction 0-100 : un membre heureux donne un peu plus, un membre vexé part à la fin de son contrat */
  satisfaction?: number;
  /** saison d'arrivée dans ton club */
  arrivee?: number;
  /** ancien joueur NBA reconverti */
  ancienJoueur?: string;
  /** clubs et postes avant ton club (du plus ancien au plus récent) */
  carriere?: { de: number; a: number; club: string; poste: string }[];
  /** dernière discussion (saison-jour) pour ne pas parler en boucle */
  derniereDiscussion?: string;
}

/** Consignes que tu peux donner à certains membres du staff, avec leur effet réel dans la simulation. */
export const DIRECTIVES: Partial<Record<RoleStaff, { id: string; nom: string; effet: string }[]>> = {
  marketing: [
    { id: 'billetterie', nom: 'Remplir la salle', effet: 'Promotions et opérations fans : +3 % de remplissage, sponsors un peu en retrait.' },
    { id: 'sponsors', nom: 'Chercher des sponsors', effet: '+10 % de revenus de sponsoring, un peu moins de monde en tribune.' },
    { id: 'image', nom: 'Soigner l’image du club', effet: 'Ta popularité monte un peu plus vite, +3 % de sponsoring.' },
  ],
  financier: [
    { id: 'prudence', nom: 'Prudence', effet: 'Budget staff −5 %, mais le proprio apprécie les comptes tenus.' },
    { id: 'equilibre', nom: 'Équilibre', effet: 'Gestion normale.' },
    { id: 'investir', nom: 'Investir', effet: 'Budget staff +6 % ; le proprio écoute mieux tes projets de salle. Le proprio économe tique.' },
  ],
  preparateur: [
    { id: 'prevention', nom: 'Prévention', effet: '−12 % de blessures, un peu plus de fatigue en match.' },
    { id: 'performance', nom: 'Performance', effet: 'Moins de fatigue en match, +8 % de blessures.' },
  ],
  medical: [
    { id: 'prudent', nom: 'Retour prudent', effet: 'Absences 10 % plus longues, mais −8 % de nouvelles blessures.' },
    { id: 'rapide', nom: 'Retour rapide', effet: 'Absences 15 % plus courtes, +8 % de blessures.' },
  ],
  developpement: [
    { id: 'jeunes', nom: 'Priorité aux jeunes', effet: 'Les 23 ans et moins progressent plus, les autres un peu moins.' },
    { id: 'tous', nom: 'Tout le groupe', effet: 'Travail réparti sur tout l’effectif.' },
  ],
  psychologue: [
    { id: 'serenite', nom: 'Sérénité', effet: 'Le moral remonte plus vite après les défaites.' },
    { id: 'exigence', nom: 'Exigence', effet: 'Moral un peu moins stable, mais la forme suit mieux les bons matchs.' },
  ],
};

/** Consigne active d'un rôle (seulement pour ton club). */
export function directiveStaff(ligue: Pick<Ligue, 'staff' | 'equipeJoueur'>, equipeId: string, role: RoleStaff): string | undefined {
  if (equipeId !== ligue.equipeJoueur) return undefined;
  return ligue.staff?.find((m) => m.role === role)?.directive;
}

export const POLES: { nom: string; roles: RoleStaff[] }[] = [
  { nom: 'Staff sportif', roles: ['assistantAttaque', 'assistantDefense', 'preparateur', 'medical', 'psychologue', 'developpement'] },
  { nom: 'Scouting et analyse', roles: ['recruteur', 'analyste'] },
  { nom: `${LIGUE_DEV}`, roles: ['coachGLeague', 'assistantGLeague'] },
  { nom: 'Administration', roles: ['marketing', 'financier'] },
];

export const INFOS_ROLE: Record<RoleStaff, { nom: string; effet: string }> = {
  assistantAttaque: { nom: 'Assistant attaque', effet: 'Qualité offensive en match ; dirige l’attaque quand tu délègues.' },
  assistantDefense: { nom: 'Assistant défense', effet: 'Qualité défensive en match ; dirige la défense quand tu délègues.' },
  preparateur: { nom: 'Préparateur physique', effet: 'Moins de fatigue en match et moins de blessures.' },
  medical: { nom: 'Kiné / médical', effet: 'Retours de blessure plus rapides.' },
  psychologue: { nom: 'Psychologue', effet: 'Moral plus stable dans le vestiaire.' },
  developpement: { nom: 'Coach développement', effet: 'Progression des joueurs de 25 ans et moins.' },
  recruteur: { nom: 'Recruteur en chef', effet: 'Estimations des prospects de la draft plus justes.' },
  analyste: { nom: 'Analyste', effet: 'Rapport sur chaque adversaire (plus complet s’il est bon), fourchettes de potentiel plus serrées.' },
  coachGLeague: { nom: `Coach ${LIGUE_DEV}`, effet: `Progression des jeunes qui jouent peu (temps de jeu en ${LIGUE_DEV}).` },
  assistantGLeague: { nom: `Assistant ${LIGUE_DEV}`, effet: `Complète le travail du coach ${LIGUE_DEV}.` },
  marketing: { nom: 'Directeur marketing', effet: 'Revenus des sponsors et de la billetterie.' },
  financier: { nom: 'Directeur financier', effet: 'Gestion du budget : marge de manœuvre accordée par le proprio.' },
};

export const ROLES = Object.keys(INFOS_ROLE) as RoleStaff[];

/** Salaire de marché selon la note (un excellent assistant coûte bien plus qu'un débutant). */
export function salaireStaff(role: RoleStaff, note: number): number {
  const base = role === 'assistantAttaque' || role === 'assistantDefense' ? 900_000 : role === 'coachGLeague' ? 500_000 : 350_000;
  return Math.round((base * Math.pow(1.045, note - 55)) / 10_000) * 10_000;
}

const PARCOURS: Record<RoleStaff, string[]> = {
  assistantAttaque: [`Ancien meneur ${LIGUE}`, 'Ex-coach en ligue européenne', 'Ancien assistant universitaire', 'Spécialiste du jeu rapide'],
  assistantDefense: [`Ancien défenseur ${LIGUE}`, 'Ex-coach défensif universitaire', 'Ancien assistant en ligue européenne'],
  preparateur: ['Ancien préparateur d’équipe nationale', 'Diplômé en sciences du sport', 'Ex-préparateur en football américain'],
  medical: ['Kiné du sport', 'Médecin du sport', 'Ex-staff médical en ligue européenne'],
  psychologue: ['Psychologue du sport', 'Ancien coach mental de haut niveau'],
  developpement: ['Spécialiste du shoot', 'Ancien coach de jeunes', 'Ex-entraîneur individuel de stars'],
  recruteur: ['Ancien recruteur international', 'Ex-recruteur universitaire', 'Spécialiste de l’Europe'],
  analyste: ['Data scientist', 'Ancien analyste vidéo', 'Ingénieur statisticien'],
  coachGLeague: [`Ancien assistant ${LIGUE}`, 'Ex-coach universitaire', `Ancien joueur de ${LIGUE_DEV}`],
  assistantGLeague: ['Jeune coach diplômé', `Ancien joueur de ${LIGUE_DEV}`],
  marketing: ['Ex-directeur marketing d’une marque de sport', 'Spécialiste des sponsors'],
  financier: ['Ancien banquier d’affaires', 'Contrôleur de gestion'],
};

function genererMembre(rng: Aleatoire, role: RoleStaff, note: number, id: string): MembreStaff {
  const o = rng.chance(0.8) ? ORIGINES_US : ORIGINES_INTER[rng.entier(0, ORIGINES_INTER.length - 1)];
  const nom = `${o.prenoms[rng.entier(0, o.prenoms.length - 1)]} ${o.noms[rng.entier(0, o.noms.length - 1)]}`;
  const p = PARCOURS[role];
  return {
    id,
    nom,
    role,
    note,
    age: rng.entier(32, 66),
    salaire: salaireStaff(role, note),
    annees: rng.entier(1, 4),
    parcours: rng.chance(0.15) ? `Passé par ${COLLEGES[rng.entier(0, COLLEGES.length - 1)]}` : p[rng.entier(0, p.length - 1)],
  };
}

/** Staff de départ de ton club : correct, sans plus (entre 50 et 66). */
export function staffInitial(ligue: Pick<Ligue, 'graine' | 'equipeJoueur'>): MembreStaff[] {
  const rng = new Aleatoire((hacher('staff' + ligue.equipeJoueur) ^ ligue.graine) >>> 0);
  return ROLES.map((r, i) => genererMembre(rng, r, rng.entier(50, 66), `staff-${i}`));
}

/** Candidats disponibles pour un poste (renouvelés chaque saison). */
export function candidats(ligue: Ligue, role: RoleStaff): MembreStaff[] {
  const rng = new Aleatoire((hacher(`cand${role}${ligue.saison}${ligue.equipeJoueur}`) ^ ligue.graine) >>> 0);
  const notes = [rng.entier(42, 55), rng.entier(55, 65), rng.entier(62, 72), rng.entier(70, 80), rng.entier(78, 92)];
  const generes = notes.map((n, i) => genererMembre(rng, role, n, `cand-${ligue.saison}-${role}-${i}`));
  return [...candidatsAnciens(ligue, role), ...generes].sort((a, b) => b.note - a.note);
}

/** Note du staff de ton club pour un rôle (60 = neutre pour les équipes de l'IA). */
export function noteStaff(ligue: Ligue, equipeId: string, role: RoleStaff): number {
  if (equipeId !== ligue.equipeJoueur || !ligue.staff) return 60;
  const m = ligue.staff.find((x) => x.role === role);
  if (!m) return 40; // poste vacant : effet négatif
  // Un membre heureux donne un peu plus (jusqu'à +2), un membre vexé un peu moins.
  return m.note + Math.round(((m.satisfaction ?? 60) - 60) / 20);
}

export function masseStaff(staff: MembreStaff[]): number {
  return staff.reduce((s, m) => s + m.salaire, 0);
}

/** Embauche (remplace le titulaire du poste). Le budget staff est fixé par le proprio. */
export function embaucher(ligue: Ligue, m: MembreStaff, budget: number): string | null {
  const actuel = ligue.staff.find((x) => x.role === m.role);
  const apres = masseStaff(ligue.staff) - (actuel?.salaire ?? 0) + m.salaire;
  if (apres > budget)
    return `Budget staff dépassé : ${(apres / 1e6).toFixed(2).replace('.', ',')} M$ pour ${(budget / 1e6).toFixed(2).replace('.', ',')} M$ autorisés par le proprio.`;
  if (actuel) noterDepart(ligue, actuel);
  const recrue: MembreStaff = { ...m, id: `staff-${ligue.saison}-${m.role}`, annees: 3, arrivee: ligue.saison, satisfaction: 65 };
  ligue.staff = [...ligue.staff.filter((x) => x.role !== m.role), recrue];
  noterEmbauche(ligue, recrue);
  return null;
}

export function licencier(ligue: Ligue, role: RoleStaff): void {
  const m = ligue.staff.find((x) => x.role === role);
  if (m) noterDepart(ligue, m);
  ligue.staff = ligue.staff.filter((x) => x.role !== role);
}

/** Fin de saison : contrats du staff décomptés ; ceux qui arrivent à terme restent s'ils sont bons (prolongés). */
export function avancerStaff(ligue: Ligue): void {
  const partis: MembreStaff[] = [];
  for (const m of ligue.staff) {
    m.annees--;
    m.age++;
    const sat = m.satisfaction ?? 60;
    m.satisfaction = Math.round(sat + (60 - sat) * 0.3); // l'été apaise
    if (m.annees <= 0) {
      // Un membre vexé ne reste pas.
      if (sat < 35) {
        partis.push(m);
        continue;
      }
      m.annees = 2;
      m.salaire = salaireStaff(m.role, m.note);
    }
  }
  for (const m of partis) {
    noterDepart(ligue, m);
    ligue.staff = ligue.staff.filter((x) => x !== m);
    publier(ligue, {
      type: 'transaction',
      titre: `${m.nom} quitte le staff`,
      texte: `En fin de contrat et mécontent, ton ${INFOS_ROLE[m.role].nom.toLowerCase()} ne prolonge pas. Le poste est vacant.`,
      equipes: [ligue.equipeJoueur],
      joueurs: [],
      importance: 2,
    });
  }
}

/** Précision des évaluations de ton club : ton sens de la détection, épaulé par le recruteur (draft) ou l'analyste (potentiels). */
export function detectionEffective(ligue: Ligue, aide: 'recruteur' | 'analyste'): number {
  const coach = ligue.coach?.attributs.detection ?? 60;
  return (coach + noteStaff(ligue, ligue.equipeJoueur, aide)) / 2;
}

// ---------------------------------------------------------------------------------------------
// Changer un membre de poste (promotion, mutation) selon les affinités entre métiers

/** Proximité entre deux métiers : part de sa compétence qu'il garde en changeant de poste. */
const AFFINITES: [RoleStaff, RoleStaff, number][] = [
  ['assistantAttaque', 'assistantDefense', 0.92],
  ['assistantGLeague', 'coachGLeague', 0.96],
  ['coachGLeague', 'assistantAttaque', 0.9],
  ['coachGLeague', 'assistantDefense', 0.9],
  ['coachGLeague', 'developpement', 0.94],
  ['assistantGLeague', 'developpement', 0.9],
  ['developpement', 'assistantAttaque', 0.88],
  ['recruteur', 'analyste', 0.9],
  ['preparateur', 'medical', 0.85],
  ['psychologue', 'developpement', 0.8],
  ['marketing', 'financier', 0.8],
];

export function affinite(de: RoleStaff, vers: RoleStaff): number {
  if (de === vers) return 1;
  const a = AFFINITES.find(([x, y]) => (x === de && y === vers) || (x === vers && y === de));
  return a ? a[2] : 0.7;
}

/** Note qu'aurait ce membre à un autre poste (sa vraie note pour ce métier). */
export function noteAuPoste(m: MembreStaff, role: RoleStaff): number {
  return Math.max(35, Math.round(m.note * affinite(m.role, role)));
}

/** Promotion si le poste visé est mieux payé sur le marché, rétrogradation s'il l'est moins. */
export function sensMutation(de: RoleStaff, vers: RoleStaff): 'promotion' | 'retrogradation' | 'mutation' {
  const a = salaireStaff(de, 60);
  const b = salaireStaff(vers, 60);
  return b > a ? 'promotion' : b < a ? 'retrogradation' : 'mutation';
}

/**
 * Change un membre de poste. Si le poste est occupé, les deux échangent leur place (chacun avec sa note au
 * nouveau poste). Une promotion le rend heureux et revalorise son salaire ; une rétrogradation le vexe.
 */
export function changerPoste(ligue: Ligue, id: string, vers: RoleStaff, budget: number): string | null {
  const m = ligue.staff.find((x) => x.id === id);
  if (!m || m.role === vers) return null;
  const autre = ligue.staff.find((x) => x.role === vers);
  const de = m.role;
  const muter = (x: MembreStaff, role: RoleStaff): MembreStaff => {
    const sens = sensMutation(x.role, role);
    const note = noteAuPoste(x, role);
    return {
      ...x,
      role,
      note,
      salaire: sens === 'promotion' ? Math.max(x.salaire, salaireStaff(role, note)) : x.salaire,
      satisfaction: Math.max(0, Math.min(100, (x.satisfaction ?? 60) + (sens === 'promotion' ? 15 : sens === 'retrogradation' ? -15 : 0))),
      directive: undefined,
    };
  };
  const nouveaux = ligue.staff.map((x) => (x.id === m.id ? muter(x, vers) : autre && x.id === autre.id ? muter(x, de) : x));
  if (masseStaff(nouveaux) > budget) return 'Budget staff dépassé : la promotion demande une augmentation que le proprio n’autorise pas.';
  ligue.staff = nouveaux;
  return null;
}
