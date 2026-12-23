import { LIGUE } from '../../moteur/marque';
import type { LigneCarriere } from '../../moteur/awards';
import { changerNumero, numeroDe, numerosPourJoueur } from '../../moteur/maillots';
import { BadgeAllStar, EtoileFavori, useEtatVue } from '../commun';
import { useState } from 'react';
import { filActualites } from '../../moteur/actualites';
import { LigneActu } from './Actualites';
import { FicheRetraite } from './FicheRetraite';
import type { Joueur } from '../../moteur/types';
import { ATTRIBUTS } from '../../moteur/notes';
import { profilJoueur } from '../../moteur/profils';
import { palmaresJoueur } from '../../moteur/palmaresJoueur';
import { nomSaison } from '../../moteur/saison';
import { moyennes } from '../../moteur/stats';
import { libelleContrat } from '../contrat';
import { CarteContrat } from '../CarteContrat';
import { INFOS_COMPETITION, MEDAILLE, carriereInternationale, drapeau } from '../../moteur/international';
import { LIBELLE_RAISON } from '../../moteur/vestiaire';
import { libelleChoix, rechercherPreneurs, rechercherPrix, tradesOuverts, type OffreTrade } from '../../moteur/trades';
import { basculerDansBrouillon, dansBrouillon } from '../brouillonEchange';
import { CarteRecordsPerso } from './Records';
import { projetApresCarriere, retraiteEnvisagee } from '../../moteur/projets';
import { Carte, Logo, NomEquipe, NomJoueur, Note, Potentiel, couleurNote, f1, pct, useJeu } from '../commun';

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

type Onglet = 'apercu' | 'stats' | 'attributs';

