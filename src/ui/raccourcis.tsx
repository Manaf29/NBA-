import type { Vue } from './commun';

export interface Raccourci {
  touche: string;
  page: Vue['page'];
  nom: string;
  /** affiché en permanence dans la barre de gauche */
  epingle?: boolean;
}

/** Une touche, une page. Les touches restent les mêmes en français et en anglais. */
export const RACCOURCIS: Raccourci[] = [
  { touche: 'e', page: 'equipe', nom: 'Effectif', epingle: true },
  { touche: 't', page: 'tactique', nom: 'Tactique', epingle: true },
  { touche: 'm', page: 'messages', nom: 'Messages', epingle: true },
  { touche: 'x', page: 'echanges', nom: 'Échanges', epingle: true },
  { touche: 'c', page: 'agenda', nom: 'Calendrier', epingle: true },
  { touche: 'v', page: 'vestiaire', nom: 'Vestiaire', epingle: true },
  { touche: 'a', page: 'tableau', nom: 'Accueil' },
  { touche: 'n', page: 'actualites', nom: 'Actualités et presse' },
  { touche: 'g', page: 'magazine', nom: 'Le magazine' },
  { touche: 'd', page: 'entrainement', nom: 'Entraînement' },
  { touche: 'r', page: 'calendrier', nom: 'Résultats' },
  { touche: 'k', page: 'classements', nom: 'Classements' },
  { touche: 'j', page: 'joueurs', nom: 'Joueurs de la ligue' },
  { touche: 'f', page: 'freeagency', nom: 'Free agency' },
  { touche: 's', page: 'mesmatchs', nom: 'Statistiques' },
];

export const raccourciDe = (page: Vue['page']) => RACCOURCIS.find((r) => r.page === page)?.touche.toUpperCase();

/** La liste des touches (bouton « Tous les raccourcis » ou touche ?). */
export function AideRaccourcis({ pages, onFermer }: { pages: Set<Vue['page']>; onFermer: () => void }) {
  const Ligne = ({ t, nom }: { t: string; nom: string }) => (
    <li>
      <kbd data-sans-traduction>{t}</kbd>
      <span>{nom}</span>
    </li>
  );
  return (
    <div className="lecteur-fond" onClick={onFermer}>
      <section className="rac-aide" role="dialog" aria-label="Raccourcis clavier" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>Raccourcis clavier</h2>
          <button className="btn" onClick={onFermer}>
            Fermer
          </button>
        </header>
        <div className="rac-colonnes">
          <div>
            <h3>Aller à une page</h3>
            <ul>
              {RACCOURCIS.filter((r) => pages.has(r.page)).map((r) => (
                <Ligne key={r.touche} t={r.touche.toUpperCase()} nom={r.nom} />
              ))}
            </ul>
          </div>
          <div>
            <h3>Partout</h3>
            <ul>
              <li>
                <kbd>Espace</kbd>
                <span>Continuer</span>
              </li>
              <Ligne t="←" nom="Page précédente" />
              <Ligne t="/" nom="Chercher un joueur ou une équipe" />
              <Ligne t="?" nom="Cette liste" />
            </ul>
            <h3>Pendant un match en direct</h3>
            <ul>
              <li>
                <kbd>Espace</kbd>
                <span>Pause ou reprise</span>
              </li>
              <Ligne t="T" nom="Changer la tactique" />
              <Ligne t="C" nom="Faire un changement" />
              <Ligne t="P" nom="Parler aux joueurs" />
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
