/** Rapport de l'analyste sur le prochain adversaire : cinq probable, forces, faiblesses, classement, forme. */
import { classementConference } from './classement';
import { effectif, type Ligue } from './saison';
import { noteStaff } from './staff';

export interface RapportAdverse {
  equipeId: string;
  analyste: string;
  fiabilite: number;
  classement: string;
  forme: string;
  cinq: { id: string; nom: string; poste: string; pts: number }[];
  menace?: string;
  forces: string[];
  faiblesses: string[];
  absents: string[];
  conseil: string;
}

export interface StatsEq {
  mj: number;
  pts: number;
  contre: number;
  tpPct: number;
  tpa: number;
  fgPct: number;
  reb: number;
  tov: number;
  ast: number;
}

export function statsEquipes(ligue: Ligue): Record<string, StatsEq> {
  const t: Record<
    string,
    { mj: number; pts: number; contre: number; tpm: number; tpa: number; fgm: number; fga: number; reb: number; tov: number; ast: number }
  > = {};
  for (const r of Object.values(ligue.resultats)) {
    if (r.phase !== 'saison') continue;
    for (const [id, pour, contre] of [
      [r.domicile, r.scoreDom, r.scoreExt],
      [r.exterieur, r.scoreExt, r.scoreDom],
    ] as const) {
      const x = (t[id] ??= { mj: 0, pts: 0, contre: 0, tpm: 0, tpa: 0, fgm: 0, fga: 0, reb: 0, tov: 0, ast: 0 });
      x.mj++;
      x.pts += pour;
      x.contre += contre;
      for (const l of r.box)
        if (l.equipeId === id) {
          x.tpm += l.tpm;
          x.tpa += l.tpa;
          x.fgm += l.fgm;
          x.fga += l.fga;
          x.reb += l.oreb + l.dreb;
          x.tov += l.tov;
          x.ast += l.ast;
        }
    }
  }
  const res: Record<string, StatsEq> = {};
  for (const [id, x] of Object.entries(t)) {
    const n = Math.max(1, x.mj);
    res[id] = {
      mj: x.mj,
      pts: x.pts / n,
      contre: x.contre / n,
      tpPct: x.tpa ? x.tpm / x.tpa : 0,
      tpa: x.tpa / n,
      fgPct: x.fga ? x.fgm / x.fga : 0,
      reb: x.reb / n,
      tov: x.tov / n,
      ast: x.ast / n,
    };
  }
  return res;
}

const f1 = (x: number) => x.toFixed(1).replace('.', ',');
const pc = (x: number) => `${(x * 100).toFixed(1).replace('.', ',')} %`;

