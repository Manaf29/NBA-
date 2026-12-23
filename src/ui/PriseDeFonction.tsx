// L'arrivée dans un club : le logo se dessine sur les couleurs de la franchise, puis place au jeu.
import { useEffect, useRef } from 'react';
import { noteEquipe } from '../moteur/notes';
import { effectif, equipeParId, nomSaison, type Ligue } from '../moteur/saison';
import { salleDe } from '../moteur/salles';
import { Logo } from './commun';

const DUREE = 5200;

/** Prévient l'appli qu'on vient de prendre un club (nouvelle partie ou changement de poste). */
export const annoncerPriseDeFonction = () => window.dispatchEvent(new Event('fo-prise-de-fonction'));

export function PriseDeFonction({ ligue, fermer }: { ligue: Ligue; fermer: () => void }) {
  const fin = useRef(fermer);
  fin.current = fermer;
  useEffect(() => {
    const t = setTimeout(() => fin.current(), DUREE);
    const touche = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) fin.current();
    };
    window.addEventListener('keydown', touche, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', touche, true);
    };
  }, []);
  const e = equipeParId(ligue, ligue.equipeJoueur);
  const joueurs = effectif(ligue, e.id).sort((a, b) => b.general - a.general);
  const [c1, c2] = e.couleurs;
  const faits: [string, string][] = [
    ['Salle', salleDe(ligue, e.id).nom],
    ...(joueurs.length
      ? ([
          ['Note de l’équipe', String(Math.round(noteEquipe(joueurs.map((j) => j.general))))],
          ['Joueur vedette', joueurs[0].nom],
        ] as [string, string][])
      : ([['Effectif', 'À construire']] as [string, string][])),
  ];
  return (
    <div className="pf" onClick={fermer} role="dialog" aria-label={`Bienvenue aux ${e.nom}`} style={{ '--c1': c1, '--c2': c2 } as React.CSSProperties}>
      <div className="pf-bandes" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="pf-centre">
        <div className="pf-logo">
          <svg viewBox="0 0 220 220" aria-hidden="true">
            <circle cx="110" cy="110" r="106" fill="none" stroke={c2} strokeWidth="4" strokeDasharray="668" transform="rotate(-90 110 110)" />
          </svg>
          <Logo equipe={e} taille={168} />
        </div>
        <p className="pf-ville">{e.ville}</p>
        <h1 className="pf-nom">{e.nom}</h1>
        <p className="pf-role">
          {ligue.coach.nom}, nouveau General Manager · {nomSaison(ligue.saison)}
        </p>
        <dl className="pf-faits">
          {faits.map(([l, v]) => (
            <div key={l}>
              <dt>{l}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <span className="pf-passer">Cliquer pour entrer dans ton bureau</span>
    </div>
  );
}
