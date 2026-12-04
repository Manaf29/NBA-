import { formaterMillions } from '../../moteur/contrats';
import { moyennes } from '../../moteur/stats';
import { Carte, EtoileFavori, NomEquipe, NomJoueur, Note, Potentiel, useJeu } from '../commun';

const f1 = (x: number) => x.toFixed(1).replace('.', ',');

/** Ta liste de joueurs à suivre : ceux que tu as marqués d'une étoile sur leur fiche. */
export function Favoris() {
  const { ligue } = useJeu();
  const liste = (ligue.favoris ?? []).map((id) => ligue.joueurs[id]).filter(Boolean);
  return (
    <Carte titre={`⭐ Mes favoris (${liste.length})`}>
      {liste.length === 0 ? (
        <p className="sous-titre">
          Aucun joueur pour l’instant. Ouvre la fiche d’un joueur et clique sur l’étoile ☆ à côté de son nom : il apparaîtra ici, pour le retrouver
          quand tu prépares un échange, une signature ou la draft.
        </p>
      ) : (
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th></th>
                <th className="gauche">Joueur</th>
                <th className="gauche">Équipe</th>
                <th>Poste</th>
                <th>Âge</th>
                <th>Note</th>
                <th>Pot.</th>
                <th className="masque-mobile">Contrat</th>
                <th>PTS</th>
                <th>RBD</th>
                <th>PD</th>
              </tr>
            </thead>
            <tbody>
              {liste.map((j) => {
                const s = ligue.stats.saison[j.id]?.mj ? moyennes(ligue.stats.saison[j.id]) : null;
                return (
                  <tr key={j.id}>
                    <td>
                      <EtoileFavori id={j.id} />
                    </td>
                    <td className="gauche">
                      <NomJoueur id={j.id} />
                      {j.blessure && <span className="sous-titre"> 🚑</span>}
                    </td>
                    <td className="gauche">{j.equipeId === 'FA' ? <span className="sous-titre">Agent libre</span> : <NomEquipe id={j.equipeId} court />}</td>
                    <td>{j.poste}</td>
                    <td>{j.age}</td>
                    <td>
                      <Note valeur={j.general} />
                    </td>
                    <td>
                      <Potentiel j={j} />
                    </td>
                    <td className="masque-mobile sous-titre">{j.contrat ? `${formaterMillions(j.contrat.salaire)} × ${j.contrat.annees}` : '–'}</td>
                    <td>{s ? f1(s.pts) : '–'}</td>
                    <td>{s ? f1(s.reb) : '–'}</td>
                    <td>{s ? f1(s.ast) : '–'}</td>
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