export function rapportAdversaire(ligue: Ligue, advId: string): RapportAdverse {
  const adv = ligue.equipes.find((e) => e.id === advId)!;
  const membre = ligue.staff?.find((m) => m.role === 'analyste');
  const note = noteStaff(ligue, ligue.equipeJoueur, 'analyste');
  const cl = classementConference(ligue.equipes, Object.values(ligue.resultats), adv.conference);
  const ligne = cl.find((l) => l.equipeId === advId);
  const toutes = statsEquipes(ligue);
  const s = toutes[advId];
  const liste = Object.values(toutes).filter((x) => x.mj > 0);
  const rang = (cle: keyof StatsEq, desc = true) => {
    if (!s) return 15;
    const tri = [...liste].sort((a, b) => (desc ? b[cle] - a[cle] : a[cle] - b[cle]));
    return tri.indexOf(s) + 1;
  };
  const joueurs = effectif(ligue, advId).filter((j) => !j.gLeague);
  const absents = joueurs.filter((j) => j.blessure).map((j) => `${j.nom} (${j.blessure!.nom.toLowerCase()})`);
  const dispo = joueurs.filter((j) => !j.blessure);
  const stat = (id: string) => ligue.stats.saison[id];
  const cinq = [...dispo]
    .sort((a, b) => (stat(b.id)?.tit ?? 0) - (stat(a.id)?.tit ?? 0) || (stat(b.id)?.sec ?? 0) - (stat(a.id)?.sec ?? 0) || b.general - a.general)
    .slice(0, 5)
    .map((j) => {
      const st = stat(j.id);
      return { id: j.id, nom: j.nom, poste: j.poste, pts: st?.mj ? st.pts / st.mj : j.reference.pts };
    });
  const menaceJ = [...dispo].sort((a, b) => {
    const pa = stat(a.id)?.mj ? stat(a.id)!.pts / stat(a.id)!.mj : a.reference.pts;
    const pb = stat(b.id)?.mj ? stat(b.id)!.pts / stat(b.id)!.mj : b.reference.pts;
    return pb - pa;
  })[0];
  const forces: string[] = [];
  const faiblesses: string[] = [];
  if (s && s.mj >= 3) {
    const n = liste.length;
    const juger = (r: number, fort: string, faible: string) => {
      if (r <= Math.ceil(n * 0.25)) forces.push(fort);
      else if (r > n - Math.ceil(n * 0.25)) faiblesses.push(faible);
    };
    juger(rang('pts'), `attaque prolifique (${f1(s.pts)} pts par match, ${rang('pts')}e)`, `attaque en panne (${f1(s.pts)} pts par match, ${rang('pts')}e)`);
    juger(
      rang('contre', false),
      `défense solide (${f1(s.contre)} pts encaissés, ${rang('contre', false)}e)`,
      `défense perméable (${f1(s.contre)} pts encaissés, ${rang('contre', false)}e)`,
    );
    juger(rang('tpPct'), `adresse à 3 pts (${pc(s.tpPct)})`, `maladroits à 3 pts (${pc(s.tpPct)})`);
    juger(rang('reb'), `domination au rebond (${f1(s.reb)} par match)`, `faibles au rebond (${f1(s.reb)} par match)`);
    juger(rang('tov', false), `très peu de balles perdues (${f1(s.tov)})`, `beaucoup de balles perdues (${f1(s.tov)} par match)`);
    juger(rang('ast'), `jeu collectif (${f1(s.ast)} passes décisives)`, `peu de circulation (${f1(s.ast)} passes décisives)`);
  }
  // Un analyste moyen voit moins de choses (et se trompe plus souvent).
  const nbMax = note >= 75 ? 4 : note >= 60 ? 3 : 2;
  const conseil = faiblesses.find((f) => f.startsWith('faibles au rebond'))
    ? 'Attaque le rebond offensif : c’est leur point faible.'
    : faiblesses.find((f) => f.startsWith('défense perméable'))
      ? 'Accélère le rythme : leur défense ne suit pas.'
      : forces.find((f) => f.startsWith('adresse à 3'))
        ? 'Sors sur leurs shooteurs : une zone serait risquée.'
        : forces.find((f) => f.startsWith('domination au rebond'))
          ? 'Mets tes grands et boxe-out sur chaque tir.'
          : menaceJ
            ? `Tout passe par ${menaceJ.nom} : une prise à deux peut les dérégler.`
            : 'Joue ton jeu.';
  const derniers = ligne?.derniers10 ?? '–';
  return {
    equipeId: advId,
    analyste: membre?.nom ?? 'Ton assistant vidéo',
    fiabilite: note,
    classement: ligne ? `${ligne.rang === 1 ? '1er' : `${ligne.rang}e`} à l’${adv.conference} (${ligne.v}-${ligne.d})` : 'pas encore classé',
    forme: ligne ? `${derniers} sur les 10 derniers${ligne.serie ? `, série en cours : ${ligne.serie}` : ''}` : '–',
    cinq,
    menace: menaceJ
      ? `${menaceJ.nom} (${f1(stat(menaceJ.id)?.mj ? stat(menaceJ.id)!.pts / stat(menaceJ.id)!.mj : menaceJ.reference.pts)} pts par match)`
      : undefined,
    forces: forces.slice(0, nbMax),
    faiblesses: faiblesses.slice(0, nbMax),
    absents,
    conseil,
  };
}
