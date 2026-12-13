import { useState } from 'react';
import { actuALaUne, filActualites, saisonCalendrier, type Actu } from '../../moteur/actualites';
import { mediaParId } from '../../moteur/recompenses';
import { formaterDate, nomSaison } from '../../moteur/saison';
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

function Une({ a, lire }: { a: Actu; lire: (a: Actu) => void }) {
  const { ligue } = useJeu();
  const eq = a.equipes[0] ? ligue.equipes.find((e) => e.id === a.equipes[0]) : undefined;
  const [c1, c2] = eq?.couleurs ?? ['#1b2335', '#f28c28'];
  return (
    <article className="mag-une cliquable" onClick={() => lire(a)} style={{ background: `linear-gradient(135deg, ${c1} 0%, ${c1}cc 45%, ${c2}88 100%)` }}>
      <div className="mag-bandeau">
        <span className="mag-titre-journal">NBA GM MAGAZINE</span>
        <span>
          {nomSaison(a.saison)} · {formaterDate(ligue, a.jour)}
        </span>
      </div>
      <div className="mag-une-corps">
        <div>
          <div className="mag-rubrique">{RUBRIQUE[a.type] ?? 'À la une'}</div>
          <h1 className="mag-gros-titre">{a.titre}</h1>
          <p className="mag-chapo">{a.texte}</p>
          {a.media && (
            <div className="mag-signature">
              {a.auteur ? `${a.auteur} · ` : ''}
              {a.media}
            </div>
          )}
          {a.corps && (
            <span className="lire-plus" style={{ color: '#fff' }}>
              Lire l’article →
            </span>
          )}
        </div>
        {eq && (
          <div className="mag-une-logo">
            <Logo equipe={eq} taille={140} />
          </div>
        )}
      </div>
    </article>
  );
}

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

  if (!une) return <div className="vide">Le magazine paraîtra avec les premières nouvelles de la saison.</div>;
  return (
    <div className="magazine">
      {lu && <Lecteur a={lu} onFermer={() => setLu(null)} />}
      <Une a={une} lire={setLu} />
      <div className="mag-colonnes">
        <div className="mag-principal">
          <h2 className="mag-section">Grands formats</h2>
          <div className="mag-grille">
            {grands.map((a, i) => (
              <Article key={a.id} a={a} grand={i === 0} lire={setLu} />
            ))}
          </div>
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
          <h2 className="mag-section">En bref</h2>
          <ul className="mag-breves">
            {breves.map((a) => (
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
