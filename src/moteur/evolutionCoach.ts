// Évolution de ton coach : ses cinq notes bougent chaque fin de saison selon ce qu'il a vécu.
// Tactique : les victoires par rapport aux attentes et le parcours en playoffs.
// Motivation : le moral du vestiaire en fin de saison.
// Développement : la progression de ses jeunes à la dernière intersaison, comparée à ce qu'on attendait à leur âge.
// Négociation : le nombre d'échanges et de signatures qu'il a conclus dans la saison.
// Détection : la réussite de ses choix de draft récents, comparés aux joueurs pris autour d'eux.
// Plus une note est haute, plus elle est dure à faire monter (plafond 90). Après 58 ans, tout s'use un peu.

import type { AttributCoach } from './coach';
import { MAX_ATTRIBUT } from './coach';
import { notifier } from './notifications';
import { tendanceAge } from './progression';
import type { Ligue } from './saison';

export interface EvolutionCoach {
  saison: number;
  avant: Record<AttributCoach, number>;
  apres: Record<AttributCoach, number>;
  raisons: Partial<Record<AttributCoach, string>>;
}

export const NOTE_MIN_COACH = 30;
const NOMS: Record<AttributCoach, string> = {
  tactique: 'Tactique',
  motivation: 'Motivation',
  developpement: 'Développement',
  negociation: 'Négociation',
  detection: 'Détection',
};
const borne = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const moy = (l: number[]) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : 0);

const BONUS_PLAYOFFS: Record<string, number> = {
  Champion: 2,
  Finale: 1.5,
  'Finale de conférence': 1,
  '2e tour': 0.6,
  '1er tour': 0.3,
};

/** Ce que la saison a apporté à chaque note (points, avant plafond), avec une phrase d'explication. */
export function apportsSaison(ligue: Ligue, resultat: string, v: number, attendu: number): Record<AttributCoach, { d: number; raison: string }> {
  const moi = ligue.equipeJoueur;
  const effectif = Object.values(ligue.joueurs).filter((j) => j.equipeId === moi);

  // Tactique
  const ecart = v - attendu;
  const po = BONUS_PLAYOFFS[resultat] ?? (resultat === 'Pas de playoffs' ? -0.3 : 0);
  const tactique = borne(ecart / 6 + po, -2, 3);
  const raisonTactique =
    resultat === 'Champion'
      ? 'Un titre : ton sens tactique a fait la différence.'
      : ecart >= 4
        ? `${v} victoires, ${Math.round(ecart)} de plus que prévu.`
        : ecart <= -4
          ? `${v} victoires, ${Math.round(-ecart)} de moins que prévu.`
          : `Saison conforme aux attentes (${v} victoires).`;

  // Motivation
  const moral = moy(effectif.map((j) => j.moral));
  const motivation = borne((moral - 65) / 8 + (ecart >= 0 ? 0.3 : -0.2), -2, 2);
  const raisonMotivation =
    moral >= 72
      ? `Vestiaire soudé (moral moyen ${Math.round(moral)}).`
      : moral < 55
        ? `Vestiaire tendu (moral moyen ${Math.round(moral)}).`
        : `Moral correct (${Math.round(moral)}).`;

  // Développement : la dernière intersaison, mes joueurs de 24 ans et moins.
  const bilan = [...(ligue.evolutions ?? [])].sort((a, b) => b.saison - a.saison)[0];
  const jeunes = (bilan?.entrees ?? []).filter((e) => e.equipeId === moi && e.age <= 24);
  let developpement = 0.2;
  let raisonDev = 'Pas assez de jeunes pour juger : un peu d’expérience en plus.';
  if (jeunes.length >= 2) {
    const gain = moy(jeunes.map((e) => e.apres - e.avant));
    const attenduDev = moy(jeunes.map((e) => tendanceAge(e.age)));
    developpement = borne((gain - attenduDev) / 1.2 + 0.3, -1.5, 2.5);
    raisonDev =
      gain - attenduDev >= 0.8
        ? `Tes jeunes ont progressé plus que prévu (+${gain.toFixed(1).replace('.', ',')} en moyenne).`
        : gain - attenduDev <= -0.8
          ? `Tes jeunes ont moins progressé que prévu (${gain >= 0 ? '+' : ''}${gain.toFixed(1).replace('.', ',')} en moyenne).`
          : 'Tes jeunes ont progressé normalement.';
  }

  // Négociation : échanges et signatures conclus par mon équipe cette saison.
  const deals = (ligue.transactions ?? []).filter(
    (t) =>
      t.saison === ligue.saison &&
      (t.type === 'trade'
        ? t.echange?.equipeA === moi || t.echange?.equipeB === moi
        : (t.type === 'signature' || t.type === 'prolongation') && t.equipeId === moi),
  );
  const echanges = new Set(deals.filter((t) => t.type === 'trade').map((t) => t.texte)).size;
  const signatures = deals.filter((t) => t.type !== 'trade').length;
  const negociation = borne(0.2 + echanges * 0.35 + signatures * 0.2, 0, 2);
  const raisonNego =
    echanges + signatures === 0
      ? 'Aucune négociation cette saison.'
      : `${echanges} échange${echanges > 1 ? 's' : ''} et ${signatures} signature${signatures > 1 ? 's' : ''} conclus.`;

  // Détection : mes choix de draft des 4 dernières années comparés aux joueurs pris juste autour.
  let reussis = 0;
  let rates = 0;
  for (const d of (ligue.historiqueDrafts ?? []).filter((h) => h.saison >= ligue.saison - 4 && h.saison < ligue.saison)) {
    for (const c of d.choix.filter((x) => x.equipeId === moi)) {
      const lui = ligue.joueurs[c.joueurId]?.general;
      const voisins = d.choix.filter((x) => x.joueurId !== c.joueurId && Math.abs(x.numero - c.numero) <= 5).map((x) => ligue.joueurs[x.joueurId]?.general);
      const ref = moy(voisins.filter((x): x is number => x !== undefined));
      if (lui === undefined || !ref) continue;
      if (lui >= ref + 2) reussis++;
      else if (lui <= ref - 3) rates++;
    }
  }
  const detection = borne(0.2 + reussis * 0.5 - rates * 0.35, -1, 2);
  const raisonDetection =
    reussis + rates === 0
      ? 'Tes choix de draft sont encore trop récents pour juger.'
      : `${reussis} choix de draft au-dessus des joueurs pris autour, ${rates} en dessous.`;

  return {
    tactique: { d: tactique, raison: raisonTactique },
    motivation: { d: motivation, raison: raisonMotivation },
    developpement: { d: developpement, raison: raisonDev },
    negociation: { d: negociation, raison: raisonNego },
    detection: { d: detection, raison: raisonDetection },
  };
}

