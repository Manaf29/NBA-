import { LIGUE, LIGUE_DEV } from '../moteur/marque';
import { formaterMillions, seuilsCap, valeurMarche } from '../moteur/contrats';
import { nomSaison } from '../moteur/saison';
import type { Joueur } from '../moteur/types';
import { Carte, NomEquipe, useJeu } from './commun';
import { useState } from 'react';
import {
  demandeProlongation,
  evaluerProlongation,
  maxProlongation,
  deciderOptionEquipe,
  optionEquipeADecider,
  prolongationImpossible,
  proposerProlongation,
  saisonDebutProlongation,
} from '../moteur/prolongations';
import { affilieA } from '../moteur/intersaison';
import { BoutonsEffectif } from './DecisionsEffectif';
import { avisJoueur } from '../moteur/freeagency';

const TYPE: Record<string, { nom: string; texte: string }> = {
  rookie: { nom: 'Contrat rookie', texte: 'Échelle des salaires des choix de draft. À la fin, le club peut le prolonger avant qu’il soit libre.' },
  standard: { nom: 'Contrat standard', texte: 'Négocié librement entre le joueur et le club.' },
  max: { nom: 'Contrat max', texte: 'Le salaire le plus haut autorisé (25 à 35 % du plafond selon l’ancienneté).' },
  minimum: { nom: 'Contrat minimum', texte: `Le salaire le plus bas autorisé pour un joueur ${LIGUE}.` },
  twoWay: { nom: 'Contrat two-way', texte: `Partagé entre la ${LIGUE} et la ${LIGUE_DEV} ; ne compte pas dans la masse salariale.` },
};

