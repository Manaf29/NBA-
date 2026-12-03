import { useState } from 'react';
import {
  APPARENCES,
  ATTRIBUTS_COACH,
  BASE_ATTRIBUT,
  LIBELLE_PASSE,
  MAX_ATTRIBUT,
  POINTS_A_REPARTIR,
  REPUTATION_PASSE,
  creerCoach,
  libelleReputation,
  type AttributCoach,
  type Coach,
  type Passe,
} from '../moteur/coach';

const PAYS = ['FR', 'BE', 'CH', 'CA', 'US', 'SN', 'CM', 'CI', 'MA', 'DZ', 'TN', 'ES', 'RS', 'GR', 'DE', 'IT', 'AU', 'BR', 'GB', 'HT'];

function nomPays(code: string): string {
  try {
    return new Intl.DisplayNames(['fr'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Création du coach façon FM : identité, passé (réputation de départ) et points d'attributs. */
export function CreationCoach({ equipe, occupe, onValider, onAnnuler }: { equipe: string; occupe: boolean; onValider: (c: Coach) => void; onAnnuler: () => void }) {
  const [nom, setNom] = useState('');
  const [nationalite, setNationalite] = useState('FR');
  const [age, setAge] = useState(40);
  const [apparence, setApparence] = useState(APPARENCES[0]);
  const [passe, setPasse] = useState<Passe>('assistant');
  const [attributs, setAttributs] = useState<Record<AttributCoach, number>>({
    tactique: BASE_ATTRIBUT + 20,
    motivation: BASE_ATTRIBUT + 20,
    developpement: BASE_ATTRIBUT + 20,
    negociation: BASE_ATTRIBUT + 20,
    detection: BASE_ATTRIBUT + 20,
  });
  const utilises = Object.values(attributs).reduce((a, b) => a + b - BASE_ATTRIBUT, 0);
  const restants = POINTS_A_REPARTIR - utilises;

  const changer = (cle: AttributCoach, delta: number) => {
    const v = attributs[cle] + delta;
    if (v < BASE_ATTRIBUT || v > MAX_ATTRIBUT) return;
    if (delta > 0 && restants < delta) return;
    setAttributs({ ...attributs, [cle]: v });
  };

  return (
    <section className="carte">
      <h2>Crée ton coach</h2>
      <p className="sous-titre" style={{ marginTop: 0 }}>
        Tu es GM et head coach des {equipe}. Tu es diplômé dans tous les cas : ton passé fixe seulement ta réputation de départ.
      </p>
      <div className="grille-tactique">
        <label className="champ-tactique">
          <span>Nom</span>
          <input className="saisie" value={nom} placeholder="Ton nom de coach" onChange={(e) => setNom(e.target.value)} />
        </label>
        <label className="champ-tactique">
          <span>Nationalité</span>
          <select className="btn" value={nationalite} onChange={(e) => setNationalite(e.target.value)}>
            {PAYS.map((p) => (
              <option key={p} value={p}>
                {nomPays(p)}
              </option>
            ))}
          </select>
        </label>
        <label className="champ-tactique">
          <span>Âge</span>
          <input className="saisie" type="number" min={28} max={75} value={age} onChange={(e) => setAge(Math.max(28, Math.min(75, Number(e.target.value) || 40)))} />
        </label>
        <div className="champ-tactique">
          <span>Apparence</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {APPARENCES.map((a) => (
              <button key={a} className={`btn ${a === apparence ? 'btn-principal' : ''}`} style={{ fontSize: 20, padding: '2px 8px' }} onClick={() => setApparence(a)}>
                {a}
              </button>
            ))}
          </div>
        </div>
        <label className="champ-tactique">
          <span>Passé</span>
          <select className="btn" value={passe} onChange={(e) => setPasse(e.target.value as Passe)}>
            {(Object.keys(LIBELLE_PASSE) as Passe[]).map((p) => (
              <option key={p} value={p}>
                {LIBELLE_PASSE[p]}
              </option>
            ))}
          </select>
          <small className="sous-titre">
            Réputation de départ : {REPUTATION_PASSE[passe]}/100 ({libelleReputation(REPUTATION_PASSE[passe])})
          </small>
        </label>
      </div>
      <h3>
        Attributs <span className="sous-titre">— {restants} point{restants > 1 ? 's' : ''} à répartir</span>
      </h3>
      <div style={{ display: 'grid', gap: 8 }}>
        {ATTRIBUTS_COACH.map((a) => (
          <div key={a.cle} className="attribut-coach">
            <div>
              <strong>{a.nom}</strong>
              <div className="sous-titre">{a.effet}</div>
            </div>
            <div className="champ-note">
              <button className="btn" onClick={() => changer(a.cle, -5)}>
                −
              </button>
              <strong style={{ minWidth: 34, textAlign: 'center' }}>{attributs[a.cle]}</strong>
              <button className="btn" onClick={() => changer(a.cle, 5)} disabled={restants < 5 || attributs[a.cle] >= MAX_ATTRIBUT}>
                +
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="ligne-actions" style={{ marginTop: 16 }}>
        <button
          className="btn btn-principal"
          disabled={occupe || !nom.trim()}
          onClick={() => onValider(creerCoach({ nom: nom.trim(), nationalite, age, apparence, passe, attributs }))}
        >
          Commencer la partie
        </button>
        <button className="btn" onClick={onAnnuler}>
          Changer d'équipe
        </button>
        {!nom.trim() && <span className="sous-titre">Donne un nom à ton coach.</span>}
      </div>
    </section>
  );
}
