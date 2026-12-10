import { useState } from 'react';
import {
  HAUSSES,
  HAUSSES_BUDGET,
  TENTATIVES_MAX,
  accepterContreOffreGM,
  contratGM,
  demanderBudgetStaff,
  demanderFeuVertTaxe,
  discussionBudget,
  discussionBudgetOuverte,
  distinctions,
  proposerContratGM,
  renegociationOuverte,
  saisonVisee,
  valeurMarche,
} from '../../moteur/carriereGM';
import { INFOS_AWARD } from '../../moteur/awards';
import { formaterMillions } from '../../moteur/contrats';
import { nomSaison } from '../../moteur/saison';
import { Carte, NomEquipe, useJeu } from '../commun';

const m2 = (x: number) => `${(x / 1e6).toFixed(2).replace('.', ',')} M$`;

/** Ton contrat de GM, et sa renégociation quand il arrive à échéance. */
export function ContratGMCarte() {
  const { ligue, actualiser } = useJeu();
  const [hausse, setHausse] = useState<number>(0.1);
  const [ans, setAns] = useState(3);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  if (!ligue.proprio) return null;
  const c = contratGM(ligue);
  const ouverte = renegociationOuverte(ligue);
  const restantes = ligue.saison <= c.fin ? c.fin - ligue.saison + (ligue.phase === 'terminee' ? 0 : 1) : 0;
  const fini = (c.tentatives ?? 0) >= TENTATIVES_MAX;
  return (
    <Carte titre="📝 Ton contrat">
      <p style={{ margin: '4px 0' }}>
        <strong>{m2(c.salaire)}</strong> par an · jusqu’à la fin de la saison <strong>{nomSaison(c.fin)}</strong>
        <span className="sous-titre">
          {' '}
          ({restantes > 0 ? `${restantes} saison${restantes > 1 ? 's' : ''} restante${restantes > 1 ? 's' : ''}` : 'arrivé à échéance'})
        </span>
      </p>
      <p className="sous-titre">
        Ta valeur sur le marché : {m2(valeurMarche(ligue))} (réputation et distinctions). À l’échéance, tu renégocies avec le proprio : sa confiance, ta saison,
        tes distinctions et les offres d’autres clubs jouent pour toi. Sans accord, il te prolonge d’un an aux mêmes conditions.
      </p>
      {ouverte && (
        <div style={{ display: 'grid', gap: 8 }}>
          <strong>Renégociation (saison {nomSaison(saisonVisee(ligue))} et suivantes)</strong>
          <div className="ligne-actions" style={{ flexWrap: 'wrap' }}>
            <span className="sous-titre">Hausse demandée :</span>
            {HAUSSES.map((h) => (
              <button key={h} className={`btn ${hausse === h ? 'btn-principal' : ''}`} onClick={() => setHausse(h)}>
                {h === 0 ? 'Même salaire' : `+${Math.round(h * 100)} %`}
              </button>
            ))}
          </div>
          <div className="ligne-actions" style={{ flexWrap: 'wrap' }}>
            <span className="sous-titre">Durée :</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} className={`btn ${ans === n ? 'btn-principal' : ''}`} onClick={() => setAns(n)}>
                {n} an{n > 1 ? 's' : ''}
              </button>
            ))}
          </div>
          <div className="ligne-actions" style={{ flexWrap: 'wrap' }}>
            {!fini && (
              <button
                className="btn btn-principal"
                onClick={async () => {
                  const r = proposerContratGM(ligue, hausse, ans);
                  setMessage({ ok: r.issue === 'accepte', texte: r.message });
                  await actualiser();
                }}
              >
                Demander {m2(Math.round((c.salaire * (1 + hausse)) / 10_000) * 10_000)} sur {ans} an{ans > 1 ? 's' : ''}
              </button>
            )}
            {c.contreOffre && (
              <button
                className="btn"
                onClick={async () => {
                  setMessage({ ok: true, texte: accepterContreOffreGM(ligue) });
                  await actualiser();
                }}
              >
                Accepter son offre : {m2(c.contreOffre.salaire)} sur {c.contreOffre.ans} an{c.contreOffre.ans > 1 ? 's' : ''}
              </button>
            )}
          </div>
          <span className="sous-titre">
            {TENTATIVES_MAX - (c.tentatives ?? 0)} essai{TENTATIVES_MAX - (c.tentatives ?? 0) > 1 ? 's' : ''} restant
            {TENTATIVES_MAX - (c.tentatives ?? 0) > 1 ? 's' : ''} (chaque refus lui coûte un peu de patience).
          </span>
        </div>
      )}
      {message && <div className={message.ok ? 'succes' : 'erreur'}>{message.texte}</div>}
    </Carte>
  );
}

