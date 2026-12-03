import { useMemo } from 'react';
import { classementConference } from '../../moteur/classement';
import type { PrevisionJoueur, Previsions } from '../../moteur/previsions';
import { mediaParId } from '../../moteur/recompenses';
import { NomEquipe, NomJoueur, useJeu } from '../commun';
import { COULEUR_MEDIA } from './Recompenses';

function ListeJoueurs({ titre, liste }: { titre: string; liste: PrevisionJoueur[] }) {
  return (
    <div>
      <h3>{titre}</h3>
      {liste.map((p, i) => (
        <div key={p.joueurId} className="recompense" style={{ display: 'block' }}>
          <strong>{i + 1}.</strong> <NomJoueur id={p.joueurId} /> <NomEquipe id={p.equipeId} court />
          <div className="sous-titre">{p.commentaire}</div>
        </div>
      ))}
    </div>
  );
}

/** Les prévisions d'avant-saison d'un rédacteur en chef, comparées au classement actuel. */
export function PrevisionsVue({ previsions, complet = true }: { previsions: Previsions; complet?: boolean }) {
  const { ligue, version } = useJeu();
  const m = mediaParId(previsions.mediaId);
  const rangsActuels = useMemo(() => {
    if (previsions.saison !== ligue.saison) return null;
    const res = Object.values(ligue.resultats).filter((r) => r.phase === 'saison');
    if (!res.length) return null;
    const rangs: Record<string, { rang: number; v: number; d: number }> = {};
    for (const c of ['Est', 'Ouest'] as const)
      for (const l of classementConference(ligue.equipes, res, c)) rangs[l.equipeId] = { rang: l.rang, v: l.v, d: l.d };
    return rangs;
  }, [ligue, version, previsions.saison]);

  return (
    <div>
      <div className="journaliste">
        <div className="initiales" style={{ background: COULEUR_MEDIA[m.id] ?? '#555' }}>
          {m.journaliste
            .split(' ')
            .map((x) => x[0])
            .join('')}
        </div>
        <div>
          <div>
            <strong>{m.journaliste}</strong>, {m.role} · <strong>{m.media}</strong>
          </div>
          <div className="sous-titre">Prévisions publiées avant le premier match</div>
        </div>
      </div>
      <h3 style={{ margin: '4px 0' }}>{previsions.titre}</h3>
      <p className="sous-titre" style={{ marginTop: 0 }}>
        {previsions.intro}
      </p>
      <div className="carte" style={{ background: 'var(--carte-2)', marginBottom: 10 }}>
        <div className="sous-titre">🏆 Mon champion</div>
        <div style={{ fontSize: 18, fontWeight: 800 }}>
          <NomEquipe id={previsions.champion} />
        </div>
        <div className="sous-titre">
          Finale contre les <NomEquipe id={previsions.finaliste} court />. {previsions.commentaireChampion}
        </div>
      </div>
      {complet && (
        <>
          <div className="grille">
            <ListeJoueurs titre="MVP" liste={previsions.mvp} />
            <div>
              <ListeJoueurs titre="Rookie de l'année" liste={previsions.rookie} />
              <ListeJoueurs titre="Défenseur de l'année" liste={previsions.dpoy} />
            </div>
          </div>
          {(previsions.surprise || previsions.deception) && (
            <div className="grille" style={{ marginTop: 8 }}>
              {previsions.surprise && <ListeJoueurs titre="🚀 La révélation" liste={[previsions.surprise]} />}
              {previsions.deception && (
                <div>
                  <h3>😬 La déception possible</h3>
                  <NomEquipe id={previsions.deception} />
                  <div className="sous-titre">Beaucoup d'attentes, mais je ne suis pas convaincu par l'équilibre de l'effectif.</div>
                </div>
              )}
            </div>
          )}
          <h3>Classements prévus {rangsActuels && <span className="sous-titre">(entre parenthèses : la place actuelle)</span>}</h3>
          <div className="grille">
            {(['Est', 'Ouest'] as const).map((c) => (
              <div key={c}>
                <div className="sous-titre">Conférence {c}</div>
                <table>
                  <tbody>
                    {previsions.classements[c].map((p, i) => {
                      const act = rangsActuels?.[p.equipeId];
                      return (
                        <tr key={p.equipeId} className={p.equipeId === ligue.equipeJoueur ? 'moi' : ''}>
                          <td>{i + 1}</td>
                          <td className="gauche">
                            <NomEquipe id={p.equipeId} court />
                          </td>
                          <td className="sous-titre">
                            {p.victoires}-{82 - p.victoires}
                          </td>
                          <td className="sous-titre">{act ? `(${act.rang}e, ${act.v}-${act.d})` : ''}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
