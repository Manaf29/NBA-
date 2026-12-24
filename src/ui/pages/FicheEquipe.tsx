import { ordinal } from '../../moteur/redaction';
import { useMemo } from 'react';
import { ApercuEquipe, ArmoireTrophees, CalendrierEquipe, CarteVision, HistoriqueEquipe } from '../OngletsEquipe';

type OngletEquipe = 'apercu' | 'effectif' | 'calendrier' | 'historique' | 'trophees' | 'records' | 'club';
const ONGLETS: [OngletEquipe, string][] = [
  ['apercu', 'Aperçu'],
  ['effectif', 'Effectif'],
  ['calendrier', 'Calendrier'],
  ['historique', 'Historique'],
  ['trophees', 'Trophées'],
  ['records', 'Records'],
  ['club', 'Club'],
];
import { classementConference } from '../../moteur/classement';
import { RecordsFranchise } from './Records';
import { nomProprietaire } from '../../moteur/proprio';
import { coachDe, resumeCoach } from '../../moteur/coachsia';
import { choisirCinq } from '../../moteur/match';
import { effectif, equipeParId } from '../../moteur/saison';
import { noteEquipe } from '../../moteur/notes';
import { profilJoueur } from '../../moteur/profils';
import { moyennes } from '../../moteur/stats';
import { EFFECTIF_MAX, LIBELLE_STATUT_CAP, formaterMillions, masseCoupes, masseSalariale, seuilsCap, statutCap, taxeDeLuxe } from '../../moteur/contrats';
import { libelleContrat } from '../contrat';
import { LIBELLE_STATUT, choixFranchiseIA, designerFranchise, franchisePlayer, statutEquipe } from '../../moteur/trades';
import { CarteMaillots } from '../Maillots';
import { numeroDe } from '../../moteur/maillots';
import { salleDe } from '../../moteur/salles';
import { PhotoSalle } from '../PhotoSalle';
import { ContratsAProlonger } from '../ContratsAProlonger';
import { Carte, Logo, Note, NoteEquipe, NomJoueur, Potentiel, f1, nomComplet, pct, useJeu, useEtatVue } from '../commun';

/** Note en pastille pleine, façon jeu de gestion. */
function NoteFm({ valeur }: { valeur: number }) {
  const n = Math.round(valeur);
  const fond = n >= 85 ? 'var(--accent)' : n >= 75 ? 'var(--vert)' : n >= 68 ? 'var(--jaune)' : '#9aa4b2';
  return (
    <span className="fm-note" style={{ background: fond }}>
      {n}
    </span>
  );
}

