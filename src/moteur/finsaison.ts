/** La fin de saison, étape par étape : cérémonie des awards, loterie (et ses news), draft, puis free agency. */
import { publier, publierAwards } from './actualites';
import { draftEnCours, tirerLoterie } from './draft';
import { notifier } from './notifications';
import type { Ligue } from './saison';
import type { SystemeLoterie } from './draft';

export type EtapeFin = 'ceremonie' | 'loterie' | 'draft' | 'freeagency';

export function etapeFinSaison(ligue: Ligue): EtapeFin {
  if ((ligue.ceremonieVue ?? 0) < ligue.saison) return 'ceremonie';
  const d = draftEnCours(ligue);
  if (!d?.loterie) return 'loterie';
  if (!d.termine) return 'draft';
  return 'freeagency';
}

const nomComplet = (ligue: Ligue, id: string) => {
  const e = ligue.equipes.find((x) => x.id === id);
  return e ? `${e.ville} ${e.nom}` : id;
};

/** Tire la loterie et annonce le résultat (news, et message si ton équipe est concernée). */
export function lancerLoterie(ligue: Ligue, systeme?: SystemeLoterie): void {
  publierAwards(ligue); // si la cérémonie a été passée
  const deja = draftEnCours(ligue)?.loterie;
  const d = tirerLoterie(ligue, systeme);
  if (deja || !d.loterie) return;
  const premier = d.ordre[0];
  const gagnant = d.loterie.find((l) => l.numero === 1);
  if (premier && gagnant) {
    const surprise = gagnant.rangBilan > 3;
    publier(ligue, {
      type: 'evenement',
      titre: `Loterie : les ${nomComplet(ligue, premier.equipeId)} obtiennent le 1er choix de la draft`,
      texte: `${surprise ? 'Coup de théâtre à la loterie' : 'Pas de surprise à la loterie'} : avec ${gagnant.chances.toFixed(1).replace('.', ',')} % de chances (${gagnant.v}-${gagnant.d}, ${gagnant.rangBilan}e pire bilan), ${nomComplet(ligue, premier.equipeId)} choisiront en premier. Suivent ${d.ordre
        .slice(1, 4)
        .map((c) => `${nomComplet(ligue, c.equipeId)} (n°${c.numero})`)
        .join(', ')}.`,
      equipes: [premier.equipeId, ...d.ordre.slice(1, 4).map((c) => c.equipeId)],
      joueurs: [],
      importance: 3,
    });
  }
  const mien = d.ordre.filter((c) => c.equipeId === ligue.equipeJoueur && c.tour === 1);
  const ligneMoi = d.loterie.find((l) => l.equipeId === ligue.equipeJoueur);
  if (mien.length || ligneMoi)
    notifier(ligue, {
      cat: 'direction',
      titre: mien.length ? `Loterie : tu choisiras en n°${mien.map((c) => c.numero).join(' et n°')}` : 'Loterie : pas de choix au 1er tour',
      texte: ligneMoi
        ? `Ton équipe avait ${ligneMoi.chances.toFixed(1).replace('.', ',')} % de chances d’obtenir le 1er choix. ${ligneMoi.numero < ligneMoi.rangBilan ? `Belle remontée : de la ${ligneMoi.rangBilan}e place au n°${ligneMoi.numero}.` : ligneMoi.numero > ligneMoi.rangBilan ? `Pas de chance : tu recules au n°${ligneMoi.numero}.` : 'Ton rang ne bouge pas.'} Ton recruteur prépare son big board pour la draft.`
        : 'Ton équipe n’était pas à la loterie. Ton recruteur prépare son big board pour la draft.',
      page: 'draft',
    });
}
