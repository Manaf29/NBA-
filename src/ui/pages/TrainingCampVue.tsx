import { useState } from 'react';
import {
  CLUBS,
  INFOS_LIEU,
  campPossible,
  invitables,
  organiserCamp,
  salaireInvite,
  signerInvite,
  type Lieu,
  type TrainingCamp,
} from '../../moteur/trainingcamp';
import { nomSaison } from '../../moteur/saison';
import { Carte, NomJoueur, Note, Potentiel, useJeu } from '../commun';

/** Silhouettes très simplifiées des continents (carte 1000 × 500). */
const FORMES: { lieu: Lieu; d: string; x: number; y: number }[] = [
  { lieu: 'domicile', d: 'M90 90 Q180 40 300 70 Q350 120 320 190 Q280 250 220 260 Q150 240 110 190 Q70 140 90 90 Z', x: 205, y: 160 },
  { lieu: 'ameriqueSud', d: 'M250 280 Q320 270 350 320 Q360 380 320 440 Q290 470 275 430 Q255 370 250 280 Z', x: 305, y: 365 },
  { lieu: 'europe', d: 'M450 70 Q520 50 580 80 Q590 130 560 160 Q500 175 460 150 Q430 110 450 70 Z', x: 515, y: 115 },
  { lieu: 'afrique', d: 'M470 190 Q560 180 600 230 Q610 300 570 370 Q540 410 515 380 Q480 300 470 190 Z', x: 540, y: 285 },
  { lieu: 'asie', d: 'M610 60 Q760 40 880 90 Q900 160 840 220 Q740 240 660 200 Q600 140 610 60 Z', x: 750, y: 140 },
  { lieu: 'oceanie', d: 'M780 330 Q860 310 910 350 Q920 400 870 420 Q800 425 780 390 Q765 360 780 330 Z', x: 845, y: 375 },
];

