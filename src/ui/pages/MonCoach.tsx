import { ordinal } from '../../moteur/redaction';
import { ATTRIBUTS_COACH, LIBELLE_PASSE, libelleReputation } from '../../moteur/coach';
import { useState } from 'react';
import { equipeParId, effectif, nomSaison, type Ligue } from '../../moteur/saison';
import { INFOS_AWARD } from '../../moteur/awards';
import { NomEquipe, couleurNote, useJeu, Avatar } from '../commun';
import { ContratGMCarte } from './CarriereGM';
import { contratGM, distinctions, taxeAutorisee } from '../../moteur/carriereGM';
import { libelleObjectif, libelleVision, type Objectif } from '../../moteur/proprio';
import { classementConference } from '../../moteur/classement';
import { formaterMillions, masseSalariale, seuilsCap } from '../../moteur/contrats';
import { viePerso } from '../../moteur/vieperso';
import { Jauge, Ligne, Panneau, Segments, Tuile } from '../panneau';

type Etat = { texte: string; couleur: string; pct: number };
const BON = 'var(--vert)';
const LIMITE = 'var(--jaune)';
const MAL = 'var(--rouge)';

/** Rang de conférence demandé pour chaque objectif (approximation en cours de saison). */
const RANG_VISE: Partial<Record<Objectif, number>> = { playin: 10, playoffs: 6, deuxiemeTour: 4, finaleConf: 2, finale: 1, titre: 1 };

function etatObjectif(ligue: Ligue): Etat | null {
  const p = ligue.proprio;
  if (!p) return null;
  const e = equipeParId(ligue, ligue.equipeJoueur);
  const conf = classementConference(ligue.equipes, Object.values(ligue.resultats), e.conference);
  const moi = conf.find((x) => x.equipeId === e.id);
  if (!moi || moi.v + moi.d === 0) return { texte: 'Pas encore commencé', couleur: 'var(--texte-2)', pct: 0 };
  if (p.objectif === 'victoires' && p.cibleVictoires) {
    const projection = Math.round((moi.v / (moi.v + moi.d)) * 82);
    const pct = (projection / p.cibleVictoires) * 100;
    return { texte: `Projection : ${projection} V`, couleur: pct >= 100 ? BON : pct >= 90 ? LIMITE : MAL, pct };
  }
  if (p.objectif === 'developper') return { texte: 'Jugé en fin de saison', couleur: 'var(--texte-2)', pct: 50 };
  const vise = RANG_VISE[p.objectif] ?? 6;
  const pct = Math.min(100, (vise / moi.rang) * 100);
  return {
    texte: moi.rang <= vise ? 'En bonne voie' : moi.rang <= vise + 3 ? 'Limite' : 'En retard',
    couleur: moi.rang <= vise ? BON : moi.rang <= vise + 3 ? LIMITE : MAL,
    pct,
  };
}

