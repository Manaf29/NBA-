// Historique et armoire à trophées d'une franchise : bilans saison par saison, titres de division, de conférence
// et NBA (ceux de la partie, plus les vrais titres d'avant 2026-27), et les récompenses individuelles gagnées chez elle.

import titresJson from '../data/titres_reels.json';
import { INFOS_AWARD, type TypeAward } from './awards';
import { creerProprio, libelleVision, nomProprietaire, libelleObjectif, LIBELLE_PERSONNALITE } from './proprio';
import type { BilanArchive, Ligue } from './saison';

const TITRES_REELS = titresJson as unknown as Record<string, [number, string][]>;

export interface SaisonEquipe extends BilanArchive {
  saison: number;
  resultat: string;
}

/** Les saisons jouées dans la partie, de la plus récente à la plus ancienne. */
export function historiqueEquipe(ligue: Ligue, id: string): SaisonEquipe[] {
  return [...(ligue.bilansSaisons ?? [])]
    .filter((b) => b.bilans[id])
    .map((b) => {
      const x = b.bilans[id];
      const p = ligue.palmares.find((y) => y.saison === b.saison);
      // Vieilles sauvegardes : le résultat n'était pas archivé, on le retrouve au moins pour la finale.
      const resultat = x.resultat ?? (p?.champion === id ? 'Champion' : p?.finaliste === id ? 'Finale' : '—');
      return { ...x, saison: b.saison, resultat };
    })
    .sort((a, b) => b.saison - a.saison);
}

export interface TitreNBA {
  saison: number;
  /** titre réel d'avant la partie */
  reel: boolean;
  /** nom du club à l'époque, s'il était différent */
  ancienNom?: string;
}

export interface Trophees {
  nba: TitreNBA[];
  /** champion de conférence (finale NBA atteinte) dans la partie */
  conference: number[];
  division: number[];
  meilleurBilan: number[];
  individuels: { saison: number; type: TypeAward | 'mvpFinales' | 'mvpConference'; nom: string; joueurId: string; libelle: string }[];
}

const AWARDS_INDIVIDUELS: TypeAward[] = ['mvp', 'dpoy', 'roy', 'mip', 'sixieme', 'coach', 'gm'];

export function trophees(ligue: Ligue, id: string): Trophees {
  const nba: TitreNBA[] = (TITRES_REELS[id] ?? []).map(([saison, nom]) => ({ saison, reel: true, ...(nom ? { ancienNom: nom } : {}) }));
  const conference: number[] = [];
  const meilleurBilan: number[] = [];
  for (const p of ligue.palmares) {
    if (p.champion === id) nba.push({ saison: p.saison, reel: false });
    if (p.champion === id || p.finaliste === id) conference.push(p.saison);
    if (p.meilleurBilan === id) meilleurBilan.push(p.saison);
  }
  const division = historiqueEquipe(ligue, id)
    .filter((s) => s.champDivision)
    .map((s) => s.saison);
  const individuels: Trophees['individuels'] = [];
  for (const a of ligue.awards ?? []) {
    if (!AWARDS_INDIVIDUELS.includes(a.type)) continue;
    const g = a.votes[0];
    if (g && g.equipeId === id) individuels.push({ saison: a.saison, type: a.type, nom: g.nom, joueurId: g.id, libelle: INFOS_AWARD[a.type].nom });
  }
  for (const p of ligue.palmares)
    if (p.champion === id && p.mvpFinales)
      individuels.push({
        saison: p.saison,
        type: 'mvpFinales',
        nom: ligue.joueurs[p.mvpFinales]?.nom ?? p.mvpFinales,
        joueurId: p.mvpFinales,
        libelle: 'MVP des Finales',
      });
  for (const p of ligue.palmares)
    for (const [conf, mvp] of Object.entries(p.mvpConference ?? {}))
      if (mvp && (p.champion === id || p.finaliste === id) && ligue.carrieres?.[mvp]?.some((l) => l.saison === p.saison && l.equipeId === id))
        individuels.push({
          saison: p.saison,
          type: 'mvpConference',
          nom: ligue.joueurs[mvp]?.nom ?? mvp,
          joueurId: mvp,
          libelle: `MVP des finales de conférence (${conf})`,
        });
  return {
    nba: nba.sort((a, b) => b.saison - a.saison),
    conference: conference.sort((a, b) => b - a),
    division: division.sort((a, b) => b - a),
    meilleurBilan: meilleurBilan.sort((a, b) => b - a),
    individuels: individuels.sort((a, b) => b.saison - a.saison),
  };
}

/** Le projet du club vu de l'extérieur : caractère du proprio, vision, objectif de la saison. */
export function visionClub(ligue: Ligue, id: string) {
  const p = id === ligue.equipeJoueur && ligue.proprio ? ligue.proprio : creerProprio(ligue, id);
  return {
    proprio: nomProprietaire(ligue, id),
    caractere: LIBELLE_PERSONNALITE[p.personnalite],
    vision: libelleVision(p.vision),
    objectif: libelleObjectif(p),
  };
}
