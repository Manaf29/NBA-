import { RapportAnalyste } from "../RapportAnalyste";
import { ListeMessages } from "./Messages";
import { nonLues } from "../../moteur/notifications";
import { useMemo } from "react";
import { classementConference } from "../../moteur/classement";
import {
  enPreparation,
  effectif,
  equipeParId,
  formaterDate,
  matchsJouesMax,
  nomSaison,
} from "../../moteur/saison";
import { libelleRecompense, mediaParId } from "../../moteur/recompenses";
import { leaders } from "../../moteur/stats";
import { libelleObjectif } from "../../moteur/proprio";
import {
  LIBELLE_FORMAT,
  matchsParEquipe,
  type FormatSaison,
} from "../../moteur/calendrier";
import {
  entrainement,
  modeDuMatch,
  type ModeMatch,
} from "../../moteur/entrainement";
import { Evolution } from "./Recompenses";
import { LigneActu } from "./Actualites";
import { CarteCauserie } from "./Groupe";
import { reunionPossible } from "../../moteur/groupe";
import { campPossible } from "../../moteur/trainingcamp";
import { reunionAnnuelle } from "../../moteur/commissaire";
import { INFOS_COMPETITION, nation } from "../../moteur/international";
import { enVacances } from "../../moteur/vieperso";
import { filActualites } from "../../moteur/actualites";
import { demandesEntretien } from "../../moteur/vestiaire";
import {
  basculerJeVais,
  deleguerConference,
  jeVaisAuMatch,
} from "../../moteur/presse";
import { PrevisionsVue } from "./PrevisionsVue";
import { CartePreparation } from "../Preparation";
import {
  Carte,
  LigneMatch,
  Logo,
  NoteEquipe,
  NomEquipe,
  NomJoueur,
  f1,
  nomComplet,
  useJeu,
} from "../commun";

