import { LIGUE } from './marque';
// Intersaison : retraites, fins de contrat, prolongations et marché des agents libres.
// Les équipes de l'IA décident selon la valeur du joueur, son coût, leurs besoins et leur masse salariale.

import { EFFECTIF_MAX, contratGaranti, masseCoupes, masseSalariale, seuilsCap, valeurMarche, type Contrat } from './contrats';
import { bruitStable, type Aleatoire } from './rng';
import { publier } from './actualites';
import { notifier } from './notifications';
import { resumeCarriere } from './reconversion';
import type { Ligue } from './saison';
import type { Joueur } from './types';

export const AGENT_LIBRE = 'FA';

export type TypeTransaction = 'retraite' | 'prolongation' | 'signature' | 'depart' | 'draft' | 'trade' | 'coupe' | 'expansion';

export interface Transaction {
  saison: number;
  type: TypeTransaction;
  joueurId: string;
  nom: string;
  /** équipe concernée (nouvelle équipe pour une signature, ancienne pour un départ ou une retraite) */
  equipeId: string;
  salaire?: number;
  annees?: number;
  texte: string;
  /** échange : ce que chaque équipe reçoit (noms des joueurs et des choix) */
  echange?: { equipeA: string; equipeB: string; recoitA: { id?: string; nom: string }[]; recoitB: { id?: string; nom: string }[]; jour?: number };
}

export interface Retraite {
  joueurId: string;
  nom: string;
  saison: number;
  age: number;
  equipeId: string;
  general: number;
  /** le joueur tel qu'il était au moment de sa retraite (pour garder sa fiche consultable) */
  joueur?: Joueur;
}

const EFFECTIF_MIN = 13;
/** Joueurs sous contrat standard (hors two-way). */
const sousContrat = (l: Joueur[]) => l.filter((j) => j.contrat?.type !== 'twoWay');

export function noter(ligue: Ligue, t: Omit<Transaction, 'saison'>) {
  ligue.transactions.push({ saison: ligue.saison, ...t });
}

/** Retraites : l'âge, le niveau et l'envie décident. Un vieux joueur encore très fort continue. */
/** Longévité propre à chaque joueur (corps, hygiène de vie, envie) : de −2,5 à +3 ans ; les légendes en plus. */
const LONGEVITE_CONNUE: Record<string, number> = {
  'lebrun-jaymes': 3,
  'stefan-kurry': 3,
  'kevyn-durrant': 2,
  'al-horforde': 2,
  'chris-paul': 1,
  'mike-connely': 1,
};
export function longevite(j: Pick<Joueur, 'id'>): number {
  return LONGEVITE_CONNUE[j.id] ?? bruitStable(j.id, 'longevite') * 2.75 + 0.25;
}

/**
 * Chance de prendre sa retraite cet été : propre à chacun. L'âge compte, mais aussi le niveau (une star encore au
 * sommet continue), la longévité du joueur, le contrat qui court encore, et le fait de trouver ou non un club.
 */
export function chanceRetraite(j: Joueur): number {
  if (j.age >= 45) return 1;
  const ageEff = j.age - longevite(j) - (j.general >= 88 ? 2.5 : j.general >= 85 ? 1.5 : j.general >= 80 ? 0.8 : 0);
  let p = 0;
  if (ageEff >= 40) p = 0.6 + (ageEff - 40) * 0.15;
  else if (ageEff >= 38) p = 0.4 + Math.max(0, 80 - j.general) * 0.04;
  else if (ageEff >= 36) p = 0.2 + Math.max(0, 77 - j.general) * 0.04;
  else if (ageEff >= 34) p = 0.08 + Math.max(0, 74 - j.general) * 0.035;
  else if (ageEff >= 32) p = 0.03 + Math.max(0, 70 - j.general) * 0.03;
  else if (j.age >= 31 && j.general < 63) p = 0.3;
  // Encore sous contrat la saison prochaine (et bien payé) : on va souvent au bout.
  if (j.contrat && j.contrat.annees >= 2 && j.contrat.salaire >= 8e6 && j.age < 43) p *= 0.45;
  if (j.equipeId === AGENT_LIBRE) p = p * 1.4 + (j.age >= 33 ? 0.12 : 0);
  return Math.max(0, Math.min(1, p));
}

