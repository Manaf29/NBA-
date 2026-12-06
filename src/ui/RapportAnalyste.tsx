import { rapportAdversaire } from '../moteur/analyste';
import { equipeParId } from '../moteur/saison';
import { Carte, Logo, NomJoueur, useJeu } from './commun';

/** Le rapport de l'analyste sur le prochain adversaire. */
export function RapportAnalyste({ advId }: { advId: string }) {
  const { ligue } = useJeu();
  const r = rapportAdversaire(ligue, advId);
  const adv = equipeParId(ligue, advId);
  return (
    <Carte titre={`🔎 Rapport de l’analyste : ${adv.ville} ${adv.nom}`}>
      <div className="rapport-tete">
        <Logo equipe={adv} taille={40} />
        <div>
          <div>
            <strong>{r.classement}</strong>
          </div>
          <div className="sous-titre">Forme : {r.forme}</div>
        </div>
      </div>
      <div className="rapport-grille">
        <div>
          <h4>Cinq probable</h4>
          <ul className="rapport-liste">
            {r.cinq.map((j) => (
              <li key={j.id}>
                <span className="sous-titre">{j.poste}</span> <NomJoueur id={j.id} />{' '}
                <span className="sous-titre">{j.pts.toFixed(1).replace('.', ',')} pts</span>
              </li>
            ))}
          </ul>
          {r.menace && (
            <p style={{ margin: '6px 0' }}>
              ⚠️ Menace n°1 : <strong>{r.menace}</strong>
            </p>
          )}
          {r.absents.length > 0 && <p className="sous-titre">🚑 Absents : {r.absents.join(', ')}</p>}
        </div>
        <div>
          <h4>Points forts</h4>
          {r.forces.length ? (
            <ul className="rapport-liste">
              {r.forces.map((f) => (
                <li key={f}>✅ {f}</li>
              ))}
            </ul>
          ) : (
            <p className="sous-titre">Rien de marquant pour l’instant.</p>
          )}
          <h4>Points faibles</h4>
          {r.faiblesses.length ? (
            <ul className="rapport-liste">
              {r.faiblesses.map((f) => (
                <li key={f}>❌ {f}</li>
              ))}
            </ul>
          ) : (
            <p className="sous-titre">Pas de faiblesse évidente.</p>
          )}
        </div>
      </div>
      <p style={{ marginBottom: 0 }}>
        💬 <em>« {r.conseil} »</em>{' '}
        <span className="sous-titre">
          — {r.analyste}
          {r.fiabilite < 55 ? ' (rapport sommaire : un meilleur analyste en verrait plus)' : ''}
        </span>
      </p>
    </Carte>
  );
}
