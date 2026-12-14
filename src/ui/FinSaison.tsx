import { draftAutomatique, draftEnCours } from '../moteur/draft';
import { lancerLoterie, type EtapeFin } from '../moteur/finsaison';
import { useJeu } from './commun';
import { publierAwards } from '../moteur/actualites';

/** Le bouton du haut en fin de saison : il mène à l'étape suivante (cérémonie, loterie, draft), jamais directement à l'été. */
export function BoutonsFinSaison({ etape }: { etape: EtapeFin }) {
  const { ligue, actualiser, aller } = useJeu();
  if (etape === 'validation')
    return (
      <button className="btn btn-principal btn-continuer" onClick={() => aller({ page: 'ceremonie' })}>
        📨 Résultats des votes des awards ▸
      </button>
    );
  if (etape === 'ceremonie')
    return (
      <>
        <button className="btn btn-principal btn-continuer" onClick={() => aller({ page: 'ceremonie' })}>
          🏆 Cérémonie des awards ▸
        </button>
        <button
          className="btn"
          title="Passer la cérémonie (les résultats restent dans Récompenses)"
          onClick={async () => {
            ligue.ceremonieVue = ligue.saison;
            publierAwards(ligue);
            await actualiser();
          }}
        >
          Passer
        </button>
      </>
    );
  if (etape === 'loterie')
    return (
      <button
        className="btn btn-principal btn-continuer"
        onClick={async () => {
          // Le commissaire procède lui-même au tirage, sur la page de la draft.
          if (ligue.mode !== 'commissaire') {
            lancerLoterie(ligue);
            await actualiser();
          }
          aller({ page: 'draft' });
        }}
      >
        🎱 Loterie de la draft ▸
      </button>
    );
  const d = draftEnCours(ligue);
  const reste = d ? d.ordre.filter((c) => !c.joueurId).length : 0;
  const commissaire = ligue.mode === 'commissaire';
  return (
    <>
      <button className="btn btn-principal btn-continuer" onClick={() => aller({ page: 'draft' })}>
        🎓 {commissaire ? 'Soirée de la draft' : 'Draft'} ({reste} choix restants) ▸
      </button>
      <button
        className="btn"
        title={commissaire ? 'Les équipes font tous leurs choix restants' : 'Ton recruteur choisit à ta place pour tous les choix restants'}
        onClick={async () => {
          if (
            !window.confirm(
              commissaire ? 'Annoncer tous les choix restants de la draft ?' : 'Terminer la draft automatiquement ? Ton recruteur fera tes choix restants.',
            )
          )
            return;
          draftAutomatique(ligue);
          await actualiser();
          aller({ page: 'draft' });
        }}
      >
        {commissaire ? 'Toute la draft' : 'Draft auto'}
      </button>
    </>
  );
}