export function TableauDeBord() {
  const { ligue, version, aller, actualiser } = useJeu();
  const moi = ligue.equipeJoueur;
  const equipe = equipeParId(ligue, moi);
  const preparation = enPreparation(ligue);

  const donnees = useMemo(() => {
    const resultats = Object.values(ligue.resultats);
    const conf = classementConference(
      ligue.equipes,
      resultats,
      equipe.conference,
    );
    const maLigne = conf.find((l) => l.equipeId === moi)!;
    const mesMatchs = ligue.calendrier
      .filter((m) => m.domicile === moi || m.exterieur === moi)
      .sort((a, b) => a.jour - b.jour);
    const joues = mesMatchs.filter((m) => ligue.resultats[m.id]);
    const aVenir = mesMatchs.filter((m) => !ligue.resultats[m.id]);
    const matchsJoues = matchsJouesMax(ligue);
    return {
      conf,
      maLigne,
      joues: joues.slice(-5).reverse(),
      aVenir: aVenir.slice(0, 5),
      matchsJoues,
    };
  }, [version, ligue]);

  const { conf, maLigne, joues, aVenir, matchsJoues } = donnees;
  const blesses = effectif(ligue, moi).filter((j) => j.blessure);
  const champion = ligue.champion;
  const dernierBilan = ligue.evolutions[ligue.evolutions.length - 1];
  const bilanRecent =
    dernierBilan && dernierBilan.saison === ligue.saison - 1 && ligue.jour < 21
      ? dernierBilan
      : null;
  const mesEvolutions = bilanRecent
    ? bilanRecent.entrees
        .filter((e) => e.equipeId === moi && e.apres !== e.avant)
        .sort((a, b) => b.apres - b.avant - (a.apres - a.avant))
    : [];
  const ladder = [...ligue.ladders]
    .reverse()
    .find((l) => l.saison === ligue.saison);
  const derniersPrix = (() => {
    const l = ligue.recompenses.filter((r) => r.saison === ligue.saison);
    if (!l.length) return [];
    const jour = l[l.length - 1].jour;
    return l.filter((r) => r.jour === jour);
  })();

  const conferences = ligue.presse?.enAttente ?? [];
  const aLaUne = filActualites(ligue, { importanceMin: 2 }).slice(0, 4);
  const aVoir =
    ligue.phase === "intersaison" || ligue.phase === "terminee"
      ? []
      : demandesEntretien(ligue);

  const prochain = aVenir[0];
  const adversaire = prochain
    ? prochain.domicile === moi
      ? prochain.exterieur
      : prochain.domicile
    : null;
  const [c1, c2] = equipe.couleurs;
  const alertes: { texte: string; page: Parameters<typeof aller>[0] }[] = [
    ...(conferences.length
      ? [
          {
            texte: `🎤 ${conferences.length} conférence${conferences.length > 1 ? "s" : ""} de presse`,
            page: { page: "actualites" as const },
          },
        ]
      : []),
    ...(aVoir.length
      ? [
          {
            texte: `✋ ${aVoir.length} joueur${aVoir.length > 1 ? "s veulent" : " veut"} te voir`,
            page: { page: "vestiaire" as const },
          },
        ]
      : []),
    ...(blesses.length
      ? [
          {
            texte: `🩹 ${blesses.length} blessé${blesses.length > 1 ? "s" : ""}`,
            page: { page: "equipe" as const },
          },
        ]
      : []),
    ...(ligue.selectionCoach?.offres.length && !ligue.selectionCoach.poste
      ? [
          {
            texte: `🧥 ${ligue.selectionCoach.offres.length} offre${ligue.selectionCoach.offres.length > 1 ? "s" : ""} de sélections nationales`,
            page: { page: "international" as const },
          },
        ]
      : []),
  ];

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section
        className="hero-tdb"
        style={{
          background: `linear-gradient(120deg, ${c1} 0%, ${c1}e6 40%, ${c2}99 100%)`,
        }}
      >
        <div className="hero-equipe">
          <Logo equipe={equipe} taille={84} />
          <div>
            <div className="hero-saison">
              {nomSaison(ligue.saison)} ·{" "}
              {ligue.phase === "saison"
                ? "Saison régulière"
                : ligue.phase === "playin"
                  ? "Play-in"
                  : ligue.phase === "playoffs"
                    ? "Playoffs"
                    : ligue.phase === "terminee"
                      ? "Saison terminée"
                      : "Intersaison"}
            </div>
            <h1 className="hero-nom">
              {nomComplet(equipe)} <NoteEquipe id={moi} taille="grand" />
            </h1>
            <div className="hero-stats">
              <span>
                <strong>
                  {maLigne.v}-{maLigne.d}
                </strong>{" "}
                bilan
              </span>
              <span>
                <strong>{maLigne.rang}e</strong> à l’{equipe.conference}
              </span>
              {maLigne.serie && (
                <span>
                  série <strong>{maLigne.serie}</strong>
                </span>
              )}
              <span>
                10 derniers <strong>{maLigne.derniers10}</strong>
              </span>
            </div>
          </div>
        </div>
        {prochain && adversaire && (
          <button
            className="hero-prochain"
            onClick={() => aller({ page: "agenda" })}
          >
            <div className="hero-saison">
              Prochain match · {formaterDate(ligue, prochain.jour)}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                justifyContent: "center",
                marginTop: 6,
              }}
            >
              <Logo equipe={equipeParId(ligue, adversaire)} taille={46} />
              <div style={{ textAlign: "left" }}>
                <div style={{ fontWeight: 800 }}>
                  {prochain.domicile === moi ? "vs" : "@"}{" "}
                  {equipeParId(ligue, adversaire).nom}
                </div>
                <div style={{ fontSize: 12, opacity: 0.85 }}>
                  {prochain.jour === ligue.jour
                    ? "Aujourd’hui"
                    : prochain.jour === ligue.jour + 1
                      ? "Demain"
                      : `Dans ${prochain.jour - ligue.jour} jours`}
                </div>
              </div>
            </div>
          </button>
        )}
        {alertes.length > 0 && (
          <div className="hero-alertes">
            {alertes.map((a) => (
              <button key={a.texte} onClick={() => aller(a.page)}>
                {a.texte}
              </button>
            ))}
          </div>
        )}
      </section>
      <div className="grille">
        {preparation && (
          <div style={{ gridColumn: "1 / -1" }}>
            <CartePreparation />
          </div>
        )}
        {ligue.presaison?.saison === ligue.saison &&
          ligue.presaison.matchs.length > 0 &&
          ligue.phase === "saison" &&
          ligue.jour < 14 && (
            <Carte titre="🏟️ Présaison">
              <p className="sous-titre">
                Quatre matchs amicaux pour roder les automatismes (ils ne
                comptent pas au classement).
              </p>
              {ligue.presaison.matchs
                .filter((m) => m.pour !== undefined && m.contre !== undefined)
                .map((m, i) => (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      padding: "3px 0",
                    }}
                  >
                    <strong
                      style={{
                        color:
                          m.pour! > m.contre! ? "var(--vert)" : "var(--rouge)",
                        width: 18,
                      }}
                    >
                      {m.pour! > m.contre! ? "V" : "D"}
                    </strong>
                    <span>
                      {m.domicile ? "vs" : "@"}{" "}
                      <NomEquipe id={m.adversaire} court />
                    </span>
                    <strong>
                      {m.pour}-{m.contre}
                    </strong>
                    <span className="sous-titre">{m.meilleur}</span>
                  </div>
                ))}
              <button
                className="btn"
                style={{ marginTop: 8 }}
                onClick={() => aller({ page: "mesmatchs" })}
              >
                Voir le rapport de la présaison ▸
              </button>
            </Carte>
          )}
        {conferences.length > 0 && (
          <Carte titre="🎤 Conférence de presse">
            <p>
              {conferences.length === 1
                ? "Les journalistes t’attendent"
                : `${conferences.length} conférences t’attendent`}{" "}
              : <strong>{conferences[0].titre}</strong>. Tes réponses jouent sur
              le moral du groupe, ta popularité et parfois la confiance du
              proprio.
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                className="btn btn-principal"
                onClick={() => aller({ page: "actualites" })}
              >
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
        {!preparation &&
          ligue.expansion &&
          !ligue.expansion.terminee &&
          (ligue.expansion.active || ligue.phase === "terminee") && (
            <Carte titre="🆕 Draft d’expansion">
              <p>
                {ligue.expansion.active
                  ? moi === "LVG" || moi === "SEA"
                    ? "Construis ton effectif : choisis tes 14 joueurs parmi ceux que les 30 équipes n’ont pas protégés. Si tu lances la saison sans le faire, ton staff choisira pour toi."
                    : "Las Vegas et Seattle vont piocher dans les effectifs. Vérifie tes 8 joueurs protégés avant de lancer la draft d’expansion."
                  : "Las Vegas et Seattle arrivent cet été. Choisis dès maintenant les 8 joueurs que tu protèges."}
              </p>
              <button
                className="btn btn-principal"
                onClick={() => aller({ page: "expansion" })}
              >
                Aller à la draft d’expansion
              </button>
            </Carte>
          )}
        {ligue.phase === "terminee" &&
          (ligue.awards ?? []).some((a) => a.saison === ligue.saison) &&
          (ligue.ceremonieVue ?? 0) < ligue.saison && (
            <Carte titre="🏆 Cérémonie des awards">
              <p>
                Les votes des journalistes sont tombés : MVP, DPOY, Rookie de
                l’année, All-NBA… Découvre les lauréats un par un.
              </p>
              <button
                className="btn btn-principal"
                onClick={() => aller({ page: "ceremonie" })}
              >
                Lancer la cérémonie
              </button>
            </Carte>
          )}
        {(() => {
          const as = ligue.allStar?.find((a) => a.saison === ligue.saison);
          if (!as || ligue.phase !== "saison" || ligue.jour - as.jour > 6)
            return null;
          const mesAS = (["Est", "Ouest"] as const)
            .flatMap((c) => [
              ...as.selections[c].titulaires,
              ...as.selections[c].remplacants,
              ...as.selections[c].remplacesBlesses,
            ])
            .filter((id) => ligue.joueurs[id]?.equipeId === moi);
          return (
            <Carte titre="⭐ All-Star Weekend">
              <p>
                {as.match.scoreA > as.match.scoreB ? "L’Est" : "L’Ouest"}{" "}
                remporte le All-Star Game{" "}
                {Math.max(as.match.scoreA, as.match.scoreB)}-
                {Math.min(as.match.scoreA, as.match.scoreB)}. MVP :{" "}
                <NomJoueur id={as.match.mvp} />.
                {mesAS.length > 0 &&
                  ` ${mesAS.length} de tes joueurs étaient sélectionnés.`}
              </p>
              <button
                className="btn btn-principal"
                onClick={() => aller({ page: "allstar" })}
              >
                Tout le week-end
              </button>
            </Carte>
          );
        })()}
        {ligue.emploi && ligue.emploi.offres.length > 0 && (
          <Carte
            titre={
              ligue.emploi.licencie
                ? "🚪 Tu as été renvoyé"
                : "📞 Des clubs t’appellent"
            }
          >
            <p>
              {ligue.emploi.licencie
                ? `${ligue.proprio?.nom ?? "Le proprio"} a perdu confiance. ${ligue.emploi.offres.length} club(s) te proposent leur banc : choisis ta nouvelle équipe avant l’intersaison.`
                : `${ligue.emploi.offres.length} club(s) te proposent de les rejoindre. Tu peux accepter ou rester.`}
            </p>
            <button
              className="btn btn-principal"
              onClick={() => aller({ page: "proprio" })}
            >
              Voir les offres
            </button>
          </Carte>
        )}
        {ligue.proprio && (
          <Carte titre="🎩 Le proprio">
            <p style={{ margin: "4px 0" }}>
              <strong>Objectif :</strong> {libelleObjectif(ligue.proprio)}
            </p>
            <p className="sous-titre" style={{ margin: "4px 0" }}>
              Confiance de {ligue.proprio.nom} : {ligue.proprio.confiance}/100
              {ligue.proprio.evaluations.length > 0 &&
                ` · dernière évaluation : ${ligue.proprio.evaluations[ligue.proprio.evaluations.length - 1].delta >= 0 ? "+" : ""}${ligue.proprio.evaluations[ligue.proprio.evaluations.length - 1].delta}`}
            </p>
            <button className="btn" onClick={() => aller({ page: "proprio" })}>
              Voir le proprio
            </button>
          </Carte>
        )}
        {ligue.phase === "intersaison" && (
          <Carte titre="☀️ Été : free agency">
            <p>
              Les agents libres attendent tes offres. Tes joueurs en fin de
              contrat peuvent être re-signés grâce aux Bird rights. Quand tu as
              fini, lance la nouvelle saison depuis le bouton en haut.
            </p>
            <button
              className="btn btn-principal"
              onClick={() => aller({ page: "freeagency" })}
            >
              Aller à la free agency
            </button>
            <label className="champ-tactique" style={{ marginTop: 12 }}>
              <span>Format de la saison prochaine</span>
              <select
                className="btn"
                value={ligue.reglages?.format ?? "nba"}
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
                    {LIBELLE_FORMAT[f]} · {matchsParEquipe(ligue.equipes, f)}{" "}
                    matchs
                  </option>
                ))}
              </select>
            </label>
          </Carte>
        )}
        {champion && ligue.phase === "terminee" && (
          <Carte titre={`🏆 Champion ${nomSaison(ligue.saison)}`}>
            <div style={{ fontSize: 20, fontWeight: 800 }}>
              <NomEquipe id={champion} />
            </div>
            <p className="sous-titre">
              {champion === moi
                ? "Félicitations, tes joueurs sont champions NBA !"
                : "Place à l’intersaison."}
            </p>
            <p>
              Prochaine étape : la <strong>loterie et la draft</strong>. Tu peux
              la jouer toi-même, ou lancer directement la saison suivante (la
              draft se fera alors automatiquement).
            </p>
            <button
              className="btn btn-principal"
              onClick={() => aller({ page: "draft" })}
            >
              Aller à la draft
            </button>
          </Carte>
        )}
        {bilanRecent && (
          <Carte
            titre="🔔 Intersaison : progressions et déclins"
            actions={
              <button
                className="btn-lien"
                onClick={() => aller({ page: "evolutions" })}
              >
                Tout voir
              </button>
            }
          >
            {mesEvolutions.length === 0 && (
              <div className="vide">Aucun changement dans ton effectif.</div>
            )}
            {mesEvolutions.slice(0, 8).map((e) => (
              <div
                key={e.joueurId}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span>
                  <NomJoueur id={e.joueurId} />{" "}
                  <span className="sous-titre">{e.age} ans</span>
                </span>
                <strong
                  style={{
                    color: e.apres > e.avant ? "var(--vert)" : "var(--rouge)",
                  }}
                >
                  {e.avant} → {e.apres}
                </strong>
              </div>
            ))}
          </Carte>
        )}
        {(() => {
          const p = ligue.previsions.find((x) => x.saison === ligue.saison);
          if (!p || ligue.jour > 20 || ligue.phase !== "saison") return null;
          return (
            <Carte
              titre="📰 Les prévisions des médias"
              actions={
                <button
                  className="btn-lien"
                  onClick={() => aller({ page: "recompenses" })}
                >
                  Tout lire
                </button>
              }
            >
              <PrevisionsVue previsions={p} complet={false} />
            </Carte>
          );
        })()}
        <Carte titre={nomComplet(equipe)} classe="sans-surlignage">
          <div className="stat-cle">
            <div>
              <strong>
                {maLigne.v}-{maLigne.d}
              </strong>
              <span>Bilan</span>
            </div>
            <div>
              <strong>{maLigne.rang}e</strong>
              <span>Conf. {equipe.conference}</span>
            </div>
            <div>
              <strong>{maLigne.derniers10}</strong>
              <span>10 derniers</span>
            </div>
            <div>
              <strong>{maLigne.serie || "–"}</strong>
              <span>Série</span>
            </div>
            <div>
              <strong>
                {maLigne.v + maLigne.d
                  ? f1(
                      (maLigne.ptsPour - maLigne.ptsContre) /
                        (maLigne.v + maLigne.d),
                    )
                  : "–"}
              </strong>
              <span>Écart moyen</span>
            </div>
          </div>
          <h3 style={{ marginTop: 14 }}>Infirmerie</h3>
          {blesses.length === 0 ? (
            <div className="vide">Aucun blessé.</div>
          ) : (
            blesses.map((j) => (
              <div key={j.id}>
                <NomJoueur id={j.id} /> — {j.blessure!.nom} (
                {j.blessure!.joursRestants} j)
              </div>
            ))
          )}
        </Carte>

        <Carte
          classe="sans-surlignage"
          titre="Prochains matchs"
          actions={
            aVenir[0] && (
              <select
                className="btn"
                title="Avant le match : tu diriges toi-même, ou tu délègues à tes assistants"
                value={modeDuMatch(ligue, aVenir[0].id)}
                onChange={async (ev) => {
                  entrainement(ligue).matchs[aVenir[0].id] = ev.target
                    .value as ModeMatch;
                  await actualiser();
                }}
              >
                <option value="dirige">Je dirige</option>
                <option value="delegue">Je délègue</option>
              </select>
            )
          }
        >
          {aVenir.length === 0 && (
            <div className="vide">Aucun match programmé.</div>
          )}
          {aVenir.map((m) => {
            const auto =
              ligue.presse?.reglages?.avantMatch === "assistant" ||
              ligue.presse?.reglages?.apresMatch === "assistant";
            const j = jeVaisAuMatch(ligue, m.id);
            return (
              <div
                key={m.id}
                style={{ display: "flex", alignItems: "center", gap: 6 }}
              >
                <div style={{ flex: 1 }}>
                  <LigneMatch
                    dom={m.domicile}
                    ext={m.exterieur}
                    etiquette={formaterDate(ligue, m.jour, true)}
                  />
                </div>
                {auto && (
                  <button
                    className={`btn ${j ? "btn-principal" : ""}`}
                    style={{ padding: "2px 8px" }}
                    title={
                      j
                        ? "Tu iras toi-même en conférence de presse si c’est un gros match"
                        : "Ton assistant ira en conférence ; clique pour y aller toi-même"
                    }
                    onClick={async () => {
                      basculerJeVais(ligue, m.id);
                      await actualiser();
                    }}
                  >
                    🎤{j ? " J’y vais" : ""}
                  </button>
                )}
              </div>
            );
          })}
        </Carte>

        {enVacances(ligue) && (
          <Carte titre="🏖️ Tu es en vacances">
            <p>
              Ton staff dirige l’équipe jusqu’au{" "}
              {formaterDate(ligue, ligue.viePerso!.vacances!.fin)}. Simule les
              jours pour revenir.
            </p>
          </Carte>
        )}
        {!enVacances(ligue) && <CarteCauserie />}
        {ligue.phase === "terminee" &&
          (() => {
            const ts = (ligue.international?.tournois ?? []).filter(
              (x) => x.annee === ligue.saison && !x.joue,
            );
            if (!ts.length) return null;
            const mes = ts.flatMap((t) =>
              t.equipes.flatMap((e) =>
                e.joueurs.filter(
                  (s) => s.id && ligue.joueurs[s.id]?.equipeId === moi,
                ),
              ),
            );
            return (
              <Carte
                titre={`${INFOS_COMPETITION[ts[0].comp].emoji} ${ts.map((t) => INFOS_COMPETITION[t.comp].nom).join(", ")} ${ts[0].annee}`}
              >
                <p>
                  {ts.length === 1
                    ? `${ts[0].equipes.length} sélections, en ${nation(ts[0].hote)?.nom}.`
                    : "Les championnats continentaux de l’été."}{" "}
                  {mes.length
                    ? `${mes.length} de tes joueurs sont convoqués : ${mes.map((s) => s.nom).join(", ")}.`
                    : "Aucun de tes joueurs n’est convoqué."}
                </p>
                <button
                  className="btn btn-principal"
                  onClick={() => aller({ page: "international" })}
                >
                  Suivre {ts.length > 1 ? "les compétitions" : "la compétition"}
                </button>
              </Carte>
            );
          })()}
        {ligue.phase === "intersaison" &&
          reunionAnnuelle(ligue) &&
          !reunionAnnuelle(ligue)!.tenue && (
            <Carte titre="🏛️ Réunion des propriétaires">
              <p>
                Tu y représentes ton propriétaire : c’est toi qui votes pour le
                club sur les propositions du commissaire, et tu peux proposer ta
                propre réforme.
              </p>
              <button
                className="btn btn-principal"
                onClick={() => aller({ page: "commissaire" })}
              >
                Aller à la réunion
              </button>
            </Carte>
          )}
        {!preparation && !campPossible(ligue) && (
          <Carte titre="🏕️ Training camp">
            <p>
              Avant de lancer la saison, organise ton camp d’entraînement : à
              domicile ou en tournée à l’étranger, avec des agents libres à
              l’essai.
            </p>
            <button
              className="btn btn-principal"
              onClick={() => aller({ page: "trainingcamp" })}
            >
              Préparer le camp
            </button>
          </Carte>
        )}
        {!preparation && reunionPossible(ligue) && (
          <Carte titre="📋 Réunion de début de saison">
            <p>
              Fixe l’objectif devant le groupe, les règles de vie et choisis ton
              capitaine.
            </p>
            <button
              className="btn btn-principal"
              onClick={() => aller({ page: "vestiaire" })}
            >
              Réunir le groupe
            </button>
          </Carte>
        )}
        {aVoir.length > 0 && (
          <Carte titre="✋ Le vestiaire gronde">
            <ul className="liste-simple">
              {aVoir.map((j) => (
                <li key={j.id}>
                  <NomJoueur id={j.id} />{" "}
                  {j.demandeTransfert
                    ? "a demandé son transfert."
                    : "n’est pas content de son temps de jeu et demande à te voir."}
                </li>
              ))}
            </ul>
            <button
              className="btn btn-principal"
              onClick={() => aller({ page: "vestiaire", id: aVoir[0].id })}
            >
              Recevoir {aVoir.length > 1 ? "les joueurs" : aVoir[0].nom}
            </button>
          </Carte>
        )}
        <BoiteMessages />
        {prochain && adversaire && prochain.jour - ligue.jour <= 1 && (
          <RapportAnalyste advId={adversaire} />
        )}
        {aLaUne.length > 0 && (
          <Carte
            titre="À la une"
            actions={
              <button
                className="btn"
                onClick={() => aller({ page: "magazine" })}
              >
                Ouvrir le magazine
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
        <Carte titre="Derniers résultats" classe="sans-surlignage">
          {joues.length === 0 && (
            <div className="vide">
              La saison n'a pas encore commencé : clique sur « Jour suivant ».
            </div>
          )}
          {joues.map((m) => (
            <LigneMatch
              key={m.id}
              dom={m.domicile}
              ext={m.exterieur}
              resultat={ligue.resultats[m.id]}
              etiquette={formaterDate(ligue, m.jour, true)}
            />
          ))}
        </Carte>

        <Carte
          titre={`Conférence ${equipe.conference}`}
          actions={
            <button
              className="btn-lien"
              onClick={() => aller({ page: "classements" })}
            >
              Tout voir
            </button>
          }
        >
          <table>
            <tbody>
              {conf.slice(0, 10).map((l) => (
                <tr
                  key={l.equipeId}
                  className={l.equipeId === moi ? "moi" : ""}
                >
                  <td>{l.rang}</td>
                  <td className="gauche">
                    <NomEquipe id={l.equipeId} court />
                  </td>
                  <td>
                    {l.v}-{l.d}
                  </td>
                  <td>{l.ecart === 0 ? "–" : l.ecart.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Carte>

        <Carte
          titre="Récompenses & médias"
          actions={
            <button
              className="btn-lien"
              onClick={() => aller({ page: "recompenses" })}
            >
              Tout voir
            </button>
          }
        >
          {derniersPrix.length === 0 && !ladder && (
            <div className="vide">
              Le premier joueur de la semaine sera désigné lundi prochain.
            </div>
          )}
          {derniersPrix.map((r) => (
            <div
              key={r.type + r.conference}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <span>
                <span className="sous-titre">
                  {libelleRecompense(r.type)} ({r.conference}) :
                </span>{" "}
                <NomJoueur id={r.joueurId} />
              </span>
              <span className="sous-titre">{f1(r.ligne.pts)} pts</span>
            </div>
          ))}
          {ladder && (
            <>
              <h3 style={{ marginTop: 14 }}>
                MVP ladder {ladder.final ? "final" : `n°${ladder.numero}`} ·{" "}
                {mediaParId(ladder.mediaId).media}
              </h3>
              {ladder.entrees.slice(0, 5).map((e) => (
                <div
                  key={e.joueurId}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <span>
                    <strong>{e.rang}.</strong> <NomJoueur id={e.joueurId} />{" "}
                    <span className="sous-titre">{e.equipeId}</span>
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
            <button
              className="btn-lien"
              onClick={() => aller({ page: "leaders" })}
            >
              Tout voir
            </button>
          }
        >
          {(["pts", "reb", "ast"] as const).map((cat) => {
            const top = leaders(ligue.stats.saison, cat, matchsJoues, 3);
            return (
              <div key={cat} style={{ marginBottom: 8 }}>
                <div className="sous-titre">
                  {{ pts: "Points", reb: "Rebonds", ast: "Passes" }[cat]}
                </div>
                {top.length === 0 && (
                  <div className="vide">Pas encore de stats.</div>
                )}
                {top.map((m) => (
                  <div
                    key={m.joueurId}
                    style={{ display: "flex", justifyContent: "space-between" }}
                  >
                    <span>
                      <NomJoueur id={m.joueurId} />{" "}
                      <span className="sous-titre">{m.equipeId}</span>
                    </span>
                    <strong>{f1(m[cat])}</strong>
                  </div>
                ))}
              </div>
            );
          })}
        </Carte>
      </div>
    </div>
  );
}

/** Boîte de réception sur le tableau de bord : les derniers messages qui touchent ton équipe. */
function BoiteMessages() {
  const { ligue, aller } = useJeu();
  const toutes = [...(ligue.notifications ?? [])].reverse();
  if (!toutes.length) return null;
  const nb = nonLues(ligue).length;
  const liste = (nb ? toutes.filter((n) => !n.lu) : toutes).slice(0, 5);
  return (
    <Carte
      titre={`📬 Messages${nb ? ` · ${nb} non lu${nb > 1 ? "s" : ""}` : ""}`}
      actions={
        <button className="btn" onClick={() => aller({ page: "messages" })}>
          Tout voir
        </button>
      }
    >
      <ListeMessages liste={liste} />
    </Carte>
  );
}
