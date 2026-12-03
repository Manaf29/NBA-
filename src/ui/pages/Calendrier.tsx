import { useState } from 'react';
import { formaterDate, matchsDuJour } from '../../moteur/saison';
import { Carte, LigneMatch, useJeu } from '../commun';

export function Calendrier({ jourInitial }: { jourInitial?: number }) {
  const { ligue } = useJeu();
  const [mode, setMode] = useState<'jour' | 'equipe'>('jour');
  const dernierJourJoue = Math.max(0, ligue.jour - 1);
  const [jour, setJour] = useState(jourInitial ?? (ligue.phase === 'terminee' ? dernierJourJoue : ligue.jour));
  const [equipe, setEquipe] = useState(ligue.equipeJoueur);
  const jours = [...new Set(ligue.calendrier.map((m) => m.jour))].sort((a, b) => a - b);

  const deplacer = (sens: 1 | -1) => {
    const autres = sens > 0 ? jours.filter((j) => j > jour) : jours.filter((j) => j < jour).reverse();
    if (autres.length) setJour(autres[0]);
  };

  const matchs = matchsDuJour(ligue, jour);
  const calEquipe = ligue.calendrier.filter((m) => m.domicile === equipe || m.exterieur === equipe).sort((a, b) => a.jour - b.jour);

  return (
    <div>
      <div className="onglets">
        <button className={`btn ${mode === 'jour' ? 'actif' : ''}`} onClick={() => setMode('jour')}>
          Par jour
        </button>
        <button className={`btn ${mode === 'equipe' ? 'actif' : ''}`} onClick={() => setMode('equipe')}>
          Par équipe
        </button>
      </div>
      {mode === 'jour' ? (
        <Carte
          titre={formaterDate(ligue, jour)}
          actions={
            <div className="barre-sim">
              <button className="btn" onClick={() => deplacer(-1)}>
                ◀
              </button>
              <button className="btn" onClick={() => setJour(ligue.phase === 'terminee' ? dernierJourJoue : ligue.jour)}>
                Aujourd'hui
              </button>
              <button className="btn" onClick={() => deplacer(1)}>
                ▶
              </button>
            </div>
          }
        >
          {matchs.length === 0 && <div className="vide">Pas de match ce jour-là.</div>}
          <div className="grille" style={{ gap: 8 }}>
            {matchs.map((m) => (
              <LigneMatch key={m.id} dom={m.domicile} ext={m.exterieur} resultat={ligue.resultats[m.id]} />
            ))}
          </div>
        </Carte>
      ) : (
        <Carte
          titre="Calendrier de l'équipe"
          actions={
            <select className="btn" value={equipe} onChange={(e) => setEquipe(e.target.value)}>
              {[...ligue.equipes]
                .sort((a, b) => a.ville.localeCompare(b.ville))
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.ville} {e.nom}
                  </option>
                ))}
            </select>
          }
        >
          <div className="grille" style={{ gap: 8 }}>
            {calEquipe.map((m) => (
              <LigneMatch key={m.id} dom={m.domicile} ext={m.exterieur} resultat={ligue.resultats[m.id]} etiquette={formaterDate(ligue, m.jour, true)} />
            ))}
          </div>
        </Carte>
      )}
    </div>
  );
}
