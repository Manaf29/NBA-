import { LIGUE } from '../../moteur/marque';
// Mode Commissaire : l'expansion pilotée (Seattle, Las Vegas) et les ligues internationales (NBA Europe, NBA Africa).
import { useState } from 'react';
import { equipesExpansion, type IdentiteVegas } from '../../moteur/expansion';
import { VILLES_EXPANSION, changerIdentite, chanceOui, expansionSiege, voterExpansion, type VilleExpansion } from '../../moteur/expansionSiege';
import {
  CONFIG_INTER,
  LIBELLE_PERSO_CLUB,
  RENCONTRES_PAR_SEMAINE,
  audienceInter,
  changerConditions,
  classementInter,
  estDeveloppement,
  inviter,
  lancerLigue,
  lancerProjet,
  ligueInter,
  nomClub,
  rencontrer,
  rencontresRestantes,
  type ClubInter,
  type IdLigueInter,
  type LigueInter,
} from '../../moteur/liguesInter';
import { nomSaison } from '../../moteur/saison';
import { budgetRestant, libelleInstant, siegeDe } from '../../moteur/siege';
import { Carte, Logo, useJeu } from '../commun';

const SYMBOLES = ['🦂', '🤠', '⚡', '👑', '🎲', '🌵', '🎰', '🃏', '♠️', '⭐', '🐺', '🦅', '🔥', 'LV'];
const couleur = (v: number) => (v >= 65 ? 'var(--vert)' : v >= 45 ? 'var(--accent)' : 'var(--rouge)');

const ETAPES_EXPANSION = [
  { id: 'cadrage', nom: 'Droit d’entrée' },
  { id: 'candidatures', nom: 'Candidatures' },
  { id: 'choix', nom: 'Identité et réalignement' },
  { id: 'vote', nom: 'Vote du Board' },
  { id: 'approuvee', nom: 'Approuvée' },
];

