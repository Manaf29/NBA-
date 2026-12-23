import { LIGUE } from './marque';
// Expansion pilotée par le commissaire : Seattle et Las Vegas rejoignent la ligue la saison suivant ta prise de
// fonctions (2027-28), si tu mènes le processus à bien. Tu fixes le droit d'entrée, tu choisis les groupes de
// propriétaires parmi les candidats, l'identité de Las Vegas et le réalignement des conférences, puis le Board of
// Governors vote (il faut les trois quarts des voix). Une fois approuvée, l'expansion suit le circuit habituel :
// arrivée des deux franchises à l'été, protections, draft d'expansion.

import { publier } from './actualites';
import { VEGAS_PAR_DEFAUT, type IdentiteVegas } from './expansion';
import { notifier } from './notifications';
import { ORIGINES_US } from './noms';
import { Aleatoire, hacher } from './rng';
import type { Ligue } from './saison';
import { instant, ouvrirDossier, poidsPolitique, siegeDe, type Siege } from './siege';

export type VilleExpansion = 'SEA' | 'LVG';
export const VILLES_EXPANSION: Record<VilleExpansion, string> = { SEA: 'Seattle', LVG: 'Las Vegas' };

export interface GroupeProprio {
  id: string;
  ville: VilleExpansion;
  nom: string;
  meneur: string;
  profil: string;
  /** fortune du meneur, en milliards de dollars */
  fortune: number;
  /** solidité financière (0-100) */
  solidite: number;
  /** ancrage local (0-100) */
  local: number;
  /** risque d'image (0-100) */
  risque: number;
  celebrite?: string;
  salle: string;
}

export interface ProcessusExpansion {
  etape: 'cadrage' | 'candidatures' | 'choix' | 'vote' | 'approuvee' | 'refusee';
  saisonCible: number;
  /** droit d'entrée par franchise (M$) */
  droitEntree?: number;
  groupes: GroupeProprio[];
  choix: Partial<Record<VilleExpansion, string>>;
  vegas: IdentiteVegas;
  /** identité choisie (dossier ou page) */
  identiteChoisie?: boolean;
  versEst?: 'MEM' | 'MIN';
  /** date d'ouverture des candidatures */
  depuis?: number;
  vote?: { pour: number; contre: number; saison: number; requis: number };
  /** revenus des deux nouveaux marchés déjà ajoutés */
  revenusAjoutes?: boolean;
  journal: { quand: number; texte: string }[];
}

export type ActionExpansion =
  | { op: 'droit'; montant: number }
  | { op: 'reporter' }
  | { op: 'groupe'; ville: VilleExpansion; groupe: string }
  | { op: 'identite'; vegas: IdentiteVegas }
  | { op: 'realignement'; versEst: 'MEM' | 'MIN' };

const rngEx = (ligue: Ligue, sel: string) => new Aleatoire((hacher(`expansion-siege-${sel}`) ^ ligue.graine) >>> 0);

export const expansionSiege = (ligue: Ligue): ProcessusExpansion | undefined => ligue.siege?.expansionProc;

function noter(ligue: Ligue, p: ProcessusExpansion, texte: string) {
  p.journal.push({ quand: instant(ligue), texte });
}

const IDENTITES: IdentiteVegas[] = [
  { nom: 'Scorpions', couleurs: ['#111111', '#C9A227'], symbole: '🦂' },
  { nom: 'Outlaws', couleurs: ['#1C1C1C', '#B3B3B3'], symbole: '🤠' },
  { nom: 'Neon', couleurs: ['#FF2E88', '#00D1FF'], symbole: '⚡' },
  { nom: 'Royals', couleurs: ['#4B1E78', '#E8B400'], symbole: '👑' },
  { nom: 'Gamblers', couleurs: ['#0B6623', '#D4AF37'], symbole: '🎲' },
  { nom: 'Desert Kings', couleurs: ['#C1440E', '#F2C14E'], symbole: '🌵' },
];

