import { LIGUE } from './marque';
// Devenir propriétaire (retours de Manaf) : rarement, un propriétaire met sa franchise en vente.
// Avec ton argent (vie perso), ta réputation et ta popularité, tu montes un groupe d'investisseurs
// pour la racheter : tu deviens propriétaire et GM. Sinon, un autre groupe l'achète.

import { publier } from './actualites';
import { forcesEquipes } from './trades';
import { creerProprio, nomProprietaire } from './proprio';
import { Aleatoire, hacher } from './rng';
import { ORIGINES_US } from './noms';
import { viePerso } from './vieperso';
import { staffInitial } from './staff';
import { NOUVELLES } from './expansion';
import type { Ligue } from './saison';

const GRANDS_MARCHES = new Set(['LAL', 'LAC', 'NYK', 'BKN', 'GSW', 'MIA', 'CHI', 'BOS', 'PHI', 'DAL', 'HOU', 'TOR']);

export interface Vente {
  saison: number;
  equipeId: string;
  vendeur: string;
  prix: number;
  /** ouverte (l'été), vendue à l'IA, ou à toi */
  statut: 'ouverte' | 'vendue' | 'toi';
  acheteur?: string;
  /** projet d'équipe d'expansion (la franchise n'existe pas encore) */
  expansion?: boolean;
}

export interface Propriete {
  equipeId: string;
  depuis: number;
  /** ta part du capital (0-1) ; le reste appartient à tes investisseurs */
  part: number;
  apport: number;
}

export interface EtatRachats {
  ventes: Vente[];
  /** ce que tu possèdes */
  propriete?: Propriete;
  /** propriétaires changés (nom du nouveau) */
  nouveauxProprios: Record<string, string>;
}

export function etatRachats(ligue: Ligue): EtatRachats {
  return (ligue.rachats ??= { ventes: [], nouveauxProprios: {} });
}

/** Valeur d'une franchise (en dollars) : marché, succès récents, et une hausse d'environ 6 % par an. */
export function valeurFranchise(ligue: Ligue, equipeId: string): number {
  const forces = forcesEquipes(ligue);
  const rang = forces.findIndex((f) => f.id === equipeId);
  const marche = GRANDS_MARCHES.has(equipeId) ? 1.6 : 1;
  const succes = 1 + (forces.length / 2 - rang) * 0.012;
  const croissance = Math.pow(1.06, Math.max(0, ligue.saison - 2027));
  return Math.round((4.2e9 * marche * succes * croissance) / 1e7) * 1e7;
}

export function estProprietaire(ligue: Ligue): boolean {
  const p = ligue.rachats?.propriete;
  return !!p && p.equipeId === ligue.equipeJoueur;
}

/** L'été : de temps en temps (≈ 1 fois tous les 8 ans), un propriétaire vend. */
export function ouvrirVentes(ligue: Ligue): Vente | null {
  const e = etatRachats(ligue);
  if (e.ventes.some((v) => v.saison === ligue.saison)) return e.ventes.find((v) => v.saison === ligue.saison) ?? null;
  const rng = new Aleatoire((hacher('vente' + ligue.saison) ^ ligue.graine) >>> 0);
  if (!rng.chance(0.13)) return null;
  const candidats = ligue.equipes.filter((x) => x.id !== e.propriete?.equipeId);
  const eq = candidats[rng.entier(0, candidats.length - 1)];
  const v: Vente = {
    saison: ligue.saison,
    equipeId: eq.id,
    vendeur: nomProprietaireActuel(ligue, eq.id),
    prix: valeurFranchise(ligue, eq.id),
    statut: 'ouverte',
  };
  e.ventes.push(v);
  publier(ligue, {
    type: 'rumeur',
    titre: `Les ${eq.nom} sont à vendre`,
    texte: `${v.vendeur} cherche un repreneur pour la franchise, estimée à ${(v.prix / 1e9).toFixed(1).replace('.', ',')} milliard(s) de dollars. Plusieurs groupes d’investisseurs sont sur les rangs.`,
    equipes: [eq.id],
    joueurs: [],
    importance: 3,
  });
  return v;
}

export function nomProprietaireActuel(ligue: Ligue, equipeId: string): string {
  const e = ligue.rachats;
  if (e?.propriete?.equipeId === equipeId) return ligue.coach.nom;
  return e?.nouveauxProprios[equipeId] ?? nomProprietaire(ligue, equipeId);
}

