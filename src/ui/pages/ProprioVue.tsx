import { annoncerPriseDeFonction } from '../PriseDeFonction';
import { useState } from 'react';
import { formaterMillions } from '../../moteur/contrats';
import {
  LIBELLE_OBJECTIF,
  libelleObjectif,
  negociationObjectifPossible,
  objectifsProposables,
  proposerObjectif,
  repondreContreOffre,
  LIBELLE_PERSONNALITE,
  VISIONS,
  accepterOffre,
  echeanceVision,
  finances,
  libelleVision,
  negociationPossible,
  proposerVision,
  refuserOffres,
} from '../../moteur/proprio';
import { equipeParId, nomSaison } from '../../moteur/saison';
import { Carte, NomEquipe, couleurNote, useJeu, Avatar } from '../commun';
import { RachatFranchise } from './RachatVue';
import { BudgetsCarte, ContratGMCarte } from './CarriereGM';

export function ProprioVue() {
  const { ligue, actualiser, aller } = useJeu();
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const p = ligue.proprio;
  if (!p) return <RachatFranchise />;
  const moi = ligue.equipeJoueur;
  let v = 0;
  for (const r of Object.values(ligue.resultats)) {
    if (r.phase !== 'saison' || (r.domicile !== moi && r.exterieur !== moi)) continue;
    if (r.scoreDom > r.scoreExt === (r.domicile === moi)) v++;
  }
  const f = finances(ligue, v, 0);
  const emploi = ligue.emploi;
  const vis = p.vision;
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {emploi && emploi.offres.length > 0 && (
        <Carte titre={emploi.licencie ? 'Tu as été renvoyé' : 'Des clubs te veulent'}>
          <p className="sous-titre">
            {emploi.licencie
              ? `${p.nom} a perdu confiance et met fin à ton contrat. Ces clubs te proposent de prendre leur banc (selon ta réputation) : choisis ta nouvelle équipe.`
              : 'Ta réputation attire : ces clubs te proposent de les rejoindre. Tu peux aussi rester.'}
          </p>
          <div className="liste-simple">
            {emploi.offres.map((o) => (
              <div key={o.equipeId} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', padding: '6px 0' }}>
                <NomEquipe id={o.equipeId} />
                <span className="sous-titre">
                  {o.salaire ? `Salaire ${formaterMillions(o.salaire)} par an sur ${o.ans ?? 3} ans · ` : ''}Objectif :{' '}
                  {LIBELLE_OBJECTIF[o.objectif].toLowerCase()} · budget staff {formaterMillions(o.budgetStaff)}
                </span>
                <button
                  className="btn btn-principal"
                  onClick={async () => {
                    accepterOffre(ligue, o.equipeId);
                    setMessage({ ok: true, texte: `Bienvenue chez les ${equipeParId(ligue, o.equipeId).nom} !` });
                    annoncerPriseDeFonction();
                    await actualiser();
                  }}
                >
                  Signer
                </button>
              </div>
            ))}
          </div>
          {!emploi.licencie && (
            <button
              className="btn"
              onClick={async () => {
                refuserOffres(ligue);
                await actualiser();
              }}
            >
              Rester ici
            </button>
          )}
        </Carte>
      )}
      <Carte titre="Ton propriétaire">
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <Avatar nom={p.nom} taille={56} />
          <div style={{ flex: 1, minWidth: 200 }}>
            <h2 style={{ margin: 0 }}>{p.nom}</h2>
            <div className="sous-titre">
              Propriétaire des {equipeParId(ligue, moi).nom} · {LIBELLE_PERSONNALITE[p.personnalite].nom} : {LIBELLE_PERSONNALITE[p.personnalite].description}
            </div>
          </div>
          <div style={{ minWidth: 220 }}>
            <div className="sous-titre">Confiance : {p.confiance}/100</div>
            <div className="jauge-avis">
              <div style={{ width: `${p.confiance}%`, background: couleurNote(50 + p.confiance * 0.45) }} />
            </div>
            <div className="sous-titre">
              {p.confiance < 25
                ? 'Ton poste est menacé.'
                : p.confiance < 45
                  ? 'Il commence à douter.'
                  : p.confiance < 75
                    ? 'Il te fait confiance.'
                    : 'Il ne jure que par toi.'}
            </div>
          </div>
        </div>
      </Carte>
      <div className="deux-colonnes">
        <Carte titre={`Objectif de la saison ${nomSaison(ligue.saison)}`}>
          <p style={{ fontSize: 18, margin: '4px 0' }}>
            <strong>{libelleObjectif(p)}</strong>
          </p>
          <p className="sous-titre">
            Fixé d’après ton effectif et la vision. Tu es jugé à la fin des playoffs : objectif, vision et finances. En dessous de 25 de confiance, tu es
            renvoyé.
          </p>
          <NegociationObjectif />
        </Carte>
        <Carte titre="Vision du club">
          <p style={{ fontSize: 18, margin: '4px 0' }}>
            <strong>{libelleVision(vis)}</strong>
          </p>
          <p className="sous-titre">
            Depuis {nomSaison(vis.depuis)} · échéance {nomSaison(echeanceVision(vis))}
            {vis.atteinte ? ` · réalisée en ${nomSaison(vis.atteinte)}` : ''}
          </p>
          {negociationPossible(ligue) ? (
            <>
              <div className="sous-titre" style={{ margin: '8px 0 4px' }}>
                Proposer une autre vision (une discussion par saison, à l’intersaison ou avant le premier match) :
              </div>
              {VISIONS.map((x, i) => (
                <button
                  key={x.libelle}
                  className="btn"
                  style={{ margin: '2px 4px 2px 0' }}
                  onClick={async () => {
                    const r = proposerVision(ligue, i);
                    setMessage({ ok: r.acceptee, texte: r.message });
                    await actualiser();
                  }}
                >
                  {x.libelle}
                </button>
              ))}
            </>
          ) : (
            <p className="sous-titre">Prochaine discussion sur la vision : à l’intersaison.</p>
          )}
          {message && <div className={message.ok ? 'succes' : 'erreur'}>{message.texte}</div>}
        </Carte>
      </div>
      <div className="deux-colonnes">
        <ContratGMCarte />
        <BudgetsCarte />
      </div>
      <Carte titre="Finances (estimation de la saison)">
        <div className="stat-cle">
          <div>
            <strong>{formaterMillions(f.revenus)}</strong>
            <span>Revenus</span>
          </div>
          <div>
            <strong>{formaterMillions(f.salaires)}</strong>
            <span>Salaires joueurs</span>
          </div>
          <div>
            <strong>{formaterMillions(f.taxe)}</strong>
            <span>Taxe de luxe</span>
          </div>
          <div>
            <strong>{formaterMillions(f.staff)}</strong>
            <span>Staff</span>
          </div>
          <div>
            <strong style={{ color: f.resultat >= 0 ? 'var(--vert)' : 'var(--rouge)' }}>{formaterMillions(f.resultat)}</strong>
            <span>Résultat</span>
          </div>
          <div>
            <strong>{formaterMillions(ligue.budgetStaff)}</strong>
            <span>Budget staff</span>
          </div>
        </div>
        <p className="sous-titre">
          Revenus : billetterie {formaterMillions(f.billetterie)} (salle remplie à {Math.round(f.remplissage * 100)} %), sponsors {formaterMillions(f.sponsors)}
          , TV {formaterMillions(f.tv)}, boutique {formaterMillions(f.boutique)}. Le budget staff de l’an prochain dépend du proprio, de sa confiance et de ton
          directeur financier.
        </p>
        <button className="btn" onClick={() => aller({ page: 'salle' })}>
          Salle et finances en détail
        </button>
      </Carte>
      <Carte titre="Évaluations du propriétaire">
        {p.evaluations.length === 0 ? (
          <p className="sous-titre">Première évaluation à la fin des playoffs.</p>
        ) : (
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Saison</th>
                  <th className="gauche">Objectif</th>
                  <th className="gauche">Résultat</th>
                  <th>Confiance</th>
                  <th className="gauche">Commentaires</th>
                </tr>
              </thead>
              <tbody>
                {[...p.evaluations].reverse().map((e) => (
                  <tr key={e.saison}>
                    <td className="gauche">{nomSaison(e.saison)}</td>
                    <td className="gauche">{e.libelle ?? LIBELLE_OBJECTIF[e.objectif]}</td>
                    <td className="gauche">{e.resultat}</td>
                    <td style={{ color: e.delta >= 0 ? 'var(--vert)' : 'var(--rouge)', whiteSpace: 'nowrap' }}>
                      {e.delta >= 0 ? '+' : ''}
                      {e.delta} → {e.confianceApres}
                    </td>
                    <td className="gauche sous-titre">{e.commentaires.join(' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Carte>
      <RachatFranchise />
    </div>
  );
}

/** Discuter l'objectif : tu proposes, il accepte, coupe la poire en deux ou refuse. */
function NegociationObjectif() {
  const { ligue, actualiser } = useJeu();
  const p = ligue.proprio!;
  const options = objectifsProposables(ligue);
  const [choix, setChoix] = useState(0);
  const [reponse, setReponse] = useState<{ ok: boolean; texte: string } | null>(null);
  if (p.contreOffre)
    return (
      <div className="negociation">
        {reponse && <div className="sous-titre">{reponse.texte}</div>}
        <p style={{ margin: '6px 0' }}>
          Sa contre-proposition : <strong>{libelleObjectif(p.contreOffre)}</strong>
        </p>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            className="btn btn-principal"
            onClick={async () => {
              setReponse({ ok: true, texte: repondreContreOffre(ligue, true) });
              await actualiser();
            }}
          >
            J’accepte
          </button>
          <button
            className="btn"
            onClick={async () => {
              setReponse({ ok: false, texte: repondreContreOffre(ligue, false) });
              await actualiser();
            }}
          >
            Non, on garde son objectif de départ
          </button>
        </div>
      </div>
    );
  if (!negociationObjectifPossible(ligue))
    return (
      <>
        {reponse && <div className={reponse.ok ? 'succes' : 'erreur'}>{reponse.texte}</div>}
        <p className="sous-titre">
          {p.objectifNegocie === ligue.saison
            ? 'Vous en avez déjà discuté cette saison.'
            : 'On ne discute de l’objectif qu’avant ton premier match de la saison.'}
        </p>
      </>
    );
  return (
    <div className="negociation">
      <div className="sous-titre" style={{ marginBottom: 4 }}>
        Pas d’accord ? Propose-lui autre chose (une seule discussion par saison, avant ton premier match). Il accepte, propose un juste milieu, ou refuse.
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <select className="btn" value={choix} onChange={(e) => setChoix(Number(e.target.value))}>
          {options.map((o, i) => (
            <option key={o.libelle} value={i}>
              {o.libelle}
            </option>
          ))}
        </select>
        <button
          className="btn btn-principal"
          onClick={async () => {
            const r = proposerObjectif(ligue, options[choix]);
            setReponse({ ok: r.issue === 'accepte', texte: r.message });
            await actualiser();
          }}
        >
          Proposer
        </button>
      </div>
      {reponse && <div className={reponse.ok ? 'succes' : 'erreur'}>{reponse.texte}</div>}
    </div>
  );
}