/** L'expansion pilotée par le commissaire. */
export function ExpansionSiege() {
  const { ligue, actualiser, aller } = useJeu();
  const p = expansionSiege(ligue);
  const [vegas, setVegas] = useState<IdentiteVegas | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  if (!p) {
    return (
      <Carte titre="🏗️ Expansion">
        {ligue.expansion ? (
          <p>
            L’expansion a été décidée avant ta prise de fonctions : Seattle et Las Vegas arrivent en {nomSaison(ligue.expansion.options.annee)}.{' '}
            <button className="btn" onClick={() => aller({ page: 'expansion' })}>
              Voir la draft d’expansion
            </button>
          </p>
        ) : (
          <p className="sous-titre">Le Board te confiera le dossier de l’expansion au coup d’envoi de la saison.</p>
        )}
      </Carte>
    );
  }
  const idx = ETAPES_EXPANSION.findIndex((e) => e.id === (p.etape === 'refusee' ? 'vote' : p.etape));
  const v = vegas ?? p.vegas;
  const votants = ligue.equipes.filter((e) => !e.expansion).length;
  const requis = Math.ceil(votants * 0.75);
  const chance = p.etape === 'vote' ? chanceOui(ligue) : 0;
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <section className="carte">
        <h2 style={{ margin: '0 0 4px' }}>🏗️ Expansion : Seattle et Las Vegas</h2>
        <div className="sous-titre">
          Objectif : {nomSaison(p.saisonCible)}
          {p.droitEntree ? ` · droit d’entrée : ${(p.droitEntree / 1000).toFixed(1).replace('.', ',')} milliards par franchise` : ''}
        </div>
        <div className="etapes-expansion">
          {ETAPES_EXPANSION.map((e, i) => (
            <span key={e.id} className={`badge ${i < idx ? 'vert' : i === idx ? '' : 'gris'}`}>
              {i < idx ? '✓ ' : ''}
              {e.nom}
            </span>
          ))}
        </div>
        {p.etape === 'cadrage' && <p>Ton directeur financier t’a apporté le dossier du droit d’entrée : c’est la première décision.</p>}
        {p.etape === 'candidatures' && (
          <p>Les groupes déposent leurs dossiers (trois semaines). Le département juridique t’apportera ensuite le choix pour chaque ville.</p>
        )}
        {p.etape === 'refusee' && <p style={{ color: 'var(--rouge)' }}>Le Board a rejeté l’expansion. Un nouveau vote aura lieu la saison prochaine.</p>}
        {p.etape === 'approuvee' && (
          <p style={{ color: 'var(--vert)' }}>
            ✅ Expansion approuvée
            {p.vote ? ` (${p.vote.pour} voix pour, ${p.vote.contre} contre)` : ''}. Les deux franchises arrivent à l’été : protections et draft d’expansion
            avant la free agency.
            {ligue.expansion?.active && (
              <>
                {' '}
                <button className="btn" onClick={() => aller({ page: 'expansion' })}>
                  Voir la draft d’expansion
                </button>
              </>
            )}
          </p>
        )}
      </section>
      {p.groupes.length > 0 && (
        <div className="grille">
          {(['SEA', 'LVG'] as VilleExpansion[]).map((ville) => (
            <Carte key={ville} titre={`${ville === 'SEA' ? '🌲' : '🎰'} ${VILLES_EXPANSION[ville]} : les groupes candidats`}>
              {p.groupes
                .filter((g) => g.ville === ville)
                .map((g) => {
                  const choisi = p.choix[ville] === g.id;
                  return (
                    <div key={g.id} className={`groupe-expansion ${choisi ? 'choisi' : ''}`}>
                      <div>
                        <strong>
                          {choisi ? '✅ ' : ''}
                          {g.nom}
                        </strong>{' '}
                        <span className="sous-titre">mené par {g.meneur}</span>
                      </div>
                      <div className="sous-titre">{g.profil}</div>
                      <div className="stats-ligne" style={{ marginTop: 4 }}>
                        <span>💰 {g.fortune.toFixed(1).replace('.', ',')} G$</span>
                        <span style={{ color: couleur(g.solidite) }}>🏦 Solidité {g.solidite}</span>
                        <span style={{ color: couleur(g.local) }}>🏠 Ancrage local {g.local}</span>
                        <span style={{ color: couleur(100 - g.risque) }}>⚠️ Risque d’image {g.risque}</span>
                      </div>
                      <div className="sous-titre">🏟️ {g.salle}</div>
                    </div>
                  );
                })}
              {!p.choix[ville] && p.etape !== 'cadrage' && (
                <button className="btn" onClick={() => aller({ page: 'dossiers' })}>
                  Choisir dans les dossiers
                </button>
              )}
            </Carte>
          ))}
        </div>
      )}
      {p.etape !== 'cadrage' && p.etape !== 'candidatures' && !ligue.expansion?.active && (
        <Carte titre="🎨 L’identité de Las Vegas">
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
            <Logo equipe={equipesExpansion(v)[1]} taille={56} />
            <label className="champ-tactique">
              <span>Nom</span>
              <input className="saisie" value={v.nom} maxLength={24} onChange={(e) => setVegas({ ...v, nom: e.target.value })} />
            </label>
            <label className="champ-tactique">
              <span>Couleurs</span>
              <span style={{ display: 'flex', gap: 6 }}>
                <input type="color" value={v.couleurs[0]} onChange={(e) => setVegas({ ...v, couleurs: [e.target.value, v.couleurs[1]] })} />
                <input type="color" value={v.couleurs[1]} onChange={(e) => setVegas({ ...v, couleurs: [v.couleurs[0], e.target.value] })} />
              </span>
            </label>
            <div className="champ-tactique">
              <span>Logo</span>
              <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {SYMBOLES.map((x) => (
                  <button
                    key={x}
                    className={`btn ${v.symbole === x ? 'btn-principal' : ''}`}
                    style={{ padding: '2px 8px' }}
                    onClick={() => setVegas({ ...v, symbole: x })}
                  >
                    {x}
                  </button>
                ))}
              </span>
            </div>
            <button
              className="btn btn-principal"
              disabled={!vegas}
              onClick={async () => {
                setMsg(changerIdentite(ligue, v) ?? `Identité enregistrée : Las Vegas ${v.nom.trim()}.`);
                setVegas(null);
                await actualiser();
              }}
            >
              Enregistrer
            </button>
          </div>
          <p className="sous-titre">
            Seattle reprend le nom des SuperSoniks.{' '}
            {p.versEst ? `${p.versEst === 'MEM' ? 'Memphis' : 'Minnesota'} passera à l’Est.` : 'Le réalignement des conférences reste à trancher (dossiers).'}
          </p>
          {msg && <p className="siege-bilan">{msg}</p>}
        </Carte>
      )}
      {(p.etape === 'vote' || p.vote) && (
        <Carte titre="🗳️ Le vote du Board of Governors">
          {p.vote && (
            <p>
              Dernier vote ({nomSaison(p.vote.saison)}) : <strong>{p.vote.pour} pour</strong>, {p.vote.contre} contre — il fallait {p.vote.requis} voix.
            </p>
          )}
          {p.etape === 'vote' && (
            <>
              <p>
                Il faut {requis} voix sur {votants}. Selon ton chef de cabinet, chaque propriétaire a environ <strong>{Math.round(chance * 100)} %</strong> de
                chances de voter oui (≈ {Math.round(chance * votants)} voix). Le droit d’entrée, la solidité des groupes, ta cote auprès des propriétaires et
                les audiences comptent.
              </p>
              <button
                className="btn btn-principal"
                onClick={async () => {
                  setMsg(voterExpansion(ligue));
                  await actualiser();
                }}
              >
                Convoquer le vote maintenant
              </button>
              <span className="sous-titre"> Sinon, il aura lieu automatiquement à la mi-mars.</span>
            </>
          )}
        </Carte>
      )}
      <Carte titre="📜 Le dossier, étape par étape">
        <ul className="liste-simple">
          {[...p.journal].reverse().map((j, i) => (
            <li key={i}>
              <span className="sous-titre">{libelleInstant(j.quand)}</span> {j.texte}
            </li>
          ))}
        </ul>
      </Carte>
    </div>
  );
}

