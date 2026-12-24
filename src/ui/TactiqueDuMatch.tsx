import { useState } from 'react';
import { conseilApplique, conseilTactique, type ConseilTactique } from '../moteur/conseilTactique';
import { joueursDisponibles } from '../moteur/saison';
import { LIBELLES, tactiqueAuto, type Tactique } from '../moteur/tactiques';
import { useJeu } from './commun';
import { ChoixPlanRapide } from './PlansTactiques';

type Reglage = ConseilTactique['raisons'][number]['reglage'];
const OUI_NON = { non: 'Non', oui: 'Oui' };
const REGLAGES: { cle: Reglage; nom: string; options: Record<string, string> }[] = [
  { cle: 'rythme', nom: 'Rythme', options: LIBELLES.rythme },
  { cle: 'attaque', nom: 'Attaque', options: LIBELLES.attaque },
  { cle: 'volume3', nom: 'Tirs à 3 pts', options: LIBELLES.volume3 },
  { cle: 'defense', nom: 'Défense', options: LIBELLES.defense },
  { cle: 'priseADeux', nom: 'Prise à deux', options: OUI_NON },
];

/**
 * Au bas du rapport de l'analyste, toujours visible : une ligne par réglage, avec mon choix, le conseil de l'assistant
 * contre cet adversaire et sa raison.
 */
export function TactiqueDuMatch({ advId }: { advId: string }) {
  const { ligue, actualiser, aller } = useJeu();
  const moi = ligue.equipeJoueur;
  const [message, setMessage] = useState<string | null>(null);
  const t: Tactique = ligue.tactiques?.[moi] ?? { ...tactiqueAuto(joueursDisponibles(ligue, moi)) };
  const c = conseilTactique(ligue, advId);
  const applique = conseilApplique(c, t);
  const changer = async (p: Partial<Tactique>, texte?: string) => {
    ligue.tactiques ??= {};
    ligue.tactiques[moi] = { ...t, ...p };
    setMessage(texte ?? null);
    await actualiser();
  };
  const lire = (x: Tactique | ConseilTactique, cle: Reglage) => (cle === 'priseADeux' ? (x.priseADeux ? 'oui' : 'non') : x[cle]);

  return (
    <div className="ra-plan">
      <div className="ra-plan-tete">
        <h3>Les suggestions de ton assistant</h3>
        {message && <span className="sous-titre">{message}</span>}
        <ChoixPlanRapide />
        <button className="btn-lien" onClick={() => aller({ page: 'tactique' })}>
          Cinq et minutes
        </button>
        <button
          className={`btn ${applique ? '' : 'btn-principal'}`}
          disabled={applique}
          onClick={() =>
            changer({ rythme: c.rythme, attaque: c.attaque, volume3: c.volume3, defense: c.defense, priseADeux: c.priseADeux }, 'Suggestions appliquées.')
          }
        >
          {applique ? 'Suggestions suivies' : 'Tout appliquer'}
        </button>
      </div>
      {REGLAGES.map(({ cle, nom, options }) => {
        const valeur = lire(t, cle);
        const conseil = lire(c, cle);
        const raison = c.raisons.find((r) => r.reglage === cle)?.texte;
        return (
          <div key={cle} className="ra-plan-ligne">
            <span className="ra-plan-nom">{nom}</span>
            <select
              className="btn"
              aria-label={nom}
              value={valeur}
              onChange={(e) => changer(cle === 'priseADeux' ? { priseADeux: e.target.value === 'oui' } : ({ [cle]: e.target.value } as Partial<Tactique>))}
            >
              {Object.entries(options).map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
            <b className={valeur === conseil ? 'suivi' : ''}>{valeur === conseil ? 'Suivi' : options[conseil]}</b>
            <span className="ra-plan-raison" title={raison}>
              {raison ?? 'Rien à changer de ce côté.'}
            </span>
          </div>
        );
      })}
    </div>
  );
}