export function MonCoach() {
  const { ligue } = useJeu();
  const [contrat, setContrat] = useState(false);
  const c = ligue.coach;
  const equipe = equipeParId(ligue, ligue.equipeJoueur);
  const p = ligue.proprio;
  const cg = p ? contratGM(ligue) : null;
  const derniere = c.historiqueNotes?.[c.historiqueNotes.length - 1];
  const titres = c.historique.filter((h) => h.resultat === 'Champion').length;
  const playoffs = c.historique.filter((h) => !/play-in|non qualifié|pas qualifié|^–$/i.test(h.resultat) && h.resultat !== '').length;
  const v = c.historique.reduce((s, h) => s + h.v, 0);
  const d = c.historique.reduce((s, h) => s + h.d, 0);
  const conf = classementConference(ligue.equipes, Object.values(ligue.resultats), equipe.conference);
  const moi = conf.find((x) => x.equipeId === equipe.id);
  const confiance: [string, string] = !p
    ? ['–', 'var(--texte-2)']
    : p.confiance >= 75
      ? ['Très bonne', BON]
      : p.confiance >= 45
        ? ['Bonne', BON]
        : p.confiance >= 25
          ? ['Fragile', LIMITE]
          : ['Menacé', MAL];

  // Objectifs de la saison : celui du proprio, la taxe de luxe, la vision.
  const objectifs: { nom: string; etat: Etat }[] = [];
  const eo = etatObjectif(ligue);
  if (p && eo) objectifs.push({ nom: libelleObjectif(p), etat: eo });
  if (p && !taxeAutorisee(ligue, ligue.saison)) {
    const masse = masseSalariale(effectif(ligue, equipe.id));
    const taxe = seuilsCap(ligue.saison).taxe;
    const marge = taxe - masse;
    objectifs.push({
      nom: 'Rester sous la taxe de luxe',
      etat: {
        texte: marge < 0 ? 'Dépassée' : marge < 5e6 ? `Limite (${formaterMillions(marge)})` : 'Respecté',
        couleur: marge < 0 ? MAL : marge < 5e6 ? LIMITE : BON,
        pct: Math.max(4, Math.min(100, (1 - masse / taxe) * 100 * 8)),
      },
    });
  }
  if (p?.vision)
    objectifs.push({
      nom: `Vision : ${libelleVision(p.vision).toLowerCase()}`,
      etat: p.vision.atteinte ? { texte: 'Atteinte', couleur: BON, pct: 100 } : { texte: 'En cours', couleur: 'var(--texte-2)', pct: 30 },
    });

  const lignesCarriere = [
    ...(ligue.phase !== 'terminee'
      ? [
          {
            saison: ligue.saison,
            equipeId: equipe.id,
            bilan: moi ? `${moi.v}-${moi.d}` : '0-0',
            rang: moi ? `${ordinal(moi.rang)} ${equipe.conference}` : '–',
            resultat: 'En cours',
            couleur: 'var(--texte-2)',
          },
        ]
      : []),
    ...[...c.historique].reverse().map((h) => ({
      saison: h.saison,
      equipeId: h.equipeId,
      bilan: `${h.v}-${h.d}`,
      rang: '',
      resultat: h.resultat,
      couleur: h.resultat === 'Champion' ? 'var(--accent)' : /tour|finale|conférence/i.test(h.resultat) ? BON : LIMITE,
    })),
  ];
  const dist = distinctions(ligue);
  const vp = viePerso(ligue);

  return (
    <div className="moi-page">
      <div className="pn-grille-3">
        <section className="pn pn-plein moi-identite">
          <div className="moi-identite-haut" style={{ background: `linear-gradient(180deg, ${equipe.couleurs[0]}66 0%, var(--carte) 100%)` }}>
            <span className="moi-avatar">
              <Avatar nom={c.nom} taille={90} />
            </span>
            <div className="moi-nom">{c.nom}</div>
            <div className="sous-titre" style={{ color: '#c5ccd6' }}>
              General Manager · {equipe.ville} {equipe.nom}
            </div>
          </div>
          <div style={{ padding: '6px 24px 20px', display: 'flex', flexDirection: 'column' }}>
            <Ligne l="Âge">{c.age} ans</Ligne>
            <Ligne l="Réputation" title={libelleReputation(c.reputation)}>
              <Segments valeur={c.reputation} />
            </Ligne>
            {cg && <Ligne l="Contrat">Jusqu’en juin {cg.fin + 1}</Ligne>}
            {cg && <Ligne l="Salaire">{(cg.salaire / 1e6).toFixed(1).replace('.', ',')} M$ / an</Ligne>}
            <Ligne l="Parcours">{LIBELLE_PASSE[c.passe]}</Ligne>
            <Ligne l="Confiance du proprio" couleur={confiance[1]}>
              {confiance[0]}
            </Ligne>
          </div>
          {p && (
            <div style={{ marginTop: 'auto', padding: '0 24px 24px' }}>
              <button className="btn moi-bouton" onClick={() => setContrat((x) => !x)}>
                {contrat ? 'Fermer' : 'Renégocier mon contrat'}
              </button>
            </div>
          )}
        </section>

        <div className="pn-col">
          <div className="pn-tuiles moi-tuiles">
            <Tuile l="Saisons">{c.historique.length + (ligue.phase !== 'terminee' ? 1 : 0)}</Tuile>
            <Tuile l="Bilan">
              {v + (moi?.v ?? 0)}-{d + (moi?.d ?? 0)}
            </Tuile>
            <Tuile l="Playoffs">{playoffs}</Tuile>
            <Tuile l="Titres" couleur="var(--accent)">
              {titres}
            </Tuile>
          </div>
          {contrat && <ContratGMCarte />}
          <Panneau titre="Ma carrière saison par saison" plein>
            <div className="table-defile">
              <table className="pn-table">
                <thead>
                  <tr>
                    <th className="gauche">Saison</th>
                    <th className="gauche">Équipe</th>
                    <th className="gauche">Bilan</th>
                    <th className="gauche">Rang</th>
                    <th className="gauche">Résultat</th>
                  </tr>
                </thead>
                <tbody>
                  {lignesCarriere.map((l) => (
                    <tr key={l.saison}>
                      <td className="gauche" style={{ color: '#c5ccd6' }}>
                        {nomSaison(l.saison)}
                      </td>
                      <td className="gauche">
                        <b>
                          <NomEquipe id={l.equipeId} />
                        </b>
                      </td>
                      <td className="gauche">{l.bilan}</td>
                      <td className="gauche">{l.rang || '–'}</td>
                      <td className="gauche" style={{ color: l.couleur }}>
                        {l.resultat}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panneau>
          <Panneau titre="Mes attributs de coach" droite="Évoluent en fin de saison">
            <div className="moi-attributs">
              {ATTRIBUTS_COACH.map((a) => {
                const delta = derniere ? derniere.apres[a.cle] - derniere.avant[a.cle] : 0;
                return (
                  <div
                    key={a.cle}
                    className="fjn-attr"
                    title={a.effet + (derniere?.raisons[a.cle] ? ` · ${nomSaison(derniere.saison)} : ${derniere.raisons[a.cle]}` : '')}
                  >
                    <span>{a.nom}</span>
                    <b style={{ color: couleurNote(c.attributs[a.cle]) }}>
                      {c.attributs[a.cle]}
                      {delta !== 0 && (
                        <small style={{ color: delta > 0 ? BON : MAL, marginLeft: 4 }}>
                          {delta > 0 ? '+' : ''}
                          {delta}
                        </small>
                      )}
                    </b>
                  </div>
                );
              })}
            </div>
            <div className="pn-serre">
              <Ligne l="Réputation">
                {c.reputation}/100 · {libelleReputation(c.reputation)}
              </Ligne>
              <Ligne l="Popularité">{c.popularite}/100</Ligne>
            </div>
          </Panneau>
        </div>

        <div className="pn-col">
          <Panneau titre="Objectifs de la saison">
            {objectifs.length === 0 && <span className="sous-titre">Pas d’objectif fixé.</span>}
            {objectifs.map((o) => (
              <div key={o.nom} className="moi-objectif">
                <div>
                  <span>{o.nom}</span>
                  <b style={{ color: o.etat.couleur }}>{o.etat.texte}</b>
                </div>
                <Jauge pct={o.etat.pct} couleur={o.etat.couleur} />
              </div>
            ))}
          </Panneau>
          <Panneau titre="Mes récompenses">
            {dist.length === 0 && (
              <span className="sous-titre">Finis dans le top 5 des votes de GM ou de Coach de l’année pour qu’elles apparaissent ici.</span>
            )}
            {dist.slice(0, 5).map((x) => (
              <div key={`${x.saison}-${x.type}`} className="moi-recompense">
                <span className="moi-trophee" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#E8C35A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 4h8v5a4 4 0 0 1-8 0zM12 13v4M8 21h8" />
                  </svg>
                </span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{INFOS_AWARD[x.type].nom}</div>
                  <div className="sous-titre" style={{ fontSize: 12 }}>
                    {nomSaison(x.saison)} · {x.rang === 1 ? 'lauréat' : `${x.rang}e des votes`}
                  </div>
                </div>
              </div>
            ))}
          </Panneau>
          {
            <Panneau titre="Vie perso">
              <div className="pn-serre">
                <Ligne l="Fortune">{formaterMillions(vp.argent)}</Ligne>
                <Ligne l="Bien-être">{Math.round(vp.bienEtre)} / 100</Ligne>
              </div>
              <AllerViePerso />
            </Panneau>
          }
        </div>
      </div>
    </div>
  );
}

function AllerViePerso() {
  const { aller } = useJeu();
  return (
    <button className="btn-lien moi-lien" onClick={() => aller({ page: 'vieperso' })}>
      Ouvrir ma vie perso →
    </button>
  );
}
