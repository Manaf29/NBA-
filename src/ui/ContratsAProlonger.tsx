import { formaterMillions } from '../moteur/contrats';
import { contratsAProlonger, demandeProlongation, prolongationImpossible } from '../moteur/prolongations';
import { nomSaison } from '../moteur/saison';
import { Carte, NomJoueur, Note, useJeu } from './commun';

/** Mes joueurs en fin de contrat (dans les 2 saisons) : où en est leur prolongation, et un lien pour négocier. */
export function ContratsAProlonger() {
  const { ligue, aller } = useJeu();
  const liste = contratsAProlonger(ligue);
  return (
    <Carte titre="✍️ Contrats à prolonger">
      <p className="sous-titre" style={{ marginTop: 0 }}>
        Tu peux prolonger un joueur à partir de 2 saisons de la fin de son contrat. Ouvre sa fiche (carte « Contrat ») pour négocier. Sans prolongation, il
        devient agent libre l’été venu (tu gardes ses Bird rights pour la free agency).
      </p>
      {liste.length === 0 ? (
        <p className="sous-titre">Aucun contrat ne se termine dans les 2 prochaines saisons.</p>
      ) : (
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Joueur</th>
                <th>Note</th>
                <th>Âge</th>
                <th>Salaire</th>
                <th>Fin</th>
                <th className="gauche">Prolongation</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {liste.map((j) => {
                const c = j.contrat!;
                const raison = prolongationImpossible(ligue, j);
                return (
                  <tr key={j.id}>
                    <td className="gauche">
                      <NomJoueur id={j.id} /> <span className="sous-titre">{j.poste}</span>
                    </td>
                    <td>
                      <Note valeur={j.general} />
                    </td>
                    <td>{j.age}</td>
                    <td>{formaterMillions(c.salaire)}</td>
                    <td>{c.annees === 1 ? <span className="badge rouge">cette saison</span> : nomSaison(ligue.saison + c.annees - 1)}</td>
                    <td className="gauche sous-titre">
                      {c.prolongation
                        ? `✅ Signée : ${formaterMillions(c.prolongation.salaire)} × ${c.prolongation.annees} an${c.prolongation.annees > 1 ? 's' : ''}`
                        : raison
                          ? raison
                          : `Demande ≈ ${formaterMillions(demandeProlongation(ligue, j).salaire)} × ${demandeProlongation(ligue, j).annees} ans`}
                    </td>
                    <td>
                      {!c.prolongation && !raison && (
                        <button className="btn btn-principal" onClick={() => aller({ page: 'joueur', id: j.id })}>
                          Négocier
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Carte>
  );
}
