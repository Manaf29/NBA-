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
import { LIBELLE_STATUT_CAP, formaterMillions, masseSalariale, seuilsCap, statutCap, taxeDeLuxe } from '../../moteur/contrats';
import { libelleContrat } from '../contrat';
import { LIBELLE_STATUT, choixFranchiseIA, designerFranchise, franchisePlayer, statutEquipe } from '../../moteur/trades';
import { CarteMaillots } from '../Maillots';
import { numeroDe } from '../../moteur/maillots';
import { salleDe } from '../../moteur/salles';
import { PhotoSalle } from '../PhotoSalle';
import { ContratsAProlonger } from '../ContratsAProlonger';
import { Carte, Logo, Note, NoteEquipe, NomJoueur, Potentiel, f1, nomComplet, pct, useJeu, useEtatVue } from '../commun';

export function FicheEquipe({ id, onglet: ongletDemande }: { id: string; onglet?: string }) {
  const { ligue, version, aller } = useJeu();
  const [onglet, setOnglet] = useEtatVue<OngletEquipe>('onglet', ONGLETS.some(([o]) => o === ongletDemande) ? (ongletDemande as OngletEquipe) : 'apercu');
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
  const masse = masseSalariale(joueurs);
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
              Conférence {equipe.conference} · Division {equipe.division} · {LIBELLE_STATUT[statutEquipe(ligue, id)]}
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
              <strong>{ligne.rang}e</strong>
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
            <p className="sous-titre">
              Statut : <strong>{LIBELLE_STATUT_CAP[statut]}</strong> · cap {formaterMillions(seuils.cap)}, taxe {formaterMillions(seuils.taxe)}, 1er apron{' '}
              {formaterMillions(seuils.apron1)}, 2e apron {formaterMillions(seuils.apron2)} (saison {ligue.saison - 1}-{String(ligue.saison).slice(2)}).
            </p>
          </Carte>
        </>
      )}
      {onglet === 'effectif' && id === ligue.equipeJoueur && <ContratsAProlonger />}
      {onglet === 'effectif' && (
        <Carte titre="Effectif">
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th>N°</th>
                  <th className="gauche">Joueur</th>
                  <th>Poste</th>
                  <th>Âge</th>
                  <th className="masque-mobile">Taille</th>
                  <th>Note</th>
                  <th>Pot.</th>
                  <th className="gauche masque-mobile">Profil</th>
                  <th className="gauche">État</th>
                  <th>Salaire</th>
                  <th className="masque-mobile">Contrat</th>
                  <th>MJ</th>
                  <th>Min</th>
                  <th>Pts</th>
                  <th>Rbd</th>
                  <th>Pd</th>
                  <th className="masque-mobile">Int</th>
                  <th className="masque-mobile">Ctr</th>
                  <th className="masque-mobile">TR%</th>
                  <th className="masque-mobile">3P%</th>
                </tr>
              </thead>
              <tbody>
                {joueurs.map((j) => {
                  const s = ligue.stats.saison[j.id];
                  const m = s ? moyennes(s) : null;
                  return (
                    <tr key={j.id} className="cliquable" onClick={() => aller({ page: 'joueur', id: j.id })}>
                      <td className="sous-titre">{numeroDe(j)}</td>
                      <td className="gauche">
                        <NomJoueur id={j.id} /> {cinq.has(j.id) && <span className="badge orange">5</span>}
                      </td>
                      <td>{j.poste}</td>
                      <td>{j.age}</td>
                      <td className="masque-mobile">{(j.taille / 100).toFixed(2).replace('.', ',')} m</td>
                      <td>
                        <Note valeur={j.general} />
                      </td>
                      <td>
                        <Potentiel j={j} />
                      </td>
                      <td className="gauche masque-mobile sous-titre">
                        {profilJoueur(j).archetype}
                        {j.rookie && (
                          <span className="badge" style={{ marginLeft: 6 }}>
                            R
                          </span>
                        )}
                      </td>
                      <td className="gauche">
                        {j.blessure ? (
                          <span className="badge rouge" title={j.blessure.nom}>
                            Blessé {j.blessure.joursRestants} j
                          </span>
                        ) : j.forme >= 3 ? (
                          <span className="badge vert">En forme</span>
                        ) : j.forme <= -3 ? (
                          <span className="badge">Méforme</span>
                        ) : (
                          ''
                        )}
                      </td>
                      <td>{j.contrat ? formaterMillions(j.contrat.salaire) : '–'}</td>
                      <td className="masque-mobile sous-titre">{libelleContrat(j.contrat)}</td>
                      <td>{m?.mj ?? 0}</td>
                      <td>{m ? f1(m.min) : '–'}</td>
                      <td>{m ? f1(m.pts) : '–'}</td>
                      <td>{m ? f1(m.reb) : '–'}</td>
                      <td>{m ? f1(m.ast) : '–'}</td>
                      <td className="masque-mobile">{m ? f1(m.stl) : '–'}</td>
                      <td className="masque-mobile">{m ? f1(m.blk) : '–'}</td>
                      <td className="masque-mobile">{m ? pct(m.fgPct) : '–'}</td>
                      <td className="masque-mobile">{m ? pct(m.tpPct) : '–'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="sous-titre">« R » : rookie. « 5 » : cinq de départ actuel (réglable dans l'onglet Tactique).</p>
        </Carte>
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
        {fp && <span className="badge">⭐ On construit autour de {fp.nom}</span>}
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
