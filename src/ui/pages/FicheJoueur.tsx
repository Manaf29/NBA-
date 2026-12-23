import { LIGUE } from '../../moteur/marque';
import type { LigneCarriere } from '../../moteur/awards';
import { changerNumero, numeroDe, numerosPourJoueur } from '../../moteur/maillots';
import { BadgeAllStar, EtoileFavori, useEtatVue } from '../commun';
import { useState } from 'react';
import { filActualites } from '../../moteur/actualites';
import { LigneActu } from './Actualites';
import { FicheRetraite } from './FicheRetraite';
import type { Joueur, LigneStats } from '../../moteur/types';
import type { Ligue } from '../../moteur/saison';
import { formaterDate, matchsJouesMax } from '../../moteur/saison';
import { leaders, type CategorieLeader } from '../../moteur/stats';
import { franchisePlayer } from '../../moteur/trades';
import { seuilsCap } from '../../moteur/contrats';
import { ATTRIBUTS } from '../../moteur/notes';
import { profilJoueur } from '../../moteur/profils';
import { palmaresJoueur } from '../../moteur/palmaresJoueur';
import { nomSaison } from '../../moteur/saison';
import { moyennes } from '../../moteur/stats';
import { libelleContrat } from '../contrat';
import { CarteContrat } from '../CarteContrat';
import { INFOS_COMPETITION, MEDAILLE, carriereInternationale } from '../../moteur/international';
import { LIBELLE_RAISON } from '../../moteur/vestiaire';
import { libelleChoix, rechercherPreneurs, rechercherPrix, tradesOuverts, type OffreTrade } from '../../moteur/trades';
import { basculerDansBrouillon, dansBrouillon } from '../brouillonEchange';
import { CarteRecordsPerso } from './Records';
import { projetApresCarriere, retraiteEnvisagee } from '../../moteur/projets';
import { Carte, NomEquipe, NomJoueur, Potentiel, f1, pct, useJeu } from '../commun';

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

type Onglet = 'profil' | 'stats' | 'contrat' | 'matchs' | 'palmares';

