import { LIGUE, LIGUE_DEV } from '../../moteur/marque';
import {
  EXPLICATION_ENTRAINEMENT,
  LIBELLE_FOCUS,
  LIBELLE_INTENSITE,
  basculerGLeague,
  bonusGLeague,
  eligibleGLeague,
  entrainement,
  modeDuMatch,
  noteAssistants,
  type Focus,
  type Intensite,
  type ModeMatch,
} from '../../moteur/entrainement';
import { effectif, formaterDate } from '../../moteur/saison';
import { noteStaff } from '../../moteur/staff';
import { moyennes } from '../../moteur/stats';
import { Carte, NomEquipe, NomJoueur, Note, f1, useJeu } from '../commun';

const LIBELLE_MODE: Record<ModeMatch, string> = { dirige: 'Je dirige', delegue: 'Je délègue' };

export function EntrainementVue() {
  const { ligue, actualiser } = useJeu();
  const moi = ligue.equipeJoueur;
  const e = entrainement(ligue);
  const prochain = ligue.calendrier.find((m) => !ligue.resultats[m.id] && (m.domicile === moi || m.exterieur === moi));
  const tactiqueCoach = ligue.coach?.attributs.tactique ?? 60;
  const assistants = noteAssistants(ligue);
  const changer = async (f: () => void) => {
    f();
    await actualiser();
  };
  const jeunes = effectif(ligue, moi).filter((j) => eligibleGLeague(ligue, j));
  const total = Math.max(1, e.seances);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre="Délégation des matchs">
        <p className="sous-titre">
          <strong>Je dirige</strong> : ta tactique s’applique telle quelle, avec ton sens tactique ({tactiqueCoach}). <strong>Je délègue</strong> : tes
          assistants (note moyenne {Math.round(assistants)}) appliquent ta tactique et l’ajustent à l’adversaire ; leur note décide de la qualité de leurs
          choix.
        </p>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          <label className="champ-tactique">
            <span>Par défaut</span>
            <select className="btn" value={e.modeMatch} onChange={(ev) => changer(() => (e.modeMatch = ev.target.value as ModeMatch))}>
              <option value="dirige">{LIBELLE_MODE.dirige}</option>
              <option value="delegue">{LIBELLE_MODE.delegue}</option>
            </select>
          </label>
          {prochain && (
            <label className="champ-tactique">
              <span>
                Prochain match : {formaterDate(ligue, prochain.jour, true)}, {prochain.domicile === moi ? 'contre' : 'à'}{' '}
                <NomEquipe id={prochain.domicile === moi ? prochain.exterieur : prochain.domicile} court />
              </span>
              <select
                className="btn"
                value={modeDuMatch(ligue, prochain.id)}
                onChange={(ev) => changer(() => (e.matchs[prochain.id] = ev.target.value as ModeMatch))}
              >
                <option value="dirige">{LIBELLE_MODE.dirige}</option>
                <option value="delegue">{LIBELLE_MODE.delegue}</option>
              </select>
            </label>
          )}
        </div>
        {e.dernierAjustement && (
          <div className="succes" style={{ marginTop: 8 }}>
            {e.dernierAjustement.texte}
          </div>
        )}
      </Carte>

      <Carte titre="Entraînement">
        <p className="sous-titre">
          Les jours sans match, ton équipe s’entraîne. L’intensité joue sur la forme, les blessures et la progression à l’intersaison ; le thème oriente les
          progrès.
        </p>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '6px 0' }}>
          <input type="checkbox" checked={e.plan.delegue} onChange={(ev) => changer(() => (e.plan.delegue = ev.target.checked))} />
          Confier les séances au staff (préparateur {noteStaff(ligue, moi, 'preparateur')}, coach développement {noteStaff(ligue, moi, 'developpement')}) :
          séances légères entre deux matchs rapprochés, thème sur le point faible de l’équipe.
        </label>
        {!e.plan.delegue && (
          <div className="grille-tactique">
            <label className="champ-tactique">
              <span>Intensité</span>
              <select className="btn" value={e.plan.intensite} onChange={(ev) => changer(() => (e.plan.intensite = ev.target.value as Intensite))}>
                {(Object.keys(LIBELLE_INTENSITE) as Intensite[]).map((k) => (
                  <option key={k} value={k}>
                    {LIBELLE_INTENSITE[k]}
                  </option>
                ))}
              </select>
              <small className="sous-titre">{EXPLICATION_ENTRAINEMENT[e.plan.intensite]}</small>
            </label>
            <label className="champ-tactique">
              <span>Thème</span>
              <select className="btn" value={e.plan.focus} onChange={(ev) => changer(() => (e.plan.focus = ev.target.value as Focus))}>
                {(Object.keys(LIBELLE_FOCUS) as Focus[]).map((k) => (
                  <option key={k} value={k}>
                    {LIBELLE_FOCUS[k]}
                  </option>
                ))}
              </select>
              <small className="sous-titre">{EXPLICATION_ENTRAINEMENT[e.plan.focus]}</small>
            </label>
          </div>
        )}
        <div className="stat-cle" style={{ marginTop: 10 }}>
          <div>
            <strong>{e.saison === ligue.saison ? e.seances : 0}</strong>
            <span>Séances cette saison</span>
          </div>
          <div>
            <strong>{e.seances ? f1(e.charge / e.seances) : '–'}</strong>
            <span>Charge moyenne (1 = normale)</span>
          </div>
          {e.derniere && (
            <div>
              <strong>
                {LIBELLE_INTENSITE[e.derniere.intensite]} · {LIBELLE_FOCUS[e.derniere.focus]}
              </strong>
              <span>Dernière séance</span>
            </div>
          )}
        </div>
        {e.seances > 0 && (
          <p className="sous-titre">
            Répartition :{' '}
            {(Object.keys(LIBELLE_FOCUS) as Focus[])
              .filter((f) => e.parFocus[f] > 0)
              .map((f) => `${LIBELLE_FOCUS[f]} ${Math.round((e.parFocus[f] / total) * 100)} %`)
              .join(' · ')}
          </p>
        )}
      </Carte>

      <Carte titre={`${LIGUE_DEV}`}>
        <p className="sous-titre">
          Envoie tes jeunes (3 saisons ou moins, ou contrat two-way) jouer en {LIGUE_DEV} : ils ne jouent plus en {LIGUE} mais enchaînent les minutes et
          progressent avec ton coach {LIGUE_DEV} ({noteStaff(ligue, moi, 'coachGLeague')}) et son assistant ({noteStaff(ligue, moi, 'assistantGLeague')}). Tout
          le monde rentre à l’intersaison.
        </p>
        {jeunes.length === 0 ? (
          <p className="sous-titre">Aucun joueur éligible.</p>
        ) : (
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Joueur</th>
                  <th>Âge</th>
                  <th>Note</th>
                  <th>Min/m {LIGUE}</th>
                  <th className="gauche">Statut</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {jeunes.map((j) => {
                  const s = ligue.stats.saison[j.id];
                  return (
                    <tr key={j.id}>
                      <td className="gauche">
                        <NomJoueur id={j.id} />
                      </td>
                      <td>{j.age}</td>
                      <td>
                        <Note valeur={j.general} />
                      </td>
                      <td>{s && s.mj ? f1(moyennes(s).min) : '–'}</td>
                      <td className="gauche">
                        {j.gLeague ? (
                          <span className={`badge ${bonusGLeague(ligue, j) > 0 ? 'vert' : 'rouge'}`}>En {LIGUE_DEV}</span>
                        ) : (
                          <span className="sous-titre">{j.contrat?.type === 'twoWay' ? `Two-way, avec l’équipe ${LIGUE}` : `Avec l’équipe ${LIGUE}`}</span>
                        )}
                      </td>
                      <td>
                        <button className="btn" onClick={() => changer(() => basculerGLeague(ligue, j.id))}>
                          {j.gLeague ? 'Rappeler' : `Envoyer en ${LIGUE_DEV}`}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Carte>
    </div>
  );
}
