import type React from 'react';
import { useState } from 'react';
import { bilanPresaison, evalPresaison, type MoyennesEquipe, type StatsPresaison } from '../moteur/bilanPresaison';
import type { ResultatMatch } from '../moteur/types';
import { Carte, NomJoueur, useJeu } from './commun';

const v1 = (x: number) => x.toFixed(1).replace('.', ',');
const moy = (x: number, n: number) => v1(x / Math.max(1, n));
const pct = (m: number, a: number) => (a > 0 ? `${Math.round((100 * m) / a)} %` : '—');

type Cle = 'min' | 'pts' | 'reb' | 'ast' | 'stl' | 'blk' | 'tov' | 'fg' | 'tp' | 'pm';
const COLONNES: [Cle, string][] = [
  ['min', 'MIN'],
  ['pts', 'PTS'],
  ['reb', 'RBD'],
  ['ast', 'PD'],
  ['stl', 'INT'],
  ['blk', 'CTR'],
  ['tov', 'BP'],
  ['fg', '% TIR'],
  ['tp', '% 3 PTS'],
  ['pm', '+/-'],
];

const valeur = (s: StatsPresaison, c: Cle) => (c === 'fg' ? (s.fga ? s.fgm / s.fga : 0) : c === 'tp' ? (s.tpa ? s.tpm / s.tpa : 0) : s[c] / Math.max(1, s.mj));

function cellule(s: StatsPresaison, c: Cle) {
  if (c === 'fg') return pct(s.fgm, s.fga);
  if (c === 'tp') return pct(s.tpm, s.tpa);
  if (c === 'pm') {
    const x = s.pm / Math.max(1, s.mj);
    return `${x > 0 ? '+' : ''}${v1(x)}`;
  }
  return moy(s[c], s.mj);
}

/** Rapport de la présaison : comme au training camp, meilleur joueur, tops, stats d'équipe et de chaque joueur. */
export type Periode = 'presaison' | 'saison' | 'playoffs';
const NOMS: Record<Periode, { titre: string; meilleur: string; contexte: string }> = {
  presaison: { titre: 'Rapport de la présaison', meilleur: 'Meilleur joueur de la présaison', contexte: 'en présaison' },
  saison: { titre: 'Stats de la saison régulière', meilleur: 'Meilleur joueur de la saison', contexte: 'en saison' },
  playoffs: { titre: 'Stats des playoffs', meilleur: 'Meilleur joueur des playoffs', contexte: 'en playoffs' },
};

export function BilanPresaisonVue({
  resultats,
  termine,
  periode = 'presaison',
  entete,
}: {
  resultats: ResultatMatch[];
  termine: boolean;
  periode?: Periode;
  /** contenu affiché sous le titre (choix de la période) */
  entete?: React.ReactNode;
}) {
  const { ligue } = useJeu();
  const [tri, setTri] = useState<Cle>('pts');
  const b = bilanPresaison(resultats, ligue.equipeJoueur, ligue.joueurs, NOMS[periode].contexte);
  if (!b) return null;
  const nom = (id: string) => <NomJoueur id={id} />;
  const top = (cle: 'pts' | 'reb' | 'ast') => [...b.joueurs].sort((x, y) => y[cle] / y.mj - x[cle] / x.mj).slice(0, 5);
  const lignes = [...b.joueurs].sort((x, y) => valeur(y, tri) - valeur(x, tri));
  const m = b.meilleur;
  const equipe: [string, (e: MoyennesEquipe) => string, boolean | null][] = [
    ['Points', (e) => v1(e.pts), true],
    ['% aux tirs', (e) => `${Math.round(e.fg)} %`, true],
    ['% à 3 pts', (e) => `${Math.round(e.tp)} %`, true],
    ['Tirs à 3 pts tentés', (e) => v1(e.tpa), null],
    ['% aux lancers francs', (e) => `${Math.round(e.ft)} %`, true],
    ['Rebonds', (e) => v1(e.reb), true],
    ['Passes décisives', (e) => v1(e.ast), true],
    ['Pertes de balle', (e) => v1(e.tov), false],
    ['Interceptions', (e) => v1(e.stl), true],
    ['Contres', (e) => v1(e.blk), true],
  ];
  return (
    <Carte titre={termine ? `📋 ${NOMS[periode].titre}` : `📋 ${NOMS[periode].titre} (après ${b.matchs} match${b.matchs > 1 ? 's' : ''})`}>
      {entete}
      <ul className="liste-simple">
        {b.notes.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
      {m && (
        <div className="camp-mvp">
          🏅 <strong>{NOMS[periode].meilleur} :</strong> {nom(m.joueurId)} — {moy(m.pts, m.mj)} pts, {moy(m.reb, m.mj)} rbd, {moy(m.ast, m.mj)} pd
          <span className="sous-titre"> (éval. {v1(evalPresaison(m))})</span>
        </div>
      )}
      <div className="camp-tops">
        {(
          [
            ['pts', 'Meilleurs marqueurs'],
            ['reb', 'Meilleurs rebondeurs'],
            ['ast', 'Meilleurs passeurs'],
          ] as const
        ).map(([cle, titre]) => (
          <div key={cle}>
            <h4>{titre}</h4>
            <ol>
              {top(cle).map((s) => (
                <li key={s.joueurId}>
                  {nom(s.joueurId)} <strong>{moy(s[cle], s.mj)}</strong>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      <h3>Stats d’équipe (par match)</h3>
      <div className="table-defile">
        <table className="sans-surlignage">
          <thead>
            <tr>
              <th className="gauche">Statistique</th>
              <th>Nous</th>
              <th>Adversaires</th>
            </tr>
          </thead>
          <tbody>
            {equipe.map(([lib, f, plusEstMieux]) => {
              const a = f(b.nous);
              const e = f(b.eux);
              const na = parseFloat(a.replace(',', '.'));
              const ne = parseFloat(e.replace(',', '.'));
              const mieux = na === ne || plusEstMieux === null ? undefined : plusEstMieux ? na > ne : na < ne;
              return (
                <tr key={lib}>
                  <td className="gauche">{lib}</td>
                  <td
                    style={{
                      color: mieux === undefined ? undefined : mieux ? 'var(--vert)' : 'var(--rouge)',
                      fontWeight: 700,
                    }}
                  >
                    {a}
                  </td>
                  <td>{e}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h3>Stats de tous les joueurs (moyennes par match)</h3>
      <div className="table-defile">
        <table className="sans-surlignage">
          <thead>
            <tr>
              <th className="gauche">Joueur</th>
              <th>MJ</th>
              {COLONNES.map(([cle, lib]) => (
                <th
                  key={cle}
                  className="cliquable"
                  onClick={() => setTri(cle)}
                  style={{
                    textDecoration: tri === cle ? 'underline' : undefined,
                  }}
                >
                  {lib}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.map((s) => (
              <tr key={s.joueurId}>
                <td className="gauche">{nom(s.joueurId)}</td>
                <td>{s.mj}</td>
                {COLONNES.map(([cle]) => (
                  <td key={cle}>{cellule(s, cle)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Carte>
  );
}
