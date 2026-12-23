import { useState } from 'react';
import { formaterMillions } from '../../moteur/contrats';
import type { Transaction, TypeTransaction } from '../../moteur/intersaison';
import { nomSaison } from '../../moteur/saison';
import { Carte, Logo, NomEquipe, NomJoueur, dateSaison, useJeu, useEtatVue } from '../commun';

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
  const [filtre, setFiltre] = useEtatVue<'toutes' | 'mienne'>('filtre', 'toutes');
  const [type, setType] = useState<TypeTransaction | ''>('');
  const moi = ligue.equipeJoueur;
  const concerne = (t: Transaction) => t.equipeId === moi || t.echange?.equipeA === moi || t.echange?.equipeB === moi;
  // Un échange est inscrit une fois par joueur : on n'en garde qu'une ligne (même texte, même saison).
  const vus = new Set<string>();
  const liste = [...ligue.transactions]
    .reverse()
    .filter((t) => (filtre === 'mienne' ? concerne(t) : true))
    .filter((t) => (type ? t.type === type : true))
    .filter((t) => {
      if (t.type !== 'trade') return true;
      const k = `${t.saison}|${t.texte}`;
      if (vus.has(k)) return false;
      vus.add(k);
      return true;
    })
    .slice(0, 300);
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
          <div className="vide">Aucune transaction pour l'instant.</div>
        ) : (
          <div className="fil-transactions">
            {liste.map((t, i) =>
              t.type === 'trade' ? (
                <CarteEchange key={i} t={t} />
              ) : (
                <div key={i} className="ligne-transaction">
                  <span className={`badge ${COULEURS[t.type] ?? ''}`}>{LIBELLES[t.type]}</span>
                  <span className="sous-titre">{nomSaison(t.saison)}</span>
                  {t.equipeId !== 'FA' && <NomEquipe id={t.equipeId} court />}
                  <span style={{ flex: 1 }}>
                    {ligue.joueurs[t.joueurId] ? <NomJoueur id={t.joueurId} /> : <strong>{t.nom}</strong>}
                    <span className="sous-titre"> — {t.texte}</span>
                  </span>
                  {t.salaire ? (
                    <span className="sous-titre">
                      {formaterMillions(t.salaire)} × {t.annees} an{(t.annees ?? 1) > 1 ? 's' : ''}
                    </span>
                  ) : null}
                </div>
              ),
            )}
          </div>
        )}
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

/** Un échange : ce que chaque équipe reçoit, côte à côte. */
function CarteEchange({ t }: { t: Transaction }) {
  const { ligue } = useJeu();
  const e = t.echange;
  if (!e) {
    return (
      <div className="ligne-transaction">
        <span className="badge">Échange</span>
        <span className="sous-titre">{nomSaison(t.saison)}</span>
        <span>{t.texte}</span>
      </div>
    );
  }
  const cote = (equipe: string, recoit: { id?: string; nom: string }[]) => {
    const eq = ligue.equipes.find((x) => x.id === equipe);
    return (
      <div className="echange-cote" style={{ borderTopColor: eq?.couleurs[0] }}>
        <div className="trade-equipe">
          {eq && <Logo equipe={eq} taille={26} />} <NomEquipe id={equipe} court /> <span className="sous-titre">reçoivent</span>
        </div>
        <ul>
          {recoit.length ? (
            recoit.map((x) => (
              <li key={x.nom}>{x.id && ligue.joueurs[x.id] ? <NomJoueur id={x.id} /> : x.id ? <strong>{x.nom}</strong> : <span>{x.nom}</span>}</li>
            ))
          ) : (
            <li className="sous-titre">rien</li>
          )}
        </ul>
      </div>
    );
  };
  return (
    <div className="carte-echange">
      <div className="sous-titre">
        <span className="badge">Échange</span> {nomSaison(t.saison)}
        {e.jour !== undefined && t.saison === ligue.saison ? ` · ${dateSaison(ligue, t.saison, e.jour)}` : ''}
      </div>
      <div className="echange-cotes">
        {cote(e.equipeA, e.recoitA)}
        <div className="trade-fleches">⇄</div>
        {cote(e.equipeB, e.recoitB)}
      </div>
    </div>
  );
}
