import { useState } from 'react';
import { EFFECTIF_MAX, LIBELLE_STATUT_CAP, formaterMillions, masseCoupes, masseSalariale, seuilsCap, statutCap } from '../../moteur/contrats';
import {
  LIBELLE_ROLE,
  avisJoueur,
  budgetPour,
  demandeEnSaison,
  evaluerOffreEnSaison,
  roleProbable,
  signatureEnSaisonPossible,
  signerEnSaison,
  evaluerOffre,
  faireOffre,
  freeAgencyEnCours,
  libellePersonnalite,
  personnalite,
  retirerOffre,
  type OffreFA,
  type Role,
} from '../../moteur/freeagency';
import type { Joueur } from '../../moteur/types';
import { Carte, NomEquipe, NomJoueur, Note, Potentiel, useJeu } from '../commun';

export function FreeAgency() {
  const { ligue, actualiser } = useJeu();
  const fa = freeAgencyEnCours(ligue);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [filtre, setFiltre] = useState('');
  const moi = ligue.equipeJoueur;

  if (!fa) return <MarcheEnSaison />;

  const s = seuilsCap(ligue.saison);
  const monEffectif = Object.values(ligue.joueurs).filter((j) => j.equipeId === moi && j.contrat?.type !== 'twoWay');
  const masse = masseSalariale(monEffectif) + masseCoupes(ligue, moi);
  const libres = Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === 'FA' && (!filtre || j.poste === filtre))
    .sort((a, b) => b.general - a.general);
  const mesFins = libres.filter((j) => j.droitsBird === moi);
  const mesOffres = fa.offres.filter((o) => o.equipeId === moi);
  const nbOffres = (id: string) => fa.offres.filter((o) => o.joueurId === id).length;
  const signatures = ligue.transactions
    .filter((t) => t.saison === ligue.saison && (t.type === 'signature' || t.type === 'prolongation'))
    .slice(-25)
    .reverse();

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre={`Free agency — jour ${Math.min(fa.jour, fa.jourMax)} sur ${fa.jourMax}`}>
        <div className="stat-cle">
          <div>
            <strong>{formaterMillions(masse)}</strong>
            <span>Ta masse salariale</span>
          </div>
          <div>
            <strong>{masse < s.cap ? formaterMillions(s.cap - masse) : '–'}</strong>
            <span>Espace sous le cap</span>
          </div>
          <div>
            <strong>
              {monEffectif.length}/{EFFECTIF_MAX}
            </strong>
            <span>Contrats</span>
          </div>
          <div>
            <strong>{fa.mleUtilisee.includes(moi) ? 'Utilisée' : 'Disponible'}</strong>
            <span>Mid-level exception</span>
          </div>
        </div>
        <p className="sous-titre">
          Statut : {LIBELLE_STATUT_CAP[statutCap(masse, ligue.saison)]}. Fais tes offres, puis passe au jour suivant : chaque joueur compare toutes ses offres
          (la tienne et celles de l'IA, jugées de la même façon) et signe s'il est convaincu. Ses exigences baissent un peu chaque jour. Bird rights : tu peux
          re-signer tes propres joueurs au-dessus du cap.
        </p>
      </Carte>

      {mesOffres.length > 0 && (
        <Carte titre="Mes offres en cours">
          {mesOffres.map((o) => (
            <LigneOffre
              key={o.joueurId}
              o={o}
              onRetirer={async () => {
                retirerOffre(ligue, o.joueurId);
                await actualiser();
              }}
            />
          ))}
        </Carte>
      )}

      {mesFins.length > 0 && (
        <Carte titre="Tes joueurs en fin de contrat (Bird rights)">
          <TableLibres liste={mesFins} ouvert={ouvert} setOuvert={setOuvert} nbOffres={nbOffres} />
        </Carte>
      )}

      <Carte titre={`Agents libres (${libres.length})`}>
        <div className="ligne-actions">
          <select className="btn" value={filtre} onChange={(e) => setFiltre(e.target.value)}>
            <option value="">Tous les postes</option>
            {['PG', 'SG', 'SF', 'PF', 'C'].map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <TableLibres liste={libres.filter((j) => j.droitsBird !== moi).slice(0, 120)} ouvert={ouvert} setOuvert={setOuvert} nbOffres={nbOffres} />
        <p className="sous-titre">Ceux qui ne trouvent pas preneur pourront être invités à ton training camp en fin d'été, ou signés pendant la saison.</p>
      </Carte>

      {signatures.length > 0 && <Journal titre="Dernières signatures" liste={signatures} />}
    </div>
  );
}

