// Mode Commissaire : le calendrier de la saison (proposé par le directeur, modifié et validé par toi)
// et les matchs à l'étranger (nombre de matchs, villes candidates, affiches).
import { useState } from 'react';
import {
  LIBELLE_ETALEMENT,
  LIBELLE_PRIORITE,
  calendrierSiege,
  deplacerMatch,
  joursPossibles,
  nouvelleVersionCalendrier,
  statsCalendrier,
  validerCalendrier,
  type EtalementCalendrier,
  type PrioriteCalendrier,
} from '../../moteur/calendrierSiege';
import {
  NOMBRE_MAX_ETRANGER,
  affichesDemandees,
  annulerEtranger,
  avisNBPA,
  choisirNombreEtranger,
  etrangerDe,
  programmerEtranger,
  villeEtranger,
} from '../../moteur/etranger';
import { formaterDate } from '../../moteur/saison';
import { directeurDe, siegeDe } from '../../moteur/siege';
import { Carte, NomEquipe, useJeu } from '../commun';

const f1 = (x: number) => x.toFixed(1).replace('.', ',');

/** Le calendrier de la saison. */
export function CalendrierSiege() {
  const { ligue, actualiser } = useJeu();
  const c = calendrierSiege(ligue);
  const dir = directeurDe(siegeDe(ligue), 'evenements');
  const [priorite, setPriorite] = useState<PrioriteCalendrier>(c.priorite);
  const [etalement, setEtalement] = useState<EtalementCalendrier>(c.etalement);
  const [equipe, setEquipe] = useState(ligue.equipes[0]?.id ?? '');
  const [aDeplacer, setADeplacer] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const s = statsCalendrier(ligue);
  const commence = Object.values(ligue.resultats).some((r) => r.phase === 'saison');
  const moy = (k: 'b2b' | 'quatreEnCinq' | 'deplacement') => s.equipes.reduce((t, e) => t + e[k], 0) / Math.max(1, s.equipes.length);
  const pire = [...s.equipes].sort((a, b) => b.b2b - a.b2b)[0];
  const agir = async (f: () => string | null, ok?: string) => {
    setMsg(f() ?? ok ?? null);
    await actualiser();
  };
  const matchs = ligue.calendrier.filter((m) => m.phase === 'saison' && (m.domicile === equipe || m.exterieur === equipe)).sort((a, b) => a.jour - b.jour);
  const joursEquipe = new Set(matchs.map((m) => m.jour));
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Carte
        titre={`🗓️ Calendrier ${ligue.saison - 1}-${String(ligue.saison).slice(2)}`}
        actions={
          !c.valide && (
            <button className="btn btn-principal" onClick={() => agir(() => validerCalendrier(ligue))}>
              ✅ Valider le calendrier
            </button>
          )
        }
      >
        <p>
          {c.valide ? (
            <strong style={{ color: 'var(--vert)' }}>✅ Calendrier validé.</strong>
          ) : (
            <>
              <strong>Proposition n°{c.version}</strong> de {dir.nom}, {dir.interim ? 'par intérim' : 'ton directeur du calendrier et des événements'}.
            </>
          )}{' '}
          Priorité : {LIBELLE_PRIORITE[c.priorite].toLowerCase()} · {LIBELLE_ETALEMENT[c.etalement].toLowerCase()}
          {c.deplaces ? ` · ${c.deplaces} match(s) déplacé(s) à la main` : ''}.
        </p>
        {!c.valide && (
          <p className="sous-titre">
            Regarde-le, demande une autre version ou déplace des matchs, puis valide. Sans validation, sa version s’appliquera au premier match de la saison.
            Même validé, tu pourras encore déplacer des matchs à venir.
          </p>
        )}
        {msg && <p className="siege-bilan">{msg}</p>}
        <div className="siege-indicateurs">
          <div className="siege-indicateur">
            <div className="sous-titre">🏀 Saison régulière</div>
            <div className="siege-valeur" style={{ fontSize: 18 }}>
              {formaterDate(ligue, s.premier, true)} → {formaterDate(ligue, s.dernier, true, true)}
            </div>
            <div className="sous-titre">{s.joursDeMatch} jours de match</div>
          </div>
          <div className="siege-indicateur">
            <div className="sous-titre">😮‍💨 Back-to-backs par équipe</div>
            <div className="siege-valeur">{f1(moy('b2b'))}</div>
            <div className="sous-titre">
              le plus chargé : <NomEquipe id={pire.id} court lien={false} /> ({pire.b2b})
            </div>
          </div>
          <div className="siege-indicateur">
            <div className="sous-titre">🧳 4 matchs en 5 soirs</div>
            <div className="siege-valeur">{f1(moy('quatreEnCinq'))}</div>
            <div className="sous-titre">par équipe en moyenne</div>
          </div>
          <div className="siege-indicateur">
            <div className="sous-titre">✈️ Plus long déplacement</div>
            <div className="siege-valeur">{f1(moy('deplacement'))}</div>
            <div className="sous-titre">matchs d’affilée à l’extérieur (moyenne)</div>
          </div>
        </div>
        <p className="sous-titre">
          Opening Night ({formaterDate(ligue, s.premier, false, true)}) :{' '}
          {s.ouverture.map((m, i) => (
            <span key={m.id}>
              {i ? ', ' : ''}
              <NomEquipe id={m.exterieur} court lien={false} /> @ <NomEquipe id={m.domicile} court lien={false} />
            </span>
          ))}
          .
        </p>
      </Carte>

      {!c.valide && !commence && (
        <Carte titre="🔁 Demander une autre version">
          <div className="grille-tactique">
            <label className="champ-tactique">
              <span>Priorité</span>
              <select className="btn" value={priorite} onChange={(e) => setPriorite(e.target.value as PrioriteCalendrier)}>
                {(Object.keys(LIBELLE_PRIORITE) as PrioriteCalendrier[]).map((k) => (
                  <option key={k} value={k}>
                    {LIBELLE_PRIORITE[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className="champ-tactique">
              <span>Durée</span>
              <select className="btn" value={etalement} onChange={(e) => setEtalement(e.target.value as EtalementCalendrier)}>
                {(Object.keys(LIBELLE_ETALEMENT) as EtalementCalendrier[]).map((k) => (
                  <option key={k} value={k}>
                    {LIBELLE_ETALEMENT[k]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="sous-titre">
            Moins de back-to-backs : des joueurs plus frais (moins de blessures), la NBPA contente. Un calendrier compact donne plus de grosses soirées mais use
            les organismes. Tes priorités resteront la consigne pour les saisons suivantes.
          </p>
          <button
            className="btn btn-principal"
            onClick={() => agir(() => nouvelleVersionCalendrier(ligue, priorite, etalement), 'Nouvelle version prête : regarde les chiffres ci-dessus.')}
          >
            Demander une nouvelle version
          </button>
        </Carte>
      )}

      <Carte
        titre="📋 Le calendrier équipe par équipe"
        actions={
          <select className="btn" value={equipe} onChange={(e) => setEquipe(e.target.value)}>
            {[...ligue.equipes]
              .sort((a, b) => a.ville.localeCompare(b.ville))
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.ville} {e.nom}
                </option>
              ))}
          </select>
        }
      >
        {(() => {
          const st = s.equipes.find((x) => x.id === equipe);
          return (
            st && (
              <p className="sous-titre" style={{ marginTop: 0 }}>
                {st.matchs} matchs · {st.b2b} back-to-backs · {st.quatreEnCinq} fois 4 matchs en 5 soirs · plus long déplacement : {st.deplacement} matchs ·
                plus longue série à domicile : {st.domicile} matchs
              </p>
            )
          );
        })()}
        <div className="table-defile" style={{ maxHeight: 480 }}>
          <table>
            <thead>
              <tr>
                <th className="gauche">Date</th>
                <th className="gauche">Match</th>
                <th></th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {matchs.map((m) => {
                const r = ligue.resultats[m.id];
                const b2b = joursEquipe.has(m.jour - 1);
                const domicile = m.domicile === equipe;
                return (
                  <tr key={m.id}>
                    <td className="gauche">{formaterDate(ligue, m.jour, true)}</td>
                    <td className="gauche">
                      {domicile ? 'vs' : '@'} <NomEquipe id={domicile ? m.exterieur : m.domicile} court />
                      {m.lieu && <span className="badge"> 🌍 {m.lieu}</span>}
                    </td>
                    <td>{b2b && <span className="badge gris">back-to-back</span>}</td>
                    <td>
                      {r ? (
                        <span className="sous-titre">
                          {r.scoreDom}-{r.scoreExt}
                        </span>
                      ) : !m.lieu && m.jour > ligue.jour ? (
                        aDeplacer === m.id ? (
                          <select
                            className="btn"
                            defaultValue=""
                            onChange={(e) => {
                              const j = Number(e.target.value);
                              setADeplacer(null);
                              void agir(() => deplacerMatch(ligue, m.id, j), `Match déplacé au ${formaterDate(ligue, j)}.`);
                            }}
                          >
                            <option value="" disabled>
                              Nouvelle date…
                            </option>
                            {joursPossibles(ligue, m.id).map((x) => (
                              <option key={x.jour} value={x.jour}>
                                {formaterDate(ligue, x.jour, true)}
                                {x.b2b ? ' (back-to-back)' : ''}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <button className="btn" onClick={() => setADeplacer(m.id)}>
                            Déplacer
                          </button>
                        )
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Carte>
    </div>
  );
}

/** Les matchs à l'étranger de la saison. */
export function MatchsEtranger() {
  const { ligue, actualiser } = useJeu();
  const e = etrangerDe(ligue);
  const [ville, setVille] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const dir = directeurDe(siegeDe(ligue), 'international');
  const agir = async (f: () => string | null, ok?: string) => {
    setMsg(f() ?? ok ?? null);
    await actualiser();
  };
  const prises = new Set(e.matchs.map((m) => m.ville));
  const complet = e.matchs.length >= e.nombre;
  const v = ville ? villeEtranger(ville) : undefined;
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Carte titre={`✈️ Matchs à l’étranger ${ligue.saison - 1}-${String(ligue.saison).slice(2)}`}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>Nombre de matchs cette saison :</span>
          {Array.from({ length: NOMBRE_MAX_ETRANGER }, (_, i) => i + 1).map((n) => (
            <button key={n} className={`btn ${e.nombre === n ? 'btn-principal' : ''}`} onClick={() => agir(() => choisirNombreEtranger(ligue, n))}>
              {n}
            </button>
          ))}
        </div>
        <p className="sous-titre">
          {avisNBPA(e.nombre)} Programmés : {e.matchs.length}/{e.nombre}. Chaque match est pris dans le calendrier (le match prévu entre les deux équipes) et
          joué sur terrain neutre.
        </p>
        {msg && <p className="siege-bilan">{msg}</p>}
        {e.matchs.length > 0 && (
          <ul className="liste-simple">
            {e.matchs.map((m) => {
              const r = ligue.resultats[m.matchId];
              return (
                <li key={m.matchId}>
                  🌍 <strong>{m.ville}</strong>, {formaterDate(ligue, m.jour, false, true)} : <NomEquipe id={m.ext} court /> @ <NomEquipe id={m.dom} court />
                  {r ? (
                    <strong>
                      {' '}
                      · {r.scoreExt}-{r.scoreDom}
                    </strong>
                  ) : (
                    <>
                      {' '}
                      · recette {m.revenus} M$ ·{' '}
                      <button className="btn-lien" onClick={() => agir(() => annulerEtranger(ligue, m.matchId), 'Match annulé : il revient dans sa salle.')}>
                        annuler
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Carte>

      <Carte titre={`🏙️ Les villes candidates (${e.candidates.length})`}>
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Choisis une ville, puis l’affiche parmi celles qu’elle réclame. {dir.nom} te conseille.
        </p>
        <div className="ligues-clubs">
          {e.candidates.map((cand) => {
            const x = villeEtranger(cand.ville)!;
            const prise = prises.has(x.ville);
            return (
              <div key={x.id} className={`carte ligues-club ${prise ? 'membre' : ''} ${ville === x.id ? 'choisi' : ''}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>
                    {x.drapeau} {x.ville}
                  </strong>
                  {prise ? <span className="badge vert">Programmée</span> : <span className="badge">Demande {cand.demande}</span>}
                </div>
                <div className="sous-titre">
                  {x.pays} · {x.salle} ({x.places.toLocaleString('fr-FR')} places)
                </div>
                <div className="stats-ligne">
                  <span>💵 ~{Math.round(x.revenus * (0.7 + cand.demande / 200))} M$</span>
                  <span>🌍 +{f1(x.mondial * (0.6 + cand.demande / 150))}</span>
                  <span>✊ voyage {x.fatigue >= 1.5 ? 'très long' : x.fatigue >= 1 ? 'long' : 'court'}</span>
                  {x.image && <span>✨ image {f1(x.image)}</span>}
                  <span>📅 {formaterDate(ligue, x.fenetre[0], true)}</span>
                </div>
                {!prise && !complet && (
                  <button className="btn" onClick={() => setVille(ville === x.id ? null : x.id)}>
                    {ville === x.id ? 'Fermer' : 'Voir les affiches demandées'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {complet && <p className="sous-titre">Tous tes matchs sont programmés. Augmente le nombre pour en ajouter.</p>}
      </Carte>

      {v && !complet && (
        <Carte titre={`${v.drapeau} Les affiches que ${v.ville} réclame`}>
          <ul className="liste-simple">
            {affichesDemandees(ligue, v.id).map((a) => (
              <li key={`${a.a}-${a.b}`} style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <span>
                  <NomEquipe id={a.a} court /> – <NomEquipe id={a.b} court />
                  {a.conseillee && <span className="badge vert"> Conseillé par {dir.nom}</span>}
                  <br />
                  <span className="sous-titre">{a.raisons.join(' · ') || 'Affiche populaire'}</span>
                </span>
                <button
                  className="btn btn-principal"
                  onClick={() =>
                    agir(() => {
                      const r = programmerEtranger(ligue, v.id, a.a, a.b);
                      if (!r) setVille(null);
                      return r;
                    }, `Match programmé à ${v.ville}.`)
                  }
                >
                  Programmer
                </button>
              </li>
            ))}
          </ul>
        </Carte>
      )}
    </div>
  );
}
