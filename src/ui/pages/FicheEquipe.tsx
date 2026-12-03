import { useMemo } from 'react';
import { classementConference } from '../../moteur/classement';
import { choisirCinq } from '../../moteur/match';
import { effectif, equipeParId } from '../../moteur/saison';
import { profilJoueur } from '../../moteur/profils';
import { moyennes } from '../../moteur/stats';
import { Carte, Logo, Note, NomJoueur, f1, nomComplet, pct, useJeu } from '../commun';

export function FicheEquipe({ id }: { id: string }) {
  const { ligue, version, aller } = useJeu();
  const equipe = equipeParId(ligue, id);
  const joueurs = effectif(ligue, id);
  const cinq = new Set(choisirCinq(joueurs.filter((j) => !j.blessure)).map((j) => j.id));
  const ligne = useMemo(
    () => classementConference(ligue.equipes, Object.values(ligue.resultats), equipe.conference).find((l) => l.equipeId === id)!,
    [ligue, version, id, equipe.conference],
  );
  const top8 = joueurs.slice(0, 8);
  const force = top8.reduce((s, j) => s + j.general, 0) / Math.max(1, top8.length);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="ligne-actions">
        <select className="btn" value={id} onChange={(e) => aller({ page: 'equipe', id: e.target.value })}>
          {[...ligue.equipes]
            .sort((a, b) => a.ville.localeCompare(b.ville))
            .map((e) => (
              <option key={e.id} value={e.id}>
                {e.ville} {e.nom}
              </option>
            ))}
        </select>
      </div>
      <Carte>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <Logo equipe={equipe} taille={56} />
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0 }}>{nomComplet(equipe)}</h1>
            <div className="sous-titre">
              Conférence {equipe.conference} · Division {equipe.division}
            </div>
          </div>
          <div className="stat-cle">
            <div>
              <strong>
                {ligne.v}-{ligne.d}
              </strong>
              <span>Bilan</span>
            </div>
            <div>
              <strong>{ligne.rang}e</strong>
              <span>Conférence</span>
            </div>
            <div>
              <strong>
                <Note valeur={force} />
              </strong>
              <span>Force (8 meilleurs)</span>
            </div>
          </div>
        </div>
      </Carte>
      <Carte titre="Effectif">
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Joueur</th>
                <th>Poste</th>
                <th>Âge</th>
                <th className="masque-mobile">Taille</th>
                <th>Note</th>
                <th>Pot.</th>
                <th className="gauche masque-mobile">Profil</th>
                <th className="gauche">État</th>
                <th>MJ</th>
                <th>Min</th>
                <th>Pts</th>
                <th>Rbd</th>
                <th>Pd</th>
                <th className="masque-mobile">Int</th>
                <th className="masque-mobile">Ctr</th>
                <th className="masque-mobile">TR%</th>
                <th className="masque-mobile">3P%</th>
              </tr>
            </thead>
            <tbody>
              {joueurs.map((j) => {
                const s = ligue.stats.saison[j.id];
                const m = s ? moyennes(s) : null;
                return (
                  <tr key={j.id} className="cliquable" onClick={() => aller({ page: 'joueur', id: j.id })}>
                    <td className="gauche">
                      <NomJoueur id={j.id} /> {cinq.has(j.id) && <span className="badge orange">5</span>}
                    </td>
                    <td>{j.poste}</td>
                    <td>{j.age}</td>
                    <td className="masque-mobile">{(j.taille / 100).toFixed(2).replace('.', ',')} m</td>
                    <td>
                      <Note valeur={j.general} />
                    </td>
                    <td>
                      <Note valeur={j.potentiel} />
                    </td>
                    <td className="gauche masque-mobile sous-titre">
                      {profilJoueur(j).archetype}
                      {j.rookie && <span className="badge" style={{ marginLeft: 6 }}>R</span>}
                    </td>
                    <td className="gauche">
                      {j.blessure ? (
                        <span className="badge rouge" title={j.blessure.nom}>
                          Blessé {j.blessure.joursRestants} j
                        </span>
                      ) : j.forme >= 3 ? (
                        <span className="badge vert">En forme</span>
                      ) : j.forme <= -3 ? (
                        <span className="badge">Méforme</span>
                      ) : (
                        ''
                      )}
                    </td>
                    <td>{m?.mj ?? 0}</td>
                    <td>{m ? f1(m.min) : '–'}</td>
                    <td>{m ? f1(m.pts) : '–'}</td>
                    <td>{m ? f1(m.reb) : '–'}</td>
                    <td>{m ? f1(m.ast) : '–'}</td>
                    <td className="masque-mobile">{m ? f1(m.stl) : '–'}</td>
                    <td className="masque-mobile">{m ? f1(m.blk) : '–'}</td>
                    <td className="masque-mobile">{m ? pct(m.fgPct) : '–'}</td>
                    <td className="masque-mobile">{m ? pct(m.tpPct) : '–'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="ligne-actions">
          <button className="btn" onClick={() => aller({ page: 'editeur', equipe: id })}>
            Modifier les notes de l'équipe
          </button>
        </div>
        <p className="sous-titre">« R » : rookie. « 5 » : cinq de départ actuel (choisi automatiquement ; les tactiques arrivent à l'étape 3).</p>
      </Carte>
    </div>
  );
}
