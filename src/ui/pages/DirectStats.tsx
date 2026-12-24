import type { LigneStats } from '../../moteur/types';
import type { Tactique } from '../../moteur/tactiques';
import { NomJoueur, couleurNote, useJeu } from '../commun';

export interface TotauxEquipe {
  pts: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  oreb: number;
  dreb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
}

export function totaux(lignes: LigneStats[]): TotauxEquipe {
  const t: TotauxEquipe = { pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, oreb: 0, dreb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0 };
  for (const l of lignes) for (const k of Object.keys(t) as (keyof TotauxEquipe)[]) t[k] += l[k];
  return t;
}

const pc = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : '–');

/** Stats d'équipe en direct, face à face, comme une appli de score. */
export function StatsEquipesLive({ a, b, nomA, nomB }: { a: TotauxEquipe; b: TotauxEquipe; nomA: string; nomB: string }) {
  const lignes: [string, string, string, number, number][] = [
    ['Tirs', `${a.fgm}/${a.fga} · ${pc(a.fgm, a.fga)}`, `${b.fgm}/${b.fga} · ${pc(b.fgm, b.fga)}`, a.fga ? a.fgm / a.fga : 0, b.fga ? b.fgm / b.fga : 0],
    ['À 3 pts', `${a.tpm}/${a.tpa} · ${pc(a.tpm, a.tpa)}`, `${b.tpm}/${b.tpa} · ${pc(b.tpm, b.tpa)}`, a.tpa ? a.tpm / a.tpa : 0, b.tpa ? b.tpm / b.tpa : 0],
    [
      'Lancers francs',
      `${a.ftm}/${a.fta} · ${pc(a.ftm, a.fta)}`,
      `${b.ftm}/${b.fta} · ${pc(b.ftm, b.fta)}`,
      a.fta ? a.ftm / a.fta : 0,
      b.fta ? b.ftm / b.fta : 0,
    ],
    ['Rebonds (off.)', `${a.oreb + a.dreb} (${a.oreb})`, `${b.oreb + b.dreb} (${b.oreb})`, a.oreb + a.dreb, b.oreb + b.dreb],
    ['Passes décisives', `${a.ast}`, `${b.ast}`, a.ast, b.ast],
    ['Interceptions', `${a.stl}`, `${b.stl}`, a.stl, b.stl],
    ['Contres', `${a.blk}`, `${b.blk}`, a.blk, b.blk],
    ['Balles perdues', `${a.tov}`, `${b.tov}`, -a.tov, -b.tov],
    ['Fautes', `${a.pf}`, `${b.pf}`, -a.pf, -b.pf],
  ];
  return (
    <div className="live-stats">
      <div className="live-stats-tete">
        <strong>{nomA}</strong>
        <span />
        <strong>{nomB}</strong>
      </div>
      {lignes.map(([lib, va, vb, xa, xb]) => (
        <div key={lib} className="live-stats-ligne">
          <span className={xa > xb ? 'live-mieux' : ''}>{va}</span>
          <span className="sous-titre">{lib}</span>
          <span className={xb > xa ? 'live-mieux' : ''}>{vb}</span>
        </div>
      ))}
    </div>
  );
}

