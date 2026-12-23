import { LIGUE } from '../../moteur/marque';
import { useState } from 'react';
import {
  candidatsVoteCoach,
  jourAllStar,
  absentAllStar,
  jouerAllStar,
  NB_VOTE_COACH,
  villeAllStar,
  titulairesFans,
  voteFans,
  type AllStar,
  type DetailVote,
  type LigneAllStar,
  type MatchExhibition,
} from '../../moteur/allstar';
import { COMMISSAIRE } from '../../moteur/commissaire';
import { formaterDate, nomSaison } from '../../moteur/saison';
import type { Conference } from '../../moteur/types';
import { Carte, NomEquipe, NomJoueur, useJeu } from '../commun';
import { FicheEnBas, SurvolJoueur } from '../ApercuJoueur';
import { annee } from './allstarOutils';

const voix = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2).replace('.', ',')} M` : `${Math.round(n / 1000)} k`);

function Box({ titre, lignes }: { titre: string; lignes: LigneAllStar[] }) {
  return (
    <div className="table-defile">
      <table>
        <thead>
          <tr>
            <th className="gauche">{titre}</th>
            <th>Min</th>
            <th>Pts</th>
            <th>Rbd</th>
            <th>Pd</th>
            <th>3P</th>
          </tr>
        </thead>
        <tbody>
          {[...lignes]
            .sort((a, b) => b.pts - a.pts)
            .map((l) => (
              <tr key={l.id}>
                <td className="gauche">
                  <NomJoueur id={l.id} />
                </td>
                <td>{l.min}</td>
                <td>{l.pts}</td>
                <td>{l.reb}</td>
                <td>{l.ast}</td>
                <td>{l.tpm}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

function Exhibition({ titre, m, ouvertInit = false }: { titre: string; m: MatchExhibition; ouvertInit?: boolean }) {
  const [ouvert, setOuvert] = useState(ouvertInit);
  return (
    <Carte
      titre={titre}
      actions={
        <button className="btn" onClick={() => setOuvert(!ouvert)}>
          {ouvert ? 'Masquer' : 'Feuille de match'}
        </button>
      }
    >
      <div style={{ display: 'flex', gap: 18, alignItems: 'center', fontSize: 22, fontWeight: 800, flexWrap: 'wrap' }}>
        <span style={{ opacity: m.scoreA > m.scoreB ? 1 : 0.6 }}>
          {m.nomA} {m.scoreA}
        </span>
        <span>–</span>
        <span style={{ opacity: m.scoreB > m.scoreA ? 1 : 0.6 }}>
          {m.scoreB} {m.nomB}
        </span>
      </div>
      <p>
        MVP : <NomJoueur id={m.mvp} />
      </p>
      {ouvert && (
        <div className="deux-colonnes">
          <Box titre={m.nomA} lignes={m.boxA} />
          <Box titre={m.nomB} lignes={m.boxB} />
        </div>
      )}
    </Carte>
  );
}

const ord = (n: number) => (n === 1 ? '1er' : `${n}e`);
/** Rangs d'un titulaire dans les trois votes (dans son secteur). */
function RangsVote({ d }: { d?: DetailVote }) {
  if (!d) return null;
  return (
    <span className="sous-titre">
      {' '}
      · fans {ord(d.fans)} · joueurs {ord(d.joueurs)} · médias {ord(d.medias)}
    </span>
  );
}

function Selections({ a }: { a: AllStar }) {
  const { ligue } = useJeu();
  return (
    <div className="deux-colonnes">
      {(['Est', 'Ouest'] as Conference[]).map((c) => {
        const s = a.selections[c];
        const ligneJ = (id: string, titulaire: boolean) => (
          <li key={id}>
            <NomJoueur id={id} />{' '}
            <span className="sous-titre">
              · {ligue.joueurs[id]?.poste} · <NomEquipe id={ligue.joueurs[id]?.equipeId ?? 'FA'} court lien={false} />
            </span>
            {titulaire && s.votesFans.find((v) => v.id === id) && (
              <span className="sous-titre"> · {voix(s.votesFans.find((v) => v.id === id)!.voix)} voix</span>
            )}
            {titulaire && <RangsVote d={s.detailVote?.find((d) => d.id === id)} />}
          </li>
        );
        return (
          <Carte key={c} titre={`All-Stars de l’${c}`}>
            <div className="sous-titre">
              Coach : {s.coach.nom} · <NomEquipe id={s.coach.equipeId} court lien={false} />
            </div>
            <h3>Titulaires (fans 50 %, joueurs 25 %, médias 25 %)</h3>
            <ul className="liste-simple">{s.titulaires.map((id) => ligneJ(id, true))}</ul>
            <h3>Remplaçants (vote des coachs)</h3>
            <ul className="liste-simple">{s.remplacants.map((id) => ligneJ(id, false))}</ul>
            {s.remplacesBlesses.length > 0 && (
              <>
                <h3>Remplaçants des blessés (choix du commissaire)</h3>
                <ul className="liste-simple">{s.remplacesBlesses.map((id) => ligneJ(id, false))}</ul>
              </>
            )}
          </Carte>
        );
      })}
    </div>
  );
}

function Recap() {
  const { ligue } = useJeu();
  const editions = [...(ligue.allStar ?? [])].sort((a, b) => b.saison - a.saison);
  // L'édition de la saison en cours s'affiche ; les précédentes restent rangées, tu les ouvres si tu veux.
  const [saison, setSaison] = useState<number | null>(editions.some((x) => x.saison === ligue.saison) ? ligue.saison : null);
  const a = saison === null ? undefined : editions.find((x) => x.saison === saison);
  const avantAllStar = !ligue.allStar?.some((x) => x.saison === ligue.saison) && ligue.phase === 'saison';
  const mvp = (x: AllStar) => ligue.joueurs[x.match.mvp]?.nom ?? ligue.retraites.find((r) => r.joueurId === x.match.mvp)?.nom;
  const ville = (id?: string) => ligue.equipes.find((e) => e.id === id)?.ville;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte
        titre={a ? `All-Star Weekend ${nomSaison(a.saison)}` : `All-Star Weekend ${nomSaison(ligue.saison)}`}
        actions={
          a &&
          a.saison !== ligue.saison && (
            <button className="btn" onClick={() => setSaison(editions.some((x) => x.saison === ligue.saison) ? ligue.saison : null)}>
              Fermer cette édition
            </button>
          )
        }
      >
        {avantAllStar && !a && (
          <p>
            Prochain All-Star Weekend : <strong>{formaterDate(ligue, jourAllStar(ligue))}</strong> à <strong>{ville(villeAllStar(ligue, ligue.saison))}</strong>{' '}
            (ville choisie par le commissaire {COMMISSAIRE}). Titulaires désignés par les fans (50 %), les joueurs (25 %) et les médias (25 %), remplaçants par
            les coachs ; match des rookies, concours à 3 points, concours de dunk et All-Star Game.
          </p>
        )}
        {a?.hote && (
          <p className="sous-titre">
            À {ville(a.hote)}, chez les {ligue.equipes.find((e) => e.id === a.hote)?.nom}.
          </p>
        )}
        {!a && !avantAllStar && !editions.length && <p className="sous-titre">Pas encore d’All-Star Weekend dans cette partie.</p>}
      </Carte>

      {editions.some((x) => x.saison !== saison) && (
        <Carte titre="Éditions précédentes">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {editions
              .filter((x) => x.saison !== saison)
              .map((x) => (
                <button key={x.saison} className="btn" onClick={() => setSaison(x.saison)} title="Voir les résultats de cette édition">
                  <strong>{nomSaison(x.saison)}</strong>
                  <span className="sous-titre">
                    {' '}
                    · {ville(x.hote) ?? '—'}
                    {mvp(x) ? ` · MVP ${mvp(x)}` : ''}
                  </span>
                </button>
              ))}
          </div>
        </Carte>
      )}

      {avantAllStar && <AvantWeekend />}

      {a && (
        <>
          <Exhibition titre="All-Star Game" m={a.match} />
          <Selections a={a} />
          <div className="deux-colonnes">
            <Carte titre="Concours à 3 points">
              {a.troisPoints.tours.map((t, i) => (
                <div key={i}>
                  <h3>{i === 0 ? '1er tour' : 'Finale'}</h3>
                  <ol className="liste-simple">
                    {t.map((x) => (
                      <li key={x.id}>
                        <NomJoueur id={x.id} /> : <strong>{x.score}</strong> pts {i === 1 && x.id === a.troisPoints.vainqueur && ''}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </Carte>
            <Carte titre="Concours de dunk">
              {a.dunk.tours.map((t, i) => (
                <div key={i}>
                  <h3>{i === 0 ? '1er tour' : 'Finale'}</h3>
                  {t.map((x) => (
                    <div key={x.id} style={{ padding: '4px 0' }}>
                      <NomJoueur id={x.id} /> : <strong>{x.notes.reduce((s, n) => s + n, 0)}</strong> {i === 1 && x.id === a.dunk.vainqueur && ''}
                      <div className="sous-titre">{x.dunks.map((d, k) => `${d} (${x.notes[k]})`).join(' · ')}</div>
                    </div>
                  ))}
                </div>
              ))}
            </Carte>
          </div>
          <Exhibition titre="Match des rookies" m={a.rookies} />
        </>
      )}
    </div>
  );
}

const FIN_WEEKEND = 11;

function Effectif({ titre, ids }: { titre: string; ids: string[] }) {
  const { ligue } = useJeu();
  return (
    <div>
      <h3 style={{ marginBottom: 4 }}>{titre}</h3>
      <ul className="liste-simple">
        {ids.map((id) => (
          <li key={id}>
            <NomJoueur id={id} />{' '}
            <span className="sous-titre">
              · {ligue.joueurs[id]?.poste} · <NomEquipe id={ligue.joueurs[id]?.equipeId ?? 'FA'} court lien={false} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Le week-end vécu épreuve par épreuve : rookies, concours (tour par tour), puis le All-Star Game. */
function Weekend({ a }: { a: AllStar }) {
  const { ligue, actualiser } = useJeu();
  const etape = a.etape ?? 0;
  const ville = ligue.equipes.find((e) => e.id === a.hote)?.ville ?? '';
  const avancer = async (n = etape + 1) => {
    a.etape = n;
    await actualiser();
    window.scrollTo({ top: 0 });
  };
  const bouton = (lib: string) => (
    <button className="btn btn-principal" onClick={() => avancer()}>
      {lib} ▸
    </button>
  );
  const total = (x: { notes: number[] }) => x.notes.reduce((s, n) => s + n, 0);
  const effAS = (c: Conference) =>
    [...a.selections[c].titulaires, ...a.selections[c].remplacants, ...a.selections[c].remplacesBlesses].filter((id) => !absentAllStar(ligue.joueurs[id]));
  const fil = ['Accueil', 'Rookies', 'Rookies', '3 pts', '3 pts', '3 pts', 'Dunk', 'Dunk', 'Dunk', 'All-Star Game', 'All-Star Game'];
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="as-fil">
        {['Accueil', 'Rookies', '3 pts', 'Dunk', 'All-Star Game'].map((x) => (
          <span key={x} className={fil[etape] === x ? 'actif' : fil.indexOf(x) < etape ? 'fait' : ''}>
            {x}
          </span>
        ))}
        <button className="btn-lien" style={{ marginLeft: 'auto' }} onClick={() => avancer(FIN_WEEKEND)} title="Voir tous les résultats d'un coup">
          Tout voir ⏭
        </button>
      </div>
      {etape === 0 && (
        <section className="as-intro">
          <div className="as-etoiles" aria-hidden>
            {Array.from({ length: 14 }, (_, i) => (
              <span key={i} style={{ left: `${(i * 53) % 100}%`, animationDelay: `${(i % 7) * 0.4}s` }}>
                ★
              </span>
            ))}
          </div>
          <div className="as-intro-texte">
            <div className="as-intro-sur">{LIGUE} All-Star Weekend</div>
            <h1>{ville}</h1>
            <div className="as-intro-annee">Février {annee(a.saison)}</div>
            <p>Au programme : le match des rookies, le concours à 3 points, le concours de dunk et le All-Star Game, Est contre Ouest.</p>
            {bouton('Match des rookies')}
          </div>
        </section>
      )}
      {etape === 1 && (
        <Carte titre="Match des rookies : les équipes">
          <div className="deux-colonnes">
            <Effectif titre={a.rookies.nomA} ids={a.rookies.boxA.map((l) => l.id)} />
            <Effectif titre={a.rookies.nomB} ids={a.rookies.boxB.map((l) => l.id)} />
          </div>
          <p className="sous-titre">Les meilleurs rookies contre les meilleurs joueurs de 2e année (ceux déjà All-Stars jouent le vrai match).</p>
          {bouton('Simuler le match')}
        </Carte>
      )}
      {etape === 2 && (
        <>
          <Exhibition titre="Match des rookies" m={a.rookies} ouvertInit />
          <div>{bouton('Concours à 3 points')}</div>
        </>
      )}
      {etape >= 3 && etape <= 5 && (
        <Carte titre="Concours à 3 points">
          {etape === 3 && (
            <>
              <p>Huit tireurs, 27 ballons chacun (racks « money » à 2 points, ballons « Starry » à 3). Les trois meilleurs vont en finale.</p>
              <ul className="liste-simple">
                {a.troisPoints.tours[0].map((x) => (
                  <li key={x.id}>
                    <NomJoueur id={x.id} />{' '}
                    <span className="sous-titre">
                      · <NomEquipe id={ligue.joueurs[x.id]?.equipeId ?? 'FA'} court lien={false} />
                    </span>
                  </li>
                ))}
              </ul>
              {bouton('Lancer le 1er tour')}
            </>
          )}
          {etape >= 4 && (
            <>
              <h3>1er tour</h3>
              <ol className="liste-simple">
                {a.troisPoints.tours[0].map((x, k) => (
                  <li key={x.id} className="apparition" style={{ animationDelay: `${k * 0.15}s` }}>
                    <NomJoueur id={x.id} /> : <strong>{x.score}</strong> pts {k < 3 && <span className="badge">finale</span>}
                  </li>
                ))}
              </ol>
            </>
          )}
          {etape === 4 && bouton('Lancer la finale')}
          {etape === 5 && (
            <>
              <h3>Finale</h3>
              <ol className="liste-simple">
                {a.troisPoints.tours[1].map((x, k) => (
                  <li key={x.id} className="apparition" style={{ animationDelay: `${k * 0.3}s` }}>
                    <NomJoueur id={x.id} /> : <strong>{x.score}</strong> pts {x.id === a.troisPoints.vainqueur && ''}
                  </li>
                ))}
              </ol>
              <p>
                <NomJoueur id={a.troisPoints.vainqueur} /> remporte le concours à 3 points !
              </p>
              {bouton('Concours de dunk')}
            </>
          )}
        </Carte>
      )}
      {etape >= 6 && etape <= 8 && (
        <Carte titre="Concours de dunk">
          {etape === 6 && (
            <>
              <p>Quatre athlètes, deux dunks chacun au 1er tour, notés par 5 juges (de 30 à 50). Les deux meilleurs vont en finale.</p>
              <ul className="liste-simple">
                {a.dunk.tours[0].map((x) => (
                  <li key={x.id}>
                    <NomJoueur id={x.id} />{' '}
                    <span className="sous-titre">
                      · <NomEquipe id={ligue.joueurs[x.id]?.equipeId ?? 'FA'} court lien={false} />
                    </span>
                  </li>
                ))}
              </ul>
              {bouton('Lancer le 1er tour')}
            </>
          )}
          {etape >= 7 &&
            a.dunk.tours.slice(0, etape === 7 ? 1 : 2).map((t, i) => (
              <div key={i}>
                <h3>{i === 0 ? '1er tour' : 'Finale'}</h3>
                {t.map((x, k) => (
                  <div key={x.id} className="apparition" style={{ padding: '4px 0', animationDelay: `${k * 0.25}s` }}>
                    <NomJoueur id={x.id} /> : <strong>{total(x)}</strong> {i === 1 && x.id === a.dunk.vainqueur && ''}
                    <div className="sous-titre">{x.dunks.map((d, n) => `${d} (${x.notes[n]})`).join(' · ')}</div>
                  </div>
                ))}
              </div>
            ))}
          {etape === 7 && bouton('Lancer la finale')}
          {etape === 8 && (
            <>
              <p>
                <NomJoueur id={a.dunk.vainqueur} /> remporte le concours de dunk !
              </p>
              {bouton('All-Star Game')}
            </>
          )}
        </Carte>
      )}
      {etape === 9 && (
        <Carte titre="All-Star Game : Est contre Ouest">
          <div className="deux-colonnes">
            {(['Est', 'Ouest'] as Conference[]).map((c) => (
              <div key={c}>
                <div className="sous-titre">
                  Coach : {a.selections[c].coach.nom} · <NomEquipe id={a.selections[c].coach.equipeId} court lien={false} />
                </div>
                <Effectif titre={`${c} · titulaires`} ids={a.selections[c].titulaires.filter((id) => effAS(c).includes(id))} />
                <Effectif titre="Remplaçants" ids={effAS(c).filter((id) => !a.selections[c].titulaires.includes(id))} />
              </div>
            ))}
          </div>
          {bouton('Simuler le match')}
        </Carte>
      )}
      {etape === 10 && (
        <>
          <Exhibition titre="All-Star Game" m={a.match} ouvertInit />
          <div>
            <button className="btn btn-principal" onClick={() => avancer(FIN_WEEKEND)}>
              Terminer le week-end ▸
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/** Avant le week-end : annonces (titulaires, remplaçants), ton vote de coach, ou le vote des fans provisoire. */
function AvantWeekend() {
  const { ligue, actualiser } = useJeu();
  const [fiche, setFiche] = useState<string | null>(null);
  const prep = ligue.allStarPrep?.saison === ligue.saison ? ligue.allStarPrep : undefined;
  const jourJ = jourAllStar(ligue);
  const ville = ligue.equipes.find((e) => e.id === villeAllStar(ligue, ligue.saison))?.ville;
  if (ligue.jour === jourJ)
    return (
      <section className="as-intro">
        <div className="as-intro-texte">
          <div className="as-intro-sur">C’est le jour J</div>
          <h1>{ville}</h1>
          <div className="as-intro-annee">All-Star Weekend {annee(ligue.saison)}</div>
          <button
            className="btn btn-principal"
            onClick={async () => {
              const a = jouerAllStar(ligue);
              a.etape = 0;
              await actualiser();
            }}
          >
            Entrer dans la salle ▸
          </button>
        </div>
      </section>
    );
  const voter = async (c: Conference, id: string) => {
    const p = (ligue.allStarPrep = prep ?? { saison: ligue.saison });
    const v = (p.voteMoi ??= { Est: [], Ouest: [] });
    v[c] = v[c].includes(id) ? v[c].filter((x) => x !== id) : v[c].length < NB_VOTE_COACH ? [...v[c], id] : v[c];
    await actualiser();
  };
  // « Y aller » mène au premier bulletin de vote pas encore rempli.
  const aRemplir = (['Est', 'Ouest'] as Conference[]).find((c) => (prep?.voteMoi?.[c]?.length ?? 0) < NB_VOTE_COACH) ?? 'Est';
  const ancreVote = (c: Conference) => (c === aRemplir ? 'vote-allstar' : undefined);
  return (
    <div className="deux-colonnes">
      {(['Est', 'Ouest'] as Conference[]).map((c) => {
        const tit = prep?.titulaires?.[c];
        const remp = prep?.remplacants?.[c];
        const mesVotes = prep?.voteMoi?.[c] ?? [];
        return (
          <Carte key={c} titre={tit ? `All-Stars de l’${c}` : `Vote All-Star : ${c} (provisoire)`}>
            {tit ? (
              <>
                <h3>Titulaires (fans 50 %, joueurs 25 %, médias 25 %)</h3>
                <ul className="liste-simple">
                  {tit.ids.map((id) => (
                    <li key={id}>
                      <NomJoueur id={id} /> <span className="sous-titre">· {voix(tit.votesFans.find((v) => v.id === id)?.voix ?? 0)} voix</span>
                      <RangsVote d={tit.detailVote?.find((d) => d.id === id)} />
                    </li>
                  ))}
                </ul>
                {remp ? (
                  <>
                    <h3>Remplaçants (vote des coachs)</h3>
                    <ul className="liste-simple">
                      {remp.map((id) => (
                        <li key={id}>
                          <NomJoueur id={id} /> {mesVotes.includes(id) && <span className="sous-titre">· ton vote ✔</span>}
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    <h3 id={ancreVote(c)}>
                      Ton vote de coach ({mesVotes.length}/{NB_VOTE_COACH})
                    </h3>
                    <p className="sous-titre">
                      Choisis {NB_VOTE_COACH} remplaçants. Annonce le {formaterDate(ligue, jourJ - 10)}.
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {candidatsVoteCoach(ligue, c).map((id) => (
                        <span key={id} className="vote-candidat">
                          <SurvolJoueur id={id}>
                            <button
                              className={`btn ${mesVotes.includes(id) ? 'btn-principal' : ''} ${ligue.joueurs[id].equipeId === ligue.equipeJoueur ? 'btn-mien' : ''}`}
                              onClick={() => voter(c, id)}
                            >
                              {ligue.joueurs[id].nom} <span className="sous-titre">{ligue.joueurs[id].poste}</span>
                            </button>
                          </SurvolJoueur>
                          <button className="btn btn-info" title="Voir ses stats" aria-label="Voir ses stats" onClick={() => setFiche(id)}>
                            Stats
                          </button>
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : (
              <>
                <p className="sous-titre">
                  Annonce des titulaires le {formaterDate(ligue, jourJ - 17)}. Le vote des fans compte pour moitié ; les joueurs et les médias (25 % chacun)
                  votent au mérite : stats de la saison et bilan de l’équipe.
                </p>
                <h3>Titulaires si le vote s’arrêtait aujourd’hui</h3>
                <ul className="liste-simple">
                  {(() => {
                    const p = titulairesFans(ligue, c);
                    return p.ids.map((id) => (
                      <li key={id}>
                        <NomJoueur id={id} /> <span className="sous-titre">· {ligue.joueurs[id]?.poste}</span>
                        <RangsVote d={p.detailVote.find((d) => d.id === id)} />
                      </li>
                    ));
                  })()}
                </ul>
                <h3>Vote des fans (50 %)</h3>
                <ol className="liste-simple">
                  {voteFans(ligue, c)
                    .slice(0, 10)
                    .map((v) => (
                      <li key={v.id}>
                        <NomJoueur id={v.id} /> <span className="sous-titre">· {voix(v.voix)} voix</span>
                      </li>
                    ))}
                </ol>
              </>
            )}
          </Carte>
        );
      })}
      <FicheEnBas id={fiche} onFermer={() => setFiche(null)} />
    </div>
  );
}

export function AllStarVue() {
  const { ligue } = useJeu();
  const courant = ligue.allStar?.find((x) => x.saison === ligue.saison);
  if (courant && (courant.etape ?? FIN_WEEKEND) < FIN_WEEKEND) return <Weekend a={courant} />;
  return <Recap />;
}
