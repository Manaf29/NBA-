import { useState } from 'react';
import { filActualites } from '../../moteur/actualites';
import { LigneActu } from './Actualites';
import type { Joueur } from '../../moteur/types';
import { ATTRIBUTS } from '../../moteur/notes';
import { profilJoueur } from '../../moteur/profils';
import { libelleRecompense } from '../../moteur/recompenses';
import { INFOS_AWARD, palmaresDe } from '../../moteur/awards';
import { selectionsAllStar } from '../../moteur/allstar';
import { nomSaison } from '../../moteur/saison';
import { moyennes } from '../../moteur/stats';
import { libelleContrat } from '../contrat';
import { INFOS_COMPETITION, MEDAILLE, carriereInternationale, drapeau } from '../../moteur/international';
import { LIBELLE_RAISON } from '../../moteur/vestiaire';
import { libelleChoix, rechercherPreneurs, rechercherPrix, tradesOuverts, type OffreTrade } from '../../moteur/trades';
import { Carte, NomEquipe, Note, Potentiel, couleurNote, dateSaison, f1, pct, useJeu } from '../commun';

const COULEUR_STYLE: Record<string, string> = { Offensif: 'orange', Défensif: 'vert', Équilibré: '' };

function salaire(s?: number): string {
  if (!s) return '–';
  return s >= 1e6 ? `${(s / 1e6).toFixed(1).replace('.', ',')} M$` : `${Math.round(s / 1000)} k$`;
}

