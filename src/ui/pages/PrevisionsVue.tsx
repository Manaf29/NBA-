import { useMemo } from 'react';
import { classementConference } from '../../moteur/classement';
import type { PrevisionJoueur, Previsions } from '../../moteur/previsions';
import { mediaParId } from '../../moteur/recompenses';
import { equipeParId } from '../../moteur/saison';
import { Logo, NomEquipe, NomJoueur, useJeu } from '../commun';
import { COULEUR_MEDIA } from './Recompenses';

function ListeJoueurs({ titre, liste }: { titre: string; liste: PrevisionJoueur[] }) {
  return (
    <div>
      <h3 className="mag-section" style={{ fontSize: 18 }}>
        {titre}
      </h3>
      <ol className="mag-ladder">
        {liste.map((p, i) => (
          <li key={p.joueurId}>
            <span className="mag-rang">{i + 1}</span>
            <span>
              <NomJoueur id={p.joueurId} />{' '}
              <span className="sous-titre">
                · <NomEquipe id={p.equipeId} court />
              </span>
              <div className="sous-titre">{p.commentaire}</div>
            </span>
          </li>
        ))}
      </ol>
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
      <h3 className="prev-titre">{previsions.titre}</h3>
      <p className="prev-intro">{previsions.intro}</p>
      <div className="prev-finale">
        <div className="prev-finaliste gagnant">
          <Logo equipe={equipeParId(ligue, previsions.champion)} taille={64} />
          <div className="surtitre">Mon champion</div>
          <strong>
            <NomEquipe id={previsions.champion} />
          </strong>
        </div>
        <div className="prev-contre">bat en finale</div>
        <div className="prev-finaliste">
          <Logo equipe={equipeParId(ligue, previsions.finaliste)} taille={48} />
          <div className="surtitre">Finaliste</div>
          <strong>
            <NomEquipe id={previsions.finaliste} />
          </strong>
        </div>
      </div>
      <p className="sous-titre" style={{ textAlign: 'center' }}>
        {previsions.commentaireChampion}
      </p>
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
              {previsions.surprise && <ListeJoueurs titre="La révélation" liste={[previsions.surprise]} />}
              {previsions.deception && (
                <div>
                  <h3>La déception possible</h3>
                  <NomEquipe id={previsions.deception} />
                  <div className="sous-titre">Beaucoup d'attentes, mais je ne suis pas convaincu par l'équilibre de l'effectif.</div>
                </div>
              )}
            </div>
          )}
          <h3 className="mag-section" style={{ fontSize: 18 }}>
            Classements prévus {rangsActuels && <span className="sous-titre">(entre parenthèses : la place actuelle)</span>}
          </h3>
          <div className="grille">
            {(['Est', 'Ouest'] as const).map((c) => (
              <div key={c}>
                <div className="sous-titre">{`Conférence ${c}`}</div>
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
