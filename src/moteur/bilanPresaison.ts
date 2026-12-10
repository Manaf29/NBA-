import type { Joueur, ResultatMatch } from "./types";

/** Stats cumulées d'un joueur sur les matchs de présaison. */
export interface StatsPresaison {
  joueurId: string;
  mj: number;
  min: number;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  pm: number;
}

/** Moyennes par match d'une équipe (toi, ou tes adversaires réunis). */
export interface MoyennesEquipe {
  pts: number;
  fg: number;
  tp: number;
  ft: number;
  tpa: number;
  reb: number;
  ast: number;
  tov: number;
  stl: number;
  blk: number;
}

export interface BilanPresaison {
  matchs: number;
  victoires: number;
  joueurs: StatsPresaison[];
  meilleur?: StatsPresaison;
  nous: MoyennesEquipe;
  eux: MoyennesEquipe;
  /** ce que retient le staff, en français */
  notes: string[];
}

/** Évaluation simple d'un joueur par match (sert à désigner le meilleur joueur de la présaison). */
export const evalPresaison = (s: StatsPresaison) =>
  (s.pts +
    s.reb * 0.9 +
    s.ast * 1.2 +
    (s.stl + s.blk) * 1.5 -
    s.tov -
    (s.fga - s.fgm) * 0.4) /
  Math.max(1, s.mj);

const pct = (m: number, a: number) => (a > 0 ? (100 * m) / a : 0);
const v1 = (x: number) => x.toFixed(1).replace(".", ",");

function moyennes(lignes: ResultatMatch["box"], n: number): MoyennesEquipe {
  const t = {
    pts: 0,
    fgm: 0,
    fga: 0,
    tpm: 0,
    tpa: 0,
    ftm: 0,
    fta: 0,
    reb: 0,
    ast: 0,
    tov: 0,
    stl: 0,
    blk: 0,
  };
  for (const l of lignes) {
    t.pts += l.pts;
    t.fgm += l.fgm;
    t.fga += l.fga;
    t.tpm += l.tpm;
    t.tpa += l.tpa;
    t.ftm += l.ftm;
    t.fta += l.fta;
    t.reb += l.oreb + l.dreb;
    t.ast += l.ast;
    t.tov += l.tov;
    t.stl += l.stl;
    t.blk += l.blk;
  }
  const d = Math.max(1, n);
  return {
    pts: t.pts / d,
    fg: pct(t.fgm, t.fga),
    tp: pct(t.tpm, t.tpa),
    ft: pct(t.ftm, t.fta),
    tpa: t.tpa / d,
    reb: t.reb / d,
    ast: t.ast / d,
    tov: t.tov / d,
    stl: t.stl / d,
    blk: t.blk / d,
  };
}

