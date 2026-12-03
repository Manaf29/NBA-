import { useState } from 'react';
import {
  INFOS_COMPETITION,
  MEDAILLE,
  basculerCompetition,
  classementGroupe,
  competitionActive,
  competitionsDeLAnnee,
  disputerTournoi,
  drapeau,
  nation,
  preparerTournois,
  rangNation,
  type Competition,
  type EquipeTournoi,
  type Tournoi,
} from '../../moteur/international';
import { Carte, NomEquipe, NomJoueur, useJeu } from '../commun';
import { SelectionVue } from './SelectionVue';

const f1 = (x: number) => x.toFixed(1).replace('.', ',');

function Pays({ code, gras }: { code: string; gras?: boolean }) {
  const n = nation(code);
  return (
    <span style={{ whiteSpace: 'nowrap', fontWeight: gras ? 700 : undefined }}>
      {drapeau(code)} {n?.nom ?? code}
    </span>
  );
}

function Effectif({ e, joue }: { e: EquipeTournoi; joue: boolean }) {
  const { ligue } = useJeu();
  return (
    <div className="table-defile">
      <table>
        <thead>
          <tr>
            <th className="gauche">Joueur</th>
            <th>Poste</th>
            <th>Note</th>
            <th className="gauche">Club</th>
            {joue && (
              <>
                <th>MJ</th>
                <th>PTS</th>
                <th>RBD</th>
                <th>PD</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {e.joueurs.map((s) => (
            <tr key={s.nom} className={s.id && ligue.joueurs[s.id]?.equipeId === ligue.equipeJoueur ? 'moi' : undefined}>
              <td className="gauche">{s.id && ligue.joueurs[s.id] ? <NomJoueur id={s.id} /> : s.nom}</td>
              <td>{s.poste}</td>
              <td>{s.general}</td>
              <td className="gauche">{s.id && ligue.joueurs[s.id] ? <NomEquipe id={s.club} court /> : <span className="sous-titre">{s.club}</span>}</td>
              {joue && (
                <>
                  <td>{s.mj}</td>
                  <td>{s.mj ? f1(s.pts / s.mj) : '–'}</td>
                  <td>{s.mj ? f1(s.reb / s.mj) : '–'}</td>
                  <td>{s.mj ? f1(s.ast / s.mj) : '–'}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {e.forfaits.length > 0 && (
        <p className="sous-titre">
          Forfaits :{' '}
          {e.forfaits
            .filter((id) => ligue.joueurs[id])
            .map((id) => ligue.joueurs[id].nom)
            .join(', ')}
        </p>
      )}
    </div>
  );
}

function Groupes({ t }: { t: Tournoi }) {
  return (
    <div className="deux-colonnes">
      {t.groupes.map((g, i) => {
        const lignes = t.joue ? classementGroupe(t, i) : g.map((pays) => ({ pays, v: 0, diff: 0 }));
        return (
          <div key={i}>
            <strong>Groupe {String.fromCharCode(65 + i)}</strong>
            <table>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.pays}>
                    <td className="gauche">
                      <Pays code={l.pays} gras={l.pays === t.hote} />
                    </td>
                    <td className="sous-titre">force {t.equipes.find((e) => e.pays === l.pays)?.force.toFixed(0)}</td>
                    {t.joue && (
                      <>
                        <td>{l.v} v.</td>
                        <td>
                          {l.diff > 0 ? '+' : ''}
                          {l.diff}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

function Resultats({ t }: { t: Tournoi }) {
  const { ligue } = useJeu();
  const [pays, setPays] = useState<string>(t.classement[0]);
  const tours = ['Huitièmes de finale', 'Quarts de finale', 'Demi-finales', 'Match pour la 3e place', 'Finale'];
  const e = t.equipes.find((x) => x.pays === pays);
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre={`${INFOS_COMPETITION[t.comp].emoji} ${INFOS_COMPETITION[t.comp].nom} ${t.annee} · ${[t.hote, ...(t.coHotes ?? [])].map((c) => `${drapeau(c)} ${nation(c)?.nom}`).join(', ')}`}>
        <div className="stat-cle">
          {[0, 1, 2].map((i) => (
            <div key={i}>
              <strong>
                {MEDAILLE[i + 1]} <Pays code={t.classement[i]} />
              </strong>
              <span>{['Or', 'Argent', 'Bronze'][i]}</span>
            </div>
          ))}
        </div>
        {t.mvp && (
          <p>
            MVP : <strong>{t.mvp.id && ligue.joueurs[t.mvp.id] ? <NomJoueur id={t.mvp.id} /> : t.mvp.nom}</strong> ({drapeau(t.mvp.pays)}) · {t.mvp.ligne}
          </p>
        )}
        <p className="sous-titre">
          Cinq idéal :{' '}
          {t.cinq.map((c, i) => (
            <span key={c.nom}>
              {i > 0 && ' · '}
              {drapeau(c.pays)} {c.nom}
            </span>
          ))}
        </p>
      </Carte>
      <Carte titre="Phase finale">
        {tours.map((tour) => {
          const ms = t.matchs.filter((m) => m.tour === tour);
          if (!ms.length) return null;
          return (
            <div key={tour} style={{ marginBottom: 10 }}>
              <strong>{tour}</strong>
              <ul className="liste-simple">
                {ms.map((m, i) => (
                  <li key={i}>
                    <Pays code={m.a} gras={m.sa > m.sb} /> {m.sa}-{m.sb} <Pays code={m.b} gras={m.sb > m.sa} />
                    {m.prolongation && <span className="sous-titre"> (a.p.)</span>}
                    {m.meilleur && (
                      <span className="sous-titre">
                        {' '}
                        · {m.meilleur.nom} {m.meilleur.pts} pts
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </Carte>
      <Carte titre="Phase de groupes">
        <Groupes t={t} />
      </Carte>
      <Carte titre="Effectifs et statistiques">
        <select className="btn" value={pays} onChange={(ev) => setPays(ev.target.value)}>
          {t.classement.map((p) => (
            <option key={p} value={p}>
              {rangNation(t, p)}. {drapeau(p)} {nation(p)?.nom}
            </option>
          ))}
        </select>
        {e && <Effectif e={e} joue />}
      </Carte>
    </div>
  );
}

function Avenir({ t }: { t: Tournoi }) {
  const { ligue, actualiser } = useJeu();
  const [pays, setPays] = useState<string | null>(null);
  const mes = t.equipes.flatMap((e) => e.joueurs.filter((s) => s.id && ligue.joueurs[s.id]?.equipeId === ligue.equipeJoueur).map((s) => ({ s, e })));
  const hotes = [t.hote, ...(t.coHotes ?? [])].map((c) => `${drapeau(c)} ${nation(c)?.nom}`).join(', ');
  return (
    <Carte titre={`${INFOS_COMPETITION[t.comp].emoji} ${INFOS_COMPETITION[t.comp].nom} ${t.annee} · ${hotes}`}>
      <p className="sous-titre">
        {t.equipes.length} sélections qualifiées. La « force » tient compte des notes, de la fatigue des playoffs, du moral, de la cohésion et de
        l’habitude du jeu FIBA.
      </p>
      {mes.length > 0 && (
        <p>
          Tes joueurs convoqués :{' '}
          {mes.map(({ s, e }, i) => (
            <span key={s.id}>
              {i > 0 && ', '}
              <NomJoueur id={s.id!} /> ({drapeau(e.pays)})
            </span>
          ))}
        </p>
      )}
      <Groupes t={t} />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        <select className="btn" value={pays ?? ''} onChange={(ev) => setPays(ev.target.value || null)}>
          <option value="">Voir un effectif…</option>
          {[...t.equipes]
            .sort((a, b) => b.force - a.force)
            .map((e) => (
              <option key={e.pays} value={e.pays}>
                {drapeau(e.pays)} {nation(e.pays)?.nom} ({e.force.toFixed(1).replace('.', ',')})
              </option>
            ))}
        </select>
        <button
          className="btn btn-principal"
          onClick={async () => {
            disputerTournoi(ligue, t);
            await actualiser();
          }}
        >
          Disputer la compétition
        </button>
      </div>
      {pays && t.equipes.find((e) => e.pays === pays) && <Effectif e={t.equipes.find((e) => e.pays === pays)!} joue={false} />}
    </Carte>
  );
}

const cleT = (t: Tournoi) => `${t.comp}-${t.annee}`;

export function InternationalVue() {
  const { ligue, actualiser } = useJeu();
  const annee = ligue.saison;
  const comps = competitionsDeLAnnee(annee);
  const ete = ligue.phase === 'terminee' ? preparerTournois(ligue) : [];
  const aVenir = ete.filter((t) => !t.joue);
  const tournois = (ligue.international?.tournois ?? []).filter((t) => t.joue);
  const [vu, setVu] = useState<string | null>(null);
  const affiche = vu !== null ? tournois.find((t) => cleT(t) === vu) : tournois.at(-1);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <SelectionVue tournois={ete} />
      <Carte titre="🌐 Compétitions internationales">
        <p className="sous-titre">
          Comme dans la réalité, chaque compétition revient tous les 4 ans, l’été, entre les playoffs et l’intersaison : Coupe du monde FIBA (2027 au
          Qatar, 2031 en France…), Jeux olympiques (2028 à Los Angeles, 2032 à Brisbane…), championnats continentaux (EuroBasket, AmeriCup,
          AfroBasket, Asia Cup : 2029, 2033…), et un été sans rien (2030, 2034…). Ensuite, les pays hôtes changent à chaque édition. Tes joueurs
          sélectionnés en reviennent avec du moral en plus… ou de la fatigue, parfois une blessure.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(Object.keys(INFOS_COMPETITION) as Competition[]).map((c) => (
            <button
              key={c}
              className={`btn ${competitionActive(ligue, c) ? 'btn-principal' : ''}`}
              onClick={async () => {
                basculerCompetition(ligue, c);
                await actualiser();
              }}
            >
              {INFOS_COMPETITION[c].emoji} {INFOS_COMPETITION[c].nom} : {competitionActive(ligue, c) ? 'activée' : 'désactivée'}
            </button>
          ))}
        </div>
        {ligue.phase !== 'terminee' && (
          <p>
            {comps.length ? (
              <>
                L’été {annee} : <strong>{comps.map((c) => INFOS_COMPETITION[c].nom).join(', ')}</strong>
                {comps.some((c) => !competitionActive(ligue, c)) ? ' (certaines désactivées).' : '.'}
              </>
            ) : (
              <>Pas de grande compétition l’été {annee}.</>
            )}
          </p>
        )}
        {aVenir.length > 1 && (
          <button
            className="btn btn-principal"
            onClick={async () => {
              for (const t of aVenir) disputerTournoi(ligue, t);
              setVu(null);
              await actualiser();
            }}
          >
            Disputer toutes les compétitions de l’été
          </button>
        )}
        {aVenir.length > 0 && <p className="sous-titre">Si tu ouvres l’intersaison avant, elles se jouent d’elles-mêmes.</p>}
      </Carte>

      {aVenir.map((t) => (
        <Avenir key={cleT(t)} t={t} />
      ))}

      {tournois.length > 0 && (
        <Carte titre="Palmarès international">
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Année</th>
                  <th className="gauche">Compétition</th>
                  <th className="gauche">Or</th>
                  <th className="gauche masque-mobile">Argent</th>
                  <th className="gauche masque-mobile">Bronze</th>
                  <th className="gauche">MVP</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {[...tournois].reverse().map((t) => (
                  <tr key={cleT(t)}>
                    <td className="gauche">{t.annee}</td>
                    <td className="gauche">
                      {INFOS_COMPETITION[t.comp].emoji} {INFOS_COMPETITION[t.comp].nom}
                    </td>
                    <td className="gauche">
                      <Pays code={t.classement[0]} gras />
                    </td>
                    <td className="gauche masque-mobile">
                      <Pays code={t.classement[1]} />
                    </td>
                    <td className="gauche masque-mobile">
                      <Pays code={t.classement[2]} />
                    </td>
                    <td className="gauche">{t.mvp?.nom}</td>
                    <td>
                      <button className="btn" onClick={() => setVu(cleT(t))}>
                        Détails
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Carte>
      )}

      {affiche && <Resultats key={cleT(affiche)} t={affiche} />}
    </div>
  );
}