export function venteOuverte(ligue: Ligue): Vente | null {
  return ligue.rachats?.ventes.find((v) => v.saison === ligue.saison && v.statut === 'ouverte' && !v.expansion) ?? null;
}

/** Projets d'expansion ouverts : tant que Seattle et Las Vegas ne sont pas entrées, tu peux porter l'un des deux. */
export function projetsExpansion(ligue: Ligue): Vente[] {
  const ex = ligue.expansion;
  if (!ex || ex.active) return [];
  const e = etatRachats(ligue);
  if (e.propriete) return [];
  const prix = Math.round((5.5e9 * Math.pow(1.06, Math.max(0, ligue.saison - 2027))) / 1e7) * 1e7;
  return NOUVELLES.map((id) => {
    let v = e.ventes.find((x) => x.expansion && x.equipeId === id);
    if (!v) e.ventes.push((v = { saison: ligue.saison, equipeId: id, vendeur: `${LIGUE}`, prix, statut: 'ouverte', expansion: true }));
    return v;
  }).filter((v) => v.statut === 'ouverte');
}

export function nomEquipeVente(ligue: Ligue, v: Vente): string {
  const eq = ligue.equipes.find((x) => x.id === v.equipeId);
  if (eq) return `${eq.ville} ${eq.nom}`;
  return v.equipeId === 'SEA' ? 'Seattle SuperSoniks' : `Las Vegas ${ligue.expansion?.options.vegas.nom ?? 'Scorpions'}`;
}

/** Une fois les franchises d'expansion entrées, tu prends la direction de la tienne. */
export function prendreEquipeExpansion(ligue: Ligue): void {
  const p = ligue.rachats?.propriete;
  if (!p || p.equipeId === ligue.equipeJoueur || !ligue.equipes.some((x) => x.id === p.equipeId)) return;
  if (ligue.tactiques) delete ligue.tactiques[ligue.equipeJoueur];
  ligue.equipeJoueur = p.equipeId;
  ligue.staff = staffInitial(ligue);
  const pr = creerProprio(ligue, p.equipeId);
  ligue.proprio = { ...pr, nom: ligue.coach.nom, personnalite: 'patient', confiance: 100 };
}

/** Apport minimum pour mener un groupe d'investisseurs (le « general partner » met au moins 1 % ou 25 M$). */
export function apportMinimum(prix: number): number {
  return Math.max(25e6, prix * 0.01);
}

/** Ce que ton groupe peut réunir : ton apport multiplié par la confiance des investisseurs (réputation, popularité). */
export function capaciteGroupe(ligue: Ligue, apport: number): number {
  const c = ligue.coach;
  const levier = Math.max(0, 15 + c.reputation * 0.9 + c.popularite * 0.4);
  return apport * levier;
}