export function FicheEquipe({ id, onglet: ongletDemande }: { id: string; onglet?: string }) {
  const { ligue, version, aller } = useJeu();
  const [onglet, setOnglet] = useEtatVue<OngletEquipe>(
    'onglet',
    ONGLETS.some(([o]) => o === ongletDemande) ? (ongletDemande as OngletEquipe) : id === ligue.equipeJoueur ? 'effectif' : 'apercu',
  );
  const [vue, setVue] = useEtatVue<'general' | 'stats' | 'contrats'>('vueEffectif', ongletDemande === 'contrats' ? 'contrats' : 'general');
  const equipe = equipeParId(ligue, id);
  const joueurs = effectif(ligue, id);
  const cinqTactique = ligue.tactiques?.[id]?.cinq?.filter((x) => joueurs.some((j) => j.id === x && !j.blessure));
  const cinq = new Set(cinqTactique?.length === 5 ? cinqTactique : choisirCinq(joueurs.filter((j) => !j.blessure)).map((j) => j.id));
  const ligne = useMemo(
    () => classementConference(ligue.equipes, Object.values(ligue.resultats), equipe.conference).find((l) => l.equipeId === id)!,
    [ligue, version, id, equipe.conference],
  );
  const coach = coachDe(ligue, id);
  const force = noteEquipe(joueurs.map((j) => j.general));
  const coupes = masseCoupes(ligue, id);
  const masse = masseSalariale(joueurs) + coupes;
  const seuils = seuilsCap(ligue.saison);
  const statut = statutCap(masse, ligue.saison);
  const taxe = taxeDeLuxe(masse, ligue.saison);
  const barre = (v: number) => `${Math.min(100, (v / (seuils.apron2 * 1.1)) * 100)}%`;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="ligne-actions">
        <select className="btn" value={id} onChange={(e) => aller({ page: 'equipe', id: e.target.value })}>
          {[...ligue.equipes]
            .sort((a, b) => a.ville.localeCompare(b.ville))
            .map((e) => (
              <option key={e.id} value={e.id}>
                {e.ville} {e.nom}
              </option>
            ))}
        </select>
      </div>
      <Carte>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <Logo equipe={equipe} taille={56} />
          <div style={{ flex: '1 1 220px' }}>
            <h1 style={{ margin: 0 }}>
              {nomComplet(equipe)} <NoteEquipe id={id} taille="grand" />
            </h1>
            <div className="sous-titre">
              {`Conférence ${equipe.conference} · Division ${equipe.division} · ${LIBELLE_STATUT[statutEquipe(ligue, id)]}`}
              {id !== ligue.equipeJoueur &&
                (franchisePlayer(ligue, id) ? <> · Franchise player : {franchisePlayer(ligue, id)!.nom}</> : <> · Pas de franchise player</>)}
            </div>
            <div className="sous-titre">Propriétaire : {nomProprietaire(ligue, id)}</div>
            <div className="sous-titre">
              {id === ligue.equipeJoueur ? (
                <>Coach : {ligue.coach.nom} (toi)</>
              ) : (
                coach && (
                  <>
                    Coach : <strong>{coach.nom}</strong> ({coach.age} ans) · tactique {coach.attributs.tactique} · motivation {coach.attributs.motivation} ·
                    développement {coach.attributs.developpement} · {resumeCoach(coach)}
                  </>
                )
              )}
            </div>
          </div>
          <div className="stat-cle">
            <div>
              <strong>
                {ligne.v}-{ligne.d}
              </strong>
              <span>Bilan</span>
            </div>
            <div>
              <strong>{ordinal(ligne.rang)}</strong>
              <span>Conférence</span>
            </div>
            <div>
              <strong>
                <Note valeur={force} />
              </strong>
              <span>Note de l'équipe</span>
            </div>
          </div>
        </div>
      </Carte>
      <nav className="onglets-fiche">
        {ONGLETS.map(([o, nom]) => (
          <button key={o} className={onglet === o ? 'actif' : ''} onClick={() => setOnglet(o)}>
            {nom}
          </button>
        ))}
      </nav>
      {onglet === 'apercu' && (
        <>
          <ApercuEquipe id={id} />
          {id === ligue.equipeJoueur && <ContratsAProlonger />}
          {id === ligue.equipeJoueur && <ChoixFranchise />}
        </>
      )}
      {onglet === 'calendrier' && <CalendrierEquipe id={id} />}
      {onglet === 'historique' && <HistoriqueEquipe id={id} />}
      {onglet === 'trophees' && <ArmoireTrophees id={id} />}
      {onglet === 'records' && <RecordsFranchise id={id} />}
      {onglet === 'club' && (
        <>
          <CarteVision id={id} />
          <CarteSalle id={id} />
          <CarteMaillots id={id} />
          <Carte titre="Masse salariale">
            <div className="stat-cle">
              <div>
                <strong>{formaterMillions(masse)}</strong>
                <span>Masse salariale</span>
              </div>
              <div>
                <strong>{formaterMillions(Math.abs(seuils.cap - masse))}</strong>
                <span>{masse <= seuils.cap ? 'Espace sous le cap' : 'Au-dessus du cap'}</span>
              </div>
              <div>
                <strong>{taxe > 0 ? formaterMillions(taxe) : '–'}</strong>
                <span>Taxe de luxe estimée</span>
              </div>
            </div>
            <div className="jauge-cap">
              <div className={`jauge-remplie ${statut}`} style={{ width: barre(masse) }} />
              {[
                ['Cap', seuils.cap],
                ['Taxe', seuils.taxe],
                ['1er apron', seuils.apron1],
                ['2e apron', seuils.apron2],
              ].map(([n, v]) => (
                <span key={n} className="repere" style={{ left: barre(v as number) }} title={`${n} : ${formaterMillions(v as number)}`}>
                  <i>{n}</i>
                </span>
              ))}
            </div>
            {coupes > 0 && <p className="sous-titre">Dont {formaterMillions(coupes)} pour des joueurs coupés.</p>}
            <p className="sous-titre">
              Statut : <strong>{LIBELLE_STATUT_CAP[statut]}</strong> · cap {formaterMillions(seuils.cap)}, taxe {formaterMillions(seuils.taxe)}, 1er apron{' '}
              {formaterMillions(seuils.apron1)}, 2e apron {formaterMillions(seuils.apron2)} (saison {ligue.saison - 1}-{String(ligue.saison).slice(2)}).
            </p>
          </Carte>
        </>
      )}
      {onglet === 'effectif' && (
        <>
          <div className="fm-barre">
            <div className="fm-vues" role="group" aria-label="Vue">
              {(
                [
                  ['general', 'Général'],
                  ['stats', 'Statistiques'],
                  ['contrats', 'Contrats'],
                ] as const
              ).map(([v, nom]) => (
                <button key={v} className={vue === v ? 'actif' : ''} onClick={() => setVue(v)}>
                  {nom}
                </button>
              ))}
            </div>
            <div className="fm-chiffres">
              <span>
                Contrats{' '}
                <strong>
                  {joueurs.filter((j) => j.contrat?.type !== 'twoWay').length} / {EFFECTIF_MAX}
                </strong>
              </span>
              <span>
                Masse salariale <strong>{formaterMillions(masse)}</strong>
              </span>
              <span>
                {masse < seuils.taxe ? 'Sous la taxe' : 'Au-dessus de la taxe'}{' '}
                <strong style={{ color: masse < seuils.taxe ? 'var(--jaune)' : 'var(--rouge)' }}>{formaterMillions(Math.abs(seuils.taxe - masse))}</strong>
              </span>
              <span>
                Note d’équipe <strong style={{ color: 'var(--accent)' }}>{Math.round(force)}</strong>
              </span>
            </div>
          </div>
          <div className="carte fm-table table-defile">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th className="gauche">Joueur</th>
                  <th>Poste</th>
                  <th>Âge</th>
                  <th>Note</th>
                  <th>Pot.</th>
                  {vue === 'general' && (
                    <>
                      <th className="gauche">Forme</th>
                      <th className="gauche">Moral</th>
                      <th className="gauche masque-mobile">Profil</th>
                      <th>Min</th>
                      <th>Pts</th>
                      <th>Rbd</th>
                      <th>Pd</th>
                      <th className="gauche masque-mobile">Contrat</th>
                      <th>Salaire</th>
                    </>
                  )}
                  {vue === 'stats' && (
                    <>
                      <th>MJ</th>
                      <th>Min</th>
                      <th>Pts</th>
                      <th>Rbd</th>
                      <th>Pd</th>
                      <th>Int</th>
                      <th>Ctr</th>
                      <th>TR%</th>
                      <th>3P%</th>
                    </>
                  )}
                  {vue === 'contrats' && (
                    <>
                      <th className="masque-mobile">Taille</th>
                      <th>Salaire</th>
                      <th className="gauche">Contrat</th>
                      <th className="gauche masque-mobile">Profil</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {joueurs.map((j) => {
                  const s = ligue.stats.saison[j.id];
                  const m = s ? moyennes(s) : null;
                  const tag = j.blessure
                    ? (['BLESSÉ', 'var(--rouge)'] as const)
                    : franchisePlayer(ligue, id)?.id === j.id || j.general >= 88
                      ? (['STAR', 'var(--jaune)'] as const)
                      : j.rookie
                        ? (['ROOKIE', '#9bb4ff'] as const)
                        : j.age <= 23 && j.potentiel - j.general >= 6
                          ? (['JEUNE', '#9bb4ff'] as const)
                          : null;
                  const pleins = Math.max(0, Math.min(5, Math.round((j.forme + 10) / 4)));
                  const moral =
                    j.moral >= 75
                      ? ['Très bon', 'var(--vert)']
                      : j.moral >= 60
                        ? ['Bon', '#a7d98c']
                        : j.moral >= 45
                          ? ['Correct', '#c5ccd6']
                          : j.moral >= 32
                            ? ['Moyen', 'var(--jaune)']
                            : ['Mauvais', 'var(--rouge)'];
                  return (
                    <tr key={j.id} id={`eff-${j.id}`} className="cliquable" onClick={() => aller({ page: 'joueur', id: j.id })}>
                      <td className="sous-titre">{numeroDe(j)}</td>
                      <td className="gauche fm-nom">
                        <NomJoueur id={j.id} />
                        {cinq.has(j.id) && (
                          <span className="fm-tag" style={{ color: 'var(--texte-2)' }} title="Cinq de départ">
                            5
                          </span>
                        )}
                        {tag && (
                          <span
                            className="fm-tag"
                            style={{ color: tag[1] }}
                            title={j.blessure ? `${j.blessure.nom} : ${j.blessure.joursRestants} j` : undefined}
                          >
                            {tag[0]}
                          </span>
                        )}
                      </td>
                      <td>{j.poste}</td>
                      <td>{j.age}</td>
                      <td>
                        <NoteFm valeur={j.general} />
                      </td>
                      <td className="sous-titre">
                        <Potentiel j={j} />
                      </td>
                      {vue === 'general' && (
                        <>
                          <td className="gauche">
                            <span className="fm-forme" title={`Forme : ${j.forme > 0 ? '+' : ''}${Math.round(j.forme)}`}>
                              {[0, 1, 2, 3, 4].map((i) => (
                                <i key={i} className={i < pleins ? (pleins >= 3 ? 'v' : 'j') : ''} />
                              ))}
                            </span>
                          </td>
                          <td className="gauche" style={{ color: moral[1] }}>
                            {moral[0]}
                          </td>
                          <td className="gauche masque-mobile sous-titre">{profilJoueur(j).archetype}</td>
                          <td className="sous-titre">{m ? f1(m.min) : '–'}</td>
                          <td>
                            <strong>{m ? f1(m.pts) : '–'}</strong>
                          </td>
                          <td>{m ? f1(m.reb) : '–'}</td>
                          <td>{m ? f1(m.ast) : '–'}</td>
                          <td className="gauche masque-mobile sous-titre">{libelleContrat(j.contrat)}</td>
                          <td>{j.contrat ? formaterMillions(j.contrat.salaire) : '–'}</td>
                        </>
                      )}
                      {vue === 'stats' && (
                        <>
                          <td>{m?.mj ?? 0}</td>
                          <td>{m ? f1(m.min) : '–'}</td>
                          <td>
                            <strong>{m ? f1(m.pts) : '–'}</strong>
                          </td>
                          <td>{m ? f1(m.reb) : '–'}</td>
                          <td>{m ? f1(m.ast) : '–'}</td>
                          <td>{m ? f1(m.stl) : '–'}</td>
                          <td>{m ? f1(m.blk) : '–'}</td>
                          <td>{m ? pct(m.fgPct) : '–'}</td>
                          <td>{m ? pct(m.tpPct) : '–'}</td>
                        </>
                      )}
                      {vue === 'contrats' && (
                        <>
                          <td className="masque-mobile">{(j.taille / 100).toFixed(2).replace('.', ',')} m</td>
                          <td>{j.contrat ? formaterMillions(j.contrat.salaire) : '–'}</td>
                          <td className="gauche">{libelleContrat(j.contrat)}</td>
                          <td className="gauche masque-mobile sous-titre">{profilJoueur(j).archetype}</td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="sous-titre" style={{ margin: 0 }}>
            « 5 » : cinq de départ actuel (réglable dans l’onglet Tactique). Forme : les cinq cases se remplissent quand le joueur est en confiance.
          </p>
          {id === ligue.equipeJoueur && <ContratsAProlonger />}
        </>
      )}
    </div>
  );
}

function CarteSalle({ id }: { id: string }) {
  const { ligue, aller } = useJeu();
  const equipe = ligue.equipes.find((e) => e.id === id)!;
  const s = salleDe(ligue, id);
  const c = s.courante.saison === ligue.saison && s.courante.matchs ? s.courante : null;
  return (
    <Carte titre="La salle">
      <div className="carte-salle cliquable" onClick={() => aller({ page: 'salle', id })}>
        <PhotoSalle wiki={s.wiki} nom={s.nom} couleurs={equipe.couleurs} hauteur={150} />
        <div>
          <h2 style={{ margin: '0 0 4px' }}>{s.nom}</h2>
          <div className="sous-titre">
            {s.ville} · {s.capacite.toLocaleString('fr-FR')} places · ouverte en {s.ouverture} · {'★'.repeat(s.standing)}
          </div>
          <div className="sous-titre">
            {c
              ? `${Math.round(c.spectateurs / c.matchs).toLocaleString('fr-FR')} spectateurs par match (${Math.round((c.spectateurs / c.matchs / s.capacite) * 100)} %), ${c.complets} guichets fermés`
              : 'Pas encore de match à domicile cette saison.'}
          </div>
          <span className="lire-plus">Voir la salle →</span>
        </div>
      </div>
    </Carte>
  );
}

/** Ton franchise player : celui sur qui tu construis. Pas obligatoire : une équipe moyenne n'en a souvent pas. */
function ChoixFranchise() {
  const { ligue, actualiser } = useJeu();
  const moi = ligue.equipeJoueur;
  const fp = franchisePlayer(ligue, moi);
  const conseil = choixFranchiseIA(ligue, moi);
  const joueurs = Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === moi)
    .sort((a, b) => b.general - a.general);
  return (
    <Carte titre="Franchise player">
      <div className="fp-choix">
        <select
          value={fp?.id ?? ''}
          onChange={async (e) => {
            designerFranchise(ligue, e.target.value || null);
            await actualiser();
          }}
        >
          <option value="">Pas de franchise player pour l’instant</option>
          {joueurs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.nom} · {j.general} (pot. {j.potentiel}) · {j.age} ans
            </option>
          ))}
        </select>
        {fp && <span className="badge">On construit autour de {fp.nom}</span>}
      </div>
      <p className="sous-titre">
        Le franchise player est intransférable aux yeux des autres clubs et il est ravi d’être désigné (moral en hausse). Si tu retires le titre à quelqu’un, il
        le prend mal. Pas besoin d’en avoir un : attends le joueur qui le mérite vraiment, une star ou un jeune au gros potentiel.
        {conseil && !fp && ` Ton staff verrait bien ${conseil.nom} dans ce rôle.`}
        {!conseil && ' Ton staff ne voit pas encore de vrai franchise player dans l’effectif.'}
      </p>
    </Carte>
  );
}
