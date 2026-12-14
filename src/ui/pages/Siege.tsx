// Écrans du mode Commissaire : bureau, dossiers, équipe de direction, agenda, rapports, réunion des propriétaires.
import { useEffect, useMemo, useState } from 'react';
import {
  DEPARTEMENTS,
  INDICATEURS,
  LIBELLE_PERSONNALITE,
  MISSIONS,
  ORDRE_DEPARTEMENTS,
  ORDRE_INDICATEURS,
  budgetRestant,
  confiance,
  confierMission,
  deciderDossier,
  delai,
  directeurDe,
  dossiersOuverts,
  indemnite,
  instant,
  libelleInstant,
  masseSalarialeSiege,
  prochainsEvenements,
  prolongerDirecteur,
  recruter,
  renvoyer,
  siegeDe,
  type Directeur,
  type Dossier,
  type OptionDossier,
} from '../../moteur/siege';
import {
  MAJORITE,
  REGLES,
  pointageVoix,
  proposer,
  reunionAnnuelle,
  retirerProposition,
  tenirReunionAnnuelle,
  valeurActuelle,
  type CleRegle,
} from '../../moteur/commissaire';
import { classementConference } from '../../moteur/classement';
import { nomSaison } from '../../moteur/saison';
import { Carte, NomEquipe, NomJoueur, useJeu, type Vue } from '../commun';
import { millions, moyenneNationale } from '../../moteur/audiences';
import { diffuseur as diffuseurTV, libelleSatisfaction, totalTV, tvDe } from '../../moteur/droitsTV';
import { expansionSiege } from '../../moteur/expansionSiege';
import { CONFIG_INTER } from '../../moteur/liguesInter';

const couleur = (v: number) => (v >= 65 ? 'var(--vert)' : v >= 45 ? 'var(--accent)' : 'var(--rouge)');
const milliards = (m: number) => `${(m / 1000).toFixed(2).replace('.', ',')} G$`;
const pm = (x: number) => `${x > 0 ? '+' : ''}${x.toFixed(1).replace('.', ',')}`;

function Jauge({ valeur }: { valeur: number }) {
  return (
    <div className="siege-jauge">
      <div style={{ width: `${Math.max(2, Math.min(100, valeur))}%`, background: couleur(valeur) }} />
    </div>
  );
}

/** Effets attendus d'une option, en flèches (le détail exact reste une estimation). */
function Effets({ o }: { o: OptionDossier }) {
  const items = ORDRE_INDICATEURS.filter((k) => Math.abs(o.effets[k] ?? 0) >= 0.5).map((k) => {
    const e = o.effets[k]!;
    const fleche = e >= 3 ? '⇈' : e > 0 ? '↑' : e <= -3 ? '⇊' : '↓';
    return (
      <span key={k} className={`siege-effet ${e > 0 ? 'plus' : 'moins'}`} title={INDICATEURS[k].nom}>
        {INDICATEURS[k].icone} {fleche}
      </span>
    );
  });
  if (o.revenus)
    items.push(
      <span key="rev" className={`siege-effet ${o.revenus > 0 ? 'plus' : 'moins'}`}>
        💵 {o.revenus > 0 ? '+' : ''}
        {o.revenus} M$/an
      </span>,
    );
  if (o.cout)
    items.push(
      <span key="cout" className="siege-effet moins">
        🏛️ −{o.cout} M$ de budget
      </span>,
    );
  return <span className="siege-effets">{items.length ? items : <span className="sous-titre">peu d’effet</span>}</span>;
}

function TeteDossier({ d }: { d: Dossier }) {
  const { ligue } = useJeu();
  const dir = directeurDe(siegeDe(ligue), d.dep);
  return (
    <div className="sous-titre">
      {DEPARTEMENTS[d.dep].icone} {DEPARTEMENTS[d.dep].nom} · apporté par {dir.interim ? 'le cabinet (intérim)' : dir.nom} le {libelleInstant(d.cree, false)}
      {d.choix === undefined && (
        <>
          {' '}
          · <strong style={{ color: d.echeance - instant(ligue) <= 2 ? 'var(--rouge)' : 'inherit' }}>à trancher {delai(ligue, d.echeance)}</strong>
        </>
      )}
    </div>
  );
}

