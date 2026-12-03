import { useState } from 'react';
import { COMMISSAIRE, MAJORITE, REGLES, proposer, reunionAnnuelle, tenirReunionAnnuelle, valeurActuelle, voter, type CleRegle, type ReunionAnnuelle } from '../../moteur/commissaire';
import { nomSaison } from '../../moteur/saison';
import { Carte, NomEquipe, useJeu } from '../commun';

function Resultats({ r }: { r: ReunionAnnuelle }) {
  const { ligue } = useJeu();
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {r.propositions.map((p) => (
        <div key={p.id} className="question-presse">
          <div>
            {p.adoptee ? '✅' : '❌'} <strong>{REGLES[p.cle].nom}</strong> : {REGLES[p.cle].options[p.valeur]}{' '}
            <span className="sous-titre">({p.auteur === 'toi' ? 'ta proposition' : 'proposition du commissaire'})</span>
          </div>
          <div className="sous-titre">
            {p.pour!.length} pour, {p.contre!.length} contre · il fallait {Math.ceil(ligue.equipes.length * MAJORITE)} voix · ton vote :{' '}
            {p.pour!.includes(ligue.equipeJoueur) ? 'pour' : 'contre'}
          </div>
          <details>
            <summary className="sous-titre">Détail des votes</summary>
            <div className="sous-titre" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
              Pour :{' '}
              {p.pour!.map((id) => (
                <NomEquipe key={id} id={id} court lien={false} />
              ))}
            </div>
            <div className="sous-titre" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
              Contre :{' '}
              {p.contre!.map((id) => (
                <NomEquipe key={id} id={id} court lien={false} />
              ))}
            </div>
          </details>
        </div>
      ))}
    </div>
  );
}

export function Commissaire() {
  const { ligue, actualiser } = useJeu();
  const r = reunionAnnuelle(ligue);
  const [cle, setCle] = useState<CleRegle>(() => (Object.keys(REGLES) as CleRegle[]).find((c) => !r?.propositions.some((p) => p.cle === c)) ?? 'deadline');
  const options = Object.keys(REGLES[cle].options).filter((v) => v !== valeurActuelle(ligue, cle));
  const [valeur, setValeur] = useState(options[0]);
  const [erreur, setErreur] = useState<string | null>(null);
  const passees = (ligue.reunionsAnnuelles ?? []).filter((x) => x.tenue && x !== r).reverse();
  const dejaPropose = r?.propositions.some((p) => p.auteur === 'toi');

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre="⚖️ Règles de la ligue">
        <ul className="liste-simple">
          {(Object.keys(REGLES) as CleRegle[]).map((c) => (
            <li key={c}>
              <strong>{REGLES[c].nom}</strong> : {REGLES[c].options[valeurActuelle(ligue, c)]}
            </li>
          ))}
        </ul>
        <p className="sous-titre">
          Chaque été, le commissaire {COMMISSAIRE} réunit les propriétaires : il met deux changements au vote, et tu peux en proposer un. Il faut les trois quarts
          des voix. Chaque propriétaire vote selon l’intérêt de son club ; ta réputation et ta popularité convainquent les indécis.
        </p>
      </Carte>

      {r && !r.tenue && (
        <Carte titre={`🏛️ Réunion annuelle ${nomSaison(r.saison)}`}>
          <div style={{ display: 'grid', gap: 12 }}>
            {r.propositions.map((p) => (
              <div key={p.id} className="question-presse">
                <div>
                  <strong>{REGLES[p.cle].nom}</strong> : passer de <em>{REGLES[p.cle].options[valeurActuelle(ligue, p.cle)]}</em> à{' '}
                  <em>{REGLES[p.cle].options[p.valeur]}</em> <span className="sous-titre">({p.auteur === 'toi' ? 'ta proposition' : 'proposition du commissaire'})</span>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                  {[true, false].map((v) => (
                    <button
                      key={String(v)}
                      className={`btn ${p.monVote === v ? 'btn-principal' : ''}`}
                      onClick={async () => {
                        voter(ligue, p.id, v);
                        await actualiser();
                      }}
                    >
                      {v ? 'Voter pour' : 'Voter contre'}
                    </button>
                  ))}
                  {p.monVote === undefined && <span className="sous-titre">Sans consigne, ton assistant votera selon l’intérêt du club.</span>}
                </div>
              </div>
            ))}
          </div>
          {!dejaPropose && (
            <div className="question-presse" style={{ marginTop: 12 }}>
              <strong>Ta proposition</strong>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                <select
                  className="btn"
                  value={cle}
                  onChange={(e) => {
                    const c = e.target.value as CleRegle;
                    setCle(c);
                    setValeur(Object.keys(REGLES[c].options).filter((v) => v !== valeurActuelle(ligue, c))[0]);
                  }}
                >
                  {(Object.keys(REGLES) as CleRegle[])
                    .filter((c) => !r.propositions.some((p) => p.cle === c))
                    .map((c) => (
                      <option key={c} value={c}>
                        {REGLES[c].nom}
                      </option>
                    ))}
                </select>
                <select className="btn" value={valeur} onChange={(e) => setValeur(e.target.value)}>
                  {options.map((v) => (
                    <option key={v} value={v}>
                      {REGLES[cle].options[v]}
                    </option>
                  ))}
                </select>
                <button
                  className="btn"
                  onClick={async () => {
                    setErreur(proposer(ligue, cle, valeur));
                    await actualiser();
                  }}
                >
                  Mettre au vote
                </button>
              </div>
              {erreur && <div className="erreur">{erreur}</div>}
            </div>
          )}
          <button
            className="btn btn-principal"
            style={{ marginTop: 12 }}
            onClick={async () => {
              tenirReunionAnnuelle(ligue);
              await actualiser();
            }}
          >
            Passer au vote
          </button>
          <p className="sous-titre">Si tu lances la saison sans passer au vote, la réunion se tient sans toi.</p>
        </Carte>
      )}

      {r?.tenue && (
        <Carte titre={`🏛️ Résultats de la réunion ${nomSaison(r.saison)}`}>
          <Resultats r={r} />
        </Carte>
      )}
      {passees.slice(0, 4).map((x) => (
        <Carte key={x.saison} titre={`Réunion ${nomSaison(x.saison)}`}>
          <Resultats r={x} />
        </Carte>
      ))}
    </div>
  );
}