const PROFILS: Record<VilleExpansion, Omit<GroupeProprio, 'id' | 'ville' | 'meneur' | 'fortune'>[]> = {
  SEA: [
    {
      nom: 'Emerald City Partners',
      profil: 'Un milliardaire de la tech de Seattle, entouré d’investisseurs locaux. Ressources énormes, discret.',
      solidite: 88,
      local: 75,
      risque: 15,
      salle: 'Climate Promise Arena',
    },
    {
      nom: 'Soniks Return Group',
      profil: 'Un ancien All-Star des SuperSoniks mène un groupe de fans et d’investisseurs. Les supporters l’adorent ; l’argent est plus juste.',
      solidite: 58,
      local: 95,
      risque: 20,
      celebrite: 'un ancien All-Star des Soniks',
      salle: 'Climate Promise Arena',
    },
    {
      nom: 'Puget Sound Capital',
      profil: 'Un fonds d’investissement new-yorkais avec quelques associés de la région. Solide, mais vu comme des financiers de passage.',
      solidite: 74,
      local: 35,
      risque: 30,
      salle: 'Climate Promise Arena',
    },
    {
      nom: 'Rainier Sports & Entertainment',
      profil: 'Le propriétaire d’une franchise de hockey et d’un empire de la distribution. Veut une salle neuve au bord de l’eau.',
      solidite: 80,
      local: 60,
      risque: 25,
      salle: 'Nouvelle salle sur le front de mer (projet)',
    },
  ],
  LVG: [
    {
      nom: 'Silver State Group',
      profil: 'Un géant des casinos et de l’hôtellerie du Strip. Très riche, très local… et très lié aux paris sportifs.',
      solidite: 84,
      local: 88,
      risque: 50,
      salle: 'Nouvelle salle sur le Strip (projet)',
    },
    {
      nom: 'Neon Sports Ventures',
      profil: `Une légende de la ${LIGUE} associée à des stars du spectacle. Énorme coup de projecteur, finances moins solides.`,
      solidite: 55,
      local: 60,
      risque: 25,
      celebrite: `une légende de la ${LIGUE}`,
      salle: 'Strip Arena',
    },
    {
      nom: 'Desert Basketball Holdings',
      profil: 'Un fonds souverain étranger allié à un promoteur immobilier. Des moyens illimités, mais une image qui fait débat.',
      solidite: 94,
      local: 25,
      risque: 65,
      salle: 'Nouvelle salle hors du Strip (projet)',
    },
    {
      nom: 'Mojave Partners',
      profil: 'Des familles d’entrepreneurs du Nevada, associées à un ancien dirigeant de la ligue. Sérieux et consensuel.',
      solidite: 70,
      local: 80,
      risque: 15,
      salle: 'Strip Arena',
    },
  ],
};

function genererGroupes(ligue: Ligue, p: ProcessusExpansion): void {
  const rng = rngEx(ligue, `groupes-${p.saisonCible}`);
  const nb = (p.droitEntree ?? 5000) >= 7000 ? 2 : 3;
  // Plus le droit d'entrée est élevé, moins les groupes fragiles peuvent suivre.
  const exigence = ((p.droitEntree ?? 5000) - 5000) / 100;
  p.groupes = (['SEA', 'LVG'] as VilleExpansion[]).flatMap((ville) => {
    const profils = [...PROFILS[ville]].sort(() => rng.entre(-1, 1)).filter((x) => x.solidite >= 50 + exigence * 0.8);
    return profils.slice(0, nb).map((x, i) => {
      const prenoms = ORIGINES_US.prenoms;
      const noms = ORIGINES_US.noms;
      return {
        ...x,
        id: `${ville}-${i}-${p.saisonCible}`,
        ville,
        meneur: `${prenoms[rng.entier(0, prenoms.length - 1)]} ${noms[rng.entier(0, noms.length - 1)]}`,
        fortune: Math.round((x.solidite / 10) ** 1.8 * rng.entre(0.7, 1.3) * 10) / 10,
        solidite: Math.round(Math.max(30, Math.min(99, x.solidite + rng.normale(0, 5)))),
        local: Math.round(Math.max(10, Math.min(99, x.local + rng.normale(0, 5)))),
        risque: Math.round(Math.max(5, Math.min(90, x.risque + rng.normale(0, 6)))),
      };
    });
  });
}