export function nomPays(code: string): string {
  try {
    return new Intl.DisplayNames(['fr'], { type: 'region' }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

function Bio({ j }: { j: Joueur }) {
  const elems: string[] = [];
  if (j.rookie) elems.push('Rookie');
  else if (j.experience !== undefined) elems.push(j.experience <= 1 ? `${j.experience} an d'expérience` : `${j.experience} ans d'expérience`);
  if (j.draft) elems.push(`Draft ${j.draft.annee} : ${j.draft.choix === 1 ? '1er' : `${j.draft.choix}e`} choix`);
  else if (j.experience !== undefined) elems.push('Non drafté');
  if (j.formation) elems.push(j.formation);
  if (j.pays) elems.push(nomPays(j.pays));
  if (j.contrat) elems.push(`Contrat : ${salaire(j.contrat.salaire)} · ${libelleContrat(j.contrat)}`);
  else elems.push('Agent libre');
  return elems.length ? <div className="sous-titre">{elems.join(' · ')}</div> : null;
}

export function FicheJoueur({ id }: { id: string }) {
  const { ligue, aller } = useJeu();
  const j = ligue.joueurs[id];
  const titres = ligue.palmares.filter((p) => ligue.carrieres?.[id]?.some((l) => l.saison === p.saison && l.equipeId === p.champion && l.po));
  if (!j) return <div className="vide">Joueur introuvable.</div>;
  const profil = profilJoueur(j);
  const prix = ligue.recompenses.filter((r) => r.joueurId === id);
  const ladders = ligue.ladders.filter((l) => l.entrees.some((e) => e.joueurId === id));

  const groupes = [...new Set(ATTRIBUTS.map((a) => a.groupe))];
  const saison = ligue.stats.saison[id] ? moyennes(ligue.stats.saison[id]) : null;
  const po = ligue.stats.playoffs[id] ? moyennes(ligue.stats.playoffs[id]) : null;
  const r = j.reference;

  const ligneStats = (titre: string, m: ReturnType<typeof moyennes> | null) =>
    m && (
      <tr>
        <td className="gauche">{titre}</td>
        <td>{m.mj}</td>
        <td>{f1(m.min)}</td>
        <td>{f1(m.pts)}</td>
        <td>{f1(m.reb)}</td>
        <td>{f1(m.ast)}</td>
        <td>{f1(m.stl)}</td>
        <td>{f1(m.blk)}</td>
        <td>{f1(m.tov)}</td>
        <td>{pct(m.fgPct)}</td>
        <td>{pct(m.tpPct)}</td>
        <td>{pct(m.ftPct)}</td>
      </tr>
    );

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h1 style={{ margin: 0 }}>{j.nom}</h1>
            <div className="sous-titre" style={{ marginBottom: 6 }}>
              {j.poste} · {j.age} ans · {(j.taille / 100).toFixed(2).replace('.', ',')} m
            </div>
            <NomEquipe id={j.equipeId} />
            <div style={{ marginTop: 6 }}>
              <Bio j={j} />
            </div>
          </div>
          <div className="stat-cle">
            <div>
              <strong>
                <Note valeur={j.general} />
              </strong>
              <span>Note générale</span>
            </div>
            <div>
              <strong>
                <Potentiel j={j} />
              </strong>
              <span>Potentiel</span>
            </div>
            <div>
              <strong>{j.forme > 0 ? '+' : ''}{f1(j.forme)}</strong>
              <span>Forme</span>
            </div>
            <div>
              <strong>{Math.round(j.moral)}</strong>
              <span>Moral</span>
            </div>
          </div>
        </div>
        {(() => {
          const ev = [...ligue.evolutions].reverse().map((b) => ({ b, e: b.entrees.find((x) => x.joueurId === id) })).find((x) => x.e);
          if (!ev?.e || ev.e.apres === ev.e.avant) return null;
          const d = ev.e.apres - ev.e.avant;
          return (
            <p className="sous-titre">
              Été {nomSaison(ev.b.saison)} :{' '}
              <strong style={{ color: d > 0 ? 'var(--vert)' : 'var(--rouge)' }}>
                {ev.e.avant} → {ev.e.apres} ({d > 0 ? '+' : ''}
                {d})
              </strong>{' '}
              · {ev.e.raison}
            </p>
          );
        })()}
        {j.blessure && (
          <p>
            <span className="badge rouge">Blessé</span> {j.blessure.nom}, encore {j.blessure.joursRestants} jour(s).
          </p>
        )}
        {j.demandeTransfert && (
          <p>
            <span className="badge rouge">Demande de transfert</span> Il veut quitter son équipe{j.demandeTransfert.raison ? ` : ${LIBELLE_RAISON[j.demandeTransfert.raison].texte}` : ''}.
          </p>
        )}
        {j.equipeId === ligue.equipeJoueur && (
          <button className="btn" onClick={() => aller({ page: 'vestiaire', id: j.id })}>
            💬 Entretien individuel
          </button>
        )}{' '}
        {j.equipeId !== 'FA' && <RechercheEchange joueurId={j.id} />}
      </Carte>
      {carriereInternationale(ligue, j.id).length > 0 && (
        <Carte titre={`${drapeau(j.pays ?? 'US')} En sélection`}>
          <ul className="liste-simple">
            {carriereInternationale(ligue, j.id).map(({ t, s, rang }) => (
              <li key={t.comp + t.annee}>
                {MEDAILLE[rang] || `${rang}e`} <strong>{INFOS_COMPETITION[t.comp].nom} {t.annee}</strong> ·{' '}
                {s.mj ? `${(s.pts / s.mj).toFixed(1).replace('.', ',')} pts, ${(s.reb / s.mj).toFixed(1).replace('.', ',')} reb, ${(s.ast / s.mj).toFixed(1).replace('.', ',')} pd` : 'n’a pas joué'}
                {t.mvp?.id === j.id && ' · MVP'}
              </li>
            ))}
          </ul>
        </Carte>
      )}
      {filActualites(ligue, { joueur: j.id }).length > 0 && (
        <Carte titre="📰 Dans les médias">
          <div className="fil-actus">
            {filActualites(ligue, { joueur: j.id })
              .slice(0, 4)
              .map((a) => (
                <LigneActu key={a.id} a={a} />
              ))}
          </div>
        </Carte>
      )}
      <Carte titre="Profil de jeu">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: 18 }}>{profil.archetype}</strong>
          <span className={`badge ${COULEUR_STYLE[profil.style]}`}>Profil {profil.style.toLowerCase()}</span>
          {j.archetype && <span className="modifie">choisi à la main</span>}
        </div>
        {profil.etiquettes.length > 0 && (
          <div className="etiquettes">
            {profil.etiquettes.map((e) => (
              <span key={e} className="badge">
                {e}
              </span>
            ))}
          </div>
        )}
        <p style={{ marginBottom: 0 }}>{profil.description}</p>
      </Carte>
      <Carte titre="Attributs">
        <div className="attributs">
          {groupes.map((g) => (
            <div key={g}>
              <h3>{g}</h3>
              {ATTRIBUTS.filter((a) => a.groupe === g).map((a) => {
                const v = j.attributs[a.cle];
                return (
                  <div key={a.cle} className="attribut">
                    <span>{a.nom}</span>
                    <strong style={{ color: couleurNote(v), textAlign: 'right' }}>{v}</strong>
                    <div className="jauge">
                      <div style={{ width: `${v}%`, background: couleurNote(v) }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </Carte>
      <Carte titre="Statistiques">
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche"></th>
                <th>MJ</th>
                <th>Min</th>
                <th>Pts</th>
                <th>Rbd</th>
                <th>Pd</th>
                <th>Int</th>
                <th>Ctr</th>
                <th>BP</th>
                <th>TR%</th>
                <th>3P%</th>
                <th>LF%</th>
              </tr>
            </thead>
            <tbody>
              {ligneStats('Saison en cours', saison)}
              {ligneStats('Playoffs', po)}
              <tr>
                <td className="gauche sous-titre">Référence réelle</td>
                <td>–</td>
                <td>{f1(r.min)}</td>
                <td>{f1(r.pts)}</td>
                <td>{f1(r.reb)}</td>
                <td>{f1(r.pas)}</td>
                <td>{f1(r.int)}</td>
                <td>{f1(r.ctr)}</td>
                <td>{f1(r.bp)}</td>
                <td>{f1(r.fg)}</td>
                <td>{r.pct3 ? f1(r.pct3) : '–'}</td>
                <td>{f1(r.lf)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="sous-titre">La « référence réelle » correspond aux moyennes des dernières saisons qui ont servi à calculer les notes.</p>
      </Carte>
      {(ligue.carrieres?.[id]?.length ?? 0) > 0 && (
        <Carte titre="Carrière">
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Saison</th>
                  <th className="gauche">Équipe</th>
                  <th>MJ</th>
                  <th>Min</th>
                  <th>Pts</th>
                  <th>Rbd</th>
                  <th>Pd</th>
                  <th>Int</th>
                  <th>Ctr</th>
                  <th>TR%</th>
                  <th>3P%</th>
                  <th className="masque-mobile">Playoffs</th>
                </tr>
              </thead>
              <tbody>
                {[...ligue.carrieres![id]].reverse().map((l) => (
                  <tr key={l.saison}>
                    <td className="gauche">{nomSaison(l.saison)}</td>
                    <td className="gauche">
                      <NomEquipe id={l.equipeId} court />
                    </td>
                    <td>{l.mj}</td>
                    <td>{f1(l.min)}</td>
                    <td>{f1(l.pts)}</td>
                    <td>{f1(l.reb)}</td>
                    <td>{f1(l.ast)}</td>
                    <td>{f1(l.stl)}</td>
                    <td>{f1(l.blk)}</td>
                    <td>{pct(l.fgPct)}</td>
                    <td>{pct(l.tpPct)}</td>
                    <td className="masque-mobile sous-titre">{l.po ? `${l.po.mj} m · ${f1(l.po.pts)} pts` : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Carte>
      )}
      {(palmaresDe(ligue, id).length > 0 || selectionsAllStar(ligue, id) > 0 || titres.length > 0) && (
        <Carte titre="Palmarès">
          {titres.map((p) => (
            <div key={'t' + p.saison} className="recompense">
              <span>
                🏆 <strong>Champion NBA</strong> avec les <NomEquipe id={p.champion} lien={false} />
                {p.mvpFinales === id ? ' · MVP des Finales' : ''}
              </span>
              <span className="sous-titre">{nomSaison(p.saison)}</span>
            </div>
          ))}
          {selectionsAllStar(ligue, id) > 0 && (
            <div className="recompense">
              <span>
                ⭐ <strong>All-Star</strong> · {selectionsAllStar(ligue, id)} sélection{selectionsAllStar(ligue, id) > 1 ? 's' : ''}
              </span>
              <span className="sous-titre">
                {(ligue.allStar ?? [])
                  .flatMap((a) => [
                    a.match.mvp === id ? `MVP du All-Star Game ${nomSaison(a.saison)}` : '',
                    a.troisPoints.vainqueur === id ? `concours à 3 pts ${nomSaison(a.saison)}` : '',
                    a.dunk.vainqueur === id ? `concours de dunk ${nomSaison(a.saison)}` : '',
                  ])
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
          )}
          {palmaresDe(ligue, id).map((p) => (
            <div key={`${p.saison}-${p.type}`} className="recompense">
              <span>
                {p.equipe ? (
                  <>
                    <strong>
                      {INFOS_AWARD[p.type].nom} · {p.equipe === 1 ? '1re' : `${p.equipe}e`} équipe
                    </strong>
                  </>
                ) : (
                  <>
                    {p.rang === 1 ? '🏆 ' : ''}
                    <strong>{INFOS_AWARD[p.type].nom}</strong> · {p.rang === 1 ? 'vainqueur' : `${p.rang}e du vote`}
                  </>
                )}
              </span>
              <span className="sous-titre">{nomSaison(p.saison)}</span>
            </div>
          ))}
        </Carte>
      )}
      {(prix.length > 0 || ladders.length > 0) && (
        <Carte titre="Récompenses et MVP ladder">
          {[...prix].reverse().map((r) => (
            <div key={`${r.saison}-${r.type}-${r.jour}`} className="recompense">
              <span>
                <strong>{libelleRecompense(r.type)}</strong> ({r.conference}) · {nomSaison(r.saison)}
              </span>
              <span className="sous-titre">
                {dateSaison(ligue, r.saison, r.jour)} · {f1(r.ligne.pts)} pts, {f1(r.ligne.reb)} rbd, {f1(r.ligne.ast)} pd
              </span>
            </div>
          ))}
          {ladders.length > 0 && (
            <p className="sous-titre">
              MVP ladder :{' '}
              {ladders
                .map((l) => `${l.final ? 'final' : `n°${l.numero}`} ${nomSaison(l.saison)} → ${l.entrees.find((e) => e.joueurId === id)!.rang}e`)
                .join(' · ')}
            </p>
          )}
        </Carte>
      )}
    </div>
  );
}

/** Recherche d'échange : ce que les autres équipes proposent pour mon joueur, ou ce qu'on me demande pour le leur. */
function RechercheEchange({ joueurId }: { joueurId: string }) {
  const { ligue, aller } = useJeu();
  const [res, setRes] = useState<null | { offres: OffreTrade[]; raison: string }>(null);
  const [cours, setCours] = useState(false);
  const j = ligue.joueurs[joueurId];
  const mien = j.equipeId === ligue.equipeJoueur;
  const lancer = () => {
    setCours(true);
    setTimeout(() => {
      if (mien) {
        const p = rechercherPreneurs(ligue, joueurId);
        setRes({ offres: p.map((x) => x.offre), raison: p.length ? `${p.length} équipe(s) intéressée(s).` : tradesOuverts(ligue) ? 'Aucune équipe ne fait d’offre valable pour lui en ce moment.' : 'La trade deadline est passée.' });
      } else {
        const r = rechercherPrix(ligue, joueurId);
        setRes({ offres: r.offre ? [r.offre] : [], raison: r.raison });
      }
      setCours(false);
    }, 20);
  };
  const liste = (ids: string[], cs: OffreTrade['choixA']) => [...ids.map((id) => ligue.joueurs[id]?.nom ?? id), ...cs.map((c) => libelleChoix(ligue, c))].join(', ');
  return (
    <>
      <button className="btn" onClick={lancer} disabled={cours}>
        🔎 {cours ? 'Recherche…' : mien ? 'Le mettre sur le marché' : 'Que demandent-ils ?'}
      </button>
      {res && (
        <div className="question-presse" style={{ marginTop: 10 }}>
          <div className="sous-titre">{res.raison}</div>
          {res.offres.map((o, i) => {
            const autre = o.equipeA === ligue.equipeJoueur ? o.equipeB : o.equipeA;
            const recoisIds = o.equipeA === ligue.equipeJoueur ? o.joueursB : o.joueursA;
            const recoisC = o.equipeA === ligue.equipeJoueur ? o.choixB : o.choixA;
            const donneIds = o.equipeA === ligue.equipeJoueur ? o.joueursA : o.joueursB;
            const donneC = o.equipeA === ligue.equipeJoueur ? o.choixA : o.choixB;
            return (
              <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 6 }}>
                <NomEquipe id={autre} court />
                <span>
                  Tu reçois <strong>{liste(recoisIds, recoisC)}</strong> · tu donnes {liste(donneIds, donneC)}
                </span>
                <button className="btn btn-principal" onClick={() => aller({ page: 'echanges', offre: o })}>
                  Négocier
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
