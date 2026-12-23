import { useState } from 'react';
import { actuALaUne, filActualites, saisonCalendrier, type Actu } from '../../moteur/actualites';
import { mediaParId } from '../../moteur/recompenses';
import { formaterDate } from '../../moteur/saison';
import { salleDe } from '../../moteur/salles';
import { Logo, NomEquipe, NomJoueur, useJeu } from '../commun';
import { COULEUR_MEDIA } from './Recompenses';
import { PrevisionsVue } from './PrevisionsVue';
import { Lecteur } from '../Lecteur';

const RUBRIQUE: Record<string, string> = {
  match: 'Match',
  performance: 'Performance',
  blessure: 'Infirmerie',
  transaction: 'Transactions',
  rumeur: 'Rumeurs',
  article: 'Grand format',
  evenement: 'Événement',
  record: 'Record',
};

function Article({ a, grand = false, lire }: { a: Actu; grand?: boolean; lire: (a: Actu) => void }) {
  const { ligue } = useJeu();
  const eq = a.equipes[0] ? ligue.equipes.find((e) => e.id === a.equipes[0]) : undefined;
  return (
    <article
      className={`mag-article ${grand ? 'grand' : ''} ${a.corps ? 'cliquable' : ''}`}
      onClick={() => a.corps && lire(a)}
      style={{ borderTopColor: eq?.couleurs[0] ?? 'var(--accent)' }}
    >
      <div className="mag-rubrique">
        {eq && <Logo equipe={eq} taille={18} />} {RUBRIQUE[a.type] ?? 'Actu'} · {formaterDate(ligue, a.jour, true)}
      </div>
      <h3>{a.titre}</h3>
      <p>{a.texte}</p>
      {a.media && <div className="mag-signature">{a.media}</div>}
      {a.corps && <span className="lire-plus">Lire →</span>}
    </article>
  );
}