/** Coup d'envoi d'une saison : le processus démarre (ou repart après un report ou un vote raté). */
export function debutSaisonExpansion(ligue: Ligue): void {
  const siege = siegeDe(ligue);
  if (ligue.expansion) return; // déjà décidée (à la création de la partie, ou approuvée)
  let p = siege.expansionProc;
  if (!p) {
    p = siege.expansionProc = { etape: 'cadrage', saisonCible: ligue.saison + 1, groupes: [], choix: {}, vegas: { ...VEGAS_PAR_DEFAUT }, journal: [] };
    noter(ligue, p, `Le Board te confie l’expansion : Seattle et Las Vegas, objectif ${p.saisonCible - 1}-${String(p.saisonCible).slice(2)}.`);
  }
  if (p.etape === 'approuvee') return;
  p.saisonCible = Math.max(p.saisonCible, ligue.saison + 1);
  if (p.etape === 'refusee') {
    p.etape = 'vote';
    noter(ligue, p, 'Nouveau vote du Board prévu cette saison.');
  }
  if (p.etape === 'cadrage') dossierDroitEntree(ligue, siege, p);
}

function dossierDroitEntree(ligue: Ligue, siege: Siege, p: ProcessusExpansion) {
  const rng = rngEx(ligue, `droit-${ligue.saison}`);
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `expansion-droit-${ligue.saison}`,
      dep: 'finances',
      titre: '🏗️ Expansion : fixer le droit d’entrée',
      texte: `Seattle et Las Vegas attendent la ${LIGUE} depuis des années. Avant d’ouvrir les candidatures, il faut fixer le droit d’entrée de chaque franchise : il sera partagé entre les ${ligue.equipes.length} propriétaires actuels. Trop bas, ils grinceront ; trop haut, les meilleurs groupes ne suivront pas.`,
      echeance: instant(ligue) + 14,
      options: [
        {
          libelle: '4 milliards de dollars par franchise',
          detail: 'Beaucoup de candidats, mais les propriétaires attendaient plus.',
          effets: { proprios: -1, audience: 0.5 },
          actions: [{ type: 'expansion', ex: { op: 'droit', montant: 4000 } }],
        },
        {
          libelle: '5,5 milliards par franchise',
          detail: 'Le prix du marché selon les banquiers de la ligue.',
          effets: { proprios: 2 },
          actions: [{ type: 'expansion', ex: { op: 'droit', montant: 5500 } }],
        },
        {
          libelle: '7 milliards par franchise',
          detail: 'Les propriétaires adorent ; seuls les groupes les plus riches suivront.',
          effets: { proprios: 3.5, image: -0.5 },
          actions: [{ type: 'expansion', ex: { op: 'droit', montant: 7000 } }],
        },
        {
          libelle: 'Reporter l’expansion d’un an',
          detail: 'Les fans de Seattle vont hurler.',
          effets: { audience: -1, image: -1.5, proprios: -0.5 },
          actions: [{ type: 'expansion', ex: { op: 'reporter' } }],
        },
      ],
    },
    rng,
  );
  void p;
}

function dossierGroupe(ligue: Ligue, siege: Siege, p: ProcessusExpansion, ville: VilleExpansion) {
  const rng = rngEx(ligue, `groupe-${ville}-${ligue.saison}`);
  const groupes = p.groupes.filter((g) => g.ville === ville);
  if (!groupes.length) return;
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `expansion-groupe-${ville}-${ligue.saison}`,
      dep: 'juridique',
      titre: `🏗️ ${VILLES_EXPANSION[ville]} : choisir les propriétaires`,
      texte: `${groupes.length} groupes ont déposé un dossier complet pour la franchise de ${VILLES_EXPANSION[ville]} (droit d’entrée : ${((p.droitEntree ?? 5000) / 1000).toFixed(1).replace('.', ',')} milliards). Le département juridique a vérifié leurs finances. Les propriétaires regarderont surtout la solidité ; les fans, l’ancrage local.`,
      echeance: instant(ligue) + 21,
      options: groupes.map((g) => ({
        libelle: `${g.nom} (mené par ${g.meneur})`,
        detail: `${g.profil} Fortune : ${g.fortune.toFixed(1).replace('.', ',')} G$ · solidité ${g.solidite} · ancrage local ${g.local} · salle : ${g.salle}.`,
        effets: {
          proprios: (g.solidite - 65) / 10,
          image: (35 - g.risque) / 12,
          audience: (g.local - 50) / 30 + (g.celebrite ? 1.5 : 0),
        },
        actions: [{ type: 'expansion', ex: { op: 'groupe', ville, groupe: g.id } }],
      })),
    },
    rng,
  );
}

