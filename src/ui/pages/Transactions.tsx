import { useState } from 'react';
import { formaterMillions } from '../../moteur/contrats';
import type { TypeTransaction } from '../../moteur/intersaison';
import { nomSaison } from '../../moteur/saison';
import { Carte, NomEquipe, NomJoueur, Note, useJeu } from '../commun';

const LIBELLES: Record<TypeTransaction, string> = {
  signature: 'Signature',
  prolongation: 'Prolongation',
  depart: 'Départ',
  retraite: 'Retraite',
  draft: 'Draft',
  trade: 'Échange',
  coupe: 'Coupé',
  expansion: 'Expansion',
};
const COULEURS: Partial<Record<TypeTransaction, string>> = { signature: 'vert', prolongation: 'vert', depart: 'rouge', retraite: 'orange' };

export function Transactions() {
  const { ligue } = useJeu();
  const [filtre, setFiltre] = useState<'toutes' | 'mienne'>('toutes');
  const [type, setType] = useState<TypeTransaction | ''>('');
  const liste = [...ligue.transactions]
    .reverse()
    .filter((t) => (filtre === 'mienne' ? t.equipeId === ligue.equipeJoueur : true))
    .filter((t) => (type ? t.type === type : true))
    .slice(0, 300);
  const libres = Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === 'FA')
    .sort((a, b) => b.general - a.general);
  const retraites = [...ligue.retraites].reverse().slice(0, 40);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre="Transactions">
        <div className="ligne-actions">
          <select className="btn" value={filtre} onChange={(e) => setFiltre(e.target.value as 'toutes' | 'mienne')}>
            <option value="toutes">Toute la ligue</option>
            <option value="mienne">Mon équipe</option>
          </select>
          <select className="btn" value={type} onChange={(e) => setType(e.target.value as TypeTransaction | '')}>
            <option value="">Tous les types</option>
            {Object.entries(LIBELLES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        {liste.length === 0 ? (
          <div className="vide">Aucune transaction pour l'instant. Les mouvements ont lieu pendant l'intersaison.</div>
        ) : (
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Saison</th>
                  <th className="gauche">Type</th>
                  <th className="gauche">Joueur</th>
                  <th className="gauche">Équipe</th>
                  <th>Contrat</th>
                </tr>
              </thead>
              <tbody>
                {liste.map((t, i) => (
                  <tr key={i}>
                    <td className="gauche sous-titre">{nomSaison(t.saison)}</td>
                    <td className="gauche">
                      <span className={`badge ${COULEURS[t.type] ?? ''}`}>{LIBELLES[t.type]}</span>
                    </td>
                    <td className="gauche">{ligue.joueurs[t.joueurId] ? <NomJoueur id={t.joueurId} /> : t.nom}</td>
                    <td className="gauche">
                      <NomEquipe id={t.equipeId} court />
                    </td>
                    <td>{t.salaire ? `${formaterMillions(t.salaire)} × ${t.annees} an${(t.annees ?? 1) > 1 ? 's' : ''}` : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Carte>
      <Carte titre={`Agents libres (${libres.length})`}>
        {libres.length === 0 ? (
          <div className="vide">Aucun agent libre.</div>
        ) : (
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Joueur</th>
                  <th>Poste</th>
                  <th>Âge</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {libres.slice(0, 50).map((j) => (
                  <tr key={j.id}>
                    <td className="gauche">
                      <NomJoueur id={j.id} />
                    </td>
                    <td>{j.poste}</td>
                    <td>{j.age}</td>
                    <td>
                      <Note valeur={j.general} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="sous-titre">Bientôt : tu pourras négocier toi-même avec les agents libres (salaire, durée, options, rôle).</p>
      </Carte>
      {retraites.length > 0 && (
        <Carte titre="Retraites">
          <ul className="liste-simple">
            {retraites.map((r) => (
              <li key={r.joueurId}>
                <strong>{r.nom}</strong> ({r.age} ans, note {r.general}) — {nomSaison(r.saison)}
              </li>
            ))}
          </ul>
        </Carte>
      )}
    </div>
  );
}