/** Première saison de la partie. */
export function saisonInitiale(ligue: Ligue): number {
  return ligue.saisonInitiale ?? Math.min(ligue.saison, ...ligue.previsions.map((p) => p.saison));
}

/** Star d'aujourd'hui (joueur réel du début de partie, encore du niveau d'un titulaire solide ou gros marqueur). */
export function starActuelle(j: Joueur): boolean {
  return !j.classe && !/^fa\d{4}-/.test(j.id) && (j.general >= 79 || j.reference.pts >= 17);
}

export function retraites(ligue: Ligue, rng: Aleatoire, exclure: (j: Joueur) => boolean = () => false): void {
  // Les stars actuelles jouent au moins deux saisons de plus dans la partie : pas de vague de départs dès le premier été.
  const protege = (j: Joueur) => ligue.saison < saisonInitiale(ligue) + 2 && starActuelle(j) && j.age < 45;
  for (const j of Object.values(ligue.joueurs)) {
    if (exclure(j)) continue;
    // Tournée d'adieu annoncée : il tient parole.
    const adieu = !!ligue.dernieresSaisons?.[ligue.saison]?.includes(j.id);
    if (!adieu && protege(j)) continue;
    const p = adieu ? 1 : chanceRetraite(j);
    if (p > 0 && rng.chance(p)) {
      const resume = resumeCarriere(ligue, j);
      ligue.retraites.push({
        joueurId: j.id,
        nom: j.nom,
        saison: ligue.saison,
        age: j.age,
        equipeId: j.equipeId,
        general: j.general,
        joueur: JSON.parse(JSON.stringify(j)) as Joueur,
      });
      noter(ligue, { type: 'retraite', joueurId: j.id, nom: j.nom, equipeId: j.equipeId, texte: `${j.nom} prend sa retraite à ${j.age} ans.` });
      // Les grandes carrières font la une.
      const legende = resume.allStar >= 5 || (resume.allStar >= 3 && resume.titres >= 1) || j.general >= 85;
      if (legende || resume.allStar >= 1 || j.general >= 78) {
        publier(ligue, {
          type: 'article',
          titre: legende ? `${j.nom} raccroche : la fin d’une légende` : `${j.nom} prend sa retraite`,
          texte: `${j.nom} met un terme à sa carrière à ${j.age} ans, après ${resume.texte}.${legende ? ' Toute la ligue lui rend hommage.' : ''}`,
          corps: [
            `${j.nom} met un terme à sa carrière à ${j.age} ans.`,
            `Son parcours : ${resume.texte}.`,
            j.equipeId !== AGENT_LIBRE
              ? `Il jouait cette saison chez les ${ligue.equipes.find((e) => e.id === j.equipeId)?.nom ?? j.equipeId}.`
              : 'Il était sans club depuis la fin de saison.',
            legende ? 'Toute la ligue lui rend hommage : ses anciens clubs pourraient retirer son maillot.' : 'Une belle carrière se referme.',
          ],
          equipes: j.equipeId !== AGENT_LIBRE ? [j.equipeId] : [],
          joueurs: [],
          importance: legende ? 3 : 2,
        });
      }
      delete ligue.joueurs[j.id];
    }
  }
}

/**
 * Bilan de l'été dans les news : toutes les retraites de la saison (et les départs à l'étranger) dans un même
 * article, pour ne pas avoir à fouiller les transactions. Tes joueurs qui raccrochent arrivent aussi en message.
 */
