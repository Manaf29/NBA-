import { useEffect, useMemo, useRef, useState } from 'react';
import type { ActionMatch, LigneStats, ResultatMatch } from '../../moteur/types';
import { Carte, Logo, NomJoueur, couleurNote, useJeu } from '../commun';

/** Secondes de jeu écoulées depuis le début du match au moment d'une action. */
function ecoule(a: ActionMatch): number {
  return a.periode < 4 ? a.periode * 720 + (720 - a.restant) : 2880 + (a.periode - 4) * 300 + (300 - a.restant);
}

function horloge(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function nomPeriode(p: number): string {
  return p < 4 ? `${p + 1}${p === 0 ? 'er' : 'e'} QT` : p === 4 ? 'Prol.' : `${p - 3}e prol.`;
}

const VITESSES = [
  { v: 1, nom: 'x1' },
  { v: 4, nom: 'x4' },
  { v: 16, nom: 'x16' },
  { v: 64, nom: 'Résumé rapide' },
];

const ICONE: Record<string, string> = { panier: '🏀', trois: '🎯', rate: '·', contre: '🖐️', perte: '↩︎', faute: '🟨', lf: '◎', rebond: '⤴︎', changement: '⇄', periode: '⏱', info: 'ℹ︎' };

function Box({ lignes, terrain, energie }: { lignes: LigneStats[]; terrain: string[]; energie: Record<string, number> }) {
  const tries = [...lignes].filter((l) => l.sec > 0 || terrain.includes(l.joueurId)).sort((a, b) => Number(terrain.includes(b.joueurId)) - Number(terrain.includes(a.joueurId)) || b.sec - a.sec);
  return (
    <div className="table-defile">
      <table>
        <thead>
          <tr>
            <th className="gauche">Joueur</th>
            <th>Min</th>
            <th>Pts</th>
            <th>Rbd</th>
            <th>Pd</th>
            <th>Fautes</th>
            <th className="gauche">Énergie</th>
          </tr>
        </thead>
        <tbody>
          {tries.map((l) => {
            const en = Math.round((energie[l.joueurId] ?? 1) * 100);
            return (
              <tr key={l.joueurId} style={terrain.includes(l.joueurId) ? { background: 'rgba(242,140,40,0.08)' } : undefined}>
                <td className="gauche">
                  {terrain.includes(l.joueurId) && <span className="badge orange">●</span>} <NomJoueur id={l.joueurId} />
                </td>
                <td>{Math.floor(l.sec / 60)}</td>
                <td>
                  <strong>{l.pts}</strong>
                </td>
                <td>{l.oreb + l.dreb}</td>
                <td>{l.ast}</td>
                <td style={{ color: l.pf >= 5 ? 'var(--rouge)' : undefined }}>{l.pf}</td>
                <td className="gauche" style={{ minWidth: 70 }}>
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

export function Direct({ resultat }: { resultat: ResultatMatch }) {
  const { ligue, aller } = useJeu();
  const actions = resultat.actions ?? [];
  const fin = actions.length ? ecoule(actions[actions.length - 1]) : 0;
  const [horlogeJeu, setHorlogeJeu] = useState(0);
  const [vitesse, setVitesse] = useState(4);
  const [pause, setPause] = useState(false);
  const termine = horlogeJeu >= fin;
  const dernier = useRef(performance.now());

  useEffect(() => {
    if (pause || termine) return;
    dernier.current = performance.now();
    const t = setInterval(() => {
      const maintenant = performance.now();
      const dt = (maintenant - dernier.current) / 1000;
      dernier.current = maintenant;
      setHorlogeJeu((h) => Math.min(fin, h + dt * vitesse));
    }, 100);
    return () => clearInterval(t);
  }, [pause, termine, vitesse, fin]);

  // Index de la dernière action déjà jouée.
  const idx = useMemo(() => {
    let i = -1;
    while (i + 1 < actions.length && ecoule(actions[i + 1]) <= horlogeJeu) i++;
    return i;
  }, [actions, horlogeJeu]);
  const a = idx >= 0 ? actions[idx] : null;
  const dom = ligue.equipes.find((e) => e.id === resultat.domicile)!;
  const ext = ligue.equipes.find((e) => e.id === resultat.exterieur)!;
  const scoreDom = a?.scoreDom ?? 0;
  const scoreExt = a?.scoreExt ?? 0;
  const periode = horlogeJeu < 2880 ? Math.min(3, Math.floor(horlogeJeu / 720)) : 4 + Math.floor((horlogeJeu - 2880) / 300);
  const restant = periode < 4 ? 720 - (horlogeJeu - periode * 720) : 300 - (horlogeJeu - 2880 - (periode - 4) * 300);

  // Momentum : points marqués par chaque équipe sur les 3 dernières minutes de jeu.
  const momentum = useMemo(() => {
    if (!a) return 0;
    const debut = ecoule(a) - 180;
    const avant = [...actions.slice(0, idx + 1)].reverse().find((x) => ecoule(x) <= debut);
    const d = a.scoreDom - (avant?.scoreDom ?? 0);
    const e = a.scoreExt - (avant?.scoreExt ?? 0);
    return Math.max(-1, Math.min(1, (d - e) / 12));
  }, [a, actions, idx]);

  const fil = actions.slice(Math.max(0, idx - 14), idx + 1).reverse();
  const box = a?.box ?? resultat.box.map((l) => ({ ...l, sec: 0, pts: 0, oreb: 0, dreb: 0, ast: 0, pf: 0 }));
  const terrainDom = a?.terrainDom ?? [];
  const terrainExt = a?.terrainExt ?? [];
  const energie = a?.energie ?? {};

  if (!actions.length) return <div className="vide">Pas de match en direct disponible.</div>;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'flex-end' }}>
            <strong className="masque-mobile">{ext.nom}</strong>
            <Logo equipe={ext} taille={44} />
            <span style={{ fontSize: 40, fontWeight: 900 }}>{scoreExt}</span>
          </div>
          <div style={{ textAlign: 'center', minWidth: 90 }}>
            <div style={{ fontWeight: 800 }}>{termine ? 'Final' : nomPeriode(periode)}</div>
            <div style={{ fontSize: 22, fontVariantNumeric: 'tabular-nums' }}>{termine ? '' : horloge(restant)}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 40, fontWeight: 900 }}>{scoreDom}</span>
            <Logo equipe={dom} taille={44} />
            <strong className="masque-mobile">{dom.nom}</strong>
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <div className="sous-titre" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Momentum {ext.nom}</span>
            <span>Momentum {dom.nom}</span>
          </div>
          <div style={{ position: 'relative', height: 10, background: 'var(--fond-2)', borderRadius: 5, overflow: 'hidden' }}>
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: momentum >= 0 ? '50%' : `${50 + momentum * 50}%`,
                width: `${Math.abs(momentum) * 50}%`,
                background: momentum >= 0 ? dom.couleurs[0] : ext.couleurs[0],
                transition: 'all 0.3s',
              }}
            />
            <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 2, background: 'var(--bord)' }} />
          </div>
        </div>
        <div className="ligne-actions" style={{ marginTop: 12, flexWrap: 'wrap' }}>
          {!termine && (
            <button className="btn btn-principal" onClick={() => setPause(!pause)}>
              {pause ? '▶ Reprendre' : '⏸ Pause'}
            </button>
          )}
          {!termine &&
            VITESSES.map((x) => (
              <button key={x.v} className={`btn ${vitesse === x.v ? 'actif' : ''}`} style={vitesse === x.v ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined} onClick={() => { setVitesse(x.v); setPause(false); }}>
                {x.nom}
              </button>
            ))}
          {!termine && (
            <button className="btn" onClick={() => setHorlogeJeu(fin)}>
              Résultat final
            </button>
          )}
          {termine && (
            <button className="btn btn-principal" onClick={() => aller({ page: 'match', id: resultat.id })}>
              Voir le box score complet
            </button>
          )}
        </div>
        <p className="sous-titre" style={{ marginBottom: 0 }}>
          x1 = temps réel. Les temps morts, les changements manuels et les tactiques en cours de match arriveront avec les tactiques
          (étape 3).
        </p>
      </Carte>
      <div className="grille">
        <Carte titre="Commentaire">
          {fil.length === 0 && <div className="vide">Entre-deux… le match commence !</div>}
          {fil.map((x, i) => (
            <div key={actions.length - idx + i + x.texte} style={{ padding: '5px 0', borderTop: i ? '1px solid var(--bord)' : 0, opacity: i === 0 ? 1 : 0.85, fontWeight: x.type === 'trois' || x.type === 'contre' || x.type === 'periode' ? 700 : 400 }}>
              <span className="sous-titre" style={{ marginRight: 8, fontVariantNumeric: 'tabular-nums' }}>
                {nomPeriode(x.periode)} {horloge(x.restant)}
              </span>
              {ICONE[x.type]} {x.texte}{' '}
              <span className="sous-titre">
                ({x.scoreExt}-{x.scoreDom})
              </span>
            </div>
          ))}
        </Carte>
        <div style={{ display: 'grid', gap: 16 }}>
          <Carte titre={`${ext.ville} ${ext.nom}`}>
            <Box lignes={box.filter((l) => l.equipeId === ext.id)} terrain={terrainExt} energie={energie} />
          </Carte>
          <Carte titre={`${dom.ville} ${dom.nom}`}>
            <Box lignes={box.filter((l) => l.equipeId === dom.id)} terrain={terrainDom} energie={energie} />
          </Carte>
        </div>
      </div>
    </div>
  );
}
