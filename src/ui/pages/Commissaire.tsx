import { useState } from 'react';
import {
  COMMISSAIRE,
  MAJORITE,
  REGLES,
  proposer,
  reunionAnnuelle,
  tenirReunionAnnuelle,
  valeurActuelle,
  voter,
  type CleRegle,
  type ReunionAnnuelle,
} from '../../moteur/commissaire';
import { LIBELLE_FORMAT_PLAYOFFS, nomSaison, type FormatPlayoffs } from '../../moteur/saison';
import { LIBELLE_DIFFICULTE, type Difficulte } from '../../moteur/trades';
import { Carte, NomEquipe, useJeu } from '../commun';
import { ReunionCommissaire } from './Siege';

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
  const { ligue } = useJeu();
  return ligue.mode === 'commissaire' ? <ReunionCommissaire /> : <ReunionGM />;
}

function ReunionGM() {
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
          Chaque été, le commissaire {COMMISSAIRE} réunit les propriétaires. Il met parfois un changement au vote (rarement deux, certaines années aucun), et tu
          peux en proposer un. Tu y représentes ton propriétaire : c’est toi qui votes pour le club. Il faut les trois quarts des voix et les propriétaires
          tiennent au statu quo : la plupart des propositions sont rejetées. Ta réputation et ta popularité convainquent les indécis.
        </p>
      </Carte>

      {r && !r.tenue && (
        <Carte titre={`🏛️ Réunion annuelle ${nomSaison(r.saison)}`}>
          <p className="sous-titre" style={{ marginTop: 0 }}>
            Tu sièges à la place de ton propriétaire : ton vote est celui de ton club.
          </p>
          {r.propositions.length === 0 && <p>Le commissaire ne met aucun changement au vote cette année.</p>}
          <div style={{ display: 'grid', gap: 12 }}>
            {r.propositions.map((p) => (
              <div key={p.id} className="question-presse">
                <div>
                  <strong>{REGLES[p.cle].nom}</strong> : passer de <em>{REGLES[p.cle].options[valeurActuelle(ligue, p.cle)]}</em> à{' '}
                  <em>{REGLES[p.cle].options[p.valeur]}</em>{' '}
                  <span className="sous-titre">({p.auteur === 'toi' ? 'ta proposition' : 'proposition du commissaire'})</span>
                </div>
                {p.motif && <div className="sous-titre">{p.motif}</div>}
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
                  {p.monVote === undefined && <span className="sous-titre">Ton vote est attendu avant de lancer la saison.</span>}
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
            {r.propositions.length ? 'Passer au vote' : 'Clore la réunion'}
          </button>
          <p className="sous-titre">Si tu lances la saison sans cliquer sur « Passer au vote », la réunion se tient au lancement avec tes votes.</p>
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
      <Carte titre="⚙️ Options de la partie">
        <p className="sous-titre">Réglages de jeu, à changer quand tu veux (ils ne passent pas par le vote des propriétaires).</p>
        <div className="grille-tactique">
          <label className="champ-tactique">
            <span>Blessures</span>
            <select
              className="btn"
              value={ligue.reglages?.blessures === false ? 'non' : 'oui'}
              onChange={async (e) => {
                ligue.reglages = { ...(ligue.reglages ?? {}), blessures: e.target.value === 'oui' };
                await actualiser();
              }}
            >
              <option value="oui">Oui</option>
              <option value="non">Non</option>
            </select>
          </label>
          <label className="champ-tactique">
            <span>Difficulté des échanges</span>
            <select
              className="btn"
              value={ligue.reglages?.difficulte ?? 'normal'}
              onChange={async (e) => {
                ligue.reglages = { ...(ligue.reglages ?? {}), difficulte: e.target.value as Difficulte };
                await actualiser();
              }}
            >
              {(Object.keys(LIBELLE_DIFFICULTE) as Difficulte[]).map((d) => (
                <option key={d} value={d}>
                  {LIBELLE_DIFFICULTE[d]}
                </option>
              ))}
            </select>
          </label>
          <label className="champ-tactique">
            <span>Format des playoffs (à partir des prochains playoffs)</span>
            <select
              className="btn"
              disabled={ligue.phase === 'playoffs'}
              value={ligue.reglages?.formatPlayoffs ?? '5577'}
              onChange={async (e) => {
                ligue.reglages = { ...(ligue.reglages ?? {}), formatPlayoffs: e.target.value as FormatPlayoffs };
                await actualiser();
              }}
            >
              {(Object.keys(LIBELLE_FORMAT_PLAYOFFS) as FormatPlayoffs[]).map((f) => (
                <option key={f} value={f}>
                  {LIBELLE_FORMAT_PLAYOFFS[f]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Carte>
    </div>
  );
}