function Carte_monde({ lieu, choisir }: { lieu: Lieu; choisir: (l: Lieu) => void }) {
  return (
    <svg viewBox="0 0 1000 500" className="carte-monde" role="img" aria-label="Carte du monde : choisis où organiser ton camp">
      <rect x="0" y="0" width="1000" height="500" rx="16" className="ocean" />
      {FORMES.map((f) => (
        <g key={f.lieu} className={`continent ${lieu === f.lieu ? 'choisi' : ''}`} onClick={() => choisir(f.lieu)} style={{ cursor: 'pointer' }}>
          <path d={f.d} />
          <text x={f.x} y={f.y} textAnchor="middle">
            {INFOS_LIEU[f.lieu].emoji} {f.lieu === 'domicile' ? 'Chez toi' : INFOS_LIEU[f.lieu].nom}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Resultat({ c }: { c: TrainingCamp }) {
  const { ligue, actualiser } = useJeu();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Carte titre={`${INFOS_LIEU[c.lieu].emoji} Training camp ${nomSaison(c.saison)} : ${INFOS_LIEU[c.lieu].nom}`}>
      {c.matchs.length > 0 && (
        <ul className="liste-simple">
          {c.matchs.map((m) => (
            <li key={m.club}>
              {m.pour > m.contre ? '✅' : '❌'} {m.pour}-{m.contre} contre <strong>{m.nom}</strong>
            </li>
          ))}
        </ul>
      )}
      <ul className="liste-simple">
        {c.bilan.map((b, i) => (
          <li key={i} className="sous-titre">
            {b}
          </li>
        ))}
      </ul>
      {c.invites.length > 0 && (
        <>
          <h3>Joueurs à l’essai</h3>
          {message && <div className="erreur">{message}</div>}
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Joueur</th>
                  <th>Note</th>
                  <th>Potentiel réel</th>
                  <th className="gauche">Avis du staff</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {c.invites.map((i) => {
                  const j = ligue.joueurs[i.joueurId];
                  return (
                    <tr key={i.joueurId}>
                      <td className="gauche">{j ? <NomJoueur id={i.joueurId} /> : i.nom}</td>
                      <td>{j && <Note valeur={j.general} />}</td>
                      <td>{j && <Potentiel j={j} />}</td>
                      <td className="gauche sous-titre">{i.impression}</td>
                      <td>
                        {j?.equipeId === 'FA' && ligue.phase === 'intersaison' ? (
                          <button
                            className="btn"
                            onClick={async () => {
                              setMessage(signerInvite(ligue, i.joueurId));
                              await actualiser();
                            }}
                          >
                            Signer 1 an ({(salaireInvite(ligue, i.joueurId) / 1e6).toFixed(1).replace('.', ',')} M$)
                          </button>
                        ) : j?.equipeId === ligue.equipeJoueur ? (
                          <span className="sous-titre">Signé</span>
                        ) : (
                          <span className="sous-titre">Parti</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Carte>
  );
}

export function TrainingCampVue() {
  const { ligue, actualiser } = useJeu();
  const [lieu, setLieu] = useState<Lieu>('europe');
  const [clubs, setClubs] = useState<string[]>([]);
  const [invites, setInvites] = useState<string[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const refus = campPossible(ligue);
  const camps = [...(ligue.camps ?? [])].reverse();
  const actuel = camps.find((c) => c.saison === ligue.saison);

  const basculer = (liste: string[], id: string, max: number) =>
    liste.includes(id) ? liste.filter((x) => x !== id) : liste.length < max ? [...liste, id] : liste;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {!refus && (
        <>
          <Carte titre="🏕️ Training camp">
            <p className="sous-titre">
              À la fin de l’été, prépare la saison chez toi (sereinement, sans voyage) ou pars en tournée : le groupe se soude, la franchise gagne des fans, les
              joueurs du continent jouent devant leur public, mais le voyage fatigue. Choisis une destination sur la carte.
            </p>
            <Carte_monde
              lieu={lieu}
              choisir={(l) => {
                setLieu(l);
                setClubs([]);
              }}
            />
          </Carte>
          {lieu !== 'domicile' && (
            <Carte titre={`${INFOS_LIEU[lieu].emoji} Adversaires en ${INFOS_LIEU[lieu].nom} : choisis 3 ou 4 clubs (${clubs.length}/4)`}>
              <div className="choix-clubs">
                {CLUBS[lieu].map((c) => (
                  <button key={c.id} className={`btn ${clubs.includes(c.id) ? 'btn-principal' : ''}`} onClick={() => setClubs(basculer(clubs, c.id, 4))}>
                    {c.nom}{' '}
                    <span className="sous-titre">
                      · {c.pays} · niveau {c.niveau}
                    </span>
                  </button>
                ))}
              </div>
            </Carte>
          )}
          {erreur && <div className="erreur">{erreur}</div>}
          <div className="ligne-actions">
            <button
              className="btn btn-principal"
              disabled={lieu !== 'domicile' && clubs.length < 3}
              onClick={async () => {
                const r = organiserCamp(ligue, lieu, clubs, invites);
                setErreur(r.erreur ?? null);
                await actualiser();
              }}
            >
              {lieu === 'domicile' ? 'Lancer le camp à domicile' : `Partir en tournée en ${INFOS_LIEU[lieu].nom}`}
              {invites.length ? ` avec ${invites.length} invité${invites.length > 1 ? 's' : ''}` : ' (sans invité)'}
            </button>
            {lieu !== 'domicile' && clubs.length < 3 && <span className="sous-titre">Choisis d’abord 3 ou 4 clubs à affronter.</span>}
          </div>
          <Carte titre={`🧪 Agents libres à tester — facultatif (${invites.length}/3)`}>
            <details>
              <summary className="btn">Voir les agents libres à inviter</summary>

              <p className="sous-titre">
                Rien d’obligatoire : tu peux partir sans inviter personne. Si un agent libre t’intéresse, invite-en jusqu’à trois ; au camp, ton staff découvre
                leur vrai potentiel, et tu pourras les signer pour un an à 90 % de leur demande.
              </p>
              <div className="table-defile" style={{ maxHeight: 320 }}>
                <table>
                  <thead>
                    <tr>
                      <th></th>
                      <th className="gauche">Joueur</th>
                      <th>Poste</th>
                      <th>Âge</th>
                      <th>Note</th>
                      <th>Potentiel estimé</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invitables(ligue).map((j) => (
                      <tr key={j.id}>
                        <td>
                          <input type="checkbox" checked={invites.includes(j.id)} onChange={() => setInvites(basculer(invites, j.id, 3))} />
                        </td>
                        <td className="gauche">
                          <NomJoueur id={j.id} />
                        </td>
                        <td>{j.poste}</td>
                        <td>{j.age}</td>
                        <td>
                          <Note valeur={j.general} />
                        </td>
                        <td>
                          <Potentiel j={j} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </Carte>
        </>
      )}
      {actuel && <Resultat c={actuel} />}
      {refus && !actuel && <Carte titre="🏕️ Training camp">{refus}</Carte>}
      {camps
        .filter((c) => c !== actuel)
        .slice(0, 3)
        .map((c) => (
          <Resultat key={c.saison} c={c} />
        ))}
    </div>
  );
}