/** Tu fais une offre de rachat avec ton apport. */
export function offreRachat(ligue: Ligue, apport: number, equipeId?: string): { ok: boolean; message: string } {
  const v = equipeId
    ? (projetsExpansion(ligue).find((x) => x.equipeId === equipeId) ?? (venteOuverte(ligue)?.equipeId === equipeId ? venteOuverte(ligue) : null))
    : venteOuverte(ligue);
  if (!v) return { ok: false, message: 'Aucune franchise n’est à vendre en ce moment.' };
  const vp = viePerso(ligue);
  if (apport > vp.argent) return { ok: false, message: 'Tu n’as pas cet argent sur ton compte.' };
  if (apport < apportMinimum(v.prix))
    return { ok: false, message: `Il faut apporter au moins ${(apportMinimum(v.prix) / 1e6).toFixed(0)} M$ pour mener le groupe.` };
  if (ligue.coach.reputation < 60) return { ok: false, message: 'Les investisseurs ne te suivent pas encore : il faut une réputation d’au moins 60.' };
  const total = capaciteGroupe(ligue, apport);
  if (total < v.prix) {
    return {
      ok: false,
      message: `Ton groupe ne réunit que ${(total / 1e9).toFixed(2).replace('.', ',')} G$ sur ${(v.prix / 1e9).toFixed(2).replace('.', ',')} : il faut plus d’apport ou plus de réputation.`,
    };
  }
  // Un groupe concurrent peut surenchérir : plus ta marge est grande, plus tu as de chances.
  const rng = new Aleatoire((hacher('rachat' + ligue.saison + apport) ^ ligue.graine) >>> 0);
  const marge = total / v.prix - 1;
  if (!rng.chance(Math.min(0.9, 0.45 + marge * 1.5 + (ligue.coach.reputation - 60) * 0.01))) {
    return { ok: false, message: 'Un groupe concurrent a été préféré cette fois. Tu pourras retenter si une autre occasion se présente.' };
  }
  vp.argent -= apport;
  const nomEq = nomEquipeVente(ligue, v);
  vp.historique.push({ saison: ligue.saison, libelle: `${v.expansion ? 'Projet d’expansion' : 'Rachat'} : ${nomEq} (apport)`, montant: -apport });
  v.statut = 'toi';
  v.acheteur = ligue.coach.nom;
  const e = etatRachats(ligue);
  e.propriete = { equipeId: v.equipeId, depuis: ligue.saison, part: apport / v.prix, apport };
  if (v.expansion) {
    publier(ligue, {
      type: 'evenement',
      titre: `${ligue.coach.nom} portera la franchise de ${nomEq}`,
      texte: `La ${LIGUE} retient le groupe d’investisseurs de ${ligue.coach.nom} pour la future franchise. Il en sera propriétaire et GM dès son entrée dans la ligue.`,
      equipes: [],
      joueurs: [],
      importance: 3,
    });
    return { ok: true, message: `Projet retenu : tu seras propriétaire et GM de ${nomEq} dès son entrée dans la ligue.` };
  }
  // Tu diriges ta franchise : propriétaire et GM.
  if (ligue.equipeJoueur !== v.equipeId) {
    if (ligue.tactiques) delete ligue.tactiques[ligue.equipeJoueur];
    ligue.equipeJoueur = v.equipeId;
    ligue.staff = staffInitial(ligue);
  }
  const pr = creerProprio(ligue, v.equipeId);
  ligue.proprio = { ...pr, nom: ligue.coach.nom, personnalite: 'patient', confiance: 100 };
  ligue.emploi = undefined;
  const eq = ligue.equipes.find((x) => x.id === v.equipeId)!;
  publier(ligue, {
    type: 'evenement',
    titre: `${ligue.coach.nom} rachète les ${eq.nom}`,
    texte: `À la tête d’un groupe d’investisseurs, ${ligue.coach.nom} devient propriétaire de la franchise (${(v.prix / 1e9).toFixed(2).replace('.', ',')} G$) et en garde la direction sportive.`,
    equipes: [eq.id],
    joueurs: [],
    importance: 3,
  });
  return { ok: true, message: `Félicitations : tu es propriétaire des ${eq.nom} (${Math.round(e.propriete.part * 1000) / 10} % du capital) !` };
}

/** Au lancement de la saison, une vente toujours ouverte est conclue par un autre groupe. */
export function conclureVentes(ligue: Ligue): void {
  const v = venteOuverte(ligue);
  if (!v) return;
  const rng = new Aleatoire((hacher('acheteur' + ligue.saison) ^ ligue.graine) >>> 0);
  const o = ORIGINES_US;
  const nom = `${o.prenoms[rng.entier(0, o.prenoms.length - 1)]} ${o.noms[rng.entier(0, o.noms.length - 1)]}`;
  v.statut = 'vendue';
  v.acheteur = nom;
  etatRachats(ligue).nouveauxProprios[v.equipeId] = nom;
  const eq = ligue.equipes.find((x) => x.id === v.equipeId)!;
  if (v.equipeId === ligue.equipeJoueur && ligue.proprio) ligue.proprio = { ...ligue.proprio, nom, confiance: 60 };
  publier(ligue, {
    type: 'transaction',
    titre: `Les ${eq.nom} changent de propriétaire`,
    texte: `${nom} rachète la franchise à ${v.vendeur} pour ${(v.prix / 1e9).toFixed(2).replace('.', ',')} milliard(s) de dollars.`,
    equipes: [eq.id],
    joueurs: [],
    importance: 2,
  });
}

/** Valeur de ta part (pour ton patrimoine). */
export function valeurPart(ligue: Ligue): number {
  const p = ligue.rachats?.propriete;
  return p ? Math.round(p.part * valeurFranchise(ligue, p.equipeId)) : 0;
}
