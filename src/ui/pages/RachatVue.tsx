import { useState } from 'react';
import {
  apportMinimum,
  capaciteGroupe,
  estProprietaire,
  etatRachats,
  nomEquipeVente,
  offreRachat,
  projetsExpansion,
  valeurFranchise,
  valeurPart,
  venteOuverte,
  type Vente,
} from '../../moteur/rachat';
import { viePerso } from '../../moteur/vieperso';
import { Carte, useJeu } from '../commun';

const G = (x: number) => `${(x / 1e9).toFixed(2).replace('.', ',')} G$`;
const M = (x: number) => `${Math.round(x / 1e6)} M$`;

/** Devenir propriétaire : rachat d'une franchise à vendre ou projet d'expansion. */
export function RachatFranchise() {
  const { ligue, actualiser } = useJeu();
  const [apport, setApport] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const e = etatRachats(ligue);
  const vp = viePerso(ligue);
  const c = ligue.coach;
  if (estProprietaire(ligue) && e.propriete) {
    const p = e.propriete;
    return (
      <Carte titre="Tu es propriétaire">
        <div className="stat-cle">
          <div>
            <strong>{G(valeurFranchise(ligue, p.equipeId))}</strong>
            <span>Valeur de la franchise</span>
          </div>
          <div>
            <strong>{(p.part * 100).toFixed(1).replace('.', ',')} %</strong>
            <span>Ta part</span>
          </div>
          <div>
            <strong>{M(valeurPart(ligue))}</strong>
            <span>Valeur de ta part</span>
          </div>
        </div>
        <p className="sous-titre">Propriétaire depuis {p.depuis} : tu diriges aussi le sportif, et personne ne peut te renvoyer.</p>
      </Carte>
    );
  }
  const a = Math.round(Number(apport.replace(',', '.')) * 1e6) || 0;
  const offres: Vente[] = [
    ...(venteOuverte(ligue) ? [venteOuverte(ligue)!] : []),
    ...(ligue.phase === 'intersaison' || ligue.phase === 'terminee' || ligue.phase === 'saison' ? projetsExpansion(ligue) : []),
  ];
  const passees = e.ventes
    .filter((v) => v.statut !== 'ouverte')
    .slice(-5)
    .reverse();
  return (
    <Carte titre="Devenir propriétaire">
      <p className="sous-titre">
        Rarement, un propriétaire met sa franchise en vente (l’été). Avec ton argent, ta réputation (au moins 60) et ta popularité, tu montes un groupe
        d’investisseurs : chaque dollar que tu apportes en attire environ {Math.round(capaciteGroupe(ligue, 1))}. Tu deviens alors propriétaire et GM.
      </p>
      {offres.length === 0 && <p>Aucune franchise n’est à vendre pour l’instant. Les ventes sont annoncées dans les actualités.</p>}
      {offres.map((v) => (
        <div key={v.equipeId} style={{ borderTop: '1px solid var(--bord, #333)', padding: '8px 0' }}>
          <strong>{nomEquipeVente(ligue, v)}</strong> {v.expansion ? '(projet d’expansion)' : `(vendue par ${v.vendeur})`} — prix {G(v.prix)}, apport minimum{' '}
          {M(apportMinimum(v.prix))}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 6 }}>
            <input value={apport} onChange={(x) => setApport(x.target.value)} placeholder="Ton apport (M$)" style={{ width: 140 }} inputMode="decimal" />
            <span className="sous-titre">
              Sur ton compte : {M(vp.argent)} · ton groupe réunirait {G(capaciteGroupe(ligue, a))}
            </span>
            <button
              className="btn btn-principal"
              disabled={a <= 0}
              onClick={async () => {
                const r = offreRachat(ligue, a, v.equipeId);
                setMessage({ ok: r.ok, texte: r.message });
                await actualiser();
              }}
            >
              Faire une offre
            </button>
          </div>
        </div>
      ))}
      {message && <p style={{ color: message.ok ? 'var(--vert, #3c3)' : 'var(--rouge, #e55)' }}>{message.texte}</p>}
      <p className="sous-titre">
        Ta réputation : {c.reputation} · popularité : {c.popularite}
      </p>
      {passees.length > 0 && (
        <>
          <h4>Dernières ventes</h4>
          <ul>
            {passees.map((v) => (
              <li key={v.saison + v.equipeId}>
                {v.saison} : {nomEquipeVente(ligue, v)} → {v.acheteur} ({G(v.prix)})
              </li>
            ))}
          </ul>
        </>
      )}
    </Carte>
  );
}