function dossiersIdentite(ligue: Ligue, siege: Siege, p: ProcessusExpansion) {
  const rng = rngEx(ligue, `identite-${ligue.saison}`);
  const groupe = p.groupes.find((g) => g.id === p.choix.LVG);
  const proposees = [...IDENTITES].sort(() => rng.entre(-1, 1)).slice(0, 3);
  if (!p.identiteChoisie)
    ouvrirDossier(
      ligue,
      siege,
      {
        cle: `expansion-identite-${ligue.saison}`,
        dep: 'communication',
        titre: '🏗️ Las Vegas : le nom et les couleurs',
        texte: `${groupe ? `${groupe.nom} propose` : 'Le groupe propose'} trois identités pour la franchise de Las Vegas, testées auprès des fans. Seattle reprend le nom des SuperSoniks. Tu peux aussi créer ta propre identité sur la page de l’expansion.`,
        echeance: instant(ligue) + 21,
        options: proposees.map((v, i) => ({
          libelle: `${v.symbole} Las Vegas ${v.nom}`,
          effets: { audience: i === 0 ? 1 : 0.5, image: 0.5 },
          actions: [{ type: 'expansion', ex: { op: 'identite', vegas: v } }],
        })),
      },
      rng,
    );
  if (!p.versEst)
    ouvrirDossier(
      ligue,
      siege,
      {
        cle: `expansion-realignement-${ligue.saison}`,
        dep: 'operations',
        titre: '🏗️ Réalignement : qui passe à l’Est ?',
        texte:
          'Avec Seattle et Las Vegas à l’Ouest, il faut 16 équipes par conférence : une équipe de l’Ouest doit passer à l’Est. Memphis et Minnesota sont les candidats naturels.',
        echeance: instant(ligue) + 21,
        options: [
          {
            libelle: 'Memphis passe à l’Est',
            detail: 'Moins de voyages pour les Grizzliez, rivalités avec Atlanta et Miami.',
            effets: { proprios: 0.5, joueurs: 0.5 },
            actions: [{ type: 'expansion', ex: { op: 'realignement', versEst: 'MEM' } }],
          },
          {
            libelle: 'Minnesota passe à l’Est',
            detail: 'Rivalités du Midwest avec Chicago et Milwaukee.',
            effets: { audience: 0.5 },
            actions: [{ type: 'expansion', ex: { op: 'realignement', versEst: 'MIN' } }],
          },
        ],
      },
      rng,
    );
}

/** Décisions de dossiers liées à l'expansion. */
export function appliquerActionExpansion(ligue: Ligue, siege: Siege, a: ActionExpansion): string {
  const p = siege.expansionProc;
  if (!p) return '';
  switch (a.op) {
    case 'droit':
      p.droitEntree = a.montant;
      genererGroupes(ligue, p);
      p.etape = 'candidatures';
      p.depuis = instant(ligue);
      noter(ligue, p, `Droit d’entrée fixé à ${(a.montant / 1000).toFixed(1).replace('.', ',')} milliards par franchise. Les candidatures sont ouvertes.`);
      publier(ligue, {
        type: 'evenement',
        equipes: [],
        joueurs: [],
        titre: `🏗️ La ${LIGUE} ouvre officiellement les candidatures pour Seattle et Las Vegas`,
        texte: `Droit d’entrée : ${(a.montant / 1000).toFixed(1).replace('.', ',')} milliards de dollars par franchise. Les groupes ont trois semaines pour déposer leur dossier.`,
        importance: 3,
      });
      return 'Les candidatures sont ouvertes : les groupes de propriétaires ont trois semaines.';
    case 'reporter':
      p.saisonCible = ligue.saison + 2;
      noter(ligue, p, 'Expansion reportée d’un an.');
      return `Expansion reportée : au mieux en ${p.saisonCible - 1}-${String(p.saisonCible).slice(2)}.`;
    case 'groupe': {
      p.choix[a.ville] = a.groupe;
      const g = p.groupes.find((x) => x.id === a.groupe);
      noter(ligue, p, `${VILLES_EXPANSION[a.ville]} : ${g?.nom} retenu.`);
      if (p.choix.SEA && p.choix.LVG && p.etape === 'candidatures') {
        p.etape = 'choix';
        dossiersIdentite(ligue, siege, p);
      }
      return `${g?.nom} (${g?.meneur}) est retenu pour ${VILLES_EXPANSION[a.ville]}.`;
    }
    case 'identite':
      p.vegas = a.vegas;
      p.identiteChoisie = true;
      if (ligue.expansion && !ligue.expansion.active) ligue.expansion.options.vegas = a.vegas;
      noter(ligue, p, `Las Vegas s’appellera les ${a.vegas.nom}.`);
      passerAuVote(ligue, p);
      return `La franchise s’appellera les Las Vegas ${a.vegas.nom}.`;
    case 'realignement':
      p.versEst = a.versEst;
      if (ligue.expansion && !ligue.expansion.active) ligue.expansion.options.versEst = a.versEst;
      noter(ligue, p, `${a.versEst === 'MEM' ? 'Memphis' : 'Minnesota'} passera à l’Est.`);
      passerAuVote(ligue, p);
      return `${a.versEst === 'MEM' ? 'Memphis' : 'Minnesota'} rejoindra la conférence Est.`;
  }
}

