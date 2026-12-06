import { useMemo, useState } from 'react';
import type { EvolutionJoueur } from '../../moteur/progression';
import { nomSaison } from '../../moteur/saison';
import { Carte, NomEquipe, NomJoueur, Note, Potentiel, useJeu } from '../commun';

function Ecart({ e }: { e: EvolutionJoueur }) {
  const d = e.apres - e.avant;
  const couleur = d > 0 ? 'var(--vert)' : d < 0 ? 'var(--rouge)' : 'var(--texte-2)';
  return <strong style={{ color: couleur }}>{d > 0 ? `+${d}` : d === 0 ? '=' : d}</strong>;
}

function Tableau({ liste }: { liste: EvolutionJoueur[] }) {
  const { ligue } = useJeu();
  if (!liste.length) return <div className="vide">Personne.</div>;
  return (
    <div className="table-defile">
      <table>
        <thead>
          <tr>
            <th className="gauche">Joueur</th>
            <th className="gauche masque-mobile">Équipe</th>
            <th>Âge</th>
            <th>Avant</th>
            <th>Après</th>
            <th>±</th>
            <th>Pot.</th>
            <th className="gauche masque-mobile">Pourquoi</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((e) => (
            <tr key={e.joueurId}>
              <td className="gauche">
                <NomJoueur id={e.joueurId} />
              </td>
              <td className="gauche masque-mobile">
                <NomEquipe id={e.equipeId} court />
              </td>
              <td>{e.age}</td>
              <td>
                <Note valeur={e.avant} />
              </td>
              <td>
                <Note valeur={e.apres} />
              </td>
              <td>
                <Ecart e={e} />
              </td>
              <td>{ligue.joueurs[e.joueurId] ? <Potentiel j={ligue.joueurs[e.joueurId]} /> : <Note valeur={e.potApres} />}</td>
              <td className="gauche masque-mobile sous-titre">{e.raison}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Evolutions() {
  const { ligue } = useJeu();
  const bilans = ligue.evolutions;
  const [choix, setChoix] = useState(bilans.length - 1);
  const [equipe, setEquipe] = useState('');
  const miens = equipe !== '';
  const setMiens = (m: boolean) => setEquipe(m ? ligue.equipeJoueur : '');
  const bilan = bilans[choix];
  const donnees = useMemo(() => {
    if (!bilan) return null;
    const l = bilan.entrees.filter((e) => !equipe || e.equipeId === equipe);
    const tries = [...l].sort((a, b) => b.apres - b.avant - (a.apres - a.avant) || b.apres - a.apres);
    return {
      progres: tries.filter((e) => e.apres > e.avant).slice(0, miens ? 99 : 25),
      declins: [...tries]
        .reverse()
        .filter((e) => e.apres < e.avant)
        .slice(0, miens ? 99 : 25),
      stables: tries.filter((e) => e.apres === e.avant),
    };
  }, [bilan, equipe, miens]);

  if (!bilan || !donnees)
    return (
      <Carte titre="Progressions et déclins">
        <div className="vide">Les joueurs progressent ou déclinent à l'intersaison. Le bilan apparaîtra ici à la fin de la saison.</div>
      </Carte>
    );

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte
        classe={equipe === ligue.equipeJoueur ? 'sans-surlignage' : undefined}
        titre={`Intersaison ${nomSaison(bilan.saison)} → ${nomSaison(bilan.saison + 1)} : progressions et déclins`}
      >
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Chaque été, les joueurs évoluent selon leur âge, leur temps de jeu, leur travail à l'entraînement, leur saison et leur potentiel. Un jeune qui joue et
          bosse progresse vite ; un vétéran qui domine encore décline peu.
        </p>
        <div className="ligne-actions" style={{ flexWrap: 'wrap' }}>
          <button className={`btn ${!miens ? 'btn-principal' : ''}`} onClick={() => setMiens(false)}>
            Toute la ligue
          </button>
          <button className={`btn ${equipe === ligue.equipeJoueur ? 'btn-principal' : ''}`} onClick={() => setMiens(true)}>
            Mon équipe
          </button>
          <select className="btn" value={equipe} onChange={(e) => setEquipe(e.target.value)}>
            <option value="">Une autre équipe…</option>
            {[...ligue.equipes]
              .sort((a, b) => a.ville.localeCompare(b.ville))
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.ville} {e.nom}
                </option>
              ))}
          </select>
          {bilans.length > 1 && (
            <select className="btn" value={choix} onChange={(e) => setChoix(Number(e.target.value))}>
              {bilans.map((b, i) => (
                <option key={b.saison} value={i}>
                  Été {nomSaison(b.saison)}
                </option>
              ))}
            </select>
          )}
        </div>
      </Carte>
      <Carte titre={`📈 Ceux qui ont progressé${miens ? '' : ' (top 25)'}`}>
        <Tableau liste={donnees.progres} />
      </Carte>
      <Carte titre={`📉 Ceux qui ont décliné${miens ? '' : ' (top 25)'}`}>
        <Tableau liste={donnees.declins} />
      </Carte>
      {miens && donnees.stables.length > 0 && (
        <Carte titre="Stables">
          <Tableau liste={donnees.stables} />
        </Carte>
      )}
    </div>
  );
}
