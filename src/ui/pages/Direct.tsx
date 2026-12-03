import { useEffect, useMemo, useRef, useState } from 'react';
import type { ActionMatch, LigneStats, ResultatMatch } from '../../moteur/types';
import type { Discours, Intervention } from '../../moteur/match';
import { LIBELLES, TACTIQUE_DEFAUT, type Tactique } from '../../moteur/tactiques';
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

export interface PropsDirect {
  resultat: ResultatMatch;
  interventions: Intervention[];
  valide: boolean;
  onIntervenir: (iv: Intervention) => void;
  onTerminer: () => void;
}

const DISCOURS: { d: Discours; nom: string; aide: string }[] = [
  { d: 'calme', nom: '🧘 Calmer le jeu', aide: 'Remet de l’ordre, effet modéré et durable.' },
  { d: 'motivant', nom: '🔥 Galvaniser', aide: 'Gros coup de fouet, mais ça fatigue un peu.' },
  { d: 'exigeant', nom: '📢 Hausser le ton', aide: 'Très efficace si vous êtes menés ; mal pris si vous menez.' },
];

export function Direct({ resultat, interventions, valide, onIntervenir, onTerminer }: PropsDirect) {
  const { ligue, aller } = useJeu();
  const actions = resultat.actions ?? [];
  const fin = actions.length ? ecoule(actions[actions.length - 1]) : 0;
  const [horlogeJeu, setHorlogeJeu] = useState(() => (interventions.length ? Math.max(...interventions.map((i) => i.t)) : 0));
  const [vitesse, setVitesse] = useState(4);
  const [pause, setPause] = useState(false);
  const [pauseQuarts, setPauseQuarts] = useState(true);
  const [panneau, setPanneau] = useState<'banc' | 'tactique' | 'cinq' | null>(null);
  const [cinq, setCinq] = useState<string[]>([]);
  const termine = horlogeJeu >= fin;
  const dernier = useRef(performance.now());
  const moi = ligue.equipeJoueur;

  // Arrêt automatique en fin de quart-temps (pour parler aux joueurs, changer la tactique).
  const finsDePeriode = useMemo(() => actions.filter((x) => x.type === 'periode').map(ecoule), [actions]);
  const prochaineFin = finsDePeriode.find((x) => x > horlogeJeu + 0.01) ?? fin;

  useEffect(() => {
    if (pause || termine) return;
    dernier.current = performance.now();
    const t = setInterval(() => {
      const maintenant = performance.now();
      const dt = (maintenant - dernier.current) / 1000;
      dernier.current = maintenant;
      setHorlogeJeu((h) => {
        const suivant = Math.min(fin, h + dt * vitesse);
        const borne = finsDePeriode.find((x) => x > h + 0.01);
        if (pauseQuarts && borne !== undefined && borne < fin && suivant >= borne) {
          setPause(true);
          return borne;
        }
        return suivant;
      });
    }, 100);
    return () => clearInterval(t);
  }, [pause, termine, vitesse, fin, pauseQuarts, finsDePeriode]);

  // Le match fini, son résultat est inscrit (une seule fois).
  useEffect(() => {
    if (termine && !valide && actions.length) onTerminer();
  }, [termine, valide, actions.length, onTerminer]);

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
  const mesIv = interventions.filter((i) => i.equipeId === moi);
  const tempsMorts = mesIv.filter((i) => i.tempsMort).length;
  const discoursCeQuart = mesIv.some((i) => i.discours && (i.t < 2880 ? Math.floor(i.t / 720) : 4) === (horlogeJeu < 2880 ? Math.floor(horlogeJeu / 720) : 4));
  const tactique: Tactique = { ...TACTIQUE_DEFAUT, ...(ligue.tactiques?.[moi] ?? {}), ...Object.assign({}, ...mesIv.map((i) => i.tactique ?? {})) };
  const mesJoueurs = box.filter((l) => l.equipeId === moi);
  const surTerrain = moi === dom.id ? terrainDom : terrainExt;
  const intervenir = (iv: Omit<Intervention, 't' | 'equipeId'>) => {
    setPause(true);
    onIntervenir({ ...iv, t: horlogeJeu + 0.01, equipeId: moi });
  };

  if (!actions.length) return <div className="vide">Pas de match en direct disponible.</div>;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte>
        <div className="direct-score">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'flex-end' }}>
            <strong className="masque-mobile">{ext.nom}</strong>
            <Logo equipe={ext} taille={48} />
            <span className="direct-points">{scoreExt}</span>
          </div>
          <div style={{ textAlign: 'center', minWidth: 90 }}>
            <div style={{ fontWeight: 800 }}>{termine ? 'Final' : nomPeriode(periode)}</div>
            <div style={{ fontSize: 24, fontVariantNumeric: 'tabular-nums' }}>{termine ? '' : horloge(restant)}</div>
            {pause && !termine && <div className="badge-match">Pause</div>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="direct-points">{scoreDom}</span>
            <Logo equipe={dom} taille={48} />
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
        {!termine ? (
          <div className="direct-commandes">
            <button className="btn btn-principal" onClick={() => setPause(!pause)}>
              {pause ? '▶ Reprendre' : '⏸ Pause'}
            </button>
            <button
              className="btn"
              onClick={() => {
                setHorlogeJeu(Math.min(fin, prochaineFin));
                setPause(true);
              }}
            >
              ⏭ Fin du quart-temps
            </button>
            <button className="btn" onClick={() => setHorlogeJeu(fin)}>
              ⏩ Fin du match
            </button>
            <span className="direct-vitesses">
              {VITESSES.map((x) => (
                <button key={x.v} className={vitesse === x.v ? 'actif' : ''} title={x.v === 1 ? 'Temps réel' : undefined} onClick={() => setVitesse(x.v)}>
                  {x.nom}
                </button>
              ))}
            </span>
            <label className="sous-titre" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
              <input type="checkbox" checked={pauseQuarts} onChange={(e) => setPauseQuarts(e.target.checked)} /> pause à chaque fin de quart-temps
            </label>
          </div>
        ) : (
          <div className="direct-commandes">
            <button className="btn btn-principal" onClick={() => aller({ page: 'match', id: resultat.id })}>
              Voir le box score complet
            </button>
            <span className="sous-titre">{valide ? 'Résultat enregistré.' : 'Enregistrement…'}</span>
          </div>
        )}
        {!termine && (
          <div className="direct-banc">
            <button className={`btn ${panneau === 'banc' ? 'actif' : ''}`} onClick={() => setPanneau(panneau === 'banc' ? null : 'banc')}>
              🗣️ Parler aux joueurs
            </button>
            <button className="btn" disabled={tempsMorts >= 7} onClick={() => intervenir({ tempsMort: true })} title="Souffle et coup de fouet pendant ~2 minutes">
              ⏱ Temps mort ({7 - tempsMorts} restants)
            </button>
            <button className={`btn ${panneau === 'tactique' ? 'actif' : ''}`} onClick={() => setPanneau(panneau === 'tactique' ? null : 'tactique')}>
              📋 Tactique
            </button>
            <button
              className={`btn ${panneau === 'cinq' ? 'actif' : ''}`}
              onClick={() => {
                setCinq(surTerrain.filter((id) => mesJoueurs.some((l) => l.joueurId === id)));
                setPanneau(panneau === 'cinq' ? null : 'cinq');
              }}
            >
              ⇄ Changements
            </button>
          </div>
        )}
        {!termine && panneau === 'banc' && (
          <div className="direct-panneau">
            {discoursCeQuart ? (
              <p className="sous-titre">Tu as déjà parlé à tes joueurs pendant ce quart-temps.</p>
            ) : (
              DISCOURS.map((x) => (
                <button key={x.d} className="btn" title={x.aide} onClick={() => intervenir({ discours: x.d })}>
                  {x.nom}
                  <div className="sous-titre">{x.aide}</div>
                </button>
              ))
            )}
          </div>
        )}
        {!termine && panneau === 'tactique' && (
          <div className="direct-panneau">
            {(['rythme', 'attaque', 'volume3', 'defense'] as const).map((cle) => (
              <label key={cle} className="champ-tactique">
                <span>{{ rythme: 'Rythme', attaque: 'Attaque', volume3: 'Tirs à 3 pts', defense: 'Défense' }[cle]}</span>
                <select
                  className="btn"
                  value={tactique[cle]}
                  onChange={(e) => intervenir({ tactique: { [cle]: e.target.value } as Intervention['tactique'] })}
                >
                  {Object.entries(LIBELLES[cle]).map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label className="champ-tactique">
              <span>Prise à deux sur la star</span>
              <select className="btn" value={tactique.priseADeux ? 'oui' : 'non'} onChange={(e) => intervenir({ tactique: { priseADeux: e.target.value === 'oui' } })}>
                <option value="non">Non</option>
                <option value="oui">Oui</option>
              </select>
            </label>
          </div>
        )}
        {!termine && panneau === 'cinq' && (
          <div className="direct-panneau" style={{ display: 'block' }}>
            <p className="sous-titre" style={{ marginTop: 0 }}>Choisis les 5 joueurs à mettre sur le terrain ({cinq.length}/5).</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {mesJoueurs.map((l) => {
                const j = ligue.joueurs[l.joueurId];
                const choisi = cinq.includes(l.joueurId);
                const en = Math.round((energie[l.joueurId] ?? 1) * 100);
                return (
                  <button
                    key={l.joueurId}
                    className={`btn ${choisi ? 'btn-principal' : ''}`}
                    disabled={l.pf >= 6}
                    onClick={() => setCinq(choisi ? cinq.filter((x) => x !== l.joueurId) : cinq.length < 5 ? [...cinq, l.joueurId] : cinq)}
                  >
                    {j?.nom ?? l.joueurId} <span className="sous-titre">{j?.poste} · {en}% · {l.pf} f.</span>
                  </button>
                );
              })}
            </div>
            <button className="btn btn-principal" style={{ marginTop: 8 }} disabled={cinq.length !== 5} onClick={() => intervenir({ cinq })}>
              Faire entrer ce cinq
            </button>
          </div>
        )}
      </Carte>
      <div className="grille">
        <Carte titre="Commentaire">
          {fil.length === 0 && <div className="vide">Entre-deux… le match commence !</div>}
          {fil.map((x, i) => (
            <div key={actions.length - idx + i + x.texte} style={{ padding: '5px 0', borderTop: i ? '1px solid var(--bord)' : 0, opacity: i === 0 ? 1 : 0.85, fontWeight: x.type === 'trois' || x.type === 'contre' || x.type === 'periode' || x.type === 'info' ? 700 : 400 }}>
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