export function annoncerRetraitesEte(ligue: Ligue, liste: Retraite[], departs: Transaction[]): void {
  if (!liste.length && !departs.length) return;
  const nomEq = (id?: string) => ligue.equipes.find((e) => e.id === id)?.nom;
  const tries = [...liste].sort((a, b) => b.general - a.general);
  const lignes = tries.map((r) => {
    const c = r.joueur ? resumeCarriere(ligue, r.joueur).texte : '';
    const eq = nomEq(r.equipeId);
    return `${r.nom} (${r.age} ans${eq ? `, ${eq}` : ', sans club'}) : ${c}.`;
  });
  // Les plus grandes carrières d'abord (sélections All-Star, puis niveau).
  const allStars = (r: Retraite) => (r.joueur ? resumeCarriere(ligue, r.joueur).allStar : 0);
  const grands = tries
    .filter((r) => allStars(r) >= 1)
    .sort((a, b) => allStars(b) - allStars(a) || b.general - a.general)
    .map((r) => r.nom);
  const corps = [
    liste.length
      ? `${liste.length} joueur${liste.length > 1 ? 's' : ''} ont annoncé leur retraite cet été${grands.length ? `, dont ${grands.slice(0, 4).join(', ')}` : ''}.`
      : 'Pas de retraite marquante cet été.',
    ...lignes,
  ];
  if (departs.length) {
    corps.push(
      `Ils quittent la ${LIGUE} : ${departs.length} agent${departs.length > 1 ? 's' : ''} libre${departs.length > 1 ? 's' : ''} partent jouer à l'étranger.`,
    );
    corps.push(...departs.slice(0, 25).map((d) => d.texte));
  }
  publier(
    ligue,
    {
      type: 'article',
      titre: liste.length
        ? `Ils raccrochent : ${liste.length} retraite${liste.length > 1 ? 's' : ''} cet été${grands.length ? `, dont ${grands[0]}` : ''}`
        : `Ils quittent la ${LIGUE} : ${departs.length} départs à l'étranger`,
      texte: corps[0],
      corps,
      equipes: [...new Set(liste.map((r) => r.equipeId).filter((id) => id && id !== AGENT_LIBRE))],
      joueurs: [],
      importance: grands.length ? 3 : 2,
    },
    { notifier: false },
  );
  const miens = liste.filter((r) => r.equipeId === ligue.equipeJoueur);
  for (const r of miens)
    notifier(ligue, {
      cat: 'transaction',
      titre: `${r.nom} prend sa retraite`,
      texte: `${r.nom} met fin à sa carrière à ${r.age} ans${r.joueur ? ` (${resumeCarriere(ligue, r.joueur).texte})` : ''}. Merci pour tout.`,
      page: 'transactions',
    });
}

/** Durée proposée selon l'âge : longue pour les jeunes, courte pour les vétérans. */
function dureeContrat(j: Joueur, rng: Aleatoire): number {
  if (j.age >= 34) return 1;
  if (j.age >= 31) return rng.entier(1, 2);
  if (j.age >= 27) return rng.entier(2, 4);
  return rng.entier(3, 5);
}

export function nouveauContrat(_j: Joueur, salaire: number, annees: number, saison: number): Contrat {
  const s = seuilsCap(saison);
  const type = salaire >= s.cap * 0.25 ? 'max' : salaire <= s.minimum * 1.05 ? 'minimum' : 'standard';
  return { salaire: Math.max(s.minimum, Math.round(salaire)), annees, type };
}

/**
 * Options de contrat (appelée après le décompte des contrats, avant les fins de contrat) : la dernière année
 * d'un contrat avec option est décidée maintenant.
 * - Option joueur : il la refuse (et devient agent libre) s'il vaut nettement plus sur le marché.
 * - Option équipe : ton choix pour ton club (exercée par défaut) ; l'IA la lève si le joueur vaut son salaire.
 */