export function FicheJoueur({ id, onglet: demande }: { id: string; onglet?: string }) {
  const { ligue, aller } = useJeu();
  const [onglet, setOnglet] = useEtatVue<Onglet>('onglet', (demande as Onglet | undefined) ?? 'profil');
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
            titre: 'Moyennes réelles récentes',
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

  // ---- Données de la nouvelle fiche (tout d'un coup d'œil) ----
  const moralTxt: [string, string] =
    j.moral >= 75
      ? ['Très bon', 'var(--vert)']
      : j.moral >= 60
        ? ['Bon', '#a7d98c']
        : j.moral >= 45
          ? ['Correct', 'var(--texte)']
          : j.moral >= 32
            ? ['Moyen', 'var(--jaune)']
            : ['Mauvais', 'var(--rouge)'];
  const pleins = Math.max(0, Math.min(5, Math.round((j.forme + 10) / 4)));
  const triAttr = [...ATTRIBUTS].sort((x, y) => j.attributs[y.cle] - j.attributs[x.cle]);
  const forts = triAttr.slice(0, 3).map((x) => x.nom.toLowerCase());
  const faibles = triAttr.slice(-2).map((x) => x.nom.toLowerCase());
  const groupes = [...new Set(ATTRIBUTS.map((x) => x.groupe))];
  const mien = j.equipeId === ligue.equipeJoueur;
  const fp = equipe ? franchisePlayer(ligue, equipe.id) : null;
  const rangEquipe = equipe
    ? Object.values(ligue.joueurs)
        .filter((x) => x.equipeId === equipe.id)
        .sort((x, y) => y.general - x.general)
        .findIndex((x) => x.id === j.id)
    : -1;
  const role =
    fp?.id === j.id
      ? 'Franchise player'
      : !equipe
        ? 'Agent libre'
        : saison
          ? saison.min >= 28
            ? 'Titulaire'
            : saison.min >= 16
              ? 'Rotation'
              : 'Bout de banc'
          : rangEquipe < 5
            ? 'Titulaire'
            : rangEquipe < 9
              ? 'Rotation'
              : 'Bout de banc';
  const rangDans = (cat: CategorieLeader) => {
    if (!saison) return 0;
    const l = leaders(ligue.stats.saison, cat, matchsJouesMax(ligue), 60);
    const i = l.findIndex((x) => x.joueurId === j.id);
    return i >= 0 ? i + 1 : 0;
  };
  const ladder = [...ligue.ladders].reverse().find((l) => l.saison === ligue.saison);
  const rangMvp = ladder?.entrees.find((e) => e.joueurId === j.id)?.rang;
  const rangs = [
    rangMvp ? { l: 'Course au MVP', v: `${rangMvp}e` } : null,
    ...(['pts', 'reb', 'ast'] as CategorieLeader[]).map((c) => {
      const r = rangDans(c);
      return r && r <= 20 ? { l: { pts: 'Points', reb: 'Rebonds', ast: 'Passes' }[c as 'pts'], v: r === 1 ? '1er de la ligue' : `${r}e` } : null;
    }),
  ].filter(Boolean) as { l: string; v: string }[];
  const matchs = matchsDuJoueur(ligue, j.id);
  const humeur = j.demandeTransfert
    ? `Il demande à partir${j.demandeTransfert.raison ? ` : ${LIBELLE_RAISON[j.demandeTransfert.raison].texte.toLowerCase()}` : ''}.`
    : j.moral >= 75
      ? 'Heureux de son rôle et en confiance avec le staff.'
      : j.moral >= 60
        ? 'Content de sa situation.'
        : j.moral >= 45
          ? 'Ni heureux ni malheureux : à surveiller.'
          : 'Frustré : un entretien serait utile.';
  const capSaison = seuilsCap(ligue.saison).cap;

  return (
    <div className="fiche-joueur fjn">
      {choixNumero && <ChoixNumero joueurId={j.id} onFermer={() => setChoixNumero(false)} />}
      <section className="fjn-bandeau" style={{ background: `linear-gradient(100deg, ${c1}66 0%, #121720 55%)` }}>
        <span className="fjn-numero" style={{ background: c1, boxShadow: `inset 0 -5px 0 ${c2}` }}>
          {numeroDe(j)}
        </span>
        <div className="fjn-identite">
          <div className="fjn-nom">
            <h1>{j.nom}</h1>
            {fp?.id === j.id && <span className="fjn-tag">FRANCHISE PLAYER</span>}
            {j.rookie && (
              <span className="fjn-tag" style={{ color: '#9bb4ff' }}>
                ROOKIE
              </span>
            )}
            <BadgeAllStar id={j.id} />
          </div>
          <div className="fjn-bio">
            {j.poste} · {j.age} ans · {(j.taille / 100).toFixed(2).replace('.', ',')} m · {j.pays ? nomPays(j.pays) : '—'} ·{' '}
            {equipe ? (
              <button className="btn-lien" onClick={() => aller({ page: 'equipe', id: equipe.id })}>
                {equipe.ville} {equipe.nom}
              </button>
            ) : (
              'Agent libre'
            )}
            {bio.length > 0 && <> · {bio.join(' · ')}</>}
          </div>
          <div className="fjn-actions">
            {mien && (
              <button className="btn" onClick={() => aller({ page: 'vestiaire', id: j.id })}>
                Entretien
              </button>
            )}
            {j.equipeId !== 'FA' && <MettreDansEchange joueurId={j.id} />}
            {j.equipeId !== 'FA' && <RechercheEchange joueurId={j.id} />}
            {mien && (
              <button className="btn" onClick={() => setChoixNumero((x) => !x)}>
                Numéro
              </button>
            )}
            <EtoileFavori id={j.id} />
          </div>
        </div>
        <div className="fjn-tuiles">
          <div>
            <span className="fjn-note" style={{ background: fondNote(j.general) }}>
              {Math.round(j.general)}
            </span>
            <small>Note</small>
          </div>
          <div>
            <span className="fjn-pot">
              <Potentiel j={j} />
            </span>
            <small>Potentiel</small>
          </div>
          <div className="large" title={`Forme : ${j.forme > 0 ? '+' : ''}${f1(j.forme)}`}>
            <span className="fm-forme">
              {[0, 1, 2, 3, 4].map((i) => (
                <i key={i} className={i < pleins ? (pleins >= 3 ? 'v' : 'j') : ''} />
              ))}
            </span>
            <small>Forme</small>
          </div>
          <div className="large" title={`Moral : ${Math.round(j.moral)}/100`}>
            <b style={{ color: moralTxt[1] }}>{moralTxt[0]}</b>
            <small>Moral</small>
          </div>
          <div className="large" title={j.blessure ? j.blessure.nom : undefined}>
            <b style={{ color: j.blessure ? 'var(--rouge)' : undefined }}>{j.blessure ? `Blessé ${j.blessure.joursRestants} j` : 'Disponible'}</b>
            <small>État</small>
          </div>
        </div>
      </section>

      {(j.blessure || j.demandeTransfert || (ev?.e && ev.e.apres !== ev.e.avant)) && (
        <div className="fj-alertes">
          {j.blessure && (
            <span className="badge rouge">
              {j.blessure.nom}, encore {j.blessure.joursRestants} j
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
        </div>
      )}

      <nav className="onglets-fiche">
        {(
          [
            ['profil', 'Profil'],
            ['stats', 'Statistiques et carrière'],
            ['contrat', 'Contrat'],
            ['matchs', 'Matchs'],
            ['palmares', 'Palmarès et médias'],
          ] as [Onglet, string][]
        ).map(([o, n]) => (
          <button key={o} className={onglet === o ? 'actif' : ''} onClick={() => setOnglet(o)}>
            {n}
          </button>
        ))}
      </nav>

      {onglet === 'profil' && (
        <div className="fjn-grille">
          <section className="fjn-carte">
            <div className="fjn-tete">
              <div className="tdb-sur">Attributs</div>
              <small>sur 99</small>
            </div>
            <div className="fjn-attributs">
              {[groupes.filter((_, i) => i % 2 === 0), groupes.filter((_, i) => i % 2 === 1)].map((col, k) => (
                <div key={k}>
                  {col.map((g) => (
                    <div key={g} className="fjn-groupe">
                      <div className="fjn-groupe-nom">{g}</div>
                      {ATTRIBUTS.filter((x) => x.groupe === g).map((x) => {
                        const v = j.attributs[x.cle];
                        return (
                          <div key={x.cle} className="fjn-attr">
                            <span>{x.nom}</span>
                            <b style={{ color: couleurAttr(v) }}>{v}</b>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div className="fjn-infos fjn-pied">
              <div>
                <span>Profil</span>
                <b>{profil.archetype}</b>
              </div>
              <div>
                <span>Points forts</span>
                <b style={{ color: 'var(--vert)' }}>{forts.join(', ')}</b>
              </div>
              <div>
                <span>Points faibles</span>
                <b style={{ color: 'var(--jaune)' }}>{faibles.join(', ')}</b>
              </div>
            </div>
          </section>

          <div className="fjn-colonne">
            <section className="fjn-carte">
              <div className="fjn-tete">
                <div className="tdb-sur">{vedette ? vedette.titre : 'Statistiques'}</div>
                {vedette && (
                  <small>
                    {vedette.mj !== undefined ? `${vedette.mj} matchs · ` : ''}
                    {f1(vedette.min)} min
                  </small>
                )}
              </div>
              {vedette ? (
                <>
                  <div className="fjn-stats">
                    <div>
                      <strong>{f1(vedette.pts)}</strong>
                      <small>PTS</small>
                    </div>
                    <div>
                      <strong>{f1(vedette.reb)}</strong>
                      <small>REB</small>
                    </div>
                    <div>
                      <strong>{f1(vedette.ast)}</strong>
                      <small>PD</small>
                    </div>
                  </div>
                  <div className="fjn-petites">
                    <span>
                      INT <b>{f1(vedette.stl)}</b>
                    </span>
                    <span>
                      CTR <b>{f1(vedette.blk)}</b>
                    </span>
                    <span>
                      TR <b>{pct(vedette.fg)}%</b>
                    </span>
                    {vedette.tp !== undefined && (
                      <span>
                        3P <b>{pct(vedette.tp)}%</b>
                      </span>
                    )}
                    {vedette.ft !== undefined && (
                      <span>
                        LF <b>{pct(vedette.ft)}%</b>
                      </span>
                    )}
                  </div>
                  {(rangs.length > 0 || po) && (
                    <div className="fjn-petites fjn-rangs">
                      {rangs.map((r) => (
                        <span key={r.l}>
                          {r.l} <b style={{ color: r.l === 'Course au MVP' ? 'var(--accent)' : undefined }}>{r.v}</b>
                        </span>
                      ))}
                      {po && (
                        <span>
                          Playoffs <b>{f1(po.pts)} pts</b> en {po.mj} m
                        </span>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <p className="sous-titre">Pas encore de match joué.</p>
              )}
            </section>

            <section className="fjn-carte fjn-liste">
              <div className="fjn-tete">
                <div className="tdb-sur">5 derniers matchs</div>
                {matchs.length > 5 && (
                  <button className="btn-lien" onClick={() => setOnglet('matchs')}>
                    Tous les matchs
                  </button>
                )}
              </div>
              <TableMatchs lignes={matchs.slice(0, 5)} />
            </section>
          </div>

          <div className="fjn-colonne">
            <section className="fjn-carte">
              <div className="tdb-sur">Contrat</div>
              {j.contrat ? (
                <>
                  <div className="fjn-salaire">
                    <strong>{salaire(j.contrat.salaire)}</strong>
                    <small>par an</small>
                  </div>
                  <div className="fjn-infos">
                    <div>
                      <span>Contrat</span>
                      <b>{libelleContrat(j.contrat)}</b>
                    </div>
                    <div>
                      <span>Part du plafond</span>
                      <b>{Math.round((j.contrat.salaire / capSaison) * 100)} %</b>
                    </div>
                  </div>
                  <button className="btn" onClick={() => setOnglet('contrat')}>
                    {mien ? 'Détail et prolongation' : 'Voir le détail'}
                  </button>
                </>
              ) : (
                <p className="sous-titre">Sans contrat.</p>
              )}
            </section>
            <section className="fjn-carte">
              <div className="fjn-tete">
                <div className="tdb-sur">Palmarès</div>
                {(palmares.groupes.length > 0 || palmares.avantPartie.length > 0) && (
                  <button className="btn-lien" onClick={() => setOnglet('palmares')}>
                    Tout voir
                  </button>
                )}
              </div>
              <div className="fjn-infos">
                {[...palmares.groupes.map((g) => ({ l: g.libelle, n: g.details.length })), ...palmares.avantPartie.map((x) => ({ l: x.libelle, n: x.n }))]
                  .slice(0, 5)
                  .map((x, i) => (
                    <div key={i}>
                      <span style={{ color: 'var(--texte)' }}>{x.l}</span>
                      <b>{x.n > 1 ? `${x.n}×` : '1×'}</b>
                    </div>
                  ))}
                {palmares.groupes.length === 0 && palmares.avantPartie.length === 0 && <span className="sous-titre">Pas encore de récompense.</span>}
              </div>
            </section>
            <section className="fjn-carte fjn-vestiaire">
              <div className="tdb-sur">Dans le vestiaire</div>
              <p>{humeur}</p>
              <div className="fjn-infos" style={{ marginTop: 'auto' }}>
                <div>
                  <span>Rôle</span>
                  <b>{role}</b>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {onglet === 'stats' && <StatsCarriere j={j} saison={saison} po={po} />}

      {onglet === 'contrat' && (
        <div style={{ display: 'grid', gap: 16, maxWidth: 900 }}>
          <CarteContrat j={j} />
          <CarteProjets j={j} />
        </div>
      )}

      {onglet === 'matchs' && (
        <section className="fjn-carte fjn-liste">
          <div className="fjn-tete">
            <div className="tdb-sur">Tous ses matchs</div>
            <small>{matchs.length} matchs</small>
          </div>
          <TableMatchs lignes={matchs} />
        </section>
      )}

      {onglet === 'palmares' && (
        <div className="fj-colonnes">
          <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
            <Carte titre="Palmarès">
              {palmares.groupes.length === 0 && palmares.avantPartie.length === 0 && <p className="sous-titre">Pas encore de récompense.</p>}
              {/* Vitrine compacte : un trophée par case, le nombre en gros, les saisons au survol (et les 3 dernières en clair). */}
              <div className="palmares-vitrine">
                {palmares.groupes.map((g) => (
                  <div key={g.cle} className="palmares-case" title={g.details.join('\n')}>
                    <span className="palmares-nombre">{g.details.length}</span>
                    <div>
                      <strong>{g.libelle}</strong>
                      <small>
                        {g.details.slice(-3).join(' · ')}
                        {g.details.length > 3 ? ` · +${g.details.length - 3}` : ''}
                      </small>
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
              <Carte titre="En sélection">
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
            {actus.length > 0 && (
              <Carte titre="Dans les médias">
                <div className="fil-actus">
                  {actus.slice(0, 8).map((a) => (
                    <LigneActu key={a.id} a={a} />
                  ))}
                </div>
              </Carte>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Couleur d'un attribut (même code que les notes de l'effectif). */
function couleurAttr(v: number): string {
  return v >= 85 ? 'var(--accent)' : v >= 75 ? 'var(--vert)' : v >= 65 ? 'var(--jaune)' : '#9aa4b2';
}
function fondNote(v: number): string {
  return v >= 85 ? 'var(--accent)' : v >= 75 ? 'var(--vert)' : v >= 68 ? 'var(--jaune)' : '#9aa4b2';
}

interface LigneMatchJoueur {
  id: string;
  jour: number;
  adv: string;
  dom: boolean;
  victoire: boolean;
  score: string;
  l: LigneStats;
}

/** Les matchs joués par le joueur cette saison, du plus récent au plus ancien. */
function matchsDuJoueur(ligue: Ligue, id: string): LigneMatchJoueur[] {
  const res: LigneMatchJoueur[] = [];
  for (const r of Object.values(ligue.resultats)) {
    const l = r.box.find((x) => x.joueurId === id);
    if (!l || !l.sec) continue;
    const dom = l.equipeId === r.domicile;
    const pour = dom ? r.scoreDom : r.scoreExt;
    const contre = dom ? r.scoreExt : r.scoreDom;
    res.push({ id: r.id, jour: r.jour, adv: dom ? r.exterieur : r.domicile, dom, victoire: pour > contre, score: `${pour}-${contre}`, l });
  }
  return res.sort((a, b) => b.jour - a.jour);
}

function TableMatchs({ lignes }: { lignes: LigneMatchJoueur[] }) {
  const { ligue, aller } = useJeu();
  if (!lignes.length)
    return (
      <div className="vide" style={{ padding: '10px 18px' }}>
        Pas encore de match joué cette saison.
      </div>
    );
  return (
    <div className="table-defile">
      <table className="fjn-table">
        <thead>
          <tr>
            <th className="gauche">Date</th>
            <th className="gauche">Adversaire</th>
            <th className="gauche">Score</th>
            <th>Min</th>
            <th>Pts</th>
            <th>Reb</th>
            <th>Pd</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((m) => {
            const e = ligue.equipes.find((x) => x.id === m.adv);
            return (
              <tr key={m.id} className="cliquable" onClick={() => aller({ page: 'match', id: m.id })}>
                <td className="gauche sous-titre">{formaterDate(ligue, m.jour, true)}</td>
                <td className="gauche">
                  {m.dom ? 'vs' : '@'} {e?.nom ?? m.adv}
                </td>
                <td className="gauche" style={{ color: m.victoire ? 'var(--vert)' : 'var(--rouge)', fontWeight: 600 }}>
                  {m.victoire ? 'V' : 'D'} {m.score}
                </td>
                <td className="sous-titre">{Math.round(m.l.sec / 60)}</td>
                <td>
                  <b>{m.l.pts}</b>
                </td>
                <td>{m.l.oreb + m.l.dreb}</td>
                <td>{m.l.ast}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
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
        {dedans ? '✓ Dans l’échange' : 'Proposer en échange'}
      </button>
      {message && (
        <span className="sous-titre">
          {message}{' '}
          <button className="btn-lien" onClick={() => aller({ page: 'echanges', ancre: '~la proposition' })}>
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
        {cours ? 'Recherche…' : mien ? 'Mettre sur le marché' : 'Que demandent-ils ?'}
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
