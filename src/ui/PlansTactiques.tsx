import { LIGUE_DEV } from '../moteur/marque';
import { useState } from 'react';
import { PLANS_MAX, absentsDuPlan, chargerPlan, enregistrerPlan, planIdentique, plansTactiques, supprimerPlan } from '../moteur/plansTactiques';
import { formaterDate } from '../moteur/saison';
import { LIBELLES, type Tactique } from '../moteur/tactiques';
import { Carte, useJeu } from './commun';

const resume = (t: Tactique) =>
  [
    LIBELLES.rythme[t.rythme].split(' (')[0],
    LIBELLES.attaque[t.attaque].split(' (')[0],
    LIBELLES.defense[t.defense].split(' (')[0],
    t.cinq?.length ? 'cinq choisi' : 'cinq auto',
    t.minutes ? 'minutes réglées' : 'minutes auto',
  ].join(' · ');

/** Mes plans de jeu : enregistrer la tactique actuelle (réglages, cinq, minutes, fin de match) et la recharger en un clic. */
export function PlansTactiques({ tactique }: { tactique: Tactique }) {
  const { ligue, actualiser } = useJeu();
  const plans = plansTactiques(ligue);
  const [nom, setNom] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const agir = async (r: { message: string }) => {
    setMessage(r.message);
    await actualiser();
  };
  const actif = plans.find((p) => p.nom === ligue.planActif);
  return (
    <Carte titre="💾 Mes plans de jeu">
      <p className="sous-titre" style={{ marginTop: 0 }}>
        Enregistre ta tactique actuelle (réglages, cinq de départ, minutes, fin de match) sous un nom, puis recharge-la en un clic selon l’adversaire.
        {actif && (
          <>
            {' '}
            Plan en cours : <strong>{actif.nom}</strong>
            {!planIdentique(ligue, actif) && ' (modifié depuis)'}.
          </>
        )}
      </p>
      <div className="ligne-actions">
        <input
          className="saisie"
          placeholder="Nom du plan (ex. Contre les gros)"
          value={nom}
          maxLength={40}
          onChange={(e) => setNom(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && nom.trim() && agir(enregistrerPlan(ligue, nom, tactique)).then(() => setNom(''))}
          style={{ flex: 1, minWidth: 180 }}
        />
        <button
          className="btn btn-principal"
          disabled={!nom.trim()}
          onClick={async () => {
            await agir(enregistrerPlan(ligue, nom, tactique));
            setNom('');
          }}
        >
          Enregistrer
        </button>
        {actif && (
          <button className="btn" onClick={() => agir(enregistrerPlan(ligue, actif.nom, tactique))} title="Remplacer ce plan par la tactique actuelle">
            Mettre à jour « {actif.nom} »
          </button>
        )}
      </div>
      {message && <p className="sous-titre">{message}</p>}
      {plans.length > 0 ? (
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Plan</th>
                <th className="gauche">Contenu</th>
                <th>Enregistré</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {plans.map((p) => {
                const absents = absentsDuPlan(ligue, p);
                return (
                  <tr key={p.nom} style={p.nom === ligue.planActif ? { background: 'var(--accent-doux, rgba(255,140,0,.12))' } : undefined}>
                    <td className="gauche">
                      <strong>{p.nom}</strong>
                      {absents.length > 0 && (
                        <div className="sous-titre">
                          ⚠ {absents.length} joueur{absents.length > 1 ? 's' : ''} indisponible(s) (parti ou en {LIGUE_DEV})
                        </div>
                      )}
                    </td>
                    <td className="gauche sous-titre">{resume(p.tactique)}</td>
                    <td className="sous-titre">{p.saison === ligue.saison ? formaterDate(ligue, p.jour) : `saison ${p.saison}`}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="btn btn-principal" onClick={() => agir(chargerPlan(ligue, p.nom))}>
                        Charger
                      </button>{' '}
                      <button
                        className="btn"
                        title="Supprimer"
                        onClick={() => {
                          if (confirm(`Supprimer le plan « ${p.nom} » ?`)) {
                            supprimerPlan(ligue, p.nom);
                            agir({ message: `Plan « ${p.nom} » supprimé.` });
                          }
                        }}
                      >
                        🗑
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="sous-titre">Aucun plan pour l’instant.</p>
      )}
      <p className="sous-titre">
        {plans.length}/{PLANS_MAX} plans. Un joueur parti ou envoyé en {LIGUE_DEV} est retiré au chargement et le staff complète automatiquement.
      </p>
    </Carte>
  );
}

/** Sélecteur compact (avant-match) : charger un plan sans quitter la page. */
export function ChoixPlanRapide() {
  const { ligue, actualiser } = useJeu();
  const plans = plansTactiques(ligue);
  const [message, setMessage] = useState<string | null>(null);
  if (!plans.length) return null;
  return (
    <div className="ligne-actions" style={{ marginTop: 8 }}>
      <span className="sous-titre">💾 Plan de jeu pour ce match :</span>
      <select
        className="btn"
        value={plans.some((p) => p.nom === ligue.planActif) ? ligue.planActif : ''}
        onChange={async (e) => {
          if (!e.target.value) return;
          setMessage(chargerPlan(ligue, e.target.value).message);
          await actualiser();
        }}
      >
        <option value="">— choisir —</option>
        {plans.map((p) => (
          <option key={p.nom} value={p.nom}>
            {p.nom}
          </option>
        ))}
      </select>
      {message && <span className="sous-titre">{message}</span>}
    </div>
  );
}