export function optionsDeContrat(ligue: Ligue): void {
  for (const j of Object.values(ligue.joueurs)) {
    const c = j.contrat;
    if (!c?.option || c.annees !== 1 || j.equipeId === AGENT_LIBRE) continue;
    const valeur = valeurMarche(j, ligue.saison);
    const mien = j.equipeId === ligue.equipeJoueur;
    let reste: boolean;
    if (c.option === 'joueur') reste = valeur <= c.salaire * 1.1 || j.age >= 34;
    else reste = mien ? c.decisionOption !== 'refusee' : valeur >= c.salaire * 0.85;
    const montant = `${(c.salaire / 1e6).toFixed(1).replace('.', ',')} M$`;
    const texte = reste
      ? c.option === 'joueur'
        ? `${j.nom} a choisi d’activer son option joueur : il reste chez toi une saison de plus, à ${montant}. C’était sa décision, pas la tienne. Tu peux lui proposer une prolongation depuis sa fiche.`
        : `Comme tu l’as décidé, l’option équipe de ${j.nom} est levée : il reste une saison de plus, à ${montant}.`
      : c.option === 'joueur'
        ? `${j.nom} renonce à son option joueur (${montant}) : il pense valoir plus sur le marché et devient agent libre. Tu peux encore lui faire une offre en free agency.`
        : `Comme tu l’as décidé, l’option équipe de ${j.nom} n’est pas levée : il devient agent libre (tu gardes ses Bird rights pour lui faire une offre).`;
    if (!reste) c.annees = 0;
    delete c.option;
    delete c.decisionOption;
    if (mien)
      notifier(ligue, {
        cat: 'contrat',
        titre: reste
          ? c.option === 'joueur'
            ? `${j.nom} active son option joueur et reste`
            : `Option équipe levée : ${j.nom} reste`
          : c.option === 'joueur'
            ? `${j.nom} renonce à son option et devient libre`
            : `Option équipe refusée : ${j.nom} devient libre`,
        texte,
        joueurId: j.id,
        page: reste ? 'joueur' : 'freeagency',
        pageId: reste ? j.id : undefined,
      });
  }
}

/**
 * Fins de contrat (appelée quand la nouvelle saison commence, contrats déjà décomptés) :
 * l'équipe prolonge si le joueur vaut son prix et qu'elle a besoin de lui ; sinon il devient agent libre.
 */
export function finsDeContrat(ligue: Ligue, rng: Aleatoire): void {
  for (const j of Object.values(ligue.joueurs)) {
    if (!j.contrat || j.contrat.annees > 0 || j.equipeId === AGENT_LIBRE) continue;
    const equipe = j.equipeId;
    // Prolongation signée pendant le contrat : le nouveau contrat démarre, le joueur reste.
    const prol = j.contrat.prolongation;
    if (prol) {
      j.contrat = nouveauContrat(j, prol.salaire, prol.annees, ligue.saison);
      if (prol.option && prol.annees >= 2) j.contrat.option = prol.option;
      delete j.discussionProlongation;
      continue;
    }
    if (j.contrat.type === 'twoWay' && j.general >= 70) j.contrat = { ...j.contrat, type: 'standard' }; // devenu un vrai joueur NBA
    if (equipe === ligue.equipeJoueur && j.contrat.type !== 'twoWay') {
      // Ton joueur en fin de contrat : c'est toi qui décides pendant la free agency (avec ses Bird rights).
      noter(ligue, {
        type: 'depart',
        joueurId: j.id,
        nom: j.nom,
        equipeId: equipe,
        texte: `${j.nom} arrive en fin de contrat : tu peux le re-signer pendant la free agency.`,
      });
      j.equipeId = AGENT_LIBRE;
      j.contrat = undefined;
      j.droitsBird = equipe;
      continue;
    }
    const effectif = Object.values(ligue.joueurs).filter((x) => x.equipeId === equipe);
    const rang = [...effectif].sort((a, b) => b.general - a.general).indexOf(j);
    const prix = valeurMarche(j, ligue.saison);
    if (j.contrat.type === 'twoWay') {
      // Two-way : gardé s'il est jeune et prometteur, sinon libéré.
      if (j.age <= 25 && j.potentiel >= 72 && rng.chance(0.6)) j.contrat = { salaire: seuilsCap(ligue.saison).twoWay, annees: 1, type: 'twoWay' };
      else liberer(ligue, j, `${j.nom} n'est pas conservé (contrat two-way terminé).`);
      continue;
    }
    // Les rookies de 1er tour sont presque toujours prolongés (agent libre restreint) s'ils sont bons.
    const rookieBon = j.contrat.type === 'rookie' && j.general >= 76;
    const masse = masseSalariale(effectif.filter((x) => x !== j));
    const seuils = seuilsCap(ligue.saison);
    let p = rang < 3 ? 0.92 : rang < 8 ? 0.7 : rang < 11 ? 0.4 : 0.15;
    if (rookieBon) p = 0.97;
    if (j.age >= 33) p *= 0.6;
    // Discipline financière : au-delà de la taxe, on ne garde que l'essentiel ; au-delà du 2e apron, presque rien.
    if (masse + prix > seuils.apron2) p *= rang < 2 ? 0.6 : 0.1;
    else if (masse + prix > seuils.taxe) p *= rang < 3 ? 0.9 : 0.45;
    if (rng.chance(p)) {
      const annees = dureeContrat(j, rng);
      j.contrat = nouveauContrat(j, prix * (0.9 + rng.suivant() * 0.2), annees, ligue.saison);
      noter(ligue, {
        type: 'prolongation',
        joueurId: j.id,
        nom: j.nom,
        equipeId: equipe,
        salaire: j.contrat.salaire,
        annees,
        texte: `${j.nom} prolonge avec son équipe.`,
      });
    } else liberer(ligue, j, `${j.nom} quitte son équipe et devient agent libre.`);
  }
}

