import { ATTRIBUTS_COACH, LIBELLE_PASSE, libelleReputation } from '../../moteur/coach';
import { nomSaison } from '../../moteur/saison';
import { INFOS_AWARD, palmaresDe } from '../../moteur/awards';
import { Carte, NomEquipe, couleurNote, useJeu } from '../commun';
import { DistinctionsCarte } from './CarriereGM';
import { contratGM } from '../../moteur/carriereGM';

function Barre({ valeur }: { valeur: number }) {
  return (
    <div className="jauge-avis" style={{ maxWidth: 260 }}>
      <div style={{ width: `${valeur}%`, background: couleurNote(55 + valeur * 0.4) }} />
    </div>
  );
}

export function MonCoach() {
  const { ligue } = useJeu();
  const c = ligue.coach;
  const derniere = c.historiqueNotes?.[c.historiqueNotes.length - 1];
  let pays = c.nationalite;
  try {
    pays = new Intl.DisplayNames(['fr'], { type: 'region' }).of(c.nationalite) ?? c.nationalite;
  } catch {
    /* nom du pays indisponible */
  }
  const titres = c.historique.filter((h) => h.resultat === 'Champion').length;
  const v = c.historique.reduce((s, h) => s + h.v, 0);
  const d = c.historique.reduce((s, h) => s + h.d, 0);
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ fontSize: 56 }}>{c.apparence}</div>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0 }}>{c.nom}</h1>
            <div className="sous-titre">
              GM et head coach · {pays} · {c.age} ans · {LIBELLE_PASSE[c.passe]}
            </div>
            {ligue.proprio && (
              <div className="sous-titre">
                Contrat : {(contratGM(ligue).salaire / 1e6).toFixed(2).replace('.', ',')} M$ par an, jusqu’en {nomSaison(contratGM(ligue).fin)}
              </div>
            )}
          </div>
          <div className="stat-cle">
            <div>
              <strong>{c.historique.length}</strong>
              <span>Saisons</span>
            </div>
            <div>
              <strong>
                {v}-{d}
              </strong>
              <span>Bilan</span>
            </div>
            <div>
              <strong>{titres}</strong>
              <span>Titre{titres > 1 ? 's' : ''}</span>
            </div>
          </div>
        </div>
      </Carte>
      <div className="deux-colonnes">
        <Carte titre="Réputation et popularité">
          <p>
            <strong>Réputation : {c.reputation}/100</strong> — {libelleReputation(c.reputation)}
          </p>
          <Barre valeur={c.reputation} />
          <p className="sous-titre">Ce que pensent de toi les dirigeants : elle décide des offres que tu recevras (autres franchises, sélections).</p>
          <p>
            <strong>Popularité : {c.popularite}/100</strong>
          </p>
          <Barre valeur={c.popularite} />
          <p className="sous-titre">Ce que pensent de toi les fans et les médias. Elles évoluent selon tes résultats par rapport aux attentes.</p>
        </Carte>
        <Carte titre="Attributs">
          {ATTRIBUTS_COACH.map((a) => {
            const delta = derniere ? derniere.apres[a.cle] - derniere.avant[a.cle] : 0;
            const progres = c.progresNotes?.[a.cle] ?? 0;
            return (
              <div key={a.cle} className="attribut-coach">
                <div>
                  <strong>{a.nom}</strong>
                  <div className="sous-titre">{a.effet}</div>
                  {derniere?.raisons[a.cle] && (
                    <div className="sous-titre">
                      {nomSaison(derniere.saison)} : {derniere.raisons[a.cle]}
                    </div>
                  )}
                  {progres > 0.05 && <div className="sous-titre">En route vers le point suivant : {Math.round(progres * 100)} %</div>}
                </div>
                <strong style={{ color: couleurNote(c.attributs[a.cle]), whiteSpace: 'nowrap' }}>
                  {c.attributs[a.cle]}
                  {delta !== 0 && (
                    <small style={{ color: delta > 0 ? 'var(--vert)' : 'var(--rouge)' }}>
                      {' '}
                      {delta > 0 ? '+' : ''}
                      {delta}
                    </small>
                  )}
                </strong>
              </div>
            );
          })}
          <p className="sous-titre" style={{ marginBottom: 0 }}>
            Tes notes évoluent à chaque fin de saison : <strong>tactique</strong> selon tes victoires par rapport aux attentes et tes playoffs,{' '}
            <strong>motivation</strong> selon le moral du vestiaire, <strong>développement</strong> selon la progression de tes jeunes,{' '}
            <strong>négociation</strong> selon les échanges et signatures conclus, <strong>détection</strong> selon la réussite de tes choix de draft. Plus une
            note est haute, plus elle est dure à faire monter (90 au maximum) ; après 58 ans, tout s’use un peu.
          </p>
        </Carte>
      </div>
      <DistinctionsCarte />
      <Carte titre="Historique">
        {c.historique.length === 0 ? (
          <div className="vide">Ta première saison est en cours.</div>
        ) : (
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Saison</th>
                  <th className="gauche">Équipe</th>
                  <th>Bilan</th>
                  <th className="gauche">Résultat</th>
                  <th>Réputation</th>
                  <th className="gauche">Awards</th>
                </tr>
              </thead>
              <tbody>
                {[...c.historique].reverse().map((h) => (
                  <tr key={h.saison}>
                    <td className="gauche">{nomSaison(h.saison)}</td>
                    <td className="gauche">
                      <NomEquipe id={h.equipeId} court />
                    </td>
                    <td>
                      {h.v}-{h.d}
                    </td>
                    <td className="gauche">{h.resultat === 'Champion' ? '🏆 Champion' : h.resultat}</td>
                    <td>{h.reputationApres}</td>
                    <td className="gauche sous-titre">
                      {palmaresDe(ligue, h.equipeId)
                        .filter((p) => p.saison === h.saison && (p.type === 'coach' || p.type === 'gm') && p.rang <= 3)
                        .map((p) => `${INFOS_AWARD[p.type].court} de l’année : ${p.rang === 1 ? 'vainqueur' : `${p.rang}e`}`)
                        .join(' · ') || '–'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Carte>
    </div>
  );
}