function CarteDossier({ d, ouvert, onDecide }: { d: Dossier; ouvert?: boolean; onDecide?: (id: string) => void }) {
  const { ligue, actualiser } = useJeu();
  const [bilan, setBilan] = useState<string | null>(null);
  return (
    <section className={`carte siege-dossier${ouvert ? ' siege-dossier-cible' : ''}`} id={`dossier-${d.id}`}>
      <h3 style={{ margin: '0 0 4px' }}>{d.titre}</h3>
      <TeteDossier d={d} />
      <p>{d.texte}</p>
      {(d.equipes?.length || d.joueurs?.length) && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
          {d.equipes?.map((id) => (
            <NomEquipe key={id} id={id} court />
          ))}
          {d.joueurs?.map((id) => (ligue.joueurs[id] ? <NomJoueur key={id} id={id} /> : null))}
        </div>
      )}
      <blockquote className="siege-avis">{d.avis}</blockquote>
      <div className="siege-options">
        {d.options.map((o, i) => {
          const choisi = d.choix === i;
          return (
            <button
              key={i}
              className={`siege-option${i === d.recommandation ? ' recommandee' : ''}${choisi ? ' choisie' : ''}`}
              disabled={d.choix !== undefined}
              onClick={async () => {
                setBilan(deciderDossier(ligue, d.id, i));
                onDecide?.(d.id);
                await actualiser();
              }}
            >
              <span style={{ fontWeight: 700 }}>
                {choisi ? '✅ ' : ''}
                {o.libelle}
                {i === d.recommandation && (
                  <span className="badge" style={{ marginLeft: 6 }}>
                    recommandé
                  </span>
                )}
              </span>
              {o.detail && <span className="sous-titre">{o.detail}</span>}
              <Effets o={o} />
            </button>
          );
        })}
      </div>
      {(bilan ?? d.bilan) && <p className="siege-bilan">{bilan ?? d.bilan}</p>}
    </section>
  );
}

export function Dossiers({ id }: { id?: string }) {
  const { ligue } = useJeu();
  const siege = siegeDe(ligue);
  // Les dossiers tranchés pendant la visite restent affichés (avec le compte rendu de la décision).
  const [tranches, setTranches] = useState<string[]>([]);
  const ouverts = siege.dossiers.filter((d) => d.choix === undefined || tranches.includes(d.id)).sort((a, b) => a.echeance - b.echeance);
  const aTrancher = ouverts.filter((d) => d.choix === undefined).length;
  const cible = id ? siege.dossiers.find((d) => d.id === id) : undefined;
  const [onglet, setOnglet] = useState<'ouverts' | 'archives'>(cible && cible.choix !== undefined ? 'archives' : 'ouverts');
  const archives = siege.dossiers.filter((d) => d.choix !== undefined).reverse();
  useEffect(() => {
    if (id) document.getElementById(`dossier-${id}`)?.scrollIntoView({ block: 'start' });
  }, [id]);
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="onglets">
        <button className={`btn ${onglet === 'ouverts' ? 'actif' : ''}`} onClick={() => setOnglet('ouverts')}>
          📁 À trancher ({aTrancher})
        </button>
        <button className={`btn ${onglet === 'archives' ? 'actif' : ''}`} onClick={() => setOnglet('archives')}>
          🗄️ Décisions prises ({archives.length})
        </button>
      </div>
      {onglet === 'ouverts' && (
        <>
          <p className="sous-titre" style={{ margin: 0 }}>
            Chaque directeur t’apporte ses dossiers avec sa recommandation. Les flèches donnent l’effet attendu ; ce n’est qu’une estimation. Sans décision à
            l’échéance, ton cabinet applique la recommandation.
          </p>
          {ouverts.length === 0 && <div className="vide">Ton bureau est vide. Les directeurs t’apporteront de nouveaux dossiers au fil de la saison.</div>}
          {ouverts.map((d) => (
            <CarteDossier key={d.id} d={d} ouvert={d.id === id} onDecide={(x) => setTranches((t) => [...t, x])} />
          ))}
        </>
      )}
      {onglet === 'archives' &&
        archives.slice(0, 60).map((d) => (
          <details key={d.id} className="carte" open={d.id === id} id={`dossier-${d.id}`}>
            <summary style={{ cursor: 'pointer' }}>
              <strong>{d.titre}</strong>{' '}
              <span className="sous-titre">
                · {libelleInstant(d.decide ?? d.cree)} ·{' '}
                {d.auto ? 'décidé par le cabinet' : d.choix === d.recommandation ? 'recommandation suivie' : 'contre l’avis du directeur'}
              </span>
            </summary>
            <CarteDossier d={d} />
          </details>
        ))}
    </div>
  );
}