function passerAuVote(ligue: Ligue, p: ProcessusExpansion) {
  if (p.etape === 'choix' && p.identiteChoisie && p.versEst) {
    p.etape = 'vote';
    notifier(ligue, {
      cat: 'siege',
      titre: '🏗️ Expansion : le dossier est prêt',
      texte: 'Groupes, identité, réalignement : tout est prêt. Convoque le vote du Board quand tu veux (il aura lieu au plus tard à la mi-mars).',
      page: 'expansionsiege',
    });
  }
}

/** Identité libre (page de l'expansion), tant que les franchises ne sont pas entrées dans la ligue. */
export function changerIdentite(ligue: Ligue, v: IdentiteVegas): string | null {
  const p = expansionSiege(ligue);
  if (!p) return 'Pas d’expansion en cours.';
  if (ligue.expansion?.active) return 'Las Vegas joue déjà : son identité est fixée.';
  if (!v.nom.trim()) return 'Il faut un nom.';
  p.vegas = { ...v, nom: v.nom.trim() };
  p.identiteChoisie = true;
  if (ligue.expansion) ligue.expansion.options.vegas = p.vegas;
  passerAuVote(ligue, p);
  return null;
}

/** Probabilité qu'un propriétaire vote oui. */
export function chanceOui(ligue: Ligue): number {
  const siege = siegeDe(ligue);
  const p = siege.expansionProc!;
  const groupes = p.groupes.filter((g) => g.id === p.choix.SEA || g.id === p.choix.LVG);
  const solidite = groupes.length ? groupes.reduce((s, g) => s + g.solidite, 0) / groupes.length : 60;
  const risque = groupes.length ? groupes.reduce((s, g) => s + g.risque, 0) / groupes.length : 30;
  const x =
    0.55 +
    (((p.droitEntree ?? 5000) - 5000) / 1000) * 0.06 +
    (siege.indicateurs.proprios - 55) / 100 +
    (solidite - 65) / 200 -
    (risque - 30) / 300 +
    poidsPolitique(ligue) +
    (siege.indicateurs.audience - 50) / 400;
  return Math.max(0.15, Math.min(0.97, x));
}