function liberer(ligue: Ligue, j: Joueur, texte: string) {
  noter(ligue, { type: 'depart', joueurId: j.id, nom: j.nom, equipeId: j.equipeId, texte });
  if (j.contrat?.type !== 'twoWay') j.droitsBird = j.equipeId;
  j.equipeId = AGENT_LIBRE;
  j.contrat = undefined;
}

/**
 * Marché des agents libres pour les équipes de l'IA (et pour la tienne tant que la négociation n'est pas
 * en place, si `inclureJoueur`) : chaque équipe complète son effectif avec le meilleur joueur qu'elle peut
 * s'offrir, en visant d'abord le poste où elle est la plus faible.
 */
export function marcheAgentsLibres(ligue: Ligue, rng: Aleatoire, inclureJoueur = true): void {
  const s = seuilsCap(ligue.saison);
  const libres = () => Object.values(ligue.joueurs).filter((j) => j.equipeId === AGENT_LIBRE);
  // Plusieurs tours : les meilleurs agents libres partent en premier.
  for (let tour = 0; tour < 12; tour++) {
    const equipes = [...ligue.equipes].sort(() => rng.suivant() - 0.5);
    let signe = false;
    for (const e of equipes) {
      const effectif = sousContrat(Object.values(ligue.joueurs).filter((j) => j.equipeId === e.id));
      const moi = e.id === ligue.equipeJoueur;
      // Ton équipe : ton staff ne complète l'effectif (au minimum) que s'il manque des joueurs.
      if (moi && (!inclureJoueur || effectif.length >= EFFECTIF_MIN)) continue;
      if (effectif.length >= EFFECTIF_MAX) continue;
      if (effectif.length >= EFFECTIF_MIN && rng.chance(0.6)) continue;
      const masse = masseSalariale(effectif) + masseCoupes(ligue, e.id);
      const espace = Math.max(0, s.cap - masse);
      // Au-dessus du cap : exception (mid-level) une fois, sinon minimum.
      const budget = moi ? s.minimum : espace > s.minimum ? espace : masse < s.apron1 ? s.cap * 0.087 : s.minimum;
      const besoin = posteFaible(effectif);
      const candidats = libres()
        .map((j) => ({ j, prix: valeurMarche(j, ligue.saison) }))
        .filter((c) => c.prix <= budget * 1.05 || c.prix <= s.minimum * 1.1)
        .sort(
          (a, b) =>
            b.j.general + (b.j.poste === besoin ? 2 : 0) - malusAffilie(ligue, b.j) - (a.j.general + (a.j.poste === besoin ? 2 : 0) - malusAffilie(ligue, a.j)),
        );
      const choix = candidats[0];
      if (!choix) continue;
      const salaire = Math.min(choix.prix, Math.max(s.minimum, budget));
      const annees = dureeContrat(choix.j, rng);
      choix.j.equipeId = e.id;
      choix.j.contrat = nouveauContrat(choix.j, salaire, annees, ligue.saison);
      choix.j.moral = 65;
      delete choix.j.affilie;
      noter(ligue, {
        type: 'signature',
        joueurId: choix.j.id,
        nom: choix.j.nom,
        equipeId: e.id,
        salaire: choix.j.contrat.salaire,
        annees,
        texte: `${choix.j.nom} signe ${annees} an${annees > 1 ? 's' : ''} chez les ${e.nom}.`,
      });
      signe = true;
    }
    if (!signe) break;
  }
}