/** Le magazine : la une, les grands formats, les prévisions et le classement MVP mis en page. */
export function Magazine() {
  const { ligue } = useJeu();
  const [prevIdx, setPrevIdx] = useState(0);
  const [lu, setLu] = useState<Actu | null>(null);
  const [prevComplete, setPrevComplete] = useState(false);
  const toutes = filActualites(ligue).filter((a) => a.saison === ligue.saison || a.saison === ligue.saison - 1);
  const moi = ligue.equipeJoueur;
  // La une : un gros titre récent (ton équipe d'abord), jamais une vieille actu qui traîne.
  const saison = saisonCalendrier(ligue);
  const une =
    toutes.find((a) => a.importance >= 3 && a.equipes.includes(moi) && a.saison === saison && ligue.jour - a.jour <= 5) ?? actuALaUne(ligue) ?? toutes[0];
  const autres = toutes.filter((a) => a !== une);
  const grands = autres.filter((a) => a.importance >= 2 && a.type !== 'match').slice(0, 4);
  const breves = autres.filter((a) => !grands.includes(a)).slice(0, 12);
  const previsions = ligue.previsions.filter((p) => p.saison === ligue.saison);
  const ladder = [...ligue.ladders].reverse().find((l) => l.saison === ligue.saison);
  const p = previsions[prevIdx % Math.max(1, previsions.length)];

  const numero = Math.max(1, Math.floor(ligue.jour / 2) + (ligue.saison - 2027) * 120);
  const autresUne = grands.slice(0, 3);
  const enBref = autres.filter((a) => !autresUne.includes(a)).slice(0, 5);
  const resultatUne =
    une?.type === 'match'
      ? Object.values(ligue.resultats).find((r) => r.jour === une.jour && une.equipes.some((e) => e === r.domicile || e === r.exterieur))
      : undefined;
  const eqUne = une?.equipes[0] ? ligue.equipes.find((e) => e.id === une.equipes[0]) : undefined;
  const [c1, c2] = eqUne?.couleurs ?? ['#552583', '#FDB927'];
  const salleUne = resultatUne ? salleDe(ligue, resultatUne.domicile) : undefined;

  if (!une) return <div className="vide">Le magazine paraîtra avec les premières nouvelles de la saison.</div>;
  return (
    <div className="magazine">
      {lu && <Lecteur a={lu} onFermer={() => setLu(null)} />}
      <div className="mg-papier">
        <div className="mg-tete">
          <div className="mg-journal">Le Parquet</div>
          <div className="mg-date">
            {formaterDate(ligue, ligue.jour, false, true)} · N° {numero}
          </div>
        </div>
        <div className="mg-grille">
          <article className={`mg-une ${une.corps ? 'cliquable' : ''}`} onClick={() => une.corps && setLu(une)}>
            <div className="mg-rub">
              {RUBRIQUE[une.type] ?? 'À la une'}
              {eqUne ? ` · ${eqUne.conference}` : ''}
            </div>
            <h2>{une.titre}</h2>
            <div className="mg-visuel" style={{ background: `linear-gradient(135deg, ${c1} 0%, ${c1}aa 60%, #1b1d22 100%)` }}>
              {salleUne && (
                <div className="mg-visuel-lieu">
                  {salleUne.nom} · {salleUne.capacite.toLocaleString('fr-FR')} places
                </div>
              )}
              {resultatUne ? (
                <div className="mg-visuel-score">
                  <span style={{ color: c2 }}>{resultatUne.scoreDom}</span>
                  <span className="sep"> – </span>
                  <span>{resultatUne.scoreExt}</span>
                </div>
              ) : (
                eqUne && (
                  <div className="mg-visuel-logo">
                    <Logo equipe={eqUne} taille={110} />
                  </div>
                )
              )}
            </div>
            <p>
              {une.media && <span className="mg-lieu">{une.media} — </span>}
              {une.texte}
            </p>
            {une.corps && <span className="mg-lire">Lire l’article →</span>}
          </article>
          <div className="mg-milieu">
            {autresUne.length === 0 && <p className="mg-vide">Pas d’autre article pour l’instant.</p>}
            {autresUne.map((a) => (
              <article key={a.id} className={a.corps ? 'cliquable' : ''} onClick={() => a.corps && setLu(a)}>
                <div className="mg-rub">{RUBRIQUE[a.type] ?? 'Actu'}</div>
                <h3>{a.titre}</h3>
                <p>{a.texte}</p>
              </article>
            ))}
          </div>
          {enBref.length > 0 && (
            <aside className="mg-bref">
              <div className="mg-bref-titre">En bref</div>
              {enBref.map((a) => (
                <div key={a.id} className={a.corps ? 'cliquable' : ''} onClick={() => a.corps && setLu(a)}>
                  <strong>{RUBRIQUE[a.type] ?? 'Actu'}.</strong> {a.titre}
                </div>
              ))}
            </aside>
          )}
        </div>
      </div>
      <div className="mag-colonnes">
        <div className="mag-principal">
          {grands.length > 3 && (
            <>
              <h2 className="mag-section">Grands formats</h2>
              <div className="mag-grille">
                {grands.slice(3).map((a) => (
                  <Article key={a.id} a={a} lire={setLu} />
                ))}
              </div>
            </>
          )}
          {p && (
            <>
              <h2 className="mag-section">
                Prévisions de la saison
                {previsions.length > 1 && (
                  <span style={{ float: 'right', display: 'flex', gap: 4 }}>
                    {previsions.map((x, i) => (
                      <button
                        key={x.mediaId}
                        className={`btn ${i === prevIdx ? 'btn-principal' : ''}`}
                        style={{ padding: '2px 8px', fontSize: 12 }}
                        onClick={() => setPrevIdx(i)}
                      >
                        {mediaParId(x.mediaId).media}
                      </button>
                    ))}
                  </span>
                )}
              </h2>
              <div className="mag-cadre">
                <PrevisionsVue previsions={p} complet={prevComplete} />
                <button className="btn" style={{ marginTop: 10 }} onClick={() => setPrevComplete(!prevComplete)}>
                  {prevComplete ? 'Replier' : 'Lire les prévisions complètes (MVP, rookie, classements…) →'}
                </button>
              </div>
            </>
          )}
        </div>
        <aside className="mag-cote">
          {ladder && (
            <div className="mag-cadre">
              <div className="mag-rubrique" style={{ color: COULEUR_MEDIA[ladder.mediaId] ? undefined : undefined }}>
                Course au MVP · {mediaParId(ladder.mediaId).media}
              </div>
              <h3 style={{ marginTop: 4 }}>{ladder.titre}</h3>
              <ol className="mag-ladder">
                {ladder.entrees.slice(0, 5).map((e) => (
                  <li key={e.joueurId}>
                    <span className="mag-rang">{e.rang}</span>
                    <span>
                      <NomJoueur id={e.joueurId} />
                      <div className="sous-titre">
                        <NomEquipe id={e.equipeId} court /> · {e.pts.toFixed(1).replace('.', ',')} pts · {e.v}-{e.d}
                      </div>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {breves.some((a) => !enBref.includes(a)) && <h2 className="mag-section">Toutes les nouvelles</h2>}
          <ul className="mag-breves">
            {breves
              .filter((a) => !enBref.includes(a))
              .map((a) => (
                <li key={a.id} className={a.corps ? 'cliquable' : ''} onClick={() => a.corps && setLu(a)}>
                  <span className="mag-rubrique">{RUBRIQUE[a.type] ?? 'Actu'}</span>
                  <strong>{a.titre}</strong>
                  {a.corps && <span className="lire-plus">Lire →</span>}
                </li>
              ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