/** Budgets de la saison suivante : staff et masse salariale (taxe de luxe). */
export function BudgetsCarte() {
  const { ligue, actualiser } = useJeu();
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  if (!ligue.proprio) return null;
  const ouverte = discussionBudgetOuverte(ligue);
  const d = ouverte ? discussionBudget(ligue) : null;
  const vise = saisonVisee(ligue);
  return (
    <Carte titre={`💰 Budgets ${ouverte ? `de la saison ${nomSaison(vise)}` : ''}`}>
      <p style={{ margin: '4px 0' }}>
        Budget staff actuel : <strong>{formaterMillions(ligue.budgetStaff)}</strong>
      </p>
      {!ouverte ? (
        <p className="sous-titre">Les budgets se discutent avec le proprio à la fin de la saison et pendant l’été, avant le premier match.</p>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          <div>
            <strong>Budget du staff</strong>
            <div className="sous-titre">Plus de budget = de meilleurs assistants, préparateurs, recruteurs (page Staff). Une demande par été.</div>
            {d!.facteurStaff ? (
              <div className="succes">
                Accordé : +{Math.round((d!.facteurStaff - 1) * 100)} % pour {nomSaison(vise)}.
              </div>
            ) : d!.refusStaff ? (
              <div className="sous-titre">Refusé cet été.</div>
            ) : (
              <div className="ligne-actions" style={{ flexWrap: 'wrap' }}>
                {HAUSSES_BUDGET.map((h) => (
                  <button
                    key={h}
                    className="btn"
                    onClick={async () => {
                      const r = demanderBudgetStaff(ligue, h);
                      setMessage({ ok: r.issue !== 'refuse', texte: r.message });
                      await actualiser();
                    }}
                  >
                    Demander +{Math.round(h * 100)} %
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <strong>Masse salariale</strong>
            <div className="sous-titre">Feu vert pour dépasser la taxe de luxe : le proprio ne te la reprochera pas à son bilan de fin de saison.</div>
            {d!.taxe ? (
              <div className="succes">Feu vert accordé pour {nomSaison(vise)}.</div>
            ) : d!.refusTaxe ? (
              <div className="sous-titre">Refusé cet été.</div>
            ) : (
              <button
                className="btn"
                onClick={async () => {
                  const r = demanderFeuVertTaxe(ligue);
                  setMessage({ ok: r.issue !== 'refuse', texte: r.message });
                  await actualiser();
                }}
              >
                Demander le feu vert pour la taxe de luxe
              </button>
            )}
          </div>
        </div>
      )}
      {message && <div className={message.ok ? 'succes' : 'erreur'}>{message.texte}</div>}
    </Carte>
  );
}

/** Tes distinctions : places dans les votes de GM et de Coach de l'année (top 5), même sans victoire. */
export function DistinctionsCarte() {
  const { ligue } = useJeu();
  const liste = distinctions(ligue);
  const medaille = (r: number) => (r === 1 ? '🏆' : r === 2 ? '🥈' : r === 3 ? '🥉' : '🎖️');
  return (
    <Carte titre="🏅 Distinctions">
      {liste.length === 0 ? (
        <div className="vide">Pas encore de distinction : finis dans le top 5 des votes de GM ou de Coach de l’année pour qu’elles apparaissent ici.</div>
      ) : (
        <ul className="liste-simple">
          {liste.map((d) => (
            <li key={`${d.saison}-${d.type}`}>
              {medaille(d.rang)} <strong>{INFOS_AWARD[d.type].nom}</strong> {nomSaison(d.saison)} : {d.rang === 1 ? 'lauréat' : `${d.rang}e du vote (top 5)`} ·{' '}
              <NomEquipe id={d.equipeId} court />
            </li>
          ))}
        </ul>
      )}
    </Carte>
  );
}