export function posteFaible(effectif: Joueur[]): Joueur['poste'] {
  const postes: Joueur['poste'][] = ['PG', 'SG', 'SF', 'PF', 'C'];
  const score = (p: Joueur['poste']) =>
    effectif
      .filter((j) => j.poste === p)
      .map((j) => j.general)
      .sort((a, b) => b - a)
      .slice(0, 2)
      .reduce((a, b) => a + b, 0);
  return [...postes].sort((a, b) => score(a) - score(b))[0];
}

/** Décompte d'une saison sur tous les contrats, avec une petite hausse annuelle (+5 %). */
export function avancerContrats(ligue: Ligue, exclure: (j: Joueur) => boolean = () => false): void {
  for (const j of Object.values(ligue.joueurs)) {
    if (!j.contrat || exclure(j)) continue;
    j.contrat.annees--;
    if (j.contrat.annees > 0 && j.contrat.type !== 'twoWay') j.contrat.salaire = Math.round(j.contrat.salaire * 1.05);
    if (j.contrat.annees > 0 && j.contrat.type === 'twoWay') j.contrat.salaire = seuilsCap(ligue.saison).twoWay;
  }
}

/** Où partent les joueurs qui quittent la NBA (pour les news). */
const DESTINATIONS_ETRANGER = [
  'en Espagne',
  'en Turquie',
  'en Grèce',
  'en Italie',
  'en France',
  'en Allemagne',
  'en Serbie',
  'en Israël',
  'en Chine',
  'en Australie',
  'au Japon',
  'en Lituanie',
];

/** Un joueur qui part jouer hors de la NBA : il n'est plus dans la ligue, mais il est suivi et peut revenir. */
export function envoyerEtranger(ligue: Ligue, j: Joueur, rng: Aleatoire, club?: string): void {
  const ou = club ?? DESTINATIONS_ETRANGER[rng.entier(0, DESTINATIONS_ETRANGER.length - 1)];
  delete ligue.joueurs[j.id];
  if (j.age > 31) return; // en fin de carrière, il ne reviendra pas
  j.equipeId = AGENT_LIBRE;
  delete j.contrat;
  delete j.droitsBird;
  delete j.gLeague;
  delete j.affilie;
  ligue.etranger ??= {};
  ligue.etranger[j.id] = { joueur: j, depuis: ligue.saison, ou };
}