/** Box score complet en direct (joueurs sur le terrain en tête). */
export function BoxLive({ lignes, terrain, energie }: { lignes: LigneStats[]; terrain: string[]; energie: Record<string, number> }) {
  const tries = [...lignes]
    .filter((l) => l.sec > 0 || terrain.includes(l.joueurId))
    .sort((a, b) => Number(terrain.includes(b.joueurId)) - Number(terrain.includes(a.joueurId)) || b.sec - a.sec);
  return (
    <div className="table-defile">
      <table className="box-live">
        <thead>
          <tr>
            <th className="gauche">Joueur</th>
            <th>Min</th>
            <th>Pts</th>
            <th>Tirs</th>
            <th>3 pts</th>
            <th>LF</th>
            <th>Rbd</th>
            <th>Pd</th>
            <th>Int</th>
            <th>Ctr</th>
            <th>BP</th>
            <th>F.</th>
            <th>+/-</th>
            <th className="gauche">Énergie</th>
          </tr>
        </thead>
        <tbody>
          {tries.map((l) => {
            const en = Math.round((energie[l.joueurId] ?? 1) * 100);
            const surTerrain = terrain.includes(l.joueurId);
            return (
              <tr key={l.joueurId} style={surTerrain ? { background: 'rgba(242,140,40,0.08)' } : undefined}>
                <td className="gauche" style={{ whiteSpace: 'nowrap' }}>
                  <i className={`sur-terrain ${surTerrain ? 'oui' : ''}`} title={surTerrain ? 'Sur le terrain' : undefined} />
                  <NomJoueur id={l.joueurId} />
                </td>
                <td>{Math.floor(l.sec / 60)}</td>
                <td>
                  <strong>{l.pts}</strong>
                </td>
                <td>
                  {l.fgm}/{l.fga}
                </td>
                <td>
                  {l.tpm}/{l.tpa}
                </td>
                <td>
                  {l.ftm}/{l.fta}
                </td>
                <td>{l.oreb + l.dreb}</td>
                <td>{l.ast}</td>
                <td>{l.stl}</td>
                <td>{l.blk}</td>
                <td>{l.tov}</td>
                <td style={{ color: l.pf >= 5 ? 'var(--rouge)' : undefined }}>{l.pf}</td>
                <td style={{ color: l.pm > 0 ? 'var(--vert)' : l.pm < 0 ? 'var(--rouge)' : undefined }}>
                  {l.pm > 0 ? '+' : ''}
                  {l.pm}
                </td>
                <td className="gauche" style={{ minWidth: 60 }}>
                  <div className="jauge">
                    <div style={{ width: `${en}%`, background: couleurNote(en) }} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Ce que remarquent les assistants à cet instant du match (deux conseils au plus). */
export function conseilsAssistants(p: {
  noms: Record<string, string>;
  moi: LigneStats[];
  adv: LigneStats[];
  terrain: string[];
  energie: Record<string, number>;
  tactique: Tactique;
  ecart: number;
  temps: number;
}): string[] {
  if (p.temps < 300) return [];
  const m = totaux(p.moi);
  const a = totaux(p.adv);
  const nom = (id: string) => p.noms[id] ?? 'un joueur';
  const c: [number, string][] = [];
  if (a.tpa >= 8 && a.tpm / a.tpa >= 0.42) {
    c.push([
      a.tpm / a.tpa,
      p.tactique.defense.startsWith('zone')
        ? `Ils sanctionnent notre zone à 3 pts (${a.tpm}/${a.tpa}) : on repasse en individuelle ?`
        : `Ils sont en feu à 3 pts (${a.tpm}/${a.tpa}) : un switch sur les écrans couperait leurs shooteurs.`,
    ]);
  }
  const a2m = a.fgm - a.tpm;
  const a2a = a.fga - a.tpa;
  if (a2a >= 12 && a2m / a2a >= 0.6 && p.tactique.defense !== 'zone23')
    c.push([a2m / a2a, `Ils font ce qu’ils veulent dans la raquette (${a2m}/${a2a} à 2 pts) : une zone 2-3 protégerait le cercle.`]);
  const rb = m.oreb + m.dreb - (a.oreb + a.dreb);
  if (rb <= -6) c.push([0.6 + -rb / 20, `On se fait dominer au rebond (${m.oreb + m.dreb}-${a.oreb + a.dreb}) : fais entrer un grand.`]);
  if (m.tov >= a.tov + 4 && m.tov >= 7) c.push([0.6, `Trop de balles perdues (${m.tov}) : ralentir le rythme calmerait tout le monde.`]);
  for (const id of p.terrain) {
    const l = p.moi.find((x) => x.joueurId === id);
    if (!l) continue;
    const en = p.energie[id] ?? 1;
    if (en < 0.6) c.push([1 - en + 0.3, `${nom(id)} est cuit (${Math.round(en * 100)} % d’énergie) : sors-le quelques minutes.`]);
    if (l.pf >= 5 || (l.pf >= 4 && p.temps < 2160) || (l.pf >= 3 && p.temps < 1440))
      c.push([0.7, `${nom(id)} a déjà ${l.pf} fautes : attention à l’exclusion.`]);
  }
  const chaud = [...p.adv].sort((x, y) => y.pts - x.pts)[0];
  if (chaud && !p.tactique.priseADeux && chaud.pts >= Math.max(14, (p.temps / 2880) * 30))
    c.push([0.65 + chaud.pts / 100, `${nom(chaud.joueurId)} a déjà ${chaud.pts} points : une prise à deux sur lui ?`]);
  const froid = p.moi.filter((l) => l.fga >= 8 && l.fgm / l.fga < 0.3).sort((x, y) => y.fga - x.fga)[0];
  if (froid) c.push([0.5, `${nom(froid.joueurId)} n’y arrive pas ce soir (${froid.fgm}/${froid.fga}) : cherche d’autres options.`]);
  if (p.ecart <= -10) c.push([0.55, `On est à ${p.ecart} : un temps mort ou un discours pour casser leur élan.`]);
  if (p.ecart >= 15 && p.temps > 2400) c.push([0.5, `Le match est plié (+${p.ecart}) : repose tes titulaires.`]);
  return c
    .sort((x, y) => y[0] - x[0])
    .slice(0, 2)
    .map((x) => x[1]);
}

export function useNomsJoueurs(): Record<string, string> {
  const { ligue } = useJeu();
  return new Proxy({} as Record<string, string>, { get: (_, id: string) => ligue.joueurs[id]?.nom });
}
