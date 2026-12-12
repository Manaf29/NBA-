// Conseil tactique de l'assistant avant un match : quel rythme, quelle attaque, quel volume à 3 pts et quelle
// défense choisir contre le prochain adversaire, d'après son effectif, sa tactique probable et le mien.
// Les raisons suivent les mêmes contres tactiques que le moteur de match (voir `effets` dans tactiques.ts).

import { noteEquipe } from './notes';
import { tactiqueProbable } from './rapportEquipe';
import { joueursDisponibles, type Ligue } from './saison';
import { LIBELLES, tactiqueAuto, type Rythme, type SystemeAttaque, type SystemeDefense, type Tactique, type Volume3 } from './tactiques';
import type { Joueur } from './types';

export interface ConseilTactique {
  rythme: Rythme;
  attaque: SystemeAttaque;
  volume3: Volume3;
  defense: SystemeDefense;
  priseADeux: boolean;
  /** une explication par réglage */
  raisons: { reglage: 'rythme' | 'attaque' | 'volume3' | 'defense' | 'priseADeux'; texte: string }[];
}

const moy = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const rotation = (l: Joueur[]) => [...l].sort((a, b) => b.general - a.general).slice(0, 8);

export function conseilTactique(ligue: Ligue, advId: string): ConseilTactique {
  const moi = ligue.equipeJoueur;
  const miens = rotation(joueursDisponibles(ligue, moi));
  const leurs = rotation(joueursDisponibles(ligue, advId));
  const leur = tactiqueProbable(ligue, advId).tactique;
  const auto = tactiqueAuto(miens);
  const raisons: ConseilTactique['raisons'] = [];

  const ecart = noteEquipe(miens.map((j) => j.general)) - noteEquipe(leurs.map((j) => j.general));
  const vitesse = moy(miens.map((j) => j.attributs.vitesse));
  const vitesseEux = moy(leurs.map((j) => j.attributs.vitesse));
  const tir3 = moy(miens.map((j) => j.attributs.tir3));
  const tir3Eux = moy(leurs.map((j) => j.attributs.tir3));
  const passe = moy(miens.map((j) => j.attributs.passe));
  const polyvalence = moy(miens.slice(0, 5).map((j) => (j.attributs.defExt + j.attributs.defInt) / 2));
  const manieurEux = moy(leurs.slice(0, 5).map((j) => (j.attributs.passe + j.attributs.dribble) / 2));
  const endurance = moy(miens.map((j) => j.attributs.endurance));
  const meneur = miens.filter((j) => j.poste === 'PG' || j.poste === 'SG').sort((a, b) => b.attributs.passe - a.attributs.passe)[0];
  const grand = miens.filter((j) => j.poste === 'C' || j.poste === 'PF').sort((a, b) => b.attributs.finition - a.attributs.finition)[0];
  const star = miens[0];
  const starEux = leurs[0];

  // Rythme
  let rythme: Rythme;
  if (ecart <= -3) {
    rythme = 'lent';
    raisons.push({
      reglage: 'rythme',
      texte: 'Ils sont plus forts que nous sur le papier : ralentissons, moins de possessions, c’est plus de chances de créer la surprise.',
    });
  } else if (leur.defense === 'press') {
    rythme = 'normal';
    raisons.push({ reglage: 'rythme', texte: 'Leur press va accélérer le match de toute façon : restons calmes pour ne pas perdre de ballons.' });
  } else if (vitesse >= vitesseEux + 3 && endurance >= 60) {
    rythme = 'rapide';
    raisons.push({ reglage: 'rythme', texte: 'Nous sommes plus rapides qu’eux : poussons la transition pour marquer des paniers faciles.' });
  } else if (ecart >= 4 && leur.rythme !== 'lent') {
    rythme = 'rapide';
    raisons.push({ reglage: 'rythme', texte: 'Nous sommes au-dessus : plus de possessions, notre talent fera la différence.' });
  } else if (leur.rythme === 'rapide' && vitesseEux > vitesse + 2) {
    rythme = 'lent';
    raisons.push({ reglage: 'rythme', texte: 'Ils aiment courir et vont plus vite que nous : cassons leur rythme avec des attaques placées.' });
  } else {
    rythme = auto.rythme;
    raisons.push({ reglage: 'rythme', texte: `Rien de particulier à exploiter : on garde notre rythme naturel (${LIBELLES.rythme[rythme].toLowerCase()}).` });
  }

  // Attaque
  let attaque: SystemeAttaque;
  const pnrPossible = !!meneur && !!grand && meneur.attributs.passe >= 74 && grand.attributs.finition >= 70;
  if (leur.defense === 'switch' && star && star.attributs.dribble >= 78) {
    attaque = 'isolation';
    raisons.push({
      reglage: 'attaque',
      texte: `Ils switchent sur tous les écrans : le pick & roll ne marchera pas, donnons le ballon à ${star.nom} en isolation contre le défenseur le plus faible.`,
    });
  } else if (leur.defense === 'switch') {
    attaque = 'motion';
    raisons.push({ reglage: 'attaque', texte: 'Ils switchent sur tous les écrans : oublions le pick & roll, faisons circuler le ballon.' });
  } else if (leur.defense === 'zone23') {
    attaque = passe >= 60 ? 'motion' : 'equilibre';
    raisons.push({
      reglage: 'attaque',
      texte: 'Contre leur zone 2-3, n’allons pas nous enfermer dans la raquette : le ballon doit circuler pour trouver le tir ouvert.',
    });
  } else if (leur.defense === 'zone32' && grand && grand.attributs.finition >= 72) {
    attaque = 'interieur';
    raisons.push({ reglage: 'attaque', texte: `Leur zone 3-2 laisse la raquette ouverte : cherchons ${grand.nom} près du cercle.` });
  } else if (pnrPossible) {
    attaque = 'pickandroll';
    raisons.push({ reglage: 'attaque', texte: `Ils défendent en individuelle : le pick & roll ${meneur!.nom} – ${grand!.nom} est notre meilleure arme.` });
  } else {
    attaque = auto.attaque;
    raisons.push({
      reglage: 'attaque',
      texte: `On reste sur notre système habituel (${LIBELLES.attaque[attaque].toLowerCase()}), il correspond à nos joueurs.`,
    });
  }

  // Volume à 3 pts
  let volume3: Volume3;
  if (leur.defense === 'zone23' && tir3 >= 68) {
    volume3 = 'eleve';
    raisons.push({ reglage: 'volume3', texte: 'Leur zone 2-3 laisse des tirs à 3 pts et nous avons des shooteurs : prenons-les.' });
  } else if (leur.defense === 'zone32') {
    volume3 = 'faible';
    raisons.push({ reglage: 'volume3', texte: 'Leur zone 3-2 est faite pour gêner les shooteurs : visons plutôt la mi-distance et la raquette.' });
  } else if (leur.priseADeux && tir3 >= 66) {
    volume3 = 'eleve';
    raisons.push({ reglage: 'volume3', texte: 'Ils vont faire des prises à deux sur notre star : nos shooteurs seront ouverts, il faudra tirer.' });
  } else {
    volume3 = auto.volume3;
    raisons.push({ reglage: 'volume3', texte: `Volume à 3 pts selon notre adresse (${LIBELLES.volume3[volume3].toLowerCase()}).` });
  }

  // Défense
  let defense: SystemeDefense;
  if (tir3Eux < 66 || leur.attaque === 'interieur') {
    defense = 'zone23';
    raisons.push({
      reglage: 'defense',
      texte:
        leur.attaque === 'interieur'
          ? 'Ils attaquent la raquette : une zone 2-3 la ferme.'
          : 'Ils shootent mal à 3 pts : zone 2-3, on protège le cercle et on les laisse tirer de loin.',
    });
  } else if (leur.attaque === 'pickandroll' && polyvalence >= 60) {
    defense = 'switch';
    raisons.push({ reglage: 'defense', texte: 'Ils vivent du pick & roll et nos joueurs sont polyvalents : switchons sur tous les écrans.' });
  } else if (leur.volume3 === 'eleve' && tir3Eux >= 72) {
    defense = 'zone32';
    raisons.push({ reglage: 'defense', texte: 'Ce sont de gros shooteurs : une zone 3-2 pour sortir sur eux à 3 pts.' });
  } else if (manieurEux < 62 && endurance >= 62 && ecart >= -2) {
    defense = 'press';
    raisons.push({
      reglage: 'defense',
      texte: 'Leurs manieurs de balle sont fragiles : un press tout terrain peut provoquer des pertes (attention à la fatigue).',
    });
  } else {
    defense = 'individuelle';
    raisons.push({ reglage: 'defense', texte: 'Pas de faille à exploiter collectivement : défense individuelle, chacun son joueur.' });
  }

  // Prise à deux sur leur star
  const priseADeux = !!starEux && starEux.general >= 88 && (leur.attaque === 'isolation' || starEux.general - (leurs[1]?.general ?? 0) >= 7);
  if (priseADeux) raisons.push({ reglage: 'priseADeux', texte: `Tout passe par ${starEux!.nom} : prise à deux sur lui, et que les autres nous battent.` });
  else if (starEux && starEux.general >= 80)
    raisons.push({
      reglage: 'priseADeux',
      texte: `Pas de prise à deux systématique sur ${starEux.nom} : ses coéquipiers sont assez bons pour punir les tirs ouverts. À tenter seulement s’il prend feu.`,
    });

  return { rythme, attaque, volume3, defense, priseADeux, raisons };
}

/** Le conseil correspond-il déjà à la tactique en place ? */
export function conseilApplique(c: ConseilTactique, t: Tactique): boolean {
  return c.rythme === t.rythme && c.attaque === t.attaque && c.volume3 === t.volume3 && c.defense === t.defense && c.priseADeux === t.priseADeux;
}
