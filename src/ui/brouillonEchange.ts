// Échange en préparation : partagé entre la page Échanges, la liste des joueurs et les fiches joueur,
// pour composer une proposition en ajoutant des joueurs depuis n'importe où.
import type { OffreTrade } from '../moteur/trades';
import type { Ligue } from '../moteur/saison';

let brouillon: OffreTrade | null = null;

/** L'échange en cours, débarrassé des joueurs qui ont changé d'équipe entre-temps. */
export function lireBrouillon(ligue: Ligue): OffreTrade | null {
  if (!brouillon || brouillon.equipeA !== ligue.equipeJoueur) return null;
  const garder = (ids: string[], equipe: string) => ids.filter((id) => ligue.joueurs[id]?.equipeId === equipe);
  return { ...brouillon, joueursA: garder(brouillon.joueursA, brouillon.equipeA), joueursB: garder(brouillon.joueursB, brouillon.equipeB) };
}

export function ecrireBrouillon(o: OffreTrade | null): void {
  brouillon = o;
}

export function brouillonVide(o: OffreTrade | null): boolean {
  return !o || (!o.joueursA.length && !o.joueursB.length && !o.choixA.length && !o.choixB.length);
}

export function dansBrouillon(ligue: Ligue, joueurId: string): boolean {
  const o = lireBrouillon(ligue);
  return !!o && (o.joueursA.includes(joueurId) || o.joueursB.includes(joueurId));
}

/**
 * Met un joueur dans l'échange (ou l'en retire s'il y est déjà). Un joueur adverse d'une autre équipe que le
 * partenaire actuel change de partenaire : ce qu'on demandait à l'ancien est retiré, ce que j'envoie reste.
 * Renvoie un message à afficher.
 */
export function basculerDansBrouillon(ligue: Ligue, joueurId: string): string {
  const j = ligue.joueurs[joueurId];
  const moi = ligue.equipeJoueur;
  if (!j || j.equipeId === 'FA') return 'Un agent libre ne s’échange pas : passe par la free agency.';
  const o: OffreTrade = lireBrouillon(ligue) ?? { equipeA: moi, equipeB: '', joueursA: [], choixA: [], joueursB: [], choixB: [] };
  if (j.equipeId === moi) {
    const deja = o.joueursA.includes(joueurId);
    brouillon = { ...o, joueursA: deja ? o.joueursA.filter((x) => x !== joueurId) : [...o.joueursA, joueurId] };
    return deja ? `${j.nom} retiré de l’échange.` : `${j.nom} ajouté à ce que tu envoies.`;
  }
  if (o.equipeB === j.equipeId) {
    const deja = o.joueursB.includes(joueurId);
    brouillon = { ...o, joueursB: deja ? o.joueursB.filter((x) => x !== joueurId) : [...o.joueursB, joueurId] };
    return deja ? `${j.nom} retiré de l’échange.` : `${j.nom} ajouté à ce que tu demandes.`;
  }
  const changement = o.equipeB && (o.joueursB.length || o.choixB.length);
  brouillon = { ...o, equipeB: j.equipeId, joueursB: [joueurId], choixB: [] };
  return changement
    ? `${j.nom} ajouté : l’échange se fait maintenant avec son équipe (ce que tu demandais à l’autre équipe a été retiré).`
    : `${j.nom} ajouté à ce que tu demandes.`;
}
