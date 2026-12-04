import { useState } from 'react';
import { formaterMillions } from '../../moteur/contrats';
import {
  CHOIX_PAR_EQUIPE,
  PROTEGES,
  avancerExpansion,
  changerProtection,
  choisirExpansion,
  disponiblesExpansion,
  equipeAuChoix,
  protectionAuto,
} from '../../moteur/expansion';
import { effectif, nomSaison, terminerExpansion } from '../../moteur/saison';
import { Carte, NomEquipe, NomJoueur, Note, useJeu } from '../commun';

export function ExpansionVue() {
  const { ligue, actualiser } = useJeu();
  const [erreur, setErreur] = useState<string | null>(null);
  const [filtre, setFiltre] = useState<string>('tous');
  const ex = ligue.expansion;
  if (!ex) return <Carte>Pas d’expansion dans cette partie.</Carte>;
  const moi = ligue.equipeJoueur;
  const jeSuisExpansion = moi === 'SEA' || moi === 'LVG';
  const auChoix = equipeAuChoix(ligue);
  const action = async (f: () => void) => {
    try {
      f();
      setErreur(null);
    } catch (e) {
      setErreur((e as Error).message);
    }
    await actualiser();
  };

  const protections = ex.protections[moi] ?? protectionAuto(ligue, moi);
  const peutProteger = !jeSuisExpansion && !ex.choix.length && !ex.terminee;
  const basculer = (id: string) =>
    action(() => {
      ex.protections[moi] ??= protectionAuto(ligue, moi);
      const e = changerProtection(ligue, id);
      if (e) throw new Error(e);
    });

  const dispo = ex.active && !ex.terminee ? disponiblesExpansion(ligue).sort((a, b) => b.general - a.general) : [];
  const postes = ['tous', 'PG', 'SG', 'SF', 'PF', 'C'];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre="Expansion : Las Vegas et Seattle">
        <p>
          La ligue passe à 32 équipes{ex.active ? '' : ` en ${nomSaison(ex.options.annee)}`}. Las Vegas et Seattle
          rejoignent l’Ouest, {ex.options.versEst === 'MEM' ? 'Memphis' : 'Minnesota'} passe à l’Est.
        </p>
        <p className="sous-titre">
          Draft d’expansion : chaque équipe protège {PROTEGES} joueurs (les rookies de la dernière draft et les two-way sont exemptés). Les deux
          nouvelles franchises choisissent ensuite à tour de rôle, {CHOIX_PAR_EQUIPE} joueurs chacune, et une équipe ne peut perdre qu’un seul joueur.
          {ex.active ? '' : ' Elle aura lieu au début de l’intersaison, juste avant la free agency.'}
        </p>
        {erreur && <div className="erreur">{erreur}</div>}
        {ex.active && !ex.terminee && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <strong>
              Choix {ex.choix.length + 1}/{ex.ordre.length} : {auChoix && <NomEquipe id={auChoix} />}
            </strong>
            {jeSuisExpansion && auChoix !== moi && (
              <button className="btn btn-principal" onClick={() => action(() => avancerExpansion(ligue))}>
                Laisser l’autre franchise choisir
              </button>
            )}
            <button className="btn" onClick={() => action(() => terminerExpansion(ligue))}>
              {jeSuisExpansion ? 'Terminer automatiquement (le staff choisit pour moi)' : 'Lancer la draft d’expansion'}
            </button>
          </div>
        )}
      </Carte>

      {!jeSuisExpansion && (
        <Carte titre={`Tes joueurs protégés (${protections.length}/${PROTEGES})`}>
          <p className="sous-titre">
            {peutProteger
              ? 'Coche les joueurs à protéger. Ton staff propose les 8 qui ont le plus de valeur pour le club.'
              : 'Les protections sont figées.'}
          </p>
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th />
                  <th className="gauche">Joueur</th>
                  <th>Poste</th>
                  <th>Âge</th>
                  <th>Note</th>
                  <th>Salaire</th>
                </tr>
              </thead>
              <tbody>
                {effectif(ligue, moi)
                  .filter((j) => j.contrat?.type !== 'twoWay')
                  .map((j) => {
                    const exempte = !!(j.genere && (j.classe ?? 0) >= ligue.saison - 1);
                    const perdu = ex.choix.find((c) => c.joueurId === j.id);
                    return (
                      <tr key={j.id}>
                        <td>
                          {exempte ? (
                            <span className="badge">Exempté</span>
                          ) : (
                            <input type="checkbox" disabled={!peutProteger} checked={protections.includes(j.id)} onChange={() => basculer(j.id)} />
                          )}
                        </td>
                        <td className="gauche">
                          <NomJoueur id={j.id} /> {perdu && <span className="badge rouge">Perdu</span>}
                        </td>
                        <td>{j.poste}</td>
                        <td>{j.age}</td>
                        <td>
                          <Note valeur={j.general} />
                        </td>
                        <td>{formaterMillions(j.contrat?.salaire ?? 0)}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </Carte>
      )}

      {ex.choix.length > 0 && (
        <div className="exp-fil">
          <span className="exp-fil-titre">Derniers choix</span>
          {[...ex.choix]
            .map((c, i) => ({ c, i }))
            .reverse()
            .slice(0, 6)
            .map(({ c, i }, k) => (
              <div key={c.joueurId} className={`exp-fil-choix ${k === 0 ? 'recent' : ''}`}>
                <span className="sous-titre">n°{i + 1}</span> <NomEquipe id={c.equipeId} court lien={false} /> → <NomJoueur id={c.joueurId} />{' '}
                <Note valeur={ligue.joueurs[c.joueurId]?.general ?? 0} />
                <span className="sous-titre"> (de <NomEquipe id={c.depuis} court lien={false} />)</span>
              </div>
            ))}
        </div>
      )}
      <div className={`exp-grille ${ex.active && !ex.terminee ? "" : "fini"}`}>
        <div>
      {ex.active && !ex.terminee && (
        <Carte
          titre="Joueurs disponibles"
          actions={
            <select className="btn" value={filtre} onChange={(e) => setFiltre(e.target.value)}>
              {postes.map((p) => (
                <option key={p} value={p}>
                  {p === 'tous' ? 'Tous les postes' : p}
                </option>
              ))}
            </select>
          }
        >
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Joueur</th>
                  <th className="gauche">Équipe</th>
                  <th>Poste</th>
                  <th>Âge</th>
                  <th>Note</th>
                  <th>Salaire</th>
                  <th className="masque-mobile">Contrat</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {dispo
                  .filter((j) => filtre === 'tous' || j.poste === filtre)
                  .slice(0, 80)
                  .map((j) => (
                    <tr key={j.id}>
                      <td className="gauche">
                        <NomJoueur id={j.id} />
                      </td>
                      <td className="gauche">
                        <NomEquipe id={j.equipeId} court />
                      </td>
                      <td>{j.poste}</td>
                      <td>{j.age}</td>
                      <td>
                        <Note valeur={j.general} />
                      </td>
                      <td>{formaterMillions(j.contrat?.salaire ?? 0)}</td>
                      <td className="masque-mobile">{j.contrat ? `${j.contrat.annees} an${j.contrat.annees > 1 ? 's' : ''}` : ''}</td>
                      <td>
                        {auChoix === moi && (
                          <button className="btn btn-principal" onClick={() => action(() => choisirExpansion(ligue, j.id))}>
                            Choisir
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Carte>
      )}

        </div>
      {ex.choix.length > 0 && (
        <aside className="exp-panneau">
          {(['LVG', 'SEA'] as const).map((id) => {
            const siens = ex.choix.filter((c) => c.equipeId === id);
            return (
              <Carte key={id} titre={<span><NomEquipe id={id} /> · {siens.length}/{CHOIX_PAR_EQUIPE}</span>}>
                <ol className="liste-simple exp-liste">
                  {siens.map((c) => (
                    <li key={c.joueurId}>
                      <Note valeur={ligue.joueurs[c.joueurId]?.general ?? 0} /> <NomJoueur id={c.joueurId} />{' '}
                      <span className="sous-titre">
                        {ligue.joueurs[c.joueurId]?.poste} · de <NomEquipe id={c.depuis} court lien={false} />
                      </span>
                    </li>
                  ))}
                </ol>
              </Carte>
            );
          })}
        </aside>
      )}
      </div>
    </div>
  );
}