function LigneOffre({ o, onRetirer }: { o: OffreFA; onRetirer: () => void }) {
  const { ligue } = useJeu();
  const j = ligue.joueurs[o.joueurId];
  if (!j) return null;
  const avis = avisJoueur(evaluerOffre(ligue, j, o));
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '4px 0' }}>
      <NomJoueur id={j.id} />
      <span>
        {formaterMillions(o.salaire)} × {o.annees} an{o.annees > 1 ? 's' : ''} · {LIBELLE_ROLE[o.role]}
        {o.option ? ` · option ${o.option === 'joueur' ? 'joueur' : 'équipe'}` : ''}
      </span>
      <span className={`badge ${avis.couleur}`}>{avis.texte}</span>
      <button className="btn" onClick={onRetirer}>
        Retirer
      </button>
    </div>
  );
}

function TableLibres({
  liste,
  ouvert,
  setOuvert,
  nbOffres,
}: {
  liste: Joueur[];
  ouvert: string | null;
  setOuvert: (id: string | null) => void;
  nbOffres: (id: string) => number;
}) {
  const { ligue } = useJeu();
  const fa = ligue.freeAgency!;
  return (
    <div className="table-defile">
      <table>
        <thead>
          <tr>
            <th className="gauche">Joueur</th>
            <th>Poste</th>
            <th>Âge</th>
            <th>Note</th>
            <th>Pot.</th>
            <th>Demande</th>
            <th className="masque-mobile">Offres</th>
            <th className="gauche masque-mobile">Ancienne équipe</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {liste.map((j) => {
            const d = fa.demandes[j.id];
            return [
              <tr key={j.id}>
                <td className="gauche">
                  <NomJoueur id={j.id} />
                  <div className="sous-titre">{libellePersonnalite(personnalite(j)).join(' · ')}</div>
                </td>
                <td>{j.poste}</td>
                <td>{j.age}</td>
                <td>
                  <Note valeur={j.general} />
                </td>
                <td>
                  <Potentiel j={j} />
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>{d ? `${formaterMillions(d.salaire)} × ${d.annees}` : '–'}</td>
                <td className="masque-mobile">{nbOffres(j.id) || ''}</td>
                <td className="gauche masque-mobile">{j.droitsBird ? <NomEquipe id={j.droitsBird} court /> : <span className="sous-titre">–</span>}</td>
                <td>
                  <button className={`btn ${ouvert === j.id ? '' : 'btn-principal'}`} onClick={() => setOuvert(ouvert === j.id ? null : j.id)}>
                    {ouvert === j.id ? 'Fermer' : 'Offre'}
                  </button>
                </td>
              </tr>,
              ouvert === j.id && (
                <tr key={j.id + '-offre'}>
                  <td colSpan={9} className="gauche">
                    <FormulaireOffre j={j} onFini={() => setOuvert(null)} />
                  </td>
                </tr>
              ),
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}

function FormulaireOffre({ j, onFini }: { j: Joueur; onFini: () => void }) {
  const { ligue, actualiser } = useJeu();
  const fa = ligue.freeAgency!;
  const d = fa.demandes[j.id];
  const budget = budgetPour(ligue, ligue.equipeJoueur, j);
  const existante = fa.offres.find((o) => o.joueurId === j.id && o.equipeId === ligue.equipeJoueur);
  const [salaire, setSalaire] = useState(((existante?.salaire ?? Math.min(d?.salaire ?? 0, budget.max)) / 1e6).toFixed(1));
  const [annees, setAnnees] = useState(existante?.annees ?? d?.annees ?? 2);
  const [option, setOption] = useState<'' | 'joueur' | 'equipe'>(existante?.option ?? '');
  const [role, setRole] = useState<Role>(existante?.role ?? (j.general >= 76 ? 'titulaire' : j.general >= 70 ? 'rotation' : 'banc'));
  const [erreur, setErreur] = useState<string | null>(null);
  const montant = Math.round(parseFloat(salaire.replace(',', '.')) * 1e6) || 0;
  const offre = { salaire: montant, annees, role, ...(option ? { option } : {}) } as const;
  const avis = avisJoueur(evaluerOffre(ligue, j, { ...offre, equipeId: ligue.equipeJoueur }));
  return (
    <div className="formulaire-offre">
      <div className="ligne-actions">
        <label>
          Salaire (M$/an)
          <input className="saisie" type="number" step="0.1" min="0" value={salaire} onChange={(e) => setSalaire(e.target.value)} style={{ width: 90 }} />
        </label>
        <label>
          Durée
          <select className="btn" value={annees} onChange={(e) => setAnnees(Number(e.target.value))}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} an{n > 1 ? 's' : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          Option
          <select className="btn" value={option} onChange={(e) => setOption(e.target.value as '' | 'joueur' | 'equipe')}>
            <option value="">Aucune</option>
            <option value="joueur">Option joueur</option>
            <option value="equipe">Option équipe</option>
          </select>
        </label>
        <label>
          Rôle promis
          <select className="btn" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {(Object.keys(LIBELLE_ROLE) as Role[]).map((r) => (
              <option key={r} value={r}>
                {LIBELLE_ROLE[r]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="sous-titre">
        Il demande {d ? `${formaterMillions(d.salaire)} sur ${d.annees} an${d.annees > 1 ? 's' : ''}` : '–'}. Tu peux offrir jusqu'à{' '}
        {formaterMillions(budget.max)} ({budget.moyen}).
      </p>
      <p>
        Réaction : <span className={`badge ${avis.couleur}`}>{avis.texte}</span>
      </p>
      {erreur && <div className="erreur">{erreur}</div>}
      <button
        className="btn btn-principal"
        onClick={async () => {
          const e = faireOffre(ligue, { joueurId: j.id, ...offre });
          setErreur(e);
          if (!e) {
            await actualiser();
            onFini();
          }
        }}
      >
        {existante ? 'Modifier mon offre' : 'Envoyer l’offre'}
      </button>
    </div>
  );
}

function Journal({
  titre,
  liste,
}: {
  titre: string;
  liste: { joueurId: string; nom: string; equipeId: string; texte: string; salaire?: number; annees?: number }[];
}) {
  return (
    <Carte titre={titre}>
      <ul className="liste-simple">
        {liste.map((t, i) => (
          <li key={i}>
            <NomEquipe id={t.equipeId} court /> {t.texte}
            {t.salaire ? (
              <span className="sous-titre">
                {' '}
                ({formaterMillions(t.salaire)} × {t.annees})
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </Carte>
  );
}

/** Hors free agency : le marché reste ouvert. Les agents libres sans club peuvent être signés en cours de saison. */
function MarcheEnSaison() {
  const { ligue, actualiser } = useJeu();
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [filtre, setFiltre] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const moi = ligue.equipeJoueur;
  const raison = signatureEnSaisonPossible(ligue);
  const libres = Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === 'FA' && (!filtre || j.poste === filtre))
    .sort((a, b) => b.general - a.general);
  const nbContrats = Object.values(ligue.joueurs).filter((j) => j.equipeId === moi && j.contrat?.type !== 'twoWay').length;
  const signatures = ligue.transactions
    .filter((t) => t.saison === ligue.saison && (t.type === 'signature' || t.type === 'prolongation'))
    .slice(-30)
    .reverse();
  const etranger = Object.values(ligue.etranger ?? {})
    .sort((a, b) => b.joueur.general - a.joueur.general)
    .slice(0, 25);
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre="Agents libres">
        <p style={{ marginTop: 0 }}>
          {ligue.phase === 'saison'
            ? 'Le marché reste ouvert pendant la saison : ces joueurs n’ont pas de club. Personne ne les a signés l’été, alors leurs exigences baissent au fil des semaines. Tu peux en signer un tout de suite s’il te reste une place.'
            : ligue.phase === 'terminee'
              ? 'La free agency s’ouvre après la draft : clique sur « Passer à la free agency » en haut. Les joueurs ci-dessous seront sur le marché.'
              : 'Plus de signatures pendant les playoffs. Le marché rouvre cet été.'}
        </p>
        <p className="sous-titre">
          Tes contrats : {nbContrats}/{EFFECTIF_MAX} (tu peux dépasser jusqu’au coup d’envoi de la saison). Les invitations au training camp se font en fin
          d’été (Mon équipe → Training camp).
        </p>
        {message && <p style={{ color: 'var(--vert)' }}>{message}</p>}
      </Carte>
      <Carte titre={`Sur le marché (${libres.length})`}>
        <div className="ligne-actions">
          <select className="btn" value={filtre} onChange={(e) => setFiltre(e.target.value)}>
            <option value="">Tous les postes</option>
            {['PG', 'SG', 'SF', 'PF', 'C'].map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Joueur</th>
                <th>Poste</th>
                <th>Âge</th>
                <th>Note</th>
                <th>Pot.</th>
                <th>Demande</th>
                <th className="gauche masque-mobile">Parcours</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {libres.slice(0, 120).map((j) => {
                const d = demandeEnSaison(ligue, j);
                return [
                  <tr key={j.id}>
                    <td className="gauche">
                      <NomJoueur id={j.id} />
                      {j.rookie && <span className="badge"> Non drafté</span>}
                    </td>
                    <td>{j.poste}</td>
                    <td>{j.age}</td>
                    <td>
                      <Note valeur={j.general} />
                    </td>
                    <td>
                      <Potentiel j={j} />
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{ligue.phase === 'saison' ? `${formaterMillions(d.salaire)} × ${d.annees}` : '–'}</td>
                    <td className="gauche masque-mobile sous-titre">
                      {j.experience ? `${j.experience} saison${j.experience > 1 ? 's' : ''} pro` : (j.formation ?? '–')}
                    </td>
                    <td>
                      {!raison && ligue.phase === 'saison' && (
                        <button className={`btn ${ouvert === j.id ? '' : 'btn-principal'}`} onClick={() => setOuvert(ouvert === j.id ? null : j.id)}>
                          {ouvert === j.id ? 'Fermer' : 'Signer'}
                        </button>
                      )}
                    </td>
                  </tr>,
                  ouvert === j.id && (
                    <tr key={j.id + '-offre'}>
                      <td colSpan={8} className="gauche">
                        <SignatureEnSaison
                          j={j}
                          onSigne={async () => {
                            setOuvert(null);
                            setMessage(`${j.nom} a signé chez toi.`);
                            await actualiser();
                          }}
                        />
                      </td>
                    </tr>
                  ),
                ];
              })}
            </tbody>
          </table>
        </div>
      </Carte>
      {etranger.length > 0 && (
        <Carte titre="Partis jouer à l’étranger">
          <p className="sous-titre" style={{ marginTop: 0 }}>
            Non draftés et joueurs sans contrat partis en Europe ou ailleurs. Ils y progressent ; ceux qui percent reviennent sur le marché un été.
          </p>
          <ul className="liste-simple">
            {etranger.map((e) => (
              <li key={e.joueur.id}>
                <strong>{e.joueur.nom}</strong> ({e.joueur.poste}, {e.joueur.age} ans) — joue {e.ou} depuis {e.depuis}
              </li>
            ))}
          </ul>
        </Carte>
      )}
      {signatures.length > 0 && <Journal titre="Dernières signatures" liste={signatures} />}
    </div>
  );
}

function SignatureEnSaison({ j, onSigne }: { j: Joueur; onSigne: () => void }) {
  const { ligue } = useJeu();
  const d = demandeEnSaison(ligue, j);
  const budget = budgetPour(ligue, ligue.equipeJoueur, j);
  const [salaire, setSalaire] = useState((Math.min(d.salaire, budget.max) / 1e6).toFixed(2));
  const [annees, setAnnees] = useState(d.annees);
  const [erreur, setErreur] = useState<string | null>(null);
  const montant = Math.round(parseFloat(salaire.replace(',', '.')) * 1e6) || 0;
  const avis = avisJoueur(evaluerOffreEnSaison(ligue, j, montant, annees));
  return (
    <div className="formulaire-offre">
      <div className="ligne-actions">
        <label>
          Salaire (M$/an)
          <input className="saisie" type="number" step="0.05" min="0" value={salaire} onChange={(e) => setSalaire(e.target.value)} style={{ width: 90 }} />
        </label>
        <label>
          Durée
          <select className="btn" value={annees} onChange={(e) => setAnnees(Number(e.target.value))}>
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n} an{n > 1 ? 's' : ''}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="sous-titre">
        Il demande {formaterMillions(d.salaire)} sur {d.annees} an{d.annees > 1 ? 's' : ''}. Rôle chez toi :{' '}
        {LIBELLE_ROLE[roleProbable(ligue, ligue.equipeJoueur, j)].toLowerCase()}. Tu peux offrir jusqu'à {formaterMillions(budget.max)} ({budget.moyen}). Il
        répond tout de suite.
      </p>
      <p>
        Réaction : <span className={`badge ${avis.couleur}`}>{avis.texte}</span>
      </p>
      {erreur && <div className="erreur">{erreur}</div>}
      <button
        className="btn btn-principal"
        onClick={() => {
          const e = signerEnSaison(ligue, j.id, montant, annees);
          setErreur(e);
          if (!e) onSigne();
        }}
      >
        Proposer le contrat
      </button>
    </div>
  );
}