/** Fin de saison : applique l'évolution des notes du coach (les fractions s'accumulent d'une saison à l'autre). */
export function evoluerCoach(ligue: Ligue, resultat: string, v: number, attendu: number): EvolutionCoach | null {
  const c = ligue.coach;
  if (!c) return null;
  if (c.historiqueNotes?.some((e) => e.saison === ligue.saison)) return null;
  const apports = apportsSaison(ligue, resultat, v, attendu);
  const avant = { ...c.attributs };
  const reste = (c.progresNotes ??= { tactique: 0, motivation: 0, developpement: 0, negociation: 0, detection: 0 });
  const raisons: EvolutionCoach['raisons'] = {};
  for (const cle of Object.keys(apports) as AttributCoach[]) {
    let d = apports[cle].d;
    // Plus la note est haute, plus elle est dure à faire monter.
    if (d > 0) d *= borne((MAX_ATTRIBUT - c.attributs[cle]) / 25, 0, 1);
    if (c.age >= 58) d -= 0.4;
    const total = reste[cle] + d;
    const entier = Math.trunc(total);
    reste[cle] = total - entier;
    c.attributs[cle] = borne(c.attributs[cle] + entier, NOTE_MIN_COACH, MAX_ATTRIBUT);
    raisons[cle] = apports[cle].raison;
  }
  const ev: EvolutionCoach = { saison: ligue.saison, avant, apres: { ...c.attributs }, raisons };
  (c.historiqueNotes ??= []).push(ev);
  const changes = (Object.keys(avant) as AttributCoach[]).filter((k) => avant[k] !== ev.apres[k]);
  notifier(ligue, {
    cat: 'info',
    titre: changes.length ? 'Tes notes de coach ont évolué' : 'Tes notes de coach sont stables cette saison',
    texte: changes.length
      ? changes.map((k) => `${NOMS[k]} ${avant[k]} → ${ev.apres[k]}`).join(' · ')
      : 'Les progrès de la saison s’accumulent : ils compteront la saison prochaine.',
    page: 'coach',
  });
  return ev;
}