export function FicheJoueur({ id }: { id: string }) {
  const { ligue, aller } = useJeu();
  const [onglet, setOnglet] = useEtatVue<Onglet>('onglet', 'apercu');
  const [voirSemaines, setVoirSemaines] = useState(false);
  const [choixNumero, setChoixNumero] = useState(false);
  const j = ligue.joueurs[id];
  if (!j) return <FicheRetraite id={id} />;
  const equipe = ligue.equipes.find((e) => e.id === j.equipeId);
  const [c1, c2] = equipe?.couleurs ?? ['#3a4660', '#1b2335'];
  const profil = profilJoueur(j);
  const palmares = palmaresJoueur(ligue, id);
  const carriere = ligue.carrieres?.[id] ?? [];

  // Stats mises en avant : la saison en cours, sinon la dernière saison jouée.
  const saison = ligue.stats.saison[id]?.mj ? moyennes(ligue.stats.saison[id]) : null;
  const po = ligue.stats.playoffs[id]?.mj ? moyennes(ligue.stats.playoffs[id]) : null;
  const derniere = carriere[carriere.length - 1];
  const vedette = saison
    ? {
        titre: `Saison ${nomSaison(ligue.saison)}`,
        mj: saison.mj,
        min: saison.min,
        pts: saison.pts,
        reb: saison.reb,
        ast: saison.ast,
        stl: saison.stl,
        blk: saison.blk,
        fg: saison.fgPct,
        tp: saison.tpPct,
        ft: saison.ftPct,
      }
    : derniere
      ? {
          titre: `Saison ${nomSaison(derniere.saison)}`,
          mj: derniere.mj,
          min: derniere.min,
          pts: derniere.pts,
          reb: derniere.reb,
          ast: derniere.ast,
          stl: derniere.stl,
          blk: derniere.blk,
          fg: derniere.fgPct,
          tp: derniere.tpPct,
          ft: undefined,
        }
      : j.reference?.pts !== undefined && !j.genere
        ? {
            titre: 'Ses moyennes réelles (dernières saisons)',
            mj: undefined,
            min: j.reference.min,
            pts: j.reference.pts,
            reb: j.reference.reb,
            ast: j.reference.pas,
            stl: j.reference.int,
            blk: j.reference.ctr,
            fg: j.reference.fg / 100,
            tp: j.reference.pct3 ? j.reference.pct3 / 100 : undefined,
            ft: j.reference.lf / 100,
          }
        : null;

  const bio: string[] = [];
  if (j.rookie) bio.push('Rookie');
  else if (j.experience !== undefined) bio.push(j.experience <= 1 ? `${j.experience} saison ${LIGUE}` : `${j.experience} saisons ${LIGUE}`);
  if (j.draft) bio.push(`Draft ${j.draft.annee}, ${j.draft.choix === 1 ? '1er' : `${j.draft.choix}e`} choix`);
  else if (j.genere && j.experience !== undefined) bio.push('Non drafté');
  if (j.formation) bio.push(j.formation);

  const ev = [...ligue.evolutions]
    .reverse()
    .map((b) => ({ b, e: b.entrees.find((x) => x.joueurId === id) }))
    .find((x) => x.e);
  const intl = carriereInternationale(ligue, j.id);
  const actus = filActualites(ligue, { joueur: j.id });

  return (
    <div className="fiche-joueur">
      {choixNumero && <ChoixNumero joueurId={j.id} onFermer={() => setChoixNumero(false)} />}
      <section className="fj-hero" style={{ background: `linear-gradient(120deg, ${c1} 0%, ${c1}cc 45%, ${c2} 100%)` }}>
        <div className="fj-identite">
          {equipe && <Logo equipe={equipe} taille={72} />}
          <div>
            <div className="fj-surtitre">
              {equipe ? `${equipe.ville} ${equipe.nom}` : 'Agent libre'} · {j.poste}
            </div>
            <h1 className="fj-nom">
              <span className="fj-numero">#{numeroDe(j)}</span> {j.nom} <BadgeAllStar id={j.id} /> <EtoileFavori id={j.id} />
              {j.equipeId === ligue.equipeJoueur && (
                <button className="btn fj-btn-numero" onClick={() => setChoixNumero((x) => !x)} title="Changer son numéro">
                  ✏️ Numéro
                </button>
              )}
            </h1>
            <div className="fj-bio">
              {drapeau(j.pays ?? 'US')} {j.pays ? nomPays(j.pays) : ''} · {j.age} ans · {(j.taille / 100).toFixed(2).replace('.', ',')} m
              {bio.length > 0 && <> · {bio.join(' · ')}</>}
            </div>
            <div className="fj-bio">{j.contrat ? `${salaire(j.contrat.salaire)} · ${libelleContrat(j.contrat)}` : 'Sans contrat'}</div>
          </div>
        </div>
        <div className="fj-notes">
          <div className="fj-rond">
            <Note valeur={j.general} />
            <span>Note</span>
          </div>
          <div className="fj-rond">
            <Potentiel j={j} />
            <span>Potentiel</span>
          </div>
          <div className="fj-rond petit">
            <strong>
              {j.forme > 0 ? '+' : ''}
              {f1(j.forme)}
            </strong>
            <span>Forme</span>
          </div>
          <div className="fj-rond petit">
            <strong>{Math.round(j.moral)}</strong>
            <span>Moral</span>
          </div>
        </div>
        <div className="fj-stats">
          <div className="fj-stats-titre">{vedette ? vedette.titre : 'Pas encore de match joué'}</div>
          {vedette && (
            <div className="fj-stats-ligne">
              <StatVedette v={f1(vedette.pts)} l="PTS" grand />
              <StatVedette v={f1(vedette.reb)} l="REB" grand />
              <StatVedette v={f1(vedette.ast)} l="PD" grand />
              <StatVedette v={f1(vedette.stl)} l="INT" />
              <StatVedette v={f1(vedette.blk)} l="CTR" />
              <StatVedette v={pct(vedette.fg)} l="TR%" />
              {vedette.tp !== undefined && <StatVedette v={pct(vedette.tp)} l="3P%" />}
              {vedette.ft !== undefined && <StatVedette v={pct(vedette.ft)} l="LF%" />}
              <StatVedette v={f1(vedette.min)} l="MIN" />
              {vedette.mj !== undefined && <StatVedette v={String(vedette.mj)} l="MJ" />}
            </div>
          )}
          {po && (
            <div className="fj-po">
              Playoffs : {po.mj} m · {f1(po.pts)} pts · {f1(po.reb)} reb · {f1(po.ast)} pd · {pct(po.fgPct)} au tir
            </div>
          )}
        </div>
      </section>

      {(j.blessure || j.demandeTransfert || (ev?.e && ev.e.apres !== ev.e.avant) || j.equipeId !== 'FA') && (
        <div className="fj-alertes">
          {j.blessure && (
            <span className="badge rouge">
              🩹 {j.blessure.nom}, encore {j.blessure.joursRestants} j
            </span>
          )}
          {j.demandeTransfert && (
            <span className="badge rouge">Demande de transfert{j.demandeTransfert.raison ? ` : ${LIBELLE_RAISON[j.demandeTransfert.raison].texte}` : ''}</span>
          )}
          {ev?.e && ev.e.apres !== ev.e.avant && (
            <span className={`badge ${ev.e.apres > ev.e.avant ? 'vert' : 'rouge'}`} title={ev.e.raison}>
              Été {nomSaison(ev.b.saison)} : {ev.e.avant} → {ev.e.apres} · {ev.e.raison}
            </span>
          )}
          <span style={{ flex: 1 }} />
          {j.equipeId === ligue.equipeJoueur && (
            <button className="btn" onClick={() => aller({ page: 'vestiaire', id: j.id })}>
              💬 Entretien individuel
            </button>
          )}
          {j.equipeId !== 'FA' && <MettreDansEchange joueurId={j.id} />}
          {j.equipeId !== 'FA' && <RechercheEchange joueurId={j.id} />}
        </div>
      )}

      <nav className="onglets-fiche">
        {(
          [
            ['apercu', 'Aperçu'],
            ['stats', 'Statistiques et carrière'],
            ['attributs', 'Attributs'],
          ] as [Onglet, string][]
        ).map(([o, n]) => (
          <button key={o} className={onglet === o ? 'actif' : ''} onClick={() => setOnglet(o)}>
            {n}
          </button>
        ))}
      </nav>

      {onglet === 'apercu' && (
        <div className="fj-colonnes">
          <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
            <Carte titre="Palmarès">
              {palmares.groupes.length === 0 && palmares.avantPartie.length === 0 && <p className="sous-titre">Pas encore de récompense.</p>}
              <div className="palmares-liste">
                {palmares.groupes.map((g) => (
                  <div key={g.cle} className="palmares-ligne">
                    <span className="palmares-icone">{g.icone}</span>
                    <span className="palmares-nombre">{g.details.length > 1 ? `${g.details.length}×` : ''}</span>
                    <div>
                      <strong>{g.libelle}</strong>
                      <div className="sous-titre">{g.details.join(' · ')}</div>
                    </div>
                  </div>
                ))}
              </div>
              {palmares.avantPartie.length > 0 && (
                <p className="sous-titre palmares-avant">
                  Avant 2026-27 : {palmares.avantPartie.map((x) => `${x.n > 1 ? `${x.n}× ` : ''}${x.libelle}`).join(' · ')}
                </p>
              )}
              {palmares.semaines.length > 0 && (
                <div className="palmares-semaines">
                  <button className="btn-lien" onClick={() => setVoirSemaines(!voirSemaines)}>
                    Joueur de la semaine : {palmares.semaines.length} fois {voirSemaines ? '▴' : '▾'}
                  </button>
                  {voirSemaines && <div className="sous-titre">{palmares.semaines.join(' · ')}</div>}
                </div>
              )}
            </Carte>
            <CarteRecordsPerso id={j.id} />
            {intl.length > 0 && (
              <Carte titre={`${drapeau(j.pays ?? 'US')} En sélection`}>
                <ul className="liste-simple">
                  {intl.map(({ t, s, rang }) => (
                    <li key={t.comp + t.annee}>
                      {MEDAILLE[rang] || `${rang}e`}{' '}
                      <strong>
                        {INFOS_COMPETITION[t.comp].nom} {t.annee}
                      </strong>{' '}
                      · {s.mj ? `${f1(s.pts / s.mj)} pts, ${f1(s.reb / s.mj)} reb, ${f1(s.ast / s.mj)} pd` : 'n’a pas joué'}
                      {t.mvp?.id === j.id && ' · MVP'}
                    </li>
                  ))}
                </ul>
              </Carte>
            )}
          </div>
          <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
            <CarteContrat j={j} />
            <Carte titre="Profil de jeu">
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <strong className="fj-archetype">{profil.archetype}</strong>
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
            <CarteProjets j={j} />
            {actus.length > 0 && (
              <Carte titre="Dans les médias">
                <div className="fil-actus">
                  {actus.slice(0, 4).map((a) => (
                    <LigneActu key={a.id} a={a} />
                  ))}
                </div>
              </Carte>
            )}
          </div>
        </div>
      )}

      {onglet === 'stats' && <StatsCarriere j={j} saison={saison} po={po} />}

      {onglet === 'attributs' && (
        <Carte titre="Attributs">
          <div className="attributs">
            {[...new Set(ATTRIBUTS.map((a) => a.groupe))].map((g) => (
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
      )}
    </div>
  );
}

function StatVedette({ v, l, grand }: { v: string; l: string; grand?: boolean }) {
  return (
    <div className={`fj-stat ${grand ? 'grand' : ''}`}>
      <strong>{v}</strong>
      <span>{l}</span>
    </div>
  );
}

function StatsCarriere({ j, saison, po }: { j: Joueur; saison: ReturnType<typeof moyennes> | null; po: ReturnType<typeof moyennes> | null }) {
  const { ligue } = useJeu();
  const carriere = ligue.carrieres?.[j.id] ?? [];
  // La saison en cours (pas encore archivée) s'ajoute à l'historique, avec ses playoffs.
  const enCours = !carriere.some((l) => l.saison === ligue.saison) && !!saison;
  const lignesCarriere: LigneCarriere[] = enCours
    ? [
        ...carriere,
        {
          saison: ligue.saison,
          equipeId: ligue.stats.saison[j.id]?.equipeId ?? j.equipeId,
          mj: saison!.mj,
          tit: saison!.tit,
          min: saison!.min,
          pts: saison!.pts,
          reb: saison!.reb,
          ast: saison!.ast,
          stl: saison!.stl,
          blk: saison!.blk,
          tov: saison!.tov,
          fgPct: saison!.fgPct,
          tpPct: saison!.tpPct,
          ftPct: saison!.ftPct,
          po: po ? { mj: po.mj, pts: po.pts, reb: po.reb, ast: po.ast } : undefined,
        },
      ]
    : carriere;
  // Moyennes de carrière, pondérées par les matchs joués.
  const total = (() => {
    const mj = lignesCarriere.reduce((t, l) => t + l.mj, 0);
    if (!mj) return null;
    const m = (f: (l: LigneCarriere) => number) => lignesCarriere.reduce((t, l) => t + f(l) * l.mj, 0) / mj;
    const pmj = lignesCarriere.reduce((t, l) => t + (l.po?.mj ?? 0), 0);
    return {
      mj,
      tit: lignesCarriere.reduce((t, l) => t + (l.tit ?? 0), 0),
      min: m((l) => l.min),
      pts: m((l) => l.pts),
      reb: m((l) => l.reb),
      ast: m((l) => l.ast),
      stl: m((l) => l.stl),
      blk: m((l) => l.blk),
      tov: m((l) => l.tov ?? 0),
      fgPct: m((l) => l.fgPct),
      tpPct: m((l) => l.tpPct),
      ftPct: m((l) => l.ftPct ?? 0),
      po: pmj ? { mj: pmj, pts: lignesCarriere.reduce((t, l) => t + (l.po?.pts ?? 0) * (l.po?.mj ?? 0), 0) / pmj } : undefined,
    };
  })();
  const ligne = (titre: React.ReactNode, m: ReturnType<typeof moyennes> | null, cle: string) =>
    m && (
      <tr key={cle}>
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
      <Carte titre={`Saison ${nomSaison(ligue.saison)}`}>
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
              {ligne(
                <>
                  Saison régulière{' '}
                  {ligue.stats.saison[j.id] && (
                    <span className="sous-titre">
                      · <NomEquipe id={ligue.stats.saison[j.id].equipeId} court />
                    </span>
                  )}
                </>,
                saison,
                's',
              )}
              {ligne(
                <>
                  Playoffs{' '}
                  {ligue.stats.playoffs[j.id] && (
                    <span className="sous-titre">
                      · <NomEquipe id={ligue.stats.playoffs[j.id].equipeId} court />
                    </span>
                  )}
                </>,
                po,
                'p',
              )}
              {!saison && !po && (
                <tr>
                  <td colSpan={12} className="sous-titre">
                    Pas encore de match cette saison.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Carte>
      {lignesCarriere.length > 0 && (
        <Carte titre="Carrière dans la partie (moyennes par match)">
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Saison</th>
                  <th className="gauche">Équipe</th>
                  <th>MJ</th>
                  <th>Tit.</th>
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
                  <th className="masque-mobile">Playoffs</th>
                </tr>
              </thead>
              <tbody>
                {[...lignesCarriere].reverse().map((l) => (
                  <tr key={l.saison + l.equipeId} style={l.saison === ligue.saison ? { fontWeight: 600 } : undefined}>
                    <td className="gauche">
                      {nomSaison(l.saison)}
                      {l.saison === ligue.saison && enCours && (
                        <span className="badge orange" style={{ marginLeft: 6 }}>
                          en cours
                        </span>
                      )}
                    </td>
                    <td className="gauche">
                      <NomEquipe id={l.equipeId} court />
                    </td>
                    <td>{l.mj}</td>
                    <td>{l.tit}</td>
                    <td>{f1(l.min)}</td>
                    <td>{f1(l.pts)}</td>
                    <td>{f1(l.reb)}</td>
                    <td>{f1(l.ast)}</td>
                    <td>{f1(l.stl)}</td>
                    <td>{f1(l.blk)}</td>
                    <td>{f1(l.tov)}</td>
                    <td>{pct(l.fgPct)}</td>
                    <td>{pct(l.tpPct)}</td>
                    <td>{pct(l.ftPct)}</td>
                    <td className="masque-mobile sous-titre">{l.po ? `${l.po.mj} m · ${f1(l.po.pts)} pts` : '–'}</td>
                  </tr>
                ))}
                {lignesCarriere.length > 1 && total && (
                  <tr style={{ fontWeight: 700, borderTop: '2px solid var(--bordure, #444)' }}>
                    <td className="gauche">Total</td>
                    <td className="gauche sous-titre">{lignesCarriere.length} saisons</td>
                    <td>{total.mj}</td>
                    <td>{total.tit}</td>
                    <td>{f1(total.min)}</td>
                    <td>{f1(total.pts)}</td>
                    <td>{f1(total.reb)}</td>
                    <td>{f1(total.ast)}</td>
                    <td>{f1(total.stl)}</td>
                    <td>{f1(total.blk)}</td>
                    <td>{f1(total.tov)}</td>
                    <td>{pct(total.fgPct)}</td>
                    <td>{pct(total.tpPct)}</td>
                    <td>{pct(total.ftPct)}</td>
                    <td className="masque-mobile sous-titre">{total.po ? `${total.po.mj} m · ${f1(total.po.pts)} pts` : '–'}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="sous-titre">La saison en cours est mise à jour après chaque match ; elle rejoint l’historique à la fin de la saison.</p>
        </Carte>
      )}
    </div>
  );
}

/** Recherche d'échange : ce que les autres équipes proposent pour mon joueur, ou ce qu'on me demande pour le leur. */
/** Ajoute le joueur (ou le retire) de l'échange en préparation, pour composer sa propre proposition. */
function MettreDansEchange({ joueurId }: { joueurId: string }) {
  const { ligue, aller } = useJeu();
  const [message, setMessage] = useState<string | null>(null);
  const dedans = dansBrouillon(ligue, joueurId);
  return (
    <>
      <button
        className={`btn ${dedans ? 'btn-principal' : ''}`}
        onClick={() => setMessage(basculerDansBrouillon(ligue, joueurId))}
        title={dedans ? 'Retirer de l’échange en préparation' : 'Mettre dans l’échange en préparation'}
      >
        {dedans ? '✓ Dans l’échange' : '➕ Mettre dans l’échange'}
      </button>
      {message && (
        <span className="sous-titre">
          {message}{' '}
          <button className="btn-lien" onClick={() => aller({ page: 'echanges' })}>
            Ouvrir l’échange →
          </button>
        </span>
      )}
    </>
  );
}

function RechercheEchange({ joueurId }: { joueurId: string }) {
  const { ligue, aller } = useJeu();
  // Les offres restent affichées quand tu reviens sur la fiche (après avoir regardé un joueur ou négocié).
  const [res, setRes] = useEtatVue<null | { offres: OffreTrade[]; raison: string }>(`offres-${joueurId}`, null);
  const [cours, setCours] = useState(false);
  const j = ligue.joueurs[joueurId];
  const mien = j.equipeId === ligue.equipeJoueur;
  const lancer = () => {
    setCours(true);
    setTimeout(() => {
      if (mien) {
        const p = rechercherPreneurs(ligue, joueurId);
        setRes({
          offres: p.map((x) => x.offre),
          raison: p.length
            ? `${p.length} équipe(s) intéressée(s).`
            : tradesOuverts(ligue)
              ? 'Aucune équipe ne fait d’offre valable pour lui en ce moment.'
              : 'La trade deadline est passée.',
        });
      } else {
        const r = rechercherPrix(ligue, joueurId);
        setRes({ offres: r.offre ? [r.offre] : [], raison: r.raison });
      }
      setCours(false);
    }, 20);
  };
  // Les joueurs sont cliquables, avec leur aperçu au survol (appui puis retour sur mobile).
  const liste = (ids: string[], cs: OffreTrade['choixA']) => (
    <>
      {ids.map((id, k) => (
        <span key={id}>
          {k > 0 && ', '}
          <NomJoueur id={id} />{' '}
          {ligue.joueurs[id] && (
            <span className="sous-titre">
              ({ligue.joueurs[id].poste}, {ligue.joueurs[id].general})
            </span>
          )}
        </span>
      ))}
      {cs.map((c, k) => (
        <span key={k}>
          {ids.length + k > 0 && ', '}
          {libelleChoix(ligue, c)}
        </span>
      ))}
    </>
  );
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

/** Grille des numéros : libres, pris par un coéquipier, retirés par le club. */
function ChoixNumero({ joueurId, onFermer }: { joueurId: string; onFermer: () => void }) {
  const { ligue, actualiser } = useJeu();
  const [erreur, setErreur] = useState<string | null>(null);
  const j = ligue.joueurs[joueurId];
  const numeros = numerosPourJoueur(ligue, joueurId);
  return (
    <div className="lecteur-fond" onClick={onFermer}>
      <article className="lecteur" onClick={(e) => e.stopPropagation()} style={{ padding: 20 }}>
        <h2 style={{ marginTop: 0 }}>Numéro de {j.nom}</h2>
        <p className="sous-titre">Vert : libre · gris : porté par un coéquipier · rouge : retiré par le club. Clique sur un numéro libre.</p>
        <div className="grille-numeros">
          {numeros.map((n) => (
            <button
              key={n.numero}
              className={`num ${n.etat}`}
              title={n.etat === 'pris' ? `Porté par ${n.par}` : n.etat === 'retire' ? `Retiré : ${n.par}` : n.etat === 'actuel' ? 'Son numéro actuel' : 'Libre'}
              disabled={n.etat !== 'libre'}
              onClick={async () => {
                const e = changerNumero(ligue, joueurId, n.numero);
                setErreur(e);
                if (!e) {
                  await actualiser();
                  onFermer();
                }
              }}
            >
              {n.numero}
            </button>
          ))}
        </div>
        {erreur && <div className="erreur">{erreur}</div>}
        <div className="sous-titre" style={{ marginTop: 10 }}>
          Retirés au club :{' '}
          {numeros
            .filter((n) => n.etat === 'retire')
            .map((n) => `${n.numero} (${n.par})`)
            .join(', ') || 'aucun'}
        </div>
        <button className="btn" style={{ marginTop: 10 }} onClick={onFermer}>
          Fermer
        </button>
      </article>
    </div>
  );
}

/** Projets du joueur : quand il pense raccrocher, et ce qu'il veut faire après sa carrière. */
function CarteProjets({ j }: { j: Joueur }) {
  const { ligue } = useJeu();
  const retraite = retraiteEnvisagee(ligue, j);
  const apres = projetApresCarriere(ligue, j);
  const alerte = retraite.statut === 'finSaison' || retraite.statut === 'derniere';
  return (
    <Carte titre="Projets">
      <ul className="liste-projets">
        <li>
          <span className="libelle">Retraite</span>
          <strong className={alerte ? 'projet-alerte' : undefined}>{retraite.texte}</strong>
        </li>
        <li>
          <span className="libelle">Après sa carrière</span>
          <strong>{apres.texte}</strong>
        </li>
      </ul>
    </Carte>
  );
}
