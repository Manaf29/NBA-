import { useSyncExternalStore } from 'react';
import { abonnerLangue, changerLangue, langueActuelle } from '../i18n/langue';

/** Français / English : change toute l'interface tout de suite. */
export function ChoixLangue() {
  const langue = useSyncExternalStore(abonnerLangue, langueActuelle);
  return (
    <div className="choix-langue" role="group" aria-label="Langue" data-sans-traduction>
      <button aria-label="Français" className={langue === 'fr' ? 'actif' : ''} aria-pressed={langue === 'fr'} onClick={() => changerLangue('fr')}>
        <span className="long">Français</span>
        <span className="court">FR</span>
      </button>
      <button aria-label="English" className={langue === 'en' ? 'actif' : ''} aria-pressed={langue === 'en'} onClick={() => changerLangue('en')}>
        <span className="long">English</span>
        <span className="court">EN</span>
      </button>
    </div>
  );
}