const LIBELLE_STATUT: Record<ClubInter['statut'], [string, string]> = {
  inconnu: ['Pas encore rencontré', 'gris'],
  partant: ['Partant', 'vert'],
  hesitant: ['Hésitant', ''],
  refus: ['Refuse', 'rouge'],
  membre: ['Membre', 'vert'],
  parti: ['Parti', 'gris'],
};

function Consultations({ li }: { li: LigueInter }) {
  const { ligue, actualiser } = useJeu();
  const cfg = CONFIG_INTER[li.id];
  const [msg, setMsg] = useState<string | null>(null);
  const membres = li.clubs.filter((c) => c.statut === 'membre');
  const restantes = rencontresRestantes(ligue, li.id);
  const agir = async (f: () => string | null, ok?: string) => {
    setMsg(f() ?? ok ?? null);
    await actualiser();
  };
  const dev = estDeveloppement(li);
  const choix = (cle: 'droitEntree' | 'partage' | 'permanentes' | 'investissement', valeurs: number[], libelle: (x: number) => string) => (
    <select
      className="btn"
      value={li.conditions[cle]}
      onChange={(e) => agir(() => changerConditions(ligue, li.id, { [cle]: Number(e.target.value) }), 'Conditions modifiées : tu peux revoir les clubs.')}
    >
      {valeurs.map((x) => (
        <option key={x} value={x}>
          {libelle(x)}
        </option>
      ))}
    </select>
  );
  const clubs = [...li.clubs].sort((a, b) => (a.statut === 'membre' ? -1 : 0) - (b.statut === 'membre' ? -1 : 0) || b.popularite - a.popularite);
  return (
    <>
      <Carte titre="📋 Tes conditions">
        <div className="grille-tactique">
          <label className="champ-tactique">
            <span>Droit d’entrée par club</span>
            {choix('droitEntree', cfg.droits, (x) => `${x} M$`)}
          </label>
          {dev ? (
            <label className="champ-tactique">
              <span>Investissement {LIGUE} par club et par an</span>
              {choix('investissement', cfg.investissements ?? [], (x) => `${x} M$`)}
            </label>
          ) : (
            <label className="champ-tactique">
              <span>Part des revenus pour la {LIGUE}</span>
              {choix('partage', cfg.partages, (x) => `${x} %`)}
            </label>
          )}
          <label className="champ-tactique">
            <span>Places permanentes</span>
            {choix('permanentes', cfg.permanentes, (x) => `${x} clubs`)}
          </label>
        </div>
        {dev ? (
          <p className="sous-titre">
            Ici, la {LIGUE} ne cherche pas à gagner de l’argent : elle investit. Chaque million par club finance l’académie, la salle et la diffusion des
            matchs. Plus l’investissement est fort, plus les clubs modestes sont partants, plus ils gagnent en visibilité et en revenus, et plus les académies
            révèlent de talents. Le droit d’entrée reste symbolique.
          </p>
        ) : (
          <p className="sous-titre">
            Un droit d’entrée élevé rapporte aux propriétaires {LIGUE} mais écarte les clubs modestes ; une grosse part pour la {LIGUE} rapporte chaque année
            mais froisse les hommes d’affaires ; les grands clubs historiques veulent des places permanentes.
          </p>
        )}
      </Carte>
      <Carte
        titre={`🤝 Les clubs (${membres.length} engagés, ${cfg.min} minimum, ${cfg.max} maximum)`}
        actions={
          <button
            className="btn btn-principal"
            disabled={membres.length < cfg.min}
            onClick={() => agir(() => lancerLigue(ligue, li.id), `${cfg.nom} est lancée !`)}
          >
            🚀 Lancer la {cfg.nom}
          </button>
        }
      >
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Rendez-vous restants cette semaine : {restantes}/{RENCONTRES_PAR_SEMAINE}. Plus il y a de clubs engagés, plus les hésitants se laissent convaincre.
        </p>
        {msg && <p className="siege-bilan">{msg}</p>}
        <div className="ligues-clubs">
          {clubs.map((c) => (
            <div key={c.id} className={`carte ligues-club ${c.statut}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                <strong>{nomClub(li, c.id)}</strong>
                <span className={`badge ${LIBELLE_STATUT[c.statut][1]}`}>{LIBELLE_STATUT[c.statut][0]}</span>
              </div>
              <div className="sous-titre">
                {c.ville}, {c.pays} · propriétaire : {c.proprio} ({LIBELLE_PERSO_CLUB[c.personnalite].toLowerCase()})
              </div>
              <div className="stats-ligne">
                <span>🏀 Niveau {Math.round(c.niveau)}</span>
                <span>⭐ Popularité {Math.round(c.popularite)}</span>
                <span>💰 Moyens {c.moyens}</span>
                {!c.nouveau && (
                  <span>
                    🔗 Fidélité à {cfg.concurrente.replace(/^l’|^la /, '')} {c.fidelite}
                  </span>
                )}
              </div>
              {c.avis && <blockquote className="siege-avis">{c.avis}</blockquote>}
              {c.statut !== 'membre' && c.statut !== 'parti' && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button className="btn" disabled={restantes <= 0} onClick={() => agir(() => rencontrer(ligue, li.id, c.id))}>
                    🤝 Rencontrer
                  </button>
                  {(c.statut === 'partant' || c.statut === 'hesitant') && (
                    <button className="btn btn-principal" onClick={() => agir(() => inviter(ligue, li.id, c.id), `${nomClub(li, c.id)} rejoint le projet.`)}>
                      ✉️ Inviter
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </Carte>
    </>
  );
}

function LigueActive({ li }: { li: LigueInter }) {
  const cfg = CONFIG_INTER[li.id];
  const { ligue } = useJeu();
  const s = li.courante;
  const cl = classementInter(li);
  const membres = li.clubs.filter((c) => c.statut === 'membre');
  const dernier = s?.resultats[s.resultats.length - 1] ?? [];
  const dev = estDeveloppement(li);
  const revenusClubs = membres.reduce((t, c) => t + (c.revenusClub ?? 0), 0);
  return (
    <>
      <div className="siege-indicateurs">
        {dev ? (
          <>
            <div className="siege-indicateur">
              <div className="sous-titre">🤲 Investissement de la {LIGUE}</div>
              <div className="siege-valeur">{membres.length * (li.conditions.investissement ?? 3)} M$</div>
              <div className="sous-titre">par an · {li.conditions.investissement ?? 3} M$ par club</div>
            </div>
            <div className="siege-indicateur">
              <div className="sous-titre">💰 Revenus des clubs</div>
              <div className="siege-valeur">{Math.round(revenusClubs)} M$</div>
              <div className="sous-titre">par an, billetterie, sponsors et diffusion</div>
            </div>
            <div className="siege-indicateur">
              <div className="sous-titre">🎓 Académies</div>
              <div className="siege-valeur">{li.academie?.formes ?? 0}</div>
              <div className="sous-titre">
                jeunes formés · {li.academie?.reperes ?? 0} repérés par la {LIGUE}
              </div>
            </div>
          </>
        ) : (
          <div className="siege-indicateur">
            <div className="sous-titre">💵 Revenus pour la {LIGUE}</div>
            <div className="siege-valeur">{li.revenus} M$</div>
            <div className="sous-titre">par an · {li.conditions.partage} % des revenus</div>
          </div>
        )}
        <div className="siege-indicateur">
          <div className="sous-titre">🏀 Clubs</div>
          <div className="siege-valeur">{membres.length}</div>
          <div className="sous-titre">{membres.filter((c) => c.permanent).length} places permanentes</div>
        </div>
        <div className="siege-indicateur">
          <div className="sous-titre">📺 Audience moyenne</div>
          <div className="siege-valeur">{audienceInter(li).toFixed(2).replace('.', ',')} M</div>
          <div className="sous-titre">par match, sur le continent</div>
        </div>
      </div>
      {!s || s.saison !== ligue.saison ? (
        <Carte titre="📅 Première saison">
          <p>
            La {cfg.nom} démarrera avec la saison {nomSaison(li.saisonDebut ?? ligue.saison + 1)} : une journée par semaine, puis quarts de finale et Final
            Four.
          </p>
        </Carte>
      ) : (
        <div className="grille">
          <Carte titre={`📊 Classement ${nomSaison(s.saison)} (journée ${s.journee}/${s.calendrier.length})`}>
            <div className="table-defile">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th className="gauche">Club</th>
                    <th>V</th>
                    <th>D</th>
                    <th className="masque-mobile">Diff.</th>
                  </tr>
                </thead>
                <tbody>
                  {cl.map((l, i) => (
                    <tr key={l.id} className={i === 7 ? 'separateur' : ''}>
                      <td>{i + 1}</td>
                      <td className="gauche">{nomClub(li, l.id)}</td>
                      <td>{l.v}</td>
                      <td>{l.d}</td>
                      <td className="masque-mobile">
                        {l.pour - l.contre > 0 ? '+' : ''}
                        {l.pour - l.contre}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Carte>
          <Carte titre={s.phase === 'terminee' ? '🏆 Final Four' : s.quarts ? '🏀 Quarts de finale' : '🏀 Dernière journée'}>
            {s.champion && (
              <p>
                🏆 <strong>{nomClub(li, s.champion)}</strong> champion de la {cfg.nom} {s.saison}.
              </p>
            )}
            {s.finalFour && (
              <ul className="liste-simple">
                {[...s.finalFour.demies, ...(s.finalFour.finale ? [s.finalFour.finale] : [])].map((m, i) => (
                  <li key={i}>
                    {i === 2 ? 'Finale' : 'Demi-finale'} : {nomClub(li, m.dom)} {m.sd}-{m.se} {nomClub(li, m.ext)}
                  </li>
                ))}
              </ul>
            )}
            {s.quarts && (
              <ul className="liste-simple">
                {s.quarts.map((q, i) => (
                  <li key={i}>
                    Quart : {nomClub(li, q.a)} {q.va}-{q.vb} {nomClub(li, q.b)}
                  </li>
                ))}
              </ul>
            )}
            {!s.quarts && (
              <ul className="liste-simple">
                {dernier.map((m, i) => (
                  <li key={i}>
                    {nomClub(li, m.dom)} <strong>{m.sd}</strong>-<strong>{m.se}</strong> {nomClub(li, m.ext)}
                  </li>
                ))}
                {!dernier.length && <li className="sous-titre">Première journée cette semaine.</li>}
              </ul>
            )}
          </Carte>
        </div>
      )}
      {dev && membres.length > 0 && (
        <Carte titre="🏟️ Les clubs et leurs académies">
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Club</th>
                  <th>Popularité</th>
                  <th>Moyens</th>
                  <th>Revenus</th>
                </tr>
              </thead>
              <tbody>
                {[...membres]
                  .sort((a, b) => (b.revenusClub ?? 0) - (a.revenusClub ?? 0))
                  .map((c) => (
                    <tr key={c.id}>
                      <td className="gauche">
                        {nomClub(li, c.id)} <span className="sous-titre">{c.pays}</span>
                      </td>
                      <td>{Math.round(c.popularite)}</td>
                      <td>{Math.round(c.moyens)}</td>
                      <td>{c.revenusClub !== undefined ? `${c.revenusClub.toFixed(1).replace('.', ',')} M$` : '–'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {(li.academie?.saisons.length ?? 0) > 0 && (
            <ul className="liste-simple">
              {[...li.academie!.saisons].reverse().map((a) => (
                <li key={a.saison}>
                  {nomSaison(a.saison)} : {a.formes} jeunes formés, {a.reperes} repérés, {a.revenusClubs} M$ de revenus pour les clubs
                  {a.revelation ? ` · révélation : ${a.revelation}` : ''}
                </li>
              ))}
            </ul>
          )}
        </Carte>
      )}
      {li.palmares.length > 0 && (
        <Carte titre="🏆 Palmarès">
          <ul className="liste-simple">
            {[...li.palmares].reverse().map((p) => (
              <li key={p.saison}>
                {nomSaison(p.saison)} : <strong>{nomClub(li, p.champion)}</strong> (finale contre {nomClub(li, p.finaliste)}) ·{' '}
                {dev ? `${-p.revenus} M$ investis par la ${LIGUE}` : `${p.revenus} M$ pour la ${LIGUE}`}
              </li>
            ))}
          </ul>
        </Carte>
      )}
    </>
  );
}

/** NBA Europe et NBA Africa League. */
export function LiguesInter() {
  const { ligue, actualiser } = useJeu();
  const [onglet, setOnglet] = useState<IdLigueInter>('europe');
  const [msg, setMsg] = useState<string | null>(null);
  const li = ligueInter(ligue, onglet);
  const cfg = CONFIG_INTER[onglet];
  const siege = siegeDe(ligue);
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="onglets">
        {(['europe', 'afrique'] as IdLigueInter[]).map((id) => (
          <button key={id} className={`btn ${onglet === id ? 'actif' : ''}`} onClick={() => setOnglet(id)}>
            {CONFIG_INTER[id].icone} {CONFIG_INTER[id].nom}
          </button>
        ))}
      </div>
      {li.etape === 'projet' && (
        <Carte titre={`${cfg.icone} ${cfg.nom} : le projet`}>
          {onglet === 'europe' ? (
            <p>
              Une ligue européenne de la {LIGUE}, avec les plus grands clubs (Madrid Royal, Istanbul Kadıköy, Le Pirée BC…) et de nouvelles franchises à
              Londres, Manchester ou Rome. Il faudra convaincre leurs propriétaires de quitter la ligue européenne actuelle.
            </p>
          ) : (
            <p>
              Un projet de développement, pas une affaire d’argent : une académie dans chaque club, des salles, la diffusion des matchs pour donner de la
              visibilité aux clubs et aux joueurs, et des clubs qui gagnent enfin leur vie. Avec les clubs historiques (Luanda BC, Le Caire BC, AS Douanes…) et
              de nouvelles franchises à Lagos, Nairobi, Lomé, Kinshasa, Accra ou Johannesburg.
            </p>
          )}
          <p className="sous-titre">
            Lancer les consultations coûte {cfg.cout} M$ (études, déplacements). Budget du siège restant : {budgetRestant(siege).toFixed(1).replace('.', ',')}{' '}
            M$.
          </p>
          <button
            className="btn btn-principal"
            onClick={async () => {
              setMsg(lancerProjet(ligue, onglet));
              await actualiser();
            }}
          >
            🚀 Lancer les consultations
          </button>
          {msg && <p className="siege-bilan">{msg}</p>}
        </Carte>
      )}
      {li.etape === 'consultations' && <Consultations key={onglet} li={li} />}
      {li.etape === 'active' && <LigueActive li={li} />}
      {li.journal.length > 0 && (
        <Carte titre="📜 Journal du projet">
          <ul className="liste-simple">
            {[...li.journal]
              .reverse()
              .slice(0, 20)
              .map((j, i) => (
                <li key={i}>
                  <span className="sous-titre">{libelleInstant(j.quand)}</span> {j.texte}
                </li>
              ))}
          </ul>
        </Carte>
      )}
    </div>
  );
}
