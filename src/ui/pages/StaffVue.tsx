import { useState } from 'react';
import { formaterMillions } from '../../moteur/contrats';
import { humeurStaff } from '../../moteur/profilStaff';
import { DIRECTIVES, INFOS_ROLE, POLES, ROLES, candidats, changerPoste, embaucher, licencier, masseStaff, noteAuPoste, sensMutation, type MembreStaff, type RoleStaff } from '../../moteur/staff';
import { Carte, Note, useJeu } from '../commun';
import { FicheStaff } from '../FicheStaff';

export function StaffVue() {
  const { ligue, actualiser } = useJeu();
  const [ouvert, setOuvert] = useState<RoleStaff | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fiche, setFiche] = useState<MembreStaff | null>(null);
  const masse = masseStaff(ligue.staff);
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {fiche && <FicheStaff membre={fiche} onFermer={() => setFiche(null)} />}
      <Carte titre="Organigramme du club">
        <div className="stat-cle">
          <div>
            <strong>{formaterMillions(masse)}</strong>
            <span>Salaires du staff</span>
          </div>
          <div>
            <strong>{formaterMillions(ligue.budgetStaff)}</strong>
            <span>Budget du proprio</span>
          </div>
          <div>
            <strong>{ligue.staff.length}/12</strong>
            <span>Postes pourvus</span>
          </div>
        </div>
        <p className="sous-titre">
          Clique sur un membre pour ouvrir sa fiche : parcours, ce qu’il a fait chez toi, ses consignes, et pour discuter avec lui.
        </p>
        <p className="sous-titre">
          Chaque note agit sur un domaine précis. Un poste vacant pénalise son domaine. Les meilleurs coûtent cher : à toi de choisir tes priorités dans
          le budget accordé par le proprio.
        </p>
        {erreur && <div className="erreur">{erreur}</div>}
      </Carte>
      {POLES.map((pole) => (
        <Carte key={pole.nom} titre={pole.nom}>
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Poste</th>
                  <th className="gauche">Membre</th>
                  <th>Note</th>
                  <th>Âge</th>
                  <th>Salaire</th>
                  <th className="masque-mobile">Contrat</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {pole.roles.map((role) => {
                  const m = ligue.staff.find((x) => x.role === role);
                  return [
                    <tr key={role}>
                      <td className="gauche">
                        <strong>{INFOS_ROLE[role].nom}</strong>
                        <div className="sous-titre">{INFOS_ROLE[role].effet}</div>
                      </td>
                      <td className="gauche">
                        {m ? (
                          <div className="staff-nom" onClick={() => setFiche(m)}>
                            <strong>{m.nom}</strong>
                            {m.ancienJoueur && <span className="badge" style={{ marginLeft: 6 }}>Ancien joueur</span>}
                            <div className="sous-titre">{m.parcours}</div>
                            <div className="sous-titre">
                              {humeurStaff(m)}
                              {m.directive && ` · consigne : ${DIRECTIVES[m.role]?.find((d) => d.id === m.directive)?.nom.toLowerCase()}`}
                            </div>
                          </div>
                        ) : (
                          <span className="badge rouge">Poste vacant</span>
                        )}
                      </td>
                      <td>{m ? <Note valeur={m.note} /> : '–'}</td>
                      <td>{m?.age ?? '–'}</td>
                      <td>{m ? formaterMillions(m.salaire) : '–'}</td>
                      <td className="masque-mobile">{m ? `${m.annees} an${m.annees > 1 ? 's' : ''}` : ''}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <button className="btn" onClick={() => { setOuvert(ouvert === role ? null : role); setErreur(null); }}>
                          {ouvert === role ? 'Fermer' : m ? 'Remplacer' : 'Recruter'}
                        </button>
                        {m && (
                          <button className="btn" onClick={async () => { licencier(ligue, role); await actualiser(); }}>
                            Renvoyer
                          </button>
                        )}
                        {m && (
                          <select
                            className="btn"
                            value=""
                            title="Changer de poste : sa note dépend des affinités entre les deux métiers"
                            onChange={async (e) => {
                              const r = changerPoste(ligue, m.id, e.target.value as RoleStaff, ligue.budgetStaff);
                              setErreur(r);
                              await actualiser();
                            }}
                          >
                            <option value="">Changer de poste…</option>
                            {ROLES.filter((r) => r !== role).map((r) => {
                              const sens = sensMutation(role, r);
                              const occupe = ligue.staff.find((x) => x.role === r);
                              return (
                                <option key={r} value={r}>
                                  {INFOS_ROLE[r].nom} : {noteAuPoste(m, r)}
                                  {sens === 'promotion' ? ' ⬆ promotion' : sens === 'retrogradation' ? ' ⬇ rétrogradation' : ''}
                                  {occupe ? ` (échange avec ${occupe.nom}, ${noteAuPoste(occupe, role)})` : ''}
                                </option>
                              );
                            })}
                          </select>
                        )}
                      </td>
                    </tr>,
                    ouvert === role && (
                      <tr key={role + '-c'}>
                        <td colSpan={7} className="gauche">
                          <div className="sous-titre" style={{ marginBottom: 6 }}>Candidats disponibles cette saison :</div>
                          {candidats(ligue, role).map((c) => (
                            <div key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '3px 0' }}>
                              <Note valeur={c.note} />
                              <span>
                                <strong>{c.nom}</strong> <span className="sous-titre">({c.age} ans · {c.parcours})</span>
                              </span>
                              <span>{formaterMillions(c.salaire)}/an</span>
                              <button
                                className="btn btn-principal"
                                onClick={async () => {
                                  const e = embaucher(ligue, c, ligue.budgetStaff);
                                  setErreur(e);
                                  if (!e) {
                                    setOuvert(null);
                                    await actualiser();
                                  }
                                }}
                              >
                                Embaucher
                              </button>
                            </div>
                          ))}
                        </td>
                      </tr>
                    ),
                  ];
                })}
              </tbody>
            </table>
          </div>
        </Carte>
      ))}
    </div>
  );
}