/** Vote du Board of Governors : trois quarts des voix nécessaires. */
export function voterExpansion(ligue: Ligue): string | null {
  const siege = siegeDe(ligue);
  const p = siege.expansionProc;
  if (!p || p.etape !== 'vote') return 'Le dossier n’est pas prêt pour le vote.';
  const rng = rngEx(ligue, `vote-${ligue.saison}`);
  const votants = ligue.equipes.filter((e) => !e.expansion).length;
  const requis = Math.ceil(votants * 0.75);
  const chance = chanceOui(ligue);
  let pour = 0;
  for (let i = 0; i < votants; i++) if (rng.chance(chance)) pour++;
  p.vote = { pour, contre: votants - pour, saison: ligue.saison, requis };
  if (pour >= requis) {
    p.etape = 'approuvee';
    ligue.expansion = {
      options: { annee: p.saisonCible, versEst: p.versEst ?? 'MEM', vegas: p.vegas },
      active: false,
      terminee: false,
      protections: {},
      ordre: [],
      choix: [],
    };
    siege.indicateurs.proprios = Math.min(100, siege.indicateurs.proprios + 4);
    siege.indicateurs.audience = Math.min(100, siege.indicateurs.audience + 2);
    const part = Math.round(((p.droitEntree ?? 5000) * 2) / votants);
    noter(ligue, p, `Vote du Board : ${pour} pour, ${votants - pour} contre. Expansion approuvée.`);
    publier(ligue, {
      type: 'evenement',
      equipes: [],
      joueurs: [],
      titre: `🏗️ C’est officiel : Seattle et Las Vegas rejoignent la ${LIGUE} en ${p.saisonCible - 1}-${String(p.saisonCible).slice(2)}`,
      texte: `Le Board of Governors a approuvé l’expansion (${pour} voix pour, ${votants - pour} contre). Chaque propriétaire touchera environ ${part} millions de dollars de droits d’entrée. Les SuperSoniks font leur retour, et les Las Vegas ${p.vegas.nom} naissent.`,
      importance: 3,
    });
    notifier(ligue, {
      cat: 'siege',
      titre: `🏗️ Expansion approuvée (${pour}-${votants - pour})`,
      texte: `Seattle et Las Vegas arriveront cet été : draft d’expansion avant la free agency. Chaque propriétaire touche ~${part} M$.`,
      page: 'expansionsiege',
    });
    return null;
  }
  p.etape = 'refusee';
  siege.indicateurs.proprios = Math.max(0, siege.indicateurs.proprios - 2);
  siege.indicateurs.image = Math.max(0, siege.indicateurs.image - 2);
  noter(ligue, p, `Vote du Board : ${pour} pour, ${votants - pour} contre (${requis} nécessaires). Expansion refusée pour cette année.`);
  publier(ligue, {
    type: 'evenement',
    equipes: [],
    joueurs: [],
    titre: '🏗️ Coup de théâtre : le Board rejette l’expansion',
    texte: `Seulement ${pour} propriétaires sur ${votants} ont voté pour (${requis} nécessaires). Le commissaire devra revoir sa copie la saison prochaine.`,
    importance: 3,
  });
  notifier(ligue, {
    cat: 'siege',
    titre: `🏗️ Expansion rejetée (${pour}-${votants - pour})`,
    texte: `Il fallait ${requis} voix. Nouveau vote possible la saison prochaine : soigne ta relation avec les propriétaires.`,
    page: 'expansionsiege',
  });
  return null;
}

/** Chaque jour : candidatures à examiner, vote au plus tard en mars. */
export function journeeExpansion(ligue: Ligue): void {
  const siege = siegeDe(ligue);
  if (!siege.expansionProc && !ligue.expansion && ligue.phase === 'saison') debutSaisonExpansion(ligue);
  const p = siege.expansionProc;
  if (!p || ligue.expansion) return;
  const now = instant(ligue);
  if (p.etape === 'candidatures' && p.depuis !== undefined && now - p.depuis >= 21) {
    for (const v of ['SEA', 'LVG'] as VilleExpansion[]) if (!p.choix[v]) dossierGroupe(ligue, siege, p, v);
  }
  if (p.etape === 'choix') dossiersIdentite(ligue, siege, p);
  const tard = ligue.phase === 'playoffs' || ligue.phase === 'terminee' || (ligue.phase === 'saison' && ligue.jour >= 145);
  if (p.etape === 'vote' && tard && p.saisonCible === ligue.saison + 1) voterExpansion(ligue);
}

/** L'été où les franchises arrivent : leurs marchés font grimper les revenus de la ligue. */
export function eteExpansion(ligue: Ligue): void {
  const siege = siegeDe(ligue);
  const p = siege.expansionProc;
  if (!p || p.revenusAjoutes || !ligue.expansion?.active) return;
  p.revenusAjoutes = true;
  const gain = Math.round((siege.revenus / 30) * 0.7 * 2);
  siege.revenus += gain;
  noter(ligue, p, `Les deux franchises sont dans la ligue : +${gain} M$ de revenus par an.`);
}

/** Propriétaire choisi pour une franchise d'expansion. */
export function proprietaireExpansion(ligue: Ligue, ville: VilleExpansion): GroupeProprio | undefined {
  const p = expansionSiege(ligue);
  return p?.groupes.find((g) => g.id === p.choix[ville]);
}
