// Les actions importantes qui t'attendent, affichées en haut de chaque page tant qu'elles ne sont pas faites.

import { actionsRequises, deleguerAction, optionsAChoisir } from '../moteur/actions';
import { deciderOptionEquipe } from '../moteur/prolongations';
import { formaterMillions } from '../moteur/contrats';
import { TriEffectif } from './DecisionsEffectif';
import { NomJoueur, useJeu, type Vue } from './commun';

export function ActionsRequises() {
  const { ligue, actualiser, aller } = useJeu();
  const liste = actionsRequises(ligue);
  if (!liste.length) return null;
  return (
    <div className="actions-requises" id="actions-requises">
      {liste.map((a) => (
        <div key={a.id} className="action-requise">
          <div style={{ flex: 1 }}>
            <strong>{a.titre}</strong>
            <div className="sous-titre">{a.texte} « Continuer » est bloqué tant que ce n’est pas fait.</div>
            {a.id === 'effectif' && <TriEffectif />}
            {a.id === 'optionsEquipe' && (
              // Décision sur place, joueur par joueur.
              <div className="options-a-choisir">
                {optionsAChoisir(ligue).map((j) => (
                  <div key={j.id} className="option-ligne">
                    <span>
                      <NomJoueur id={j.id} />{' '}
                      <span className="sous-titre">
                        {j.poste} · {j.age} ans · {j.general} · {formaterMillions(Math.round(j.contrat!.salaire * 1.05))} la saison prochaine
                      </span>
                    </span>
                    <span className="ligne-actions">
                      <button
                        className="btn btn-principal"
                        onClick={async () => {
                          deciderOptionEquipe(ligue, j.id, 'exercee');
                          await actualiser();
                        }}
                      >
                        Lever l’option
                      </button>
                      <button
                        className="btn"
                        onClick={async () => {
                          deciderOptionEquipe(ligue, j.id, 'refusee');
                          await actualiser();
                        }}
                      >
                        Refuser
                      </button>
                      <button className="btn" onClick={() => aller({ page: 'joueur', id: j.id, onglet: 'contrat' })}>
                        Nouveau contrat
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="ligne-actions">
            {a.id === 'effectif' && (
              <button className="btn" onClick={() => aller({ page: 'echanges' })}>
                Échanger
              </button>
            )}
            {a.id !== 'optionsEquipe' && a.id !== 'effectif' && (
              <button className="btn btn-principal" onClick={() => aller({ page: a.page, ancre: a.ancre } as Vue)}>
                Y aller
              </button>
            )}
            <button
              className="btn"
              onClick={async () => {
                deleguerAction(ligue, a.id);
                await actualiser();
              }}
            >
              {a.delegation}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
