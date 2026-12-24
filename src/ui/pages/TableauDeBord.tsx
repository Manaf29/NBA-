import { ordinal } from '../../moteur/redaction';
import { descendreA } from '../ancres';
import { LIGUE } from '../../moteur/marque';
import { renegociationOuverte } from '../../moteur/carriereGM';
import { RapportAnalyste } from '../RapportAnalyste';
import { useEffect, useMemo, useRef, useState } from 'react';
import { classementConference } from '../../moteur/classement';
import { enPreparation, effectif, equipeParId, formaterDate, matchsJouesMax, nomSaison, type MatchCalendrier } from '../../moteur/saison';
import { libelleRecompense, mediaParId } from '../../moteur/recompenses';
import { leaders } from '../../moteur/stats';
import { libelleObjectif } from '../../moteur/proprio';
import { LIBELLE_FORMAT, matchsParEquipe, type FormatSaison } from '../../moteur/calendrier';
import { entrainement, modeDuMatch, type ModeMatch } from '../../moteur/entrainement';
import { Evolution } from './Recompenses';
import { LigneActu } from './Actualites';
import { CarteCauserie } from './Groupe';
import { reunionAnnuelle } from '../../moteur/commissaire';
import { INFOS_COMPETITION, nation } from '../../moteur/international';
import { enVacances } from '../../moteur/vieperso';
import { couvertureDuJour, filActualites, LIBELLE_ACTU, type Actu } from '../../moteur/actualites';
import { demandesEntretien } from '../../moteur/vestiaire';
import { basculerJeVais, deleguerConference, jeVaisAuMatch } from '../../moteur/presse';
import { PrevisionsVue } from './PrevisionsVue';
import { Lecteur } from '../Lecteur';
import { BadgeEquipe, Carte, LigneMatch, Logo, NomEquipe, NomJoueur, f1, nomComplet, useJeu } from '../commun';
import { salleDe } from '../../moteur/salles';
import { destinationMessage } from './Messages';
import { INFOS_NOTIF, nonLues } from '../../moteur/notifications';