/** Bilan des matchs de présaison de ton équipe : stats des joueurs, de l'équipe, et ce qu'en retient le staff. */
export function bilanPresaison(
  resultats: ResultatMatch[],
  moi: string,
  joueurs: Record<string, Joueur>,
): BilanPresaison | null {
  if (!resultats.length) return null;
  const parJoueur = new Map<string, StatsPresaison>();
  let victoires = 0;
  let ecart = 0;
  for (const r of resultats) {
    const dom = r.domicile === moi;
    const pour = dom ? r.scoreDom : r.scoreExt;
    const contre = dom ? r.scoreExt : r.scoreDom;
    if (pour > contre) victoires++;
    ecart += pour - contre;
    for (const l of r.box) {
      if (l.equipeId !== moi || l.sec <= 0) continue;
      const s =
        parJoueur.get(l.joueurId) ??
        ({
          joueurId: l.joueurId,
          mj: 0,
          min: 0,
          pts: 0,
          reb: 0,
          ast: 0,
          stl: 0,
          blk: 0,
          tov: 0,
          fgm: 0,
          fga: 0,
          tpm: 0,
          tpa: 0,
          ftm: 0,
          fta: 0,
          pm: 0,
        } as StatsPresaison);
      s.mj++;
      s.min += l.sec / 60;
      s.pts += l.pts;
      s.reb += l.oreb + l.dreb;
      s.ast += l.ast;
      s.stl += l.stl;
      s.blk += l.blk;
      s.tov += l.tov;
      s.fgm += l.fgm;
      s.fga += l.fga;
      s.tpm += l.tpm;
      s.tpa += l.tpa;
      s.ftm += l.ftm;
      s.fta += l.fta;
      s.pm += l.pm;
      parJoueur.set(l.joueurId, s);
    }
  }
  const n = resultats.length;
  const liste = [...parJoueur.values()];
  const meilleur = [...liste].sort(
    (a, b) => evalPresaison(b) - evalPresaison(a),
  )[0];
  const nous = moyennes(
    resultats.flatMap((r) => r.box.filter((l) => l.equipeId === moi)),
    n,
  );
  const eux = moyennes(
    resultats.flatMap((r) => r.box.filter((l) => l.equipeId !== moi)),
    n,
  );

  const nom = (id: string) => joueurs[id]?.nom ?? "Un joueur";
  const notes: string[] = [];
  const d = n - victoires;
  notes.push(
    `Bilan : ${victoires} victoire${victoires > 1 ? "s" : ""}, ${d} défaite${d > 1 ? "s" : ""} (écart moyen ${ecart >= 0 ? "+" : ""}${v1(ecart / n)}).`,
  );
  const marqueur = [...liste].sort((a, b) => b.pts / b.mj - a.pts / a.mj)[0];
  if (marqueur)
    notes.push(
      `Meilleur marqueur : ${nom(marqueur.joueurId)}, ${v1(marqueur.pts / marqueur.mj)} pts par match.`,
    );

  // Bonne surprise : un joueur du fond du banc (hors des 7 meilleures notes) qui a beaucoup apporté.
  const parNote = [...liste].sort(
    (a, b) =>
      (joueurs[b.joueurId]?.general ?? 0) - (joueurs[a.joueurId]?.general ?? 0),
  );
  const cinq = new Set(parNote.slice(0, 7).map((s) => s.joueurId));
  const surprise = parNote
    .filter((s) => !cinq.has(s.joueurId) && s.mj >= Math.min(2, n))
    .sort((a, b) => evalPresaison(b) - evalPresaison(a))[0];
  if (surprise && evalPresaison(surprise) >= 10)
    notes.push(
      `Bonne surprise : ${nom(surprise.joueurId)} (note ${joueurs[surprise.joueurId]?.general ?? "?"}) tourne à ${v1(surprise.pts / surprise.mj)} pts en ${Math.round(surprise.min / surprise.mj)} min.`,
    );
  // Une star en manque d'adresse.
  const maladroit = parNote
    .slice(0, 3)
    .find((s) => s.fga >= 8 * s.mj * 0.75 && pct(s.fgm, s.fga) < 40);
  if (maladroit)
    notes.push(
      `${nom(maladroit.joueurId)} a manqué d’adresse (${Math.round(pct(maladroit.fgm, maladroit.fga))} % aux tirs) : rien d’inquiétant en présaison, mais à surveiller.`,
    );

  if (nous.tp >= 38)
    notes.push(
      `Adresse à 3 pts au rendez-vous : ${Math.round(nous.tp)} % de réussite.`,
    );
  else if (nous.tp <= 32)
    notes.push(
      `Le tir à 3 pts n’est pas encore réglé : ${Math.round(nous.tp)} % de réussite.`,
    );
  if (eux.pts <= 106)
    notes.push(
      `Défense solide : ${Math.round(eux.pts)} pts encaissés par match.`,
    );
  else if (eux.pts >= 118)
    notes.push(
      `Défense à revoir : ${Math.round(eux.pts)} pts encaissés par match.`,
    );
  if (nous.reb - eux.reb >= 5)
    notes.push(`Domination au rebond (+${v1(nous.reb - eux.reb)} par match).`);
  else if (eux.reb - nous.reb >= 5)
    notes.push(`Bousculés au rebond (−${v1(eux.reb - nous.reb)} par match).`);
  if (nous.tov >= 16)
    notes.push(`Trop de pertes de balle (${v1(nous.tov)} par match).`);
  else if (nous.ast >= 28)
    notes.push(
      `Le ballon circule bien : ${v1(nous.ast)} passes décisives par match.`,
    );

  return { matchs: n, victoires, joueurs: liste, meilleur, nous, eux, notes };
}