function Indicateurs() {
  const { ligue } = useJeu();
  const siege = siegeDe(ligue);
  const ref = siege.historique[Math.max(0, siege.historique.length - 5)];
  return (
    <>
      <p className="sous-titre" style={{ margin: '0 0 6px' }}>
        Chaque note va de 0 à 100 : c’est la satisfaction (ou la confiance) de ce groupe envers toi. 50 = neutre, au-dessus de 65 = très bon, sous 45 = danger.
        Sans action de ta part, chaque note revient doucement vers un niveau normal qui dépend de ton directeur du domaine.
      </p>
      <div className="siege-indicateurs">
        {ORDRE_INDICATEURS.map((k) => {
          const v = siege.indicateurs[k];
          const d = ref ? v - ref.valeurs[k] : 0;
          return (
            <div key={k} className="siege-indicateur" title={INDICATEURS[k].aide}>
              <div className="sous-titre">
                {INDICATEURS[k].icone} {INDICATEURS[k].nom}
              </div>
              <div className="siege-valeur" style={{ color: couleur(v) }}>
                {Math.round(v)}
                {Math.abs(d) >= 0.5 && <small className={d > 0 ? 'plus' : 'moins'}> {pm(d)}</small>}
              </div>
              <Jauge valeur={v} />
              <div className="sous-titre" style={{ fontSize: 12, marginTop: 4 }}>
                {INDICATEURS[k].aide}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

/** Le bureau du commissaire (tableau de bord du mode Commissaire). */
export function Bureau() {
  const { ligue, aller } = useJeu();
  const siege = siegeDe(ligue);
  const ouverts = dossiersOuverts(ligue).sort((a, b) => a.echeance - b.echeance);
  const agenda = prochainsEvenements(ligue, 7);
  const rapport = siege.rapports.filter((r) => r.id.startsWith('hebdo')).slice(-1)[0];
  const evaluation = siege.mandat.evaluations.slice(-1)[0];
  const reunion = reunionAnnuelle(ligue) ?? (ligue.reunionsAnnuelles ?? []).find((r) => r.saison === ligue.saison + 1);
  const resultats = useMemo(() => Object.values(ligue.resultats).filter((r) => r.phase === 'saison'), [ligue.resultats]);
  const conf = (c: 'Est' | 'Ouest') => classementConference(ligue.equipes, resultats, c).slice(0, 4);
  const c = confiance(ligue);
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {siege.mandat.limoge && (
        <div className="erreur">
          🎩 Le Board of Governors a mis fin à ton mandat. Tu peux continuer à suivre la ligue, ou commencer une nouvelle partie depuis l’écran d’accueil.
        </div>
      )}
      <section className="carte siege-entete">
        <div>
          <div className="sous-titre">Bureau du commissaire · 645 Fifth Avenue, New York</div>
          <h2 style={{ margin: '2px 0' }}>🏛️ {ligue.coach.nom}</h2>
          <div className="sous-titre">
            Mandat {siege.mandat.debut - 1}-{siege.mandat.fin}
            {siege.mandat.renouvellements ? ` (renouvelé ${siege.mandat.renouvellements} fois)` : ''} · Revenus de la ligue : {milliards(siege.revenus)} par an
            · Budget du siège : {budgetRestant(siege).toFixed(1).replace('.', ',')} M$ restants sur {siege.budget} M$
          </div>
        </div>
        <div className="siege-confiance" title="Ta cote auprès du Board : surtout les propriétaires, puis audiences, image, joueurs.">
          <div className="sous-titre">Confiance du Board</div>
          <div className="siege-valeur" style={{ color: couleur(c) }}>
            {c}
            <small>/100</small>
          </div>
          <Jauge valeur={c} />
        </div>
      </section>
      <Indicateurs />
      <div className="grille">
        <Carte
          titre={`📁 Sur ton bureau (${ouverts.length})`}
          actions={
            <button className="btn" onClick={() => aller({ page: 'dossiers' } as Vue)}>
              Tous les dossiers
            </button>
          }
        >
          {ouverts.length === 0 && <p className="sous-titre">Aucun dossier en attente.</p>}
          {ouverts.slice(0, 5).map((d) => (
            <button key={d.id} className="siege-ligne" onClick={() => aller({ page: 'dossiers', id: d.id } as Vue)}>
              <span>
                {DEPARTEMENTS[d.dep].icone} <strong>{d.titre}</strong>
              </span>
              <span className="sous-titre">{delai(ligue, d.echeance)}</span>
            </button>
          ))}
          {ligue.phase === 'intersaison' && reunion && !reunion.tenue && (
            <button className="siege-ligne" onClick={() => aller({ page: 'commissaire' })}>
              <span>
                🗳️ <strong>Réunion des propriétaires</strong> : {reunion.propositions.length} proposition(s) au vote
              </span>
              <span className="sous-titre">avant la saison</span>
            </button>
          )}
        </Carte>
        <Carte
          titre="🗓️ Agenda"
          actions={
            <button className="btn" onClick={() => aller({ page: 'agenda' })}>
              Tout l’agenda
            </button>
          }
        >
          {agenda.length === 0 && <p className="sous-titre">Rien de prévu.</p>}
          <ul className="liste-simple">
            {agenda.map((e) => (
              <li key={e.id}>
                <span className="sous-titre">{libelleInstant(e.quand, false)}</span> {e.icone} {e.titre}
              </li>
            ))}
          </ul>
        </Carte>
      </div>
      <div className="grille">
        <Carte
          titre="🗂️ Dernier rapport de ton cabinet"
          actions={
            <button className="btn" onClick={() => aller({ page: 'rapports' } as Vue)}>
              Tous les rapports
            </button>
          }
        >
          {!rapport && <p className="sous-titre">Ton chef de cabinet t’enverra son premier rapport à la fin de la semaine.</p>}
          {rapport && (
            <>
              <div className="sous-titre">
                {rapport.titre} · {rapport.auteur}
              </div>
              {rapport.sections
                .filter((s) => s.titre !== 'Les indicateurs')
                .map((s) => (
                  <div key={s.titre} style={{ marginTop: 6 }}>
                    <strong>{s.titre}</strong>
                    <ul className="liste-simple">
                      {s.lignes.slice(0, 4).map((l, i) => (
                        <li key={i}>{l}</li>
                      ))}
                    </ul>
                  </div>
                ))}
            </>
          )}
        </Carte>
        <Carte
          titre="🏀 La ligue"
          actions={
            <button className="btn" onClick={() => aller({ page: 'classements' })}>
              Classements
            </button>
          }
        >
          {ligue.champion && (
            <p>
              🏆 Champion {nomSaison(ligue.saison - (ligue.phase === 'intersaison' ? 1 : 0))} : <NomEquipe id={ligue.champion} />
            </p>
          )}
          {resultats.length > 0 && ligue.phase !== 'intersaison' ? (
            <div className="grille" style={{ gap: 10 }}>
              {(['Est', 'Ouest'] as const).map((k) => (
                <div key={k}>
                  <div className="sous-titre">{k}</div>
                  {conf(k).map((l) => (
                    <div key={l.equipeId} style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                      <NomEquipe id={l.equipeId} court />
                      <span className="sous-titre">
                        {l.v}-{l.d}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <p className="sous-titre">La saison n’a pas encore commencé.</p>
          )}
          {evaluation && (
            <p className="sous-titre">
              Dernière évaluation du Board ({nomSaison(evaluation.saison)}) : <strong>{evaluation.note}/100</strong> — {evaluation.verdict}
            </p>
          )}
        </Carte>
      </div>
      <GrandsChantiers />
    </div>
  );
}

/** Résumé des grands chantiers du commissaire : audiences, droits TV, expansion, ligues internationales. */
function GrandsChantiers() {
  const { ligue, aller } = useJeu();
  const siege = siegeDe(ligue);
  const moy = moyenneNationale(ligue);
  const tv = totalTV(ligue);
  const ex = expansionSiege(ligue);
  const etapeEx: Record<string, string> = {
    cadrage: 'droit d’entrée à fixer',
    candidatures: 'candidatures en cours',
    choix: 'identité et réalignement',
    vote: 'prête pour le vote du Board',
    approuvee: 'approuvée',
    refusee: 'rejetée, nouveau vote la saison prochaine',
  };
  const ligues = (['europe', 'afrique'] as const).map((id) => {
    const li = siege.ligues?.[id];
    const etat =
      !li || li.etape === 'projet'
        ? 'projet à lancer'
        : li.etape === 'consultations'
          ? `consultations (${li.clubs.filter((c) => c.statut === 'membre').length} clubs engagés)`
          : 'active';
    return { id, etat };
  });
  return (
    <div className="grille">
      <Carte
        titre="📺 Audiences et droits TV"
        actions={
          <span style={{ display: 'flex', gap: 6 }}>
            <button className="btn" onClick={() => aller({ page: 'audiences' })}>
              Audiences
            </button>
            <button className="btn" onClick={() => aller({ page: 'droitstv' })}>
              Droits TV
            </button>
          </span>
        }
      >
        <ul className="liste-simple">
          <li>
            Moyenne des matchs nationaux : <strong>{millions(moy)}</strong> de téléspectateurs
          </li>
          <li>
            Droits TV : <strong>{milliards(tv)}</strong> par an ({Math.round((tv / siege.revenus) * 100)} % des revenus)
          </li>
          {tvDe(ligue)
            .contrats.filter((c) => c.marche === 'us')
            .map((c) => (
              <li key={c.id}>
                {diffuseurTV(c.diffuseur).icone} {diffuseurTV(c.diffuseur).nom} :{' '}
                <span style={{ color: couleur(c.satisfaction) }}>{libelleSatisfaction(c.satisfaction)}</span>
              </li>
            ))}
        </ul>
      </Carte>
      <Carte titre="🌍 Les grands chantiers">
        <button className="siege-ligne" onClick={() => aller({ page: 'expansionsiege' })}>
          <span>
            🏗️ <strong>Expansion Seattle et Las Vegas</strong>
          </span>
          <span className="sous-titre">
            {ligue.expansion?.active ? '32 équipes' : ex ? etapeEx[ex.etape] : ligue.expansion ? 'décidée' : 'au coup d’envoi'}
          </span>
        </button>
        {ligues.map((l) => (
          <button key={l.id} className="siege-ligne" onClick={() => aller({ page: 'liguesinter' })}>
            <span>
              {CONFIG_INTER[l.id].icone} <strong>{CONFIG_INTER[l.id].nom}</strong>
            </span>
            <span className="sous-titre">{l.etat}</span>
          </button>
        ))}
      </Carte>
    </div>
  );
}

function CarteDirecteur({ d }: { d: Directeur }) {
  const { ligue, actualiser } = useJeu();
  const siege = siegeDe(ligue);
  const [message, setMessage] = useState<string | null>(null);
  const missions = MISSIONS.filter((m) => m.dep === d.dep);
  const [mission, setMission] = useState(missions[0]?.id ?? '');
  const candidats = siege.candidats.filter((c) => c.dep === d.dep);
  const [voirCandidats, setVoirCandidats] = useState(false);
  const enCours = d.mission ? MISSIONS.find((m) => m.id === d.mission!.id) : undefined;
  const maintenant = instant(ligue);
  const choisie = missions.find((m) => m.id === mission);
  return (
    <section className="carte siege-directeur">
      <div className="sous-titre">
        {DEPARTEMENTS[d.dep].icone} {DEPARTEMENTS[d.dep].nom}
      </div>
      <h3 style={{ margin: '2px 0' }}>{d.interim ? 'Poste vacant' : d.nom}</h3>
      <div className="sous-titre">{DEPARTEMENTS[d.dep].poste}</div>
      {!d.interim && (
        <>
          <div className="sous-titre" style={{ marginTop: 4 }}>
            {d.age} ans · {d.parcours} · {LIBELLE_PERSONNALITE[d.personnalite].nom} ({LIBELLE_PERSONNALITE[d.personnalite].description.toLowerCase()})
          </div>
          <div className="siege-stats">
            <span>Compétence</span>
            <strong style={{ color: couleur(d.competence) }}>{d.competence}</strong>
            <Jauge valeur={d.competence} />
            <span>Moral</span>
            <strong style={{ color: couleur(d.moral) }}>{Math.round(d.moral)}</strong>
            <Jauge valeur={d.moral} />
          </div>
          <div className="sous-titre">
            {d.salaire.toFixed(1).replace('.', ',')} M$ par an · contrat jusqu’en {d.finContrat}
            {(d.suivies || d.ignorees) && ` · avis suivis ${d.suivies ?? 0}, ignorés ${d.ignorees ?? 0}`}
          </div>
        </>
      )}
      {d.interim && <p className="sous-titre">Le cabinet assure l’intérim : dossiers moins bien préparés, aucune mission possible. Recrute un directeur.</p>}
      {!d.interim && (
        <div className="siege-mission">
          {enCours ? (
            <>
              🧭 <strong>{enCours.titre}</strong>
              <div className="siege-jauge">
                <div
                  style={{
                    width: `${Math.min(100, ((maintenant - d.mission!.debut) / Math.max(1, d.mission!.fin - d.mission!.debut)) * 100)}%`,
                    background: 'var(--bleu)',
                  }}
                />
              </div>
              <span className="sous-titre">Rapport attendu le {libelleInstant(d.mission!.fin, false)}</span>
            </>
          ) : (
            missions.length > 0 && (
              <>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <select className="btn" value={mission} onChange={(e) => setMission(e.target.value)} style={{ maxWidth: '100%' }}>
                    {missions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.titre}
                      </option>
                    ))}
                  </select>
                  <button
                    className="btn btn-principal"
                    onClick={async () => {
                      setMessage(confierMission(ligue, mission));
                      await actualiser();
                    }}
                  >
                    Confier la mission
                  </button>
                </div>
                {choisie && (
                  <div className="sous-titre">
                    {choisie.texte} {choisie.duree} jours · {choisie.cout ? `${choisie.cout.toString().replace('.', ',')} M$` : 'gratuit'}
                  </div>
                )}
              </>
            )
          )}
        </div>
      )}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
        {!d.interim && (
          <>
            <button
              className="btn"
              onClick={async () => {
                setMessage(prolongerDirecteur(ligue, d.id) ?? `${d.nom} prolonge de deux saisons.`);
                await actualiser();
              }}
            >
              Prolonger
            </button>
            <button
              className="btn"
              onClick={async () => {
                if (!window.confirm(`Remercier ${d.nom} ? Indemnité de départ : ${indemnite(ligue, d)} M$ pris sur le budget du siège.`)) return;
                setMessage(renvoyer(ligue, d.id));
                await actualiser();
              }}
            >
              Remercier
            </button>
          </>
        )}
        <button className="btn" onClick={() => setVoirCandidats(!voirCandidats)}>
          {d.interim ? 'Voir les candidats' : 'Candidats au poste'} ({candidats.length})
        </button>
      </div>
      {message && <p className="siege-bilan">{message}</p>}
      {(voirCandidats || (d.interim && candidats.length > 0)) && (
        <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
          {candidats.map((c) => (
            <div key={c.id} className="siege-candidat">
              <div>
                <strong>{c.nom}</strong> · {c.age} ans · {c.parcours}
                <div className="sous-titre">
                  Compétence <strong style={{ color: couleur(c.competence) }}>{c.competence}</strong> · {LIBELLE_PERSONNALITE[c.personnalite].nom} · demande{' '}
                  {c.salaire.toFixed(1).replace('.', ',')} M$ par an
                </div>
              </div>
              <button
                className="btn"
                disabled={!d.interim}
                title={d.interim ? '' : 'Remercie d’abord le directeur en place'}
                onClick={async () => {
                  setMessage(recruter(ligue, c.id) ?? `${c.nom} rejoint le siège.`);
                  await actualiser();
                }}
              >
                Recruter
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** Ton équipe de direction : les directeurs, leurs missions, le recrutement. */
export function EquipeDirection() {
  const { ligue } = useJeu();
  const siege = siegeDe(ligue);
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Carte titre="🏛️ Le siège de la ligue">
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Neuf départements, neuf directeurs. Plus un directeur est compétent, meilleurs sont ses conseils et ses missions, et mieux son département tient ses
          indicateurs au quotidien. Un directeur dont tu ignores souvent l’avis perd le moral et peut démissionner.
        </p>
        <div className="sous-titre">
          Budget annuel du siège : <strong>{siege.budget} M$</strong> · salaires : {masseSalarialeSiege(siege).toFixed(1).replace('.', ',')} M$ · missions et
          dépenses : {siege.depenses.toFixed(1).replace('.', ',')} M$ · <strong>reste {budgetRestant(siege).toFixed(1).replace('.', ',')} M$</strong>
        </div>
      </Carte>
      <div className="siege-directeurs">
        {ORDRE_DEPARTEMENTS.map((dep) => {
          const d = directeurDe(siege, dep);
          return <CarteDirecteur key={d.id} d={d} />;
        })}
      </div>
    </div>
  );
}

export function AgendaSiege() {
  const { ligue } = useJeu();
  const siege = siegeDe(ligue);
  const maintenant = instant(ligue);
  const avenir = prochainsEvenements(ligue, 60);
  const passes = siege.agenda
    .filter((e) => e.quand < maintenant)
    .slice(-15)
    .reverse();
  const parMois = new Map<string, typeof avenir>();
  for (const e of avenir) {
    const k = libelleInstant(e.quand).replace(/^\d+ /, '');
    parMois.set(k, [...(parMois.get(k) ?? []), e]);
  }
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Carte titre={`🗓️ Ton agenda · aujourd’hui ${libelleInstant(maintenant)}`}>
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Tenu par ton chef de cabinet : les grands rendez-vous de la ligue, les échéances de tes dossiers et les rapports de mission attendus.
        </p>
        {[...parMois.entries()].map(([mois, evts]) => (
          <div key={mois} style={{ marginBottom: 10 }}>
            <h3 style={{ margin: '6px 0', textTransform: 'capitalize' }}>{mois}</h3>
            {evts.map((e) => (
              <div key={e.id} className="siege-agenda">
                <span className="siege-agenda-date">{libelleInstant(e.quand, false)}</span>
                <span>
                  {e.icone} <strong>{e.titre}</strong>
                  <div className="sous-titre">
                    {e.texte}
                    {e.dep && ` · ${DEPARTEMENTS[e.dep].nom}`}
                  </div>
                </span>
              </div>
            ))}
          </div>
        ))}
        {avenir.length === 0 && <p className="sous-titre">Rien de prévu pour l’instant.</p>}
      </Carte>
      {passes.length > 0 && (
        <Carte titre="Déjà passé">
          {passes.map((e) => (
            <div key={e.id} className="siege-agenda passe">
              <span className="siege-agenda-date">{libelleInstant(e.quand, false)}</span>
              <span>
                {e.icone} {e.titre}
              </span>
            </div>
          ))}
        </Carte>
      )}
    </div>
  );
}

export function Rapports({ id }: { id?: string }) {
  const { ligue } = useJeu();
  const siege = siegeDe(ligue);
  const liste = [...siege.rapports].reverse();
  useEffect(() => {
    if (id) document.getElementById(`rapport-${id}`)?.scrollIntoView({ block: 'start' });
  }, [id]);
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {liste.length === 0 && <div className="vide">Aucun rapport pour l’instant : le premier arrive à la fin de la semaine.</div>}
      {liste.map((r, i) => (
        <details key={r.id} className="carte" open={r.id === id || (!id && i === 0)} id={`rapport-${r.id}`}>
          <summary style={{ cursor: 'pointer' }}>
            <strong>{r.titre}</strong>{' '}
            <span className="sous-titre">
              · {r.auteur} · {libelleInstant(r.quand)}
            </span>
          </summary>
          {r.sections.map((s) => (
            <div key={s.titre} style={{ marginTop: 8 }}>
              <strong>{s.titre}</strong>
              <ul className="liste-simple">
                {s.lignes.map((l, k) => (
                  <li key={k}>{l}</li>
                ))}
              </ul>
            </div>
          ))}
        </details>
      ))}
    </div>
  );
}

/** La réunion des propriétaires, vue du commissaire : tu proposes, ton directeur juridique compte les voix. */
export function ReunionCommissaire() {
  const { ligue, actualiser } = useJeu();
  const siege = siegeDe(ligue);
  const saison = ligue.phase === 'intersaison' ? ligue.saison : ligue.saison + 1;
  const r = (ligue.reunionsAnnuelles ?? []).find((x) => x.saison === saison);
  const cles = (Object.keys(REGLES) as CleRegle[]).filter((c) => !r?.propositions.some((p) => p.cle === c));
  const [cle, setCle] = useState<CleRegle>(cles[0] ?? 'deadline');
  const options = Object.keys(REGLES[cle].options).filter((v) => v !== valeurActuelle(ligue, cle));
  const [valeur, setValeur] = useState(options[0]);
  const [erreur, setErreur] = useState<string | null>(null);
  const juriste = directeurDe(siege, 'juridique');
  const besoin = Math.ceil(ligue.equipes.length * MAJORITE);
  const passees = (ligue.reunionsAnnuelles ?? []).filter((x) => x.tenue).reverse();
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre="⚖️ Règles de la ligue">
        <ul className="liste-simple">
          {(Object.keys(REGLES) as CleRegle[]).map((c) => (
            <li key={c}>
              <strong>{REGLES[c].nom}</strong> : {REGLES[c].options[valeurActuelle(ligue, c)]}
            </li>
          ))}
        </ul>
        <p className="sous-titre">
          Le Board of Governors (un propriétaire par équipe) se réunit chaque été, avant la saison. C’est toi qui fixes l’ordre du jour : jusqu’à trois
          changements de règles. Il faut {besoin} voix sur {ligue.equipes.length}. Une proposition rejetée te coûte un peu de crédit auprès des propriétaires.
        </p>
      </Carte>
      {!r?.tenue && (
        <Carte titre={`🗳️ Réunion ${nomSaison(saison)}${ligue.phase === 'intersaison' ? '' : ' (l’été prochain)'}`}>
          {(!r || r.propositions.length === 0) && <p className="sous-titre">Aucune proposition à l’ordre du jour.</p>}
          <div style={{ display: 'grid', gap: 10 }}>
            {r?.propositions.map((p) => {
              const voix = pointageVoix(ligue, p);
              return (
                <div key={p.id} className="question-presse">
                  <div>
                    <strong>{REGLES[p.cle].nom}</strong> : passer de <em>{REGLES[p.cle].options[valeurActuelle(ligue, p.cle)]}</em> à{' '}
                    <em>{REGLES[p.cle].options[p.valeur]}</em>
                  </div>
                  {!r.tenue && (
                    <div className="sous-titre">
                      ⚖️ Pointage de {juriste.interim ? 'ton cabinet' : juriste.nom} : environ{' '}
                      <strong style={{ color: voix >= besoin ? 'var(--vert)' : 'var(--rouge)' }}>{voix}</strong> voix pour, il en faut {besoin}.{' '}
                      <button
                        className="btn-lien"
                        onClick={async () => {
                          retirerProposition(ligue, p.id);
                          await actualiser();
                        }}
                      >
                        Retirer
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {!r?.tenue && (r?.propositions.length ?? 0) < 3 && cles.length > 0 && (
            <div className="question-presse" style={{ marginTop: 12 }}>
              <strong>Mettre une règle à l’ordre du jour</strong>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                <select
                  className="btn"
                  value={cle}
                  onChange={(e) => {
                    const c = e.target.value as CleRegle;
                    setCle(c);
                    setValeur(Object.keys(REGLES[c].options).filter((v) => v !== valeurActuelle(ligue, c))[0]);
                  }}
                >
                  {cles.map((c) => (
                    <option key={c} value={c}>
                      {REGLES[c].nom}
                    </option>
                  ))}
                </select>
                <select className="btn" value={valeur} onChange={(e) => setValeur(e.target.value)}>
                  {options.map((v) => (
                    <option key={v} value={v}>
                      {REGLES[cle].options[v]}
                    </option>
                  ))}
                </select>
                <button
                  className="btn"
                  onClick={async () => {
                    setErreur(proposer(ligue, cle, valeur));
                    await actualiser();
                  }}
                >
                  Ajouter
                </button>
              </div>
              {erreur && <div className="erreur">{erreur}</div>}
            </div>
          )}
          {ligue.phase === 'intersaison' && r && !r.tenue && (
            <>
              <button
                className="btn btn-principal"
                style={{ marginTop: 12 }}
                onClick={async () => {
                  tenirReunionAnnuelle(ligue);
                  await actualiser();
                }}
              >
                {r.propositions.length ? 'Ouvrir le vote' : 'Clore la réunion'}
              </button>
              <p className="sous-titre">Sinon, la réunion se tient au lancement de la saison.</p>
            </>
          )}
        </Carte>
      )}
      {passees.slice(0, 5).map((x) => (
        <Carte key={x.saison} titre={`Réunion ${nomSaison(x.saison)}`}>
          {x.propositions.length === 0 && <p className="sous-titre">Aucun changement au vote.</p>}
          {x.propositions.map((p) => (
            <div key={p.id} className="question-presse">
              {p.adoptee ? '✅' : '❌'} <strong>{REGLES[p.cle].nom}</strong> : {REGLES[p.cle].options[p.valeur]}{' '}
              <span className="sous-titre">
                ({p.pour?.length ?? 0} pour, {p.contre?.length ?? 0} contre)
              </span>
            </div>
          ))}
        </Carte>
      ))}
    </div>
  );
}