export function TableauDeBord() {
  const { ligue, version, aller, actualiser } = useJeu();
  const moi = ligue.equipeJoueur;
  const equipe = equipeParId(ligue, moi);
  const preparation = enPreparation(ligue);

  const donnees = useMemo(() => {
    const resultats = Object.values(ligue.resultats);
    const conf = classementConference(ligue.equipes, resultats, equipe.conference);
    const maLigne = conf.find((l) => l.equipeId === moi)!;
    const mesMatchs = ligue.calendrier.filter((m) => m.domicile === moi || m.exterieur === moi).sort((a, b) => a.jour - b.jour);
    const joues = mesMatchs.filter((m) => ligue.resultats[m.id]);
    const aVenir = mesMatchs.filter((m) => !ligue.resultats[m.id]);
    const matchsJoues = matchsJouesMax(ligue);
    return {
      conf,
      maLigne,
      joues: joues.slice(-5),
      aVenir: aVenir.slice(0, 25),
      matchsJoues,
    };
  }, [version, ligue]);

  const { conf, maLigne, joues, aVenir, matchsJoues } = donnees;
  // Playoffs : ma série en cours (ou la dernière jouée) et où on en est.
  const maSerie = [...ligue.series].reverse().find((s) => s.haut === moi || s.bas === moi);
  const etatSerie = (() => {
    if (!maSerie) return null;
    const pour = maSerie.haut === moi ? maSerie.vHaut : maSerie.vBas;
    const contre = maSerie.haut === moi ? maSerie.vBas : maSerie.vHaut;
    const adv = equipeParId(ligue, maSerie.haut === moi ? maSerie.bas : maSerie.haut);
    const tour =
      maSerie.tour === 4 ? `Finales ${LIGUE}` : maSerie.tour === 3 ? 'Finale de conférence' : maSerie.tour === 2 ? 'Demi-finale de conférence' : '1er tour';
    const texte = maSerie.vainqueur
      ? maSerie.vainqueur === moi
        ? `Série gagnée ${pour}-${contre}`
        : `Éliminés ${pour}-${contre}`
      : pour > contre
        ? `Tu mènes ${pour}-${contre}`
        : pour < contre
          ? `Tu es mené ${pour}-${contre}`
          : `Égalité ${pour}-${contre}`;
    return { tour, adv, texte, pour, contre, match: pour + contre + 1, fini: !!maSerie.vainqueur };
  })();
  const blesses = effectif(ligue, moi).filter((j) => j.blessure);
  const champion = ligue.champion;
  const dernierBilan = ligue.evolutions[ligue.evolutions.length - 1];
  const bilanRecent = dernierBilan && dernierBilan.saison === ligue.saison - 1 && ligue.jour < 21 ? dernierBilan : null;
  const mesEvolutions = bilanRecent
    ? bilanRecent.entrees.filter((e) => e.equipeId === moi && e.apres !== e.avant).sort((a, b) => b.apres - b.avant - (a.apres - a.avant))
    : [];
  const ladder = [...ligue.ladders].reverse().find((l) => l.saison === ligue.saison);
  const derniersPrix = (() => {
    const l = ligue.recompenses.filter((r) => r.saison === ligue.saison);
    if (!l.length) return [];
    const jour = l[l.length - 1].jour;
    return l.filter((r) => r.jour === jour);
  })();

  const conferences = ligue.presse?.enAttente ?? [];
  const aLaUne = filActualites(ligue, { importanceMin: 2 })
    .filter((a) => a.id !== couvertureDuJour(ligue)?.id)
    .slice(0, 4);
  const aVoir = ligue.phase === 'intersaison' || ligue.phase === 'terminee' ? [] : demandesEntretien(ligue);

  const prochain = aVenir[0];
  const adversaire = prochain ? (prochain.domicile === moi ? prochain.exterieur : prochain.domicile) : null;
  const [c1] = equipe.couleurs;
  const alertes: { texte: string; page: Parameters<typeof aller>[0] }[] = [
    ...(conferences.length
      ? [
          {
            texte: `${conferences.length} conférence${conferences.length > 1 ? 's' : ''} de presse`,
            page: { page: 'actualites' as const, ancre: 'conference' },
          },
        ]
      : []),
    ...(aVoir.length
      ? [
          {
            texte: `${aVoir.length} joueur${aVoir.length > 1 ? 's veulent' : ' veut'} te voir`,
            page: { page: 'vestiaire' as const, id: aVoir[0].id },
          },
        ]
      : []),
    ...(blesses.length
      ? [
          {
            texte: `${blesses.length} blessé${blesses.length > 1 ? 's' : ''}`,
            page: { page: 'equipe' as const, ancre: `eff-${blesses[0].id}` },
          },
        ]
      : []),
    ...(ligue.selectionCoach?.offres.length && !ligue.selectionCoach.poste
      ? [
          {
            texte: `${ligue.selectionCoach.offres.length} offre${ligue.selectionCoach.offres.length > 1 ? 's' : ''} de sélections nationales`,
            page: { page: 'international' as const, ancre: 'int-selection' },
          },
        ]
      : []),
  ];

  const adv = adversaire ? equipeParId(ligue, adversaire) : null;
  const formeRecente = (id: string) =>
    ligue.calendrier
      .filter((m) => (m.domicile === id || m.exterieur === id) && ligue.resultats[m.id])
      .sort((x, y) => x.jour - y.jour)
      .slice(-5)
      .map((m) => {
        const r = ligue.resultats[m.id];
        const pour = m.domicile === id ? r.scoreDom : r.scoreExt;
        const contre = m.domicile === id ? r.scoreExt : r.scoreDom;
        return pour > contre ? 'V' : 'D';
      })
      .join('-');
  const iMoi = conf.findIndex((l) => l.equipeId === moi);
  const debut = Math.max(0, Math.min(iMoi - 4, conf.length - 10));
  const extraitClassement = conf.slice(debut, debut + 10);
  const nonLus = nonLues(ligue).length;
  const derniersMessages = [...(ligue.notifications ?? [])].reverse().slice(0, 5);
  // Grosse nouvelle : le magazine prend la place. Sinon, le fil de la presse.
  const couverture = couvertureDuJour(ligue);
  const mesJoueurs = effectif(ligue, moi);
  const moyMoral = mesJoueurs.length ? mesJoueurs.reduce((t, j) => t + j.moral, 0) / mesJoueurs.length : 60;
  const moralGroupe: [string, string] =
    moyMoral >= 75
      ? ['Très bon', 'var(--vert)']
      : moyMoral >= 60
        ? ['Bon', '#a7d98c']
        : moyMoral >= 45
          ? ['Correct', 'var(--texte)']
          : moyMoral >= 32
            ? ['Tendu', 'var(--jaune)']
            : ['Explosif', 'var(--rouge)'];
  const conf100 = ligue.proprio?.confiance ?? 50;
  const confiance: [string, string] =
    conf100 >= 75
      ? ['Très bonne', 'var(--vert)']
      : conf100 >= 55
        ? ['Bonne', '#a7d98c']
        : conf100 >= 40
          ? ['Moyenne', 'var(--jaune)']
          : ['Fragile', 'var(--rouge)'];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="tdb-grille">
        <section
          className="tdb-carte tdb-match"
          style={{
            background: `linear-gradient(110deg, ${c1}55 0%, #121720 45%, ${adv ? adv.couleurs[0] : '#12233d'}55 100%)`,
          }}
        >
          {prochain && adv ? (
            <>
              <div className="tdb-ligne">
                <div className="tdb-sur orange">
                  {etatSerie && !etatSerie.fini && ligue.phase === 'playoffs' ? `${etatSerie.tour} · match ${etatSerie.match}` : 'Prochain match'} ·{' '}
                  {prochain.jour === ligue.jour ? 'aujourd’hui' : prochain.jour === ligue.jour + 1 ? 'demain' : formaterDate(ligue, prochain.jour)}
                </div>
                <div className="sous-titre">
                  {salleDe(ligue, prochain.domicile).nom} · {prochain.domicile === moi ? 'à domicile' : 'à l’extérieur'}
                </div>
              </div>
              <div className="tdb-affiche">
                {[equipe, adv].map((e, i) => {
                  const l =
                    conf.find((x) => x.equipeId === e.id) ??
                    classementConference(ligue.equipes, Object.values(ligue.resultats), e.conference).find((x) => x.equipeId === e.id);
                  return (
                    <button key={e.id} className={`tdb-camp ${i ? 'droite' : ''}`} onClick={() => aller({ page: 'equipe', id: e.id })}>
                      <BadgeEquipe e={e} taille={68} />
                      <span>
                        <strong>{e.nom}</strong>
                        <small>
                          {l ? `${l.v}-${l.d}` : '0-0'} · {formeRecente(e.id) || 'pas encore joué'}
                        </small>
                      </span>
                    </button>
                  );
                })}
                <div className="tdb-vs">{etatSerie && !etatSerie.fini && ligue.phase === 'playoffs' ? etatSerie.texte : 'VS'}</div>
              </div>
              <div className="tdb-actions">
                <button
                  className="btn"
                  onClick={() => {
                    const el = document.getElementById('rapport-analyste');
                    if (el) descendreA(el);
                  }}
                >
                  Rapport sur l’adversaire
                </button>
                <button className="btn" onClick={() => aller({ page: 'tactique' })}>
                  Tactique et minutes
                </button>
                {conferences.length > 0 ? (
                  <button className="btn" onClick={() => aller({ page: 'actualites', ancre: 'conference' })}>
                    Conférence de presse
                  </button>
                ) : (
                  <button className="btn" onClick={() => aller({ page: 'agenda' })}>
                    Calendrier
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="tdb-sur orange">{nomSaison(ligue.saison)}</div>
              <div className="tdb-affiche">
                <button className="tdb-camp" onClick={() => aller({ page: 'equipe', id: moi })}>
                  <BadgeEquipe e={equipe} taille={68} />
                  <span>
                    <strong>{equipe.nom}</strong>
                    <small>Pas de match programmé</small>
                  </span>
                </button>
              </div>
            </>
          )}
          {alertes.length > 0 && (
            <div className="tdb-alertes">
              {alertes.map((x) => (
                <button key={x.texte} onClick={() => aller(x.page)}>
                  {x.texte}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="tdb-carte">
          <div className="tdb-sur">Ma saison</div>
          <div className="tdb-bilan">
            <strong>
              {maLigne.v}-{maLigne.d}
            </strong>
            <span>{`${ordinal(maLigne.rang)} à l’${equipe.conference}`}</span>
          </div>
          <div className="tdb-infos">
            {ligue.proprio && (
              <>
                <div>
                  <span>Objectif du proprio</span>
                  <b>{libelleObjectif(ligue.proprio)}</b>
                </div>
                <div>
                  <span>Confiance du proprio</span>
                  <b style={{ color: confiance[1] }}>{confiance[0]}</b>
                </div>
              </>
            )}
            <div>
              <span>Moral du vestiaire</span>
              <b style={{ color: moralGroupe[1] }}>{moralGroupe[0]}</b>
            </div>
            <div>
              <span>10 derniers</span>
              <b>{maLigne.derniers10}</b>
            </div>
          </div>
        </section>

        <section className="tdb-carte tdb-liste">
          <div className="tdb-tete">
            <div className="tdb-sur">{`Classement ${equipe.conference}`}</div>
            <button className="btn-lien" onClick={() => aller({ page: 'classements' })}>
              Tout voir
            </button>
          </div>
          <div className="tdb-clt tdb-clt-tete">
            <span>#</span>
            <span>Équipe</span>
            <span>V</span>
            <span>D</span>
            <span>%</span>
          </div>
          {extraitClassement.map((l) => {
            const e = equipeParId(ligue, l.equipeId);
            const pct = l.v + l.d ? (l.v / (l.v + l.d)).toFixed(3).replace(/^0/, '') : '.000';
            return (
              <button key={l.equipeId} className={`tdb-clt ${l.equipeId === moi ? 'moi' : ''}`} onClick={() => aller({ page: 'equipe', id: l.equipeId })}>
                <span className="sous-titre">{l.rang}</span>
                <span className="tdb-clt-nom">
                  <i style={{ background: e.couleurs[1] }} />
                  {nomComplet(e)}
                </span>
                <span>{l.v}</span>
                <span>{l.d}</span>
                <span className="sous-titre">{pct}</span>
              </button>
            );
          })}
        </section>

        <section className="tdb-carte tdb-liste">
          <div className="tdb-tete">
            <div className="tdb-sur">Messages</div>
            {nonLus > 0 ? <span className="tdb-nonlus">{`${nonLus} non lu${nonLus > 1 ? 's' : ''}`}</span> : <span className="sous-titre">Tout est lu</span>}
          </div>
          {derniersMessages.length === 0 && (
            <div className="vide" style={{ padding: '12px 20px' }}>
              Aucun message pour l’instant.
            </div>
          )}
          {derniersMessages.map((m) => (
            <button
              key={m.id}
              className="tdb-msg"
              onClick={async () => {
                // Le message mène directement à l'endroit où agir.
                const dest = destinationMessage(m);
                if (!m.lu) {
                  m.lu = true;
                  await actualiser();
                }
                aller(dest ? dest.vue : { page: 'messages' });
              }}
            >
              <i className={m.lu ? '' : 'actif'} />
              <span>
                <small>
                  <span>{INFOS_NOTIF[m.cat]?.nom ?? 'Direction'}</span>
                  <span>{m.jour === ligue.jour ? 'Aujourd’hui' : m.jour === ligue.jour - 1 ? 'Hier' : formaterDate(ligue, m.jour)}</span>
                </small>
                <b style={{ fontWeight: m.lu ? 400 : 600 }}>{m.titre}</b>
              </span>
            </button>
          ))}
        </section>

        <AccueilPresse couverture={couverture} />
      </div>
      <div className="grille">
        {ligue.presaison?.saison === ligue.saison && ligue.presaison.matchs.length > 0 && preparation && (
          <Carte titre="Présaison">
            <p className="sous-titre">Quatre matchs amicaux pour roder les automatismes (ils ne comptent pas au classement).</p>
            {ligue.presaison.matchs
              .filter((m) => m.pour !== undefined && m.contre !== undefined)
              .map((m, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    gap: 8,
                    alignItems: 'center',
                    padding: '3px 0',
                  }}
                >
                  <strong
                    style={{
                      color: m.pour! > m.contre! ? 'var(--vert)' : 'var(--rouge)',
                      width: 18,
                    }}
                  >
                    {m.pour! > m.contre! ? 'V' : 'D'}
                  </strong>
                  <span>
                    {m.domicile ? 'vs' : '@'} <NomEquipe id={m.adversaire} court />
                  </span>
                  <strong>
                    {m.pour}-{m.contre}
                  </strong>
                  <span className="sous-titre">{m.meilleur}</span>
                </div>
              ))}
            <button className="btn" style={{ marginTop: 8 }} onClick={() => aller({ page: 'mesmatchs', ancre: '~matchs de presaison' })}>
              Voir le rapport de la présaison ▸
            </button>
          </Carte>
        )}
        {prochain && adversaire && (
          <div id="rapport-analyste" style={{ gridColumn: '1 / -1' }}>
            <RapportAnalyste advId={adversaire} />
          </div>
        )}
        {enVacances(ligue) && (
          <Carte titre="Tu es en vacances">
            <p>Ton staff dirige l’équipe jusqu’au {formaterDate(ligue, ligue.viePerso!.vacances!.fin)}. Simule les jours pour revenir.</p>
          </Carte>
        )}
        {!enVacances(ligue) && <CarteCauserie />}
        <Carte
          classe="sans-surlignage"
          titre="Mes matchs"
          actions={
            aVenir[0] && (
              <select
                className="btn"
                title="Avant le match : tu diriges toi-même, ou tu délègues à tes assistants"
                value={modeDuMatch(ligue, aVenir[0].id)}
                onChange={async (ev) => {
                  entrainement(ligue).matchs[aVenir[0].id] = ev.target.value as ModeMatch;
                  await actualiser();
                }}
              >
                <option value="dirige">Je dirige</option>
                <option value="delegue">Je délègue</option>
              </select>
            )
          }
        >
          <FilMatchs joues={joues} aVenir={aVenir} />
        </Carte>

        {(() => {
          const p = ligue.previsions.find((x) => x.saison === ligue.saison);
          if (!p || ligue.jour > 20 || ligue.phase !== 'saison') return null;
          return (
            <Carte
              titre="Les prévisions des médias"
              actions={
                <button className="btn-lien" onClick={() => aller({ page: 'recompenses' })}>
                  Tout lire
                </button>
              }
            >
              <PrevisionsVue previsions={p} complet={false} />
            </Carte>
          );
        })()}
        {couverture && aLaUne.length > 0 && (
          <Carte
            titre="Actualités et presse"
            actions={
              <button className="btn" onClick={() => aller({ page: 'actualites' })}>
                Tout lire
              </button>
            }
          >
            <div className="fil-actus">
              {aLaUne.map((a) => (
                <LigneActu key={a.id} a={a} />
              ))}
            </div>
          </Carte>
        )}
        {conferences.length > 0 && (
          <Carte titre="Conférence de presse">
            <p>
              {conferences.length === 1 ? 'Les journalistes t’attendent' : `${conferences.length} conférences t’attendent`} :{' '}
              <strong>{conferences[0].titre}</strong>. Tes réponses jouent sur le moral du groupe, ta popularité et parfois la confiance du proprio.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-principal" onClick={() => aller({ page: 'actualites' })}>
                Répondre aux journalistes
              </button>
              <button
                className="btn"
                title="Ton assistant y va à ta place, sans conséquence"
                onClick={async () => {
                  for (const c of conferences) deleguerConference(ligue, c.id);
                  await actualiser();
                }}
              >
                Envoyer mon assistant
              </button>
            </div>
          </Carte>
        )}
        {!preparation && ligue.expansion && !ligue.expansion.terminee && (ligue.expansion.active || ligue.phase === 'terminee') && (
          <Carte titre="Draft d’expansion">
            <p>
              {ligue.expansion.active
                ? moi === 'LVG' || moi === 'SEA'
                  ? 'Construis ton effectif : choisis tes 14 joueurs parmi ceux que les 30 équipes n’ont pas protégés. Si tu lances la saison sans le faire, ton staff choisira pour toi.'
                  : 'Las Vegas et Seattle vont piocher dans les effectifs. Vérifie tes 8 joueurs protégés avant de lancer la draft d’expansion.'
                : 'Las Vegas et Seattle arrivent cet été. Choisis dès maintenant les 8 joueurs que tu protèges.'}
            </p>
            <button className="btn btn-principal" onClick={() => aller({ page: 'expansion' })}>
              Aller à la draft d’expansion
            </button>
          </Carte>
        )}
        {ligue.phase === 'terminee' && (ligue.awards ?? []).some((a) => a.saison === ligue.saison) && (ligue.ceremonieVue ?? 0) < ligue.saison && (
          <Carte titre="Cérémonie des awards">
            <p>Les votes des journalistes sont tombés : MVP, DPOY, Rookie de l’année, All-{LIGUE}… Découvre les lauréats un par un.</p>
            <button className="btn btn-principal" onClick={() => aller({ page: 'ceremonie' })}>
              Lancer la cérémonie
            </button>
          </Carte>
        )}
        {(() => {
          const as = ligue.allStar?.find((a) => a.saison === ligue.saison);
          if (!as || ligue.phase !== 'saison' || ligue.jour - as.jour > 6) return null;
          const mesAS = (['Est', 'Ouest'] as const)
            .flatMap((c) => [...as.selections[c].titulaires, ...as.selections[c].remplacants, ...as.selections[c].remplacesBlesses])
            .filter((id) => ligue.joueurs[id]?.equipeId === moi);
          return (
            <Carte titre="All-Star Weekend">
              <p>
                {as.match.scoreA > as.match.scoreB ? 'L’Est' : 'L’Ouest'} remporte le All-Star Game {Math.max(as.match.scoreA, as.match.scoreB)}-
                {Math.min(as.match.scoreA, as.match.scoreB)}. MVP : <NomJoueur id={as.match.mvp} />.
                {mesAS.length > 0 && ` ${mesAS.length} de tes joueurs étaient sélectionnés.`}
              </p>
              <button className="btn btn-principal" onClick={() => aller({ page: 'allstar' })}>
                Tout le week-end
              </button>
            </Carte>
          );
        })()}
        {ligue.emploi && ligue.emploi.offres.length > 0 && (
          <Carte titre={ligue.emploi.licencie ? 'Tu as été renvoyé' : 'Des clubs t’appellent'}>
            <p>
              {ligue.emploi.licencie
                ? `${ligue.proprio?.nom ?? 'Le proprio'} a perdu confiance. ${ligue.emploi.offres.length} club(s) te proposent leur banc : choisis ta nouvelle équipe avant l’intersaison.`
                : `${ligue.emploi.offres.length} club(s) te proposent de les rejoindre. Tu peux accepter ou rester.`}
            </p>
            <button className="btn btn-principal" onClick={() => aller({ page: 'proprio' })}>
              Voir les offres
            </button>
          </Carte>
        )}
        {renegociationOuverte(ligue) && (
          <Carte titre="Ton contrat est à renégocier">
            <p>Ton contrat de GM arrive à échéance : discute ton salaire et ta durée avec {ligue.proprio?.nom ?? 'le proprio'}.</p>
            <button className="btn btn-principal" onClick={() => aller({ page: 'proprio' })}>
              Renégocier
            </button>
          </Carte>
        )}
        {ligue.phase === 'intersaison' && (
          <Carte titre="Été : free agency">
            <p>
              Les agents libres attendent tes offres. Tes joueurs en fin de contrat peuvent être re-signés grâce aux Bird rights. Quand tu as fini, lance la
              nouvelle saison depuis le bouton orange en bas à gauche.
            </p>
            <button className="btn btn-principal" onClick={() => aller({ page: 'freeagency' })}>
              Aller à la free agency
            </button>
            <label className="champ-tactique" style={{ marginTop: 12 }}>
              <span>Format de la saison prochaine</span>
              <select
                className="btn"
                value={ligue.reglages?.format ?? 'nba'}
                onChange={async (e) => {
                  ligue.reglages = {
                    ...(ligue.reglages ?? {}),
                    format: e.target.value as FormatSaison,
                  };
                  await actualiser();
                }}
              >
                {(Object.keys(LIBELLE_FORMAT) as FormatSaison[]).map((f) => (
                  <option key={f} value={f}>
                    {LIBELLE_FORMAT[f]} · {matchsParEquipe(ligue.equipes, f)} matchs
                  </option>
                ))}
              </select>
            </label>
          </Carte>
        )}
        {champion && ligue.phase === 'terminee' && (
          <Carte titre={`Champion ${nomSaison(ligue.saison)}`}>
            <div style={{ fontSize: 20, fontWeight: 800 }}>
              <NomEquipe id={champion} />
            </div>
            <p className="sous-titre">{champion === moi ? `Félicitations, tes joueurs sont champions ${LIGUE} !` : 'Place à l’intersaison.'}</p>
            <p>
              Prochaine étape : la <strong>loterie et la draft</strong>. Tu peux la jouer toi-même, ou lancer directement la saison suivante (la draft se fera
              alors automatiquement).
            </p>
            <button className="btn btn-principal" onClick={() => aller({ page: 'draft' })}>
              Aller à la draft
            </button>
          </Carte>
        )}
        {bilanRecent && (
          <Carte
            titre="Intersaison : progressions et déclins"
            actions={
              <button className="btn-lien" onClick={() => aller({ page: 'evolutions' })}>
                Tout voir
              </button>
            }
          >
            {mesEvolutions.length === 0 && <div className="vide">Aucun changement dans ton effectif.</div>}
            {mesEvolutions.slice(0, 8).map((e) => (
              <div
                key={e.joueurId}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span>
                  <NomJoueur id={e.joueurId} /> <span className="sous-titre">{e.age} ans</span>
                </span>
                <strong
                  style={{
                    color: e.apres > e.avant ? 'var(--vert)' : 'var(--rouge)',
                  }}
                >
                  {e.avant} → {e.apres}
                </strong>
              </div>
            ))}
          </Carte>
        )}
        {ligue.phase === 'terminee' &&
          (() => {
            const ts = (ligue.international?.tournois ?? []).filter((x) => x.annee === ligue.saison && !x.joue);
            if (!ts.length) return null;
            const mes = ts.flatMap((t) => t.equipes.flatMap((e) => e.joueurs.filter((s) => s.id && ligue.joueurs[s.id]?.equipeId === moi)));
            return (
              <Carte titre={`${ts.map((t) => INFOS_COMPETITION[t.comp].nom).join(', ')} ${ts[0].annee}`}>
                <p>
                  {ts.length === 1 ? `${ts[0].equipes.length} sélections, en ${nation(ts[0].hote)?.nom}.` : 'Les championnats continentaux de l’été.'}{' '}
                  {mes.length ? `${mes.length} de tes joueurs sont convoqués : ${mes.map((s) => s.nom).join(', ')}.` : 'Aucun de tes joueurs n’est convoqué.'}
                </p>
                <button className="btn btn-principal" onClick={() => aller({ page: 'international' })}>
                  Suivre {ts.length > 1 ? 'les compétitions' : 'la compétition'}
                </button>
              </Carte>
            );
          })()}
        {ligue.phase === 'intersaison' && reunionAnnuelle(ligue) && !reunionAnnuelle(ligue)!.tenue && (
          <Carte titre="Réunion des propriétaires">
            <p>
              Tu y représentes ton propriétaire : c’est toi qui votes pour le club sur les propositions du commissaire, et tu peux proposer ta propre réforme.
            </p>
            <button className="btn btn-principal" onClick={() => aller({ page: 'commissaire' })}>
              Aller à la réunion
            </button>
          </Carte>
        )}
        {aVoir.length > 0 && (
          <Carte titre="Le vestiaire gronde">
            <ul className="liste-simple">
              {aVoir.map((j) => (
                <li key={j.id}>
                  <NomJoueur id={j.id} /> {j.demandeTransfert ? 'a demandé son transfert.' : 'n’est pas content de son temps de jeu et demande à te voir.'}
                </li>
              ))}
            </ul>
            <button className="btn btn-principal" onClick={() => aller({ page: 'vestiaire', id: aVoir[0].id })}>
              Recevoir {aVoir.length > 1 ? 'les joueurs' : aVoir[0].nom}
            </button>
          </Carte>
        )}
        <Carte titre={nomComplet(equipe)} classe="sans-surlignage">
          <div className="stat-cle">
            <div>
              <strong>
                {maLigne.v}-{maLigne.d}
              </strong>
              <span>Bilan</span>
            </div>
            <div>
              <strong>{ordinal(maLigne.rang)}</strong>
              <span>Conf. {equipe.conference}</span>
            </div>
            <div>
              <strong>{maLigne.derniers10}</strong>
              <span>10 derniers</span>
            </div>
            <div>
              <strong>{maLigne.serie || '–'}</strong>
              <span>Série</span>
            </div>
            <div>
              <strong>{maLigne.v + maLigne.d ? f1((maLigne.ptsPour - maLigne.ptsContre) / (maLigne.v + maLigne.d)) : '–'}</strong>
              <span>Écart moyen</span>
            </div>
          </div>
          <h3 style={{ marginTop: 14 }}>Infirmerie</h3>
          {blesses.length === 0 ? (
            <div className="vide">Aucun blessé.</div>
          ) : (
            blesses.map((j) => (
              <div key={j.id}>
                <NomJoueur id={j.id} /> — {j.blessure!.nom} ({j.blessure!.joursRestants} j)
              </div>
            ))
          )}
        </Carte>

        <Carte
          titre="Récompenses & médias"
          actions={
            <button className="btn-lien" onClick={() => aller({ page: 'recompenses' })}>
              Tout voir
            </button>
          }
        >
          {derniersPrix.length === 0 && !ladder && <div className="vide">Le premier joueur de la semaine sera désigné lundi prochain.</div>}
          {derniersPrix.map((r) => (
            <div
              key={r.type + r.conference}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <span>
                <span className="sous-titre">
                  {libelleRecompense(r.type)} ({r.conference}) :
                </span>{' '}
                <NomJoueur id={r.joueurId} />
              </span>
              <span className="sous-titre">{f1(r.ligne.pts)} pts</span>
            </div>
          ))}
          {ladder && (
            <>
              <h3 style={{ marginTop: 14 }}>
                MVP ladder {ladder.final ? 'final' : `n°${ladder.numero}`} · {mediaParId(ladder.mediaId).media}
              </h3>
              {ladder.entrees.slice(0, 5).map((e) => (
                <div
                  key={e.joueurId}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span>
                    <strong>{e.rang}.</strong> <NomJoueur id={e.joueurId} /> <span className="sous-titre">{e.equipeId}</span>
                  </span>
                  {ladder.numero > 1 && <Evolution e={e.evolution} />}
                </div>
              ))}
            </>
          )}
        </Carte>

        <Carte
          titre="Leaders de la ligue"
          actions={
            <button className="btn-lien" onClick={() => aller({ page: 'leaders' })}>
              Tout voir
            </button>
          }
        >
          {(['pts', 'reb', 'ast'] as const).map((cat) => {
            const top = leaders(ligue.stats.saison, cat, matchsJoues, 3);
            return (
              <div key={cat} style={{ marginBottom: 8 }}>
                <div className="sous-titre">{{ pts: 'Points', reb: 'Rebonds', ast: 'Passes' }[cat]}</div>
                {top.length === 0 && <div className="vide">Pas encore de stats.</div>}
                {top.map((m) => (
                  <div key={m.joueurId} style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>
                      <NomJoueur id={m.joueurId} /> <span className="sous-titre">{m.equipeId}</span>
                    </span>
                    <strong>{f1(m[cat])}</strong>
                  </div>
                ))}
              </div>
            );
          })}
        </Carte>
        {ligue.proprio && (
          <Carte titre="Le proprio">
            <p style={{ margin: '4px 0' }}>
              <strong>Objectif :</strong> {libelleObjectif(ligue.proprio)}
            </p>
            <p className="sous-titre" style={{ margin: '4px 0' }}>
              Confiance de {ligue.proprio.nom} : {ligue.proprio.confiance}/100
              {ligue.proprio.evaluations.length > 0 &&
                ` · dernière évaluation : ${ligue.proprio.evaluations[ligue.proprio.evaluations.length - 1].delta >= 0 ? '+' : ''}${ligue.proprio.evaluations[ligue.proprio.evaluations.length - 1].delta}`}
            </p>
            <button className="btn" onClick={() => aller({ page: 'proprio' })}>
              Voir le proprio
            </button>
          </Carte>
        )}
      </div>
    </div>
  );
}

/** Mes matchs : les 5 derniers (avec le score) puis les suivants, dans une liste qu'on fait défiler. */
function FilMatchs({ joues, aVenir }: { joues: MatchCalendrier[]; aVenir: MatchCalendrier[] }) {
  const { ligue, aller, actualiser } = useJeu();
  const boite = useRef<HTMLDivElement>(null);
  const repere = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // On ouvre la liste sur le prochain match : les résultats sont juste au-dessus.
    if (boite.current && repere.current) boite.current.scrollTop = Math.max(0, repere.current.offsetTop - boite.current.offsetTop - 4);
  }, [joues.length, aVenir.length]);
  if (!joues.length && !aVenir.length) return <div className="vide">Aucun match programmé.</div>;
  const auto = ligue.presse?.reglages?.avantMatch === 'assistant' || ligue.presse?.reglages?.apresMatch === 'assistant';
  return (
    <div className="fil-matchs" ref={boite}>
      {joues.map((m) => (
        <button key={m.id} className="fil-match" onClick={() => aller({ page: 'match', id: m.id })} title="Voir la feuille de match">
          <LigneMatch dom={m.domicile} ext={m.exterieur} resultat={ligue.resultats[m.id]} etiquette={formaterDate(ligue, m.jour, true)} />
        </button>
      ))}
      <div ref={repere} className="fil-repere">
        {aVenir.length ? 'À venir' : 'Plus de match programmé'}
      </div>
      {aVenir.map((m) => {
        const j = jeVaisAuMatch(ligue, m.id);
        return (
          <div key={m.id} className="fil-match a-venir">
            <div style={{ flex: 1 }}>
              <LigneMatch dom={m.domicile} ext={m.exterieur} etiquette={formaterDate(ligue, m.jour, true)} />
            </div>
            {auto && (
              <button
                className={`btn ${j ? 'btn-principal' : ''}`}
                style={{ padding: '2px 8px' }}
                title={j ? 'Tu iras toi-même en conférence de presse si c’est un gros match' : 'Ton assistant ira en conférence ; clique pour y aller toi-même'}
                onClick={async () => {
                  basculerJeVais(ligue, m.id);
                  await actualiser();
                }}
              >
                {j ? 'J’y vais' : 'Presse'}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * L'encadré de presse de l'accueil. D'habitude : les dernières actualités, mes matchs compris.
 * Quand une grosse nouvelle tombe (gros transfert, record, star blessée, portrait…) : la couverture du magazine.
 */
function AccueilPresse({ couverture }: { couverture?: Actu }) {
  const { ligue, aller } = useJeu();
  const [lu, setLu] = useState<Actu | null>(null);
  const ouvrir = (a: Actu) => (a.corps ? setLu(a) : aller({ page: 'actualites', article: a.id }));
  const quand = (a: Actu) => (a.jour === ligue.jour ? 'Aujourd’hui' : a.jour === ligue.jour - 1 ? 'Hier' : formaterDate(ligue, a.jour, true));
  if (couverture) {
    const eq = ligue.equipes.find((e) => e.id === couverture.equipes[0]);
    return (
      <section className="tdb-carte tdb-une">
        {lu && <Lecteur a={lu} onFermer={() => setLu(null)} />}
        <div className="tdb-une-tete">
          <div>Le Parquet</div>
          <small>{`${LIBELLE_ACTU[couverture.type]} · ${quand(couverture)}`}</small>
        </div>
        {eq && (
          <div className="tdb-une-visuel" style={{ background: `linear-gradient(135deg, ${eq.couleurs[0]}, #1b1d22)` }}>
            <Logo equipe={eq} taille={64} />
          </div>
        )}
        <h3>{couverture.titre}</h3>
        <p>{couverture.texte}</p>
        <div className="tdb-une-liens">
          <button className="tdb-lire" onClick={() => ouvrir(couverture)}>
            Lire l’article →
          </button>
          <button className="tdb-lire" onClick={() => aller({ page: 'magazine' })}>
            Le magazine →
          </button>
        </div>
      </section>
    );
  }
  const fil = filActualites(ligue).slice(0, 6);
  return (
    <section className="tdb-carte tdb-liste">
      {lu && <Lecteur a={lu} onFermer={() => setLu(null)} />}
      <div className="tdb-tete">
        <div className="tdb-sur">Actualités et presse</div>
        <button className="btn-lien" onClick={() => aller({ page: 'actualites' })}>
          Tout lire
        </button>
      </div>
      {fil.length === 0 && (
        <div className="vide" style={{ padding: '12px 20px' }}>
          Les premières actualités arriveront avec la saison.
        </div>
      )}
      {fil.map((a) => (
        <button key={a.id} className="tdb-msg tdb-actu" onClick={() => ouvrir(a)}>
          <i style={{ background: ligue.equipes.find((e) => e.id === a.equipes[0])?.couleurs[1] ?? 'var(--bord)' }} />
          <span>
            <small>
              <span>{LIBELLE_ACTU[a.type]}</span>
              <span>{quand(a)}</span>
            </small>
            <b>{a.titre}</b>
          </span>
        </button>
      ))}
    </section>
  );
}