/** Agents libres trop justes pour la NBA : la plupart partent jouer ailleurs (Europe, G League, Chine…). */
export function departsEtranger(ligue: Ligue, rng: Aleatoire, exclure: (j: Joueur) => boolean = () => false): void {
  for (const j of Object.values(ligue.joueurs)) {
    if (j.equipeId !== AGENT_LIBRE || exclure(j) || affilieA(ligue, j)) continue;
    const p = j.general < 60 ? 0.85 : j.general < 64 ? 0.6 : j.general < 68 ? 0.25 : 0.05;
    if (rng.chance(p)) {
      const ou = DESTINATIONS_ETRANGER[rng.entier(0, DESTINATIONS_ETRANGER.length - 1)];
      noter(ligue, { type: 'depart', joueurId: j.id, nom: j.nom, equipeId: AGENT_LIBRE, texte: `${j.nom} quitte la ${LIGUE} pour jouer ${ou}.` });
      envoyerEtranger(ligue, j, rng, ou);
    }
  }
}

/**
 * Chaque été, les joueurs partis à l'étranger progressent (ils y jouent beaucoup) et vieillissent.
 * Ceux qui ont percé reviennent en NBA comme agents libres ; les autres y font leur carrière.
 */
export function retoursEtranger(ligue: Ligue, rng: Aleatoire, evoluer: (j: Joueur) => void): Joueur[] {
  const revenus: Joueur[] = [];
  for (const [id, e] of Object.entries(ligue.etranger ?? {})) {
    const j = e.joueur;
    if (e.depuis >= ligue.saison - 1) continue; // parti cet été : sa saison commence à peine
    j.age++;
    j.experience = (j.experience ?? 0) + 1;
    delete j.rookie;
    evoluer(j);
    const annees = ligue.saison - e.depuis;
    if (j.age > 31 || annees > 6) {
      delete ligue.etranger![id];
      continue;
    }
    const chance = j.general >= 70 ? 0.8 : j.general >= 66 ? 0.45 : j.general >= 63 ? 0.15 : 0;
    if (annees >= 1 && rng.chance(chance) && !ligue.joueurs[id]) {
      delete ligue.etranger![id];
      j.equipeId = AGENT_LIBRE;
      j.blessure = null;
      j.forme = 0;
      j.moral = 65;
      ligue.joueurs[id] = j;
      revenus.push(j);
      noter(ligue, {
        type: 'depart',
        joueurId: id,
        nom: j.nom,
        equipeId: AGENT_LIBRE,
        texte: `${j.nom} revient d'un passage ${e.ou} et cherche un contrat ${LIGUE}.`,
      });
    }
  }
  return revenus;
}

/**
 * Effectifs trop longs (plus de 16 contrats standard) : l'équipe coupe ses joueurs les moins utiles,
 * en protégeant les choix de 1er tour et les gros contrats.
 */
/** Club dont il porte le maillot en équipe de développement, sans contrat pro (null sinon). */
export function affilieA(ligue: Ligue, j: Joueur): string | null {
  return j.equipeId === AGENT_LIBRE && j.affilie?.saison === ligue.saison ? j.affilie.equipeId : null;
}

/** Les autres clubs regardent d'abord les joueurs qui ne jouent nulle part. */
export function malusAffilie(ligue: Ligue, j: Joueur): number {
  return affilieA(ligue, j) ? 5 : 0;
}

/** Joueurs en trop dans ton effectif (contrats standard, 16 au maximum au coup d'envoi de la saison). */
export function excedentEffectif(ligue: Ligue): number {
  return Math.max(0, sousContrat(Object.values(ligue.joueurs).filter((j) => j.equipeId === ligue.equipeJoueur)).length - EFFECTIF_MAX);
}

/** Coupe un joueur : il devient agent libre. Un salaire garanti reste compté jusqu'à la fin du contrat. */
export function couper(ligue: Ligue, j: Joueur, texte?: string): void {
  const club = ligue.equipes.find((e) => e.id === j.equipeId);
  if (!club) return;
  if (j.contrat && contratGaranti(j.contrat, ligue.saison)) {
    ligue.salairesMorts = (ligue.salairesMorts ?? []).filter((s) => s.fin >= ligue.saison);
    ligue.salairesMorts.push({ equipeId: club.id, joueurId: j.id, nom: j.nom, salaire: j.contrat.salaire, fin: ligue.saison + j.contrat.annees - 1 });
  }
  noter(ligue, { type: 'coupe', joueurId: j.id, nom: j.nom, equipeId: club.id, texte: texte ?? `${j.nom} est coupé par les ${club.nom}.` });
  j.equipeId = AGENT_LIBRE;
  j.contrat = undefined;
  j.frustration = 0;
  delete j.gLeague;
  delete j.affilie;
  delete j.griefs;
  delete j.demandeTransfert;
}

