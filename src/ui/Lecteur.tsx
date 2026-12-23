import { useEffect } from 'react';
import { LIBELLE_ACTU, type Actu } from '../moteur/actualites';
import { formaterDate, nomSaison } from '../moteur/saison';
import { Logo, NomEquipe, NomJoueur, useJeu } from './commun';

/** Lecture d'un article en entier, mis en page comme dans le magazine. */
export function Lecteur({ a, onFermer }: { a: Actu; onFermer: () => void }) {
  const { ligue } = useJeu();
  const eq = a.equipes[0] ? ligue.equipes.find((e) => e.id === a.equipes[0]) : undefined;
  const [c1, c2] = eq?.couleurs ?? ['#1b2335', '#f28c28'];
  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && onFermer();
    window.addEventListener('keydown', echap);
    return () => window.removeEventListener('keydown', echap);
  }, [onFermer]);
  return (
    <div className="lecteur-fond" onClick={onFermer}>
      <article className="lecteur" onClick={(e) => e.stopPropagation()}>
        <header className="lecteur-tete" style={{ background: `linear-gradient(135deg, ${c1} 0%, ${c1}dd 50%, ${c2}99 100%)` }}>
          <div className="mag-bandeau">
            <span className="mag-titre-journal">{a.media ?? 'LE PARQUET'}</span>
            <span>{a.saison === ligue.saison ? formaterDate(ligue, a.jour) : nomSaison(a.saison)}</span>
          </div>
          <div className="mag-rubrique">{LIBELLE_ACTU[a.type]}</div>
          <h1 className="mag-gros-titre">{a.titre}</h1>
          {a.auteur && <div className="mag-signature">Par {a.auteur}</div>}
          {eq && (
            <div className="lecteur-logo">
              <Logo equipe={eq} taille={84} />
            </div>
          )}
        </header>
        <div className="lecteur-corps">
          <p className="lecteur-chapo">{a.texte}</p>
          {(a.corps ?? []).map((t, i) => (
            <p key={i}>{t}</p>
          ))}
          {(a.joueurs.length > 0 || a.equipes.length > 0) && (
            <div className="lecteur-liens">
              Dans cet article :{' '}
              {a.joueurs
                .filter((id) => ligue.joueurs[id])
                .map((id) => (
                  <span key={id} className="lecteur-tag" onClick={onFermer}>
                    <NomJoueur id={id} />
                  </span>
                ))}
              {a.equipes.map((id) => (
                <span key={id} className="lecteur-tag" onClick={onFermer}>
                  <NomEquipe id={id} court />
                </span>
              ))}
            </div>
          )}
          <button className="btn" onClick={onFermer}>
            Fermer
          </button>
        </div>
      </article>
    </div>
  );
}
