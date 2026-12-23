import { useMemo, useState } from 'react';
import { Icone } from './Icones';
import { Logo, nomComplet, useJeu } from './commun';

/** Enlève accents et majuscules pour chercher « doncic » comme « Dončić ». */
const simplifier = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Barre « Chercher un joueur, une équipe… » en haut de chaque page. */
export function Recherche() {
  const { ligue, aller, version } = useJeu();
  const [texte, setTexte] = useState('');
  const [ouvert, setOuvert] = useState(false);
  const q = simplifier(texte.trim());

  const resultats = useMemo(() => {
    if (q.length < 2) return { equipes: [], joueurs: [] };
    const equipes = ligue.equipes.filter((e) => simplifier(`${e.ville} ${e.nom} ${e.id}`).includes(q)).slice(0, 4);
    const joueurs = Object.values(ligue.joueurs)
      .filter((j) => simplifier(j.nom).includes(q))
      .sort((a, b) => b.general - a.general)
      .slice(0, 8);
    return { equipes, joueurs };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, ligue, version]);

  const choisir = (v: Parameters<typeof aller>[0]) => {
    aller(v);
    setTexte('');
    setOuvert(false);
  };
  const equipeDe = (id: string) => ligue.equipes.find((e) => e.id === id);
  const rien = q.length >= 2 && !resultats.equipes.length && !resultats.joueurs.length;

  return (
    <div className="recherche" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOuvert(false)}>
      <Icone nom="recherche" taille={16} />
      <input
        type="search"
        placeholder="Chercher un joueur, une équipe…"
        value={texte}
        onChange={(e) => {
          setTexte(e.target.value);
          setOuvert(true);
        }}
        onFocus={() => setOuvert(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setTexte('');
            (e.target as HTMLInputElement).blur();
          }
          if (e.key === 'Enter') {
            const j = resultats.joueurs[0];
            const eq = resultats.equipes[0];
            if (eq) choisir({ page: 'equipe', id: eq.id });
            else if (j) choisir({ page: 'joueur', id: j.id });
          }
        }}
        aria-label="Chercher un joueur ou une équipe"
      />
      {ouvert && q.length >= 2 && (
        <div className="recherche-liste">
          {resultats.equipes.map((e) => (
            <button key={e.id} onClick={() => choisir({ page: 'equipe', id: e.id })}>
              <Logo equipe={e} taille={22} />
              <span>{nomComplet(e)}</span>
              <small>Équipe</small>
            </button>
          ))}
          {resultats.joueurs.map((j) => {
            const eq = equipeDe(j.equipeId);
            return (
              <button key={j.id} onClick={() => choisir({ page: 'joueur', id: j.id })}>
                <span className="recherche-note">{j.general}</span>
                <span>{j.nom}</span>
                <small>
                  {j.poste} · {eq ? eq.nom : 'Libre'}
                </small>
              </button>
            );
          })}
          {rien && <div className="recherche-vide">Aucun résultat</div>}
        </div>
      )}
    </div>
  );
}
