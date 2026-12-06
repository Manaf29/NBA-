// Les actions importantes qui t'attendent, affichées en haut de chaque page tant qu'elles ne sont pas faites.

import { actionsRequises, deleguerAction } from '../moteur/actions';
import { useJeu, type Vue } from './commun';

export function ActionsRequises() {
  const { ligue, actualiser, aller } = useJeu();
  const liste = actionsRequises(ligue);
  if (!liste.length) return null;
  return (
    <div className="actions-requises">
      {liste.map((a) => (
        <div key={a.id} className="action-requise">
          <div>
            <strong>⚠️ {a.titre}</strong>
            <div className="sous-titre">{a.texte} « Continuer » est bloqué tant que ce n’est pas fait.</div>
          </div>
          <div className="ligne-actions">
            <button className="btn btn-principal" onClick={() => aller({ page: a.page } as Vue)}>
              Y aller
            </button>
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
