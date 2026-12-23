// Plan Pro : 3 saisons gratuites en Carrière GM ; le reste (saisons illimitées, Commissaire, Expansion,
// les futurs modes) se débloque une fois pour toutes.
import { Fenetre } from './panneau';

/** Prix affiché (le prix définitif se change ici). */
export const PRIX_PRO = '3,99 €';
/** Saisons jouables gratuitement en Carrière GM. */
export const SAISONS_GRATUITES = 3;

const CLE_PRO = 'fo27-pro';

/** Pro débloqué sur cet appareil (le mode créateur débloque tout pour les tests). */
export function estPro(): boolean {
  try {
    return localStorage.getItem(CLE_PRO) === '1' || localStorage.getItem('fo27-createur') === '1';
  } catch {
    return false;
  }
}

/** Une saison de Carrière GM au-delà des saisons gratuites demande le plan Pro. */
export function saisonVerrouillee(saison: number, saisonInitiale: number | undefined): boolean {
  return !estPro() && saison - (saisonInitiale ?? saison) >= SAISONS_GRATUITES;
}

export const AVANTAGES_PRO = [
  'Carrière GM sans limite de saisons',
  'Mode Commissaire de la ligue',
  'Mode Expansion : crée ta franchise et monte-la par la draft d’expansion',
  'Les prochains modes (Collège…) dès leur sortie',
];

/** Fenêtre « Passer au plan Pro ». */
export function FenetrePro({ fermer, raison }: { fermer: () => void; raison?: string }) {
  return (
    <Fenetre fermer={fermer}>
      <div className="carte pro-carte">
        <div className="surtitre">Front Office 27 · Plan Pro</div>
        <h2 className="pro-titre">Débloque tout le jeu</h2>
        {raison && <p>{raison}</p>}
        <ul className="pro-liste">
          {AVANTAGES_PRO.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        <div className="pro-prix">
          <strong>{PRIX_PRO}</strong>
          <span>une seule fois · débloqué pour toujours</span>
        </div>
        <p className="sous-titre">Le paiement ouvrira à la sortie du jeu. Tes parties en cours seront gardées telles quelles.</p>
        <div className="ligne-actions" style={{ justifyContent: 'flex-end' }}>
          <button className="btn" onClick={fermer}>
            Plus tard
          </button>
          <button className="btn btn-principal" disabled title="Disponible à la sortie du jeu">
            Débloquer pour {PRIX_PRO}
          </button>
        </div>
      </div>
    </Fenetre>
  );
}
