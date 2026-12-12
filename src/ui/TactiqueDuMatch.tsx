import { useState } from 'react';
import { conseilApplique, conseilTactique } from '../moteur/conseilTactique';
import { joueursDisponibles } from '../moteur/saison';
import { EXPLICATIONS, LIBELLES, tactiqueAuto, type Rythme, type SystemeAttaque, type SystemeDefense, type Tactique, type Volume3 } from '../moteur/tactiques';
import { useJeu } from './commun';

const ICONES = { rythme: '⏱️', attaque: '🏀', volume3: '🎯', defense: '🛡️', priseADeux: '👥' } as const;

/**
 * Sous le rapport de l'analyste : le conseil tactique de l'assistant contre cet adversaire, et les réglages
 * (rythme, attaque, tirs à 3 pts, défense, prise à deux) à choisir pour ce match.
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
  const choix = <K extends string>(titre: string, valeur: K, options: Record<K, string>, conseil: K, onChange: (v: K) => void) => (
    <label className="champ-tactique">
      <span>
        {titre}
        {valeur !== conseil && <small className="sous-titre"> · conseil : {options[conseil]}</small>}
      </span>
      <select className="btn" value={valeur} onChange={(e) => onChange(e.target.value as K)}>
        {(Object.keys(options) as K[]).map((k) => (
          <option key={k} value={k}>
            {options[k]}
            {k === conseil ? ' ✓' : ''}
          </option>
        ))}
      </select>
      {EXPLICATIONS[valeur] && <small className="sous-titre">{EXPLICATIONS[valeur]}</small>}
    </label>
  );

  return (
    <div style={{ marginTop: 14, borderTop: '1px solid var(--bord)', paddingTop: 12 }}>
      <h4 style={{ margin: '0 0 6px' }}>🗣️ Le conseil de ton assistant pour ce match</h4>
      <ul className="rapport-liste">
        {c.raisons.map((r) => (
          <li key={r.reglage}>
            {ICONES[r.reglage]} {r.texte}
          </li>
        ))}
      </ul>
      <p className="sous-titre" style={{ margin: '6px 0' }}>
        En résumé : rythme {LIBELLES.rythme[c.rythme].toLowerCase()} · attaque {LIBELLES.attaque[c.attaque].toLowerCase()} · tirs à 3 pts{' '}
        {LIBELLES.volume3[c.volume3].toLowerCase()} · défense {LIBELLES.defense[c.defense].toLowerCase()}
        {c.priseADeux ? ' · prise à deux sur leur star' : ''}.
      </p>
      <div className="ligne-actions">
        <button
          className={`btn ${applique ? '' : 'btn-principal'}`}
          disabled={applique}
          onClick={() =>
            changer(
              { rythme: c.rythme, attaque: c.attaque, volume3: c.volume3, defense: c.defense, priseADeux: c.priseADeux },
              'Conseils appliqués. Ton cinq et tes minutes ne changent pas.',
            )
          }
        >
          {applique ? '✓ Tu suis ses conseils' : 'Appliquer ses conseils'}
        </button>
        {message && <span className="sous-titre">{message}</span>}
      </div>

      <h4 style={{ margin: '10px 0 6px' }}>🎛️ Ta tactique pour ce match</h4>
      <p className="sous-titre" style={{ marginTop: 0 }}>
        Choisis toi-même. ✓ = ce que conseille ton assistant. La tactique reste en place pour les matchs suivants tant que tu ne la changes pas (cinq et minutes
        dans{' '}
        <button className="btn-lien" onClick={() => aller({ page: 'tactique' })}>
          Tactique et minutes
        </button>
        ).
      </p>
      <div className="grille-tactique">
        {choix<Rythme>('Rythme', t.rythme, LIBELLES.rythme, c.rythme, (v) => changer({ rythme: v }))}
        {choix<SystemeAttaque>('Attaque', t.attaque, LIBELLES.attaque, c.attaque, (v) => changer({ attaque: v }))}
        {choix<Volume3>('Tirs à 3 pts', t.volume3, LIBELLES.volume3, c.volume3, (v) => changer({ volume3: v }))}
        {choix<SystemeDefense>('Défense', t.defense, LIBELLES.defense, c.defense, (v) => changer({ defense: v }))}
        {choix<'oui' | 'non'>('Prise à deux sur leur star', t.priseADeux ? 'oui' : 'non', { non: 'Non', oui: 'Oui' }, c.priseADeux ? 'oui' : 'non', (v) =>
          changer({ priseADeux: v === 'oui' }),
        )}
      </div>
    </div>
  );
}