/** Contrat détaillé : salaire année par année, options, statut à la fin du contrat. */
export function CarteContrat({ j }: { j: Joueur }) {
  const { ligue } = useJeu();
  const c = j.contrat;
  if (!c) {
    return (
      <Carte titre="Contrat">
        <p className="sous-titre">
          Agent libre
          {j.droitsBird ? (
            <>
              {' '}
              · <NomEquipe id={j.droitsBird} court /> garde ses Bird rights (peut dépasser le plafond pour le re-signer)
            </>
          ) : null}
          .
        </p>
        {affilieA(ligue, j) && (
          <p className="sous-titre">
            Il joue dans l’équipe de {LIGUE_DEV} de <NomEquipe id={affilieA(ligue, j)!} court />, sans contrat pro.
          </p>
        )}
        {affilieA(ligue, j) === ligue.equipeJoueur && <BoutonsEffectif j={j} />}
      </Carte>
    );
  }
  const twoWay = c.type === 'twoWay';
  // Le salaire augmente de 5 % par an (sauf two-way, fixe).
  const annees = Array.from({ length: c.annees }, (_, i) => {
    const saison = ligue.saison + i;
    const salaire = twoWay ? c.salaire : Math.round(c.salaire * 1.05 ** i);
    return { saison, salaire, cap: seuilsCap(saison).cap, option: i === c.annees - 1 ? c.option : undefined };
  });
  const total = annees.reduce((s, a) => s + a.salaire, 0);
  const fin = ligue.saison + c.annees - 1;
  const statutFin =
    c.type === 'rookie' || twoWay
      ? { sigle: 'RFA', texte: 'Agent libre restreint : son club a la priorité pour le prolonger (Bird rights).' }
      : { sigle: 'UFA', texte: 'Agent libre sans restriction : il signe où il veut (son club garde ses Bird rights pour dépasser le plafond).' };
  const t = TYPE[c.type] ?? TYPE.standard;
  return (
    <Carte titre="Contrat">
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <strong>{t.nom}</strong>
        {c.option && (
          <span className="badge orange">
            {c.option === 'joueur' ? 'Option joueur' : 'Option équipe'} en {nomSaison(fin)}
          </span>
        )}
        <span className="badge">
          {statutFin.sigle} à l’été {fin}
        </span>
      </div>
      <p className="sous-titre" style={{ margin: '6px 0' }}>
        {t.texte}
      </p>
      <table className="table-contrat">
        <thead>
          <tr>
            <th className="gauche">Saison</th>
            <th>Salaire</th>
            <th>% du plafond</th>
            <th className="gauche">Clause</th>
          </tr>
        </thead>
        <tbody>
          {annees.map((a) => (
            <tr key={a.saison} className={a.saison === ligue.saison ? 'actuelle' : ''}>
              <td className="gauche">{nomSaison(a.saison)}</td>
              <td>{formaterMillions(a.salaire)}</td>
              <td>{twoWay ? '—' : `${((a.salaire / a.cap) * 100).toFixed(1).replace('.', ',')} %`}</td>
              <td className="gauche sous-titre">
                {a.option === 'joueur'
                  ? 'Le joueur choisit : rester ou devenir libre'
                  : a.option === 'equipe'
                    ? 'Le club choisit : garder ou libérer'
                    : a.saison === fin
                      ? 'Dernière année'
                      : 'Garanti'}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td className="gauche">
              <strong>Total</strong>
            </td>
            <td>
              <strong>{formaterMillions(total)}</strong>
            </td>
            <td colSpan={2} className="gauche sous-titre">
              sur {c.annees} saison{c.annees > 1 ? 's' : ''}, augmentation de 5 % par an{twoWay ? ' (fixe pour un two-way)' : ''}
            </td>
          </tr>
        </tfoot>
      </table>
      {c.prolongation ? (
        <p style={{ marginBottom: 0 }}>
          <strong>Prolongation signée</strong> : {formaterMillions(c.prolongation.salaire)} par saison sur {c.prolongation.annees} an
          {c.prolongation.annees > 1 ? 's' : ''}, de {nomSaison(fin + 1)} à {nomSaison(fin + c.prolongation.annees)}
          {c.prolongation.option ? ` (dernière année en option ${c.prolongation.option === 'joueur' ? 'joueur' : 'équipe'})` : ''}.
        </p>
      ) : (
        <p className="sous-titre" style={{ marginBottom: 0 }}>
          Fin de contrat : <strong>{statutFin.sigle}</strong>. {statutFin.texte}
        </p>
      )}
      {optionEquipeADecider(ligue, j) && <DecisionOptionEquipe j={j} />}
      {c.option === 'joueur' && c.annees === 2 && (
        <p className="sous-titre">
          Option joueur sur {nomSaison(ligue.saison + 1)} : c’est lui qui décidera cet été.{' '}
          {valeurMarche(j, ligue.saison + 1) > c.salaire * 1.05 * 1.1
            ? 'Il vaut plus cher sur le marché : il risque de la refuser et de partir. Prolonge-le pour le garder.'
            : 'Son salaire est au niveau de sa valeur : il devrait la lever.'}
        </p>
      )}
      {j.equipeId === ligue.equipeJoueur && !c.prolongation && <NegociationProlongation j={j} />}
      {j.equipeId === ligue.equipeJoueur && (
        <div style={{ marginTop: 10 }}>
          <BoutonsEffectif j={j} />
        </div>
      )}
    </Carte>
  );
}

/** Négocier une prolongation avec mon joueur (à 2 saisons de la fin de son contrat). */
function NegociationProlongation({ j }: { j: Joueur }) {
  const { ligue, actualiser } = useJeu();
  const raison = prolongationImpossible(ligue, j);
  const demande = demandeProlongation(ligue, j);
  const [salaireM, setSalaireM] = useState(() => Math.round(demande.salaire / 1e5) / 10);
  const [annees, setAnnees] = useState(demande.annees);
  const [option, setOption] = useState<'' | 'joueur' | 'equipe'>('');
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  if (raison && !message) return <p className="sous-titre">{raison}</p>;
  const salaire = Math.round(salaireM * 1e6);
  const max = maxProlongation(ligue, j);
  const opt = annees >= 2 && option ? option : undefined;
  const avis = avisJoueur(evaluerProlongation(ligue, j, salaire, annees, opt));
  const debut = saisonDebutProlongation(ligue, j);
  return (
    <div className="prolongation">
      <h3 style={{ margin: '12px 0 4px' }}>Prolonger son contrat</h3>
      <p className="sous-titre" style={{ marginTop: 0 }}>
        Nouveau contrat à partir de {nomSaison(debut)}. Son agent demande environ <strong>{formaterMillions(demande.salaire)}</strong> sur {demande.annees} an
        {demande.annees > 1 ? 's' : ''} (max autorisé : {formaterMillions(max)}).
      </p>
      {!raison && (
        <>
          <div className="ligne-actions">
            <label className="sous-titre">
              Salaire (M$/saison){' '}
              <input
                className="saisie"
                type="number"
                step={0.1}
                min={1}
                max={Math.floor(max / 1e5) / 10}
                value={salaireM}
                onChange={(e) => setSalaireM(Number(e.target.value))}
                style={{ width: 90 }}
              />
            </label>
            <label className="sous-titre">
              Durée{' '}
              <select className="btn" value={annees} onChange={(e) => setAnnees(Number(e.target.value))}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} an{n > 1 ? 's' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label
              className="sous-titre"
              title="Option sur la dernière année : le joueur (option joueur) ou le club (option équipe) choisit de la jouer ou non"
            >
              Dernière année{' '}
              <select className="btn" value={option} disabled={annees < 2} onChange={(e) => setOption(e.target.value as '' | 'joueur' | 'equipe')}>
                <option value="">Garantie</option>
                <option value="joueur">Option joueur (il aime)</option>
                <option value="equipe">Option équipe (il aime moins)</option>
              </select>
            </label>
            <button
              className="btn btn-principal"
              onClick={async () => {
                const r = proposerProlongation(ligue, j.id, salaire, annees, opt);
                setMessage({ ok: r.ok, texte: r.message });
                await actualiser();
              }}
            >
              Proposer
            </button>
          </div>
          <p className="sous-titre" style={{ marginBottom: 0 }}>
            Sa réaction probable : <span className={`badge ${avis.couleur}`}>{avis.texte}</span>
          </p>
        </>
      )}
      {message && <p style={{ marginBottom: 0, color: message.ok ? 'var(--vert)' : 'var(--rouge)' }}>{message.texte}</p>}
      {raison && <p className="sous-titre">{raison}</p>}
    </div>
  );
}

/** Option d'équipe sur la saison prochaine : je la lève (il reste) ou je la refuse (il devient libre cet été). */
function DecisionOptionEquipe({ j }: { j: Joueur }) {
  const { ligue, actualiser } = useJeu();
  const c = j.contrat!;
  const refusee = c.decisionOption === 'refusee';
  const choisir = async (d: 'exercee' | 'refusee') => {
    deciderOptionEquipe(ligue, j.id, d);
    await actualiser();
  };
  return (
    <div style={{ marginTop: 10 }}>
      <h3 style={{ margin: '0 0 4px' }}>Option équipe {nomSaison(ligue.saison + 1)}</h3>
      <p className="sous-titre" style={{ marginTop: 0 }}>
        À toi de décider avant l’été : lever l’option ({formaterMillions(Math.round(c.salaire * 1.05))} la saison prochaine) ou la refuser (il devient agent
        libre, tu gardes ses Bird rights). Décision actuelle : <strong>{refusee ? 'refusée' : 'levée'}</strong>.
      </p>
      <div className="ligne-actions">
        <button className={`btn ${!refusee ? 'btn-principal' : ''}`} onClick={() => choisir('exercee')}>
          Lever l’option (il reste)
        </button>
        <button className={`btn ${refusee ? 'btn-principal' : ''}`} onClick={() => choisir('refusee')}>
          Refuser l’option (il part)
        </button>
      </div>
    </div>
  );
}