/** `sauf` : club laissé tel quel ; `seulement` : ne s'occuper que de ces clubs. */
export function ajusterEffectifs(ligue: Ligue, sauf?: string, seulement?: string[]): void {
  for (const e of ligue.equipes) {
    if (e.id === sauf || (seulement && !seulement.includes(e.id))) continue;
    const effectif = sousContrat(Object.values(ligue.joueurs).filter((j) => j.equipeId === e.id));
    if (effectif.length <= EFFECTIF_MAX) continue;
    const utilite = (j: Joueur) =>
      j.general + (j.age <= 23 ? (j.potentiel - j.general) * 0.5 : 0) + (j.contrat?.type === 'rookie' ? 4 : 0) + Math.min(6, (j.contrat?.salaire ?? 0) / 5e6);
    const coupes = [...effectif].sort((a, b) => utilite(a) - utilite(b)).slice(0, effectif.length - EFFECTIF_MAX);
    for (const j of coupes) {
      if (j.age <= 24 && j.potentiel >= 68 && sousTwoWay(ligue, e.id) < 3) {
        j.contrat = { salaire: seuilsCap(ligue.saison).twoWay, annees: 1, type: 'twoWay' };
        continue;
      }
      couper(ligue, j);
    }
  }
}

export function sousTwoWay(ligue: Ligue, equipeId: string): number {
  return Object.values(ligue.joueurs).filter((j) => j.equipeId === equipeId && j.contrat?.type === 'twoWay').length;
}

/** Chaque équipe complète ses 3 places two-way avec de jeunes agents libres prometteurs. */
export function completerTwoWay(ligue: Ligue): void {
  const s = seuilsCap(ligue.saison);
  const libres = Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === AGENT_LIBRE && j.age <= 24 && (j.experience ?? 0) <= 3 && !affilieA(ligue, j))
    .sort((a, b) => b.general + b.potentiel - a.general - a.potentiel);
  // Tu as renvoyé un two-way en équipe de développement : sa place reste libre, à toi de la donner.
  const aMoi = Object.values(ligue.joueurs).some((j) => affilieA(ligue, j) === ligue.equipeJoueur);
  for (const e of ligue.equipes) {
    if (aMoi && e.id === ligue.equipeJoueur) continue;
    let n = sousTwoWay(ligue, e.id);
    while (n < 3 && libres.length) {
      const j = libres.shift()!;
      j.equipeId = e.id;
      j.contrat = { salaire: s.twoWay, annees: 1, type: 'twoWay' };
      delete j.affilie;
      noter(ligue, {
        type: 'signature',
        joueurId: j.id,
        nom: j.nom,
        equipeId: e.id,
        salaire: s.twoWay,
        annees: 1,
        texte: `${j.nom} signe un contrat two-way chez les ${e.nom}.`,
      });
      n++;
    }
  }
}

/**
 * Plancher salarial : une équipe sous la masse minimum paie la différence à ses joueurs
 * (comme en NBA, où l'écart est versé à l'effectif).
 */
export function respecterPlancher(ligue: Ligue): void {
  const s = seuilsCap(ligue.saison);
  for (const e of ligue.equipes) {
    const eff = sousContrat(Object.values(ligue.joueurs).filter((j) => j.equipeId === e.id && !!j.contrat));
    const masse = masseSalariale(eff);
    if (masse >= s.plancher || masse <= 0) continue;
    const facteur = s.plancher / masse;
    for (const j of eff) j.contrat!.salaire = Math.round((j.contrat!.salaire * facteur) / 10_000) * 10_000;
  }
}
