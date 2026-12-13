import { INFOS_AWARD, type TypeAward } from '../../moteur/awards';
import {
  CATS_RECORD,
  recordsCarriere,
  recordsLigue,
  recordsPerso,
  recordsSaison,
  titresEquipes,
  titresJoueurs,
  tropheesJoueurs,
  CATS_SAISON_EQUIPE,
  bilanFranchise,
  recordsSaisonEquipe,
  tableRecords,
  type LigneSaisonEquipe,
  type PhaseRecords,
  type PerfEquipe,
  type CatSaison,
  type PerfMatch,
} from '../../moteur/records';
import { formaterDate, nomSaison } from '../../moteur/saison';
import { Carte, NomEquipe, NomJoueur, f1, useEtatVue, useJeu } from '../commun';

type Onglet = 'match' | 'saison' | 'carriere' | 'equipes' | 'titres';
const ONGLETS: [Onglet, string][] = [
  ['match', 'Sur un match'],
  ['saison', 'Sur une saison'],
  ['carriere', 'En carrière'],
  ['equipes', 'Équipes'],
  ['titres', 'Titres et trophées'],
];
const PHASE: Record<string, string> = { saison: '', playin: ' · play-in', playoffs: ' · playoffs' };

/** Choix saison régulière / playoffs pour les records. */
export function ChoixPhase({ phase, changer }: { phase: PhaseRecords; changer: (p: PhaseRecords) => void }) {
  return (
    <div className="onglets onglets-phase">
      {(
        [
          ['saison', 'Saison régulière'],
          ['playoffs', '🏆 Playoffs'],
        ] as [PhaseRecords, string][]
      ).map(([p, n]) => (
        <button key={p} className={`btn ${phase === p ? 'actif' : ''}`} onClick={() => changer(p)}>
          {n}
        </button>
      ))}
    </div>
  );
}

/** Quand et contre qui : date exacte pour la saison en cours, saison sinon ; lien vers la feuille de match si elle existe. */
export function QuandPerf({ p }: { p: PerfMatch }) {
  const { ligue, aller } = useJeu();
  const quand = p.saison === ligue.saison ? formaterDate(ligue, p.jour, true) : nomSaison(p.saison);
  const lien = ligue.resultats[p.matchId] && p.saison === ligue.saison;
  return (
    <span className="sous-titre" style={{ whiteSpace: 'nowrap' }}>
      {lien ? (
        <button className="btn-lien" onClick={() => aller({ page: 'match', id: p.matchId })}>
          {quand}
        </button>
      ) : (
        quand
      )}{' '}
      contre <NomEquipe id={p.adversaire} court />
      {PHASE[p.phase]}
    </span>
  );
}

/** Records de la ligue : sur un match, sur une saison, en carrière, et les titres. */
export function Records() {
  const { ligue } = useJeu();
  const [onglet, setOnglet] = useEtatVue<Onglet>('onglet', 'match');
  const [phase, setPhase] = useEtatVue<PhaseRecords>('phase', 'saison');
  const rec = recordsLigue(ligue);
  const table = tableRecords(ligue, phase);
  const po = phase === 'playoffs';
  const debut = nomSaison(Math.min(rec.depuis, ...Object.values(ligue.carrieres ?? {}).flatMap((l) => l.map((x) => x.saison)), ligue.saison));

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre="📜 Records de la ligue">
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Records établis depuis le début de ta partie ({debut} pour les saisons et les carrières, {nomSaison(rec.depuis)} pour les matchs). Mes joueurs sont
          surlignés.
        </p>
        <div className="onglets">
          {ONGLETS.map(([o, n]) => (
            <button key={o} className={`btn ${onglet === o ? 'actif' : ''}`} onClick={() => setOnglet(o)}>
              {n}
            </button>
          ))}
        </div>
        {onglet !== 'titres' && <ChoixPhase phase={phase} changer={setPhase} />}
        {po && onglet === 'saison' && (
          <p className="sous-titre" style={{ marginBottom: 0 }}>
            Moyennes sur un parcours en playoffs (6 matchs au moins). Interceptions, contres et 3 pts en playoffs ne sont archivés que depuis cette mise à jour.
          </p>
        )}
      </Carte>

      <div className="grille">
        {onglet === 'match' &&
          CATS_RECORD.map((c) => (
            <Carte key={c.cle} titre={`${c.nom} sur un match${po ? ' de playoffs' : ''}`}>
              <ListeRecords
                lignes={table.match[c.cle].map((p) => ({
                  id: p.joueurId,
                  equipe: p.equipeId,
                  valeur: String(p.valeur),
                  detail: <QuandPerf p={p} />,
                }))}
              />
            </Carte>
          ))}
        {onglet === 'saison' &&
          CATS_RECORD.map((c) => (
            <Carte
              key={c.cle}
              titre={
                c.cle === 'tpm' ? `Paniers à 3 pts sur ${po ? 'des playoffs' : 'une saison'}` : `${c.nom} par match sur ${po ? 'des playoffs' : 'une saison'}`
              }
            >
              <ListeRecords
                lignes={recordsSaison(ligue, c.cle as CatSaison, undefined, undefined, phase).map((l) => ({
                  id: l.joueurId,
                  equipe: l.equipeId,
                  valeur: c.cle === 'tpm' ? String(l.valeur) : f1(l.valeur),
                  detail: (
                    <span className="sous-titre">
                      {nomSaison(l.saison)} · {l.mj} matchs{l.saison === ligue.saison ? ' (en cours)' : ''}
                    </span>
                  ),
                }))}
              />
            </Carte>
          ))}
        {onglet === 'carriere' &&
          [...CATS_RECORD.map((c) => ({ cle: c.cle as CatSaison | 'mj', nom: c.nom })), { cle: 'mj' as const, nom: 'Matchs joués' }].map((c) => (
            <Carte key={c.cle} titre={`${c.nom} en carrière${po ? ' (playoffs)' : ''}`}>
              <ListeRecords
                lignes={recordsCarriere(ligue, c.cle, undefined, undefined, phase).map((l) => ({
                  id: l.joueurId,
                  valeur: l.valeur.toLocaleString('fr-FR'),
                  detail: (
                    <span className="sous-titre">
                      {l.saisons} saison{l.saisons > 1 ? 's' : ''} · {l.mj} matchs
                    </span>
                  ),
                }))}
              />
            </Carte>
          ))}
        {onglet === 'equipes' && <RecordsEquipes phase={phase} />}
        {onglet === 'titres' && <Titres />}
      </div>
    </div>
  );
}

function Titres() {
  const { ligue } = useJeu();
  const equipes = titresEquipes(ligue);
  const joueurs = titresJoueurs(ligue);
  const saisons = (l: number[]) =>
    [...l]
      .sort((a, b) => a - b)
      .map(nomSaison)
      .join(', ');
  const trophees: (TypeAward | 'finales')[] = ['mvp', 'finales', 'dpoy', 'roy', 'sixieme', 'mip'];
  return (
    <>
      <Carte titre="🏆 Équipes les plus titrées">
        {equipes.length === 0 && <p className="sous-titre">Aucun titre attribué pour l’instant.</p>}
        <table>
          <tbody>
            {equipes.map((e) => (
              <tr key={e.id}>
                <td className="gauche">
                  <NomEquipe id={e.id} />
                  <div className="sous-titre">{saisons(e.saisons)}</div>
                </td>
                <td>
                  <strong>{e.titres}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Carte>
      <Carte titre="💍 Joueurs avec le plus de bagues">
        <ListeRecords lignes={joueurs.map((j) => ({ id: j.id, valeur: String(j.titres), detail: <span className="sous-titre">{saisons(j.saisons)}</span> }))} />
      </Carte>
      {trophees.map((t) => {
        const l = tropheesJoueurs(ligue, t);
        return (
          <Carte key={t} titre={t === 'finales' ? 'MVP des Finales' : `Le plus de trophées : ${INFOS_AWARD[t].nom}`}>
            <ListeRecords lignes={l.map((j) => ({ id: j.id, valeur: String(j.titres), detail: <span className="sous-titre">{saisons(j.saisons)}</span> }))} />
          </Carte>
        );
      })}
    </>
  );
}

export function ListeRecords({
  lignes,
  surligner = true,
}: {
  lignes: { id: string; equipe?: string; valeur: string; detail: React.ReactNode }[];
  surligner?: boolean;
}) {
  const { ligue } = useJeu();
  if (!lignes.length) return <p className="sous-titre">Pas encore de record.</p>;
  return (
    <table>
      <tbody>
        {lignes.map((l, i) => {
          const equipe = l.equipe ?? ligue.joueurs[l.id]?.equipeId;
          return (
            <tr key={`${l.id}-${i}`} className={surligner && ligue.joueurs[l.id]?.equipeId === ligue.equipeJoueur ? 'moi' : ''}>
              <td className="sous-titre">{i + 1}</td>
              <td className="gauche">
                <NomJoueur id={l.id} />
                {equipe && equipe !== 'FA' && (
                  <>
                    {' '}
                    <span className="sous-titre">
                      <NomEquipe id={equipe} court lien={false} />
                    </span>
                  </>
                )}
                <div>{l.detail}</div>
              </td>
              <td>
                <strong>{l.valeur}</strong>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Carte de la fiche joueur : ses records perso sur un match et sur une saison. */
export function CarteRecordsPerso({ id }: { id: string }) {
  const { ligue } = useJeu();
  const [phase, setPhase] = useEtatVue<PhaseRecords>('phaseRecords', 'saison');
  const r = recordsPerso(ligue, id, phase);
  const top = tableRecords(ligue, phase).match;
  const rienSaison = !Object.keys(recordsPerso(ligue, id).match).length && !Object.keys(recordsPerso(ligue, id).saison).length;
  const rienPO = !Object.keys(recordsPerso(ligue, id, 'playoffs').match).length && !Object.keys(recordsPerso(ligue, id, 'playoffs').saison).length;
  if (rienSaison && rienPO) return null;
  const vide = !Object.keys(r.match).length && !Object.keys(r.saison).length;
  return (
    <Carte titre="🏅 Records perso">
      <ChoixPhase phase={phase} changer={setPhase} />
      {vide ? (
        <p className="sous-titre">{phase === 'playoffs' ? 'Pas encore de match de playoffs.' : 'Pas encore de match en saison régulière.'}</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th className="gauche"></th>
              <th>Sur un match</th>
              <th className="gauche masque-mobile"></th>
              <th>{phase === 'playoffs' ? 'Meilleurs playoffs' : 'Meilleure saison'}</th>
            </tr>
          </thead>
          <tbody>
            {CATS_RECORD.map((c) => {
              const m = r.match[c.cle];
              const s = r.saison[c.cle as CatSaison];
              const rangLigue = m ? top[c.cle].findIndex((x) => x.joueurId === id && x.matchId === m.matchId) + 1 : 0;
              return (
                <tr key={c.cle}>
                  <td className="gauche">{c.nom}</td>
                  <td>
                    <strong>{m ? m.valeur : '—'}</strong>
                    {rangLigue === 1 ? ' 👑' : rangLigue > 0 ? <span className="sous-titre"> ({rangLigue}e record)</span> : null}
                  </td>
                  <td className="gauche masque-mobile">{m && <QuandPerf p={m} />}</td>
                  <td>
                    {s ? (
                      <>
                        <strong>{c.cle === 'tpm' ? s.valeur : f1(s.valeur)}</strong> <span className="sous-titre">{nomSaison(s.saison)}</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="sous-titre" style={{ marginBottom: 0 }}>
        👑 = record {phase === 'playoffs' ? 'des playoffs' : 'de la ligue'}. Meilleure saison : moyenne par match (total pour les 3 pts). Les records sur un
        match sont suivis depuis la saison {nomSaison(recordsLigue(ligue).depuis)}.
      </p>
    </Carte>
  );
}

const unite = (cat: string, v: number) => (cat === 'pts' || cat === 'contre' ? f1(v) : String(v));

/** Liste de saisons d'équipe (bilan entre parenthèses). */
function ListeSaisonsEquipe({ lignes, cat }: { lignes: LigneSaisonEquipe[]; cat: string }) {
  const { ligue } = useJeu();
  if (!lignes.length) return <p className="sous-titre">Pas encore de saison terminée.</p>;
  return (
    <table>
      <tbody>
        {lignes.map((l, i) => (
          <tr key={`${l.equipeId}-${l.saison}`} className={l.equipeId === ligue.equipeJoueur ? 'moi' : ''}>
            <td className="sous-titre">{i + 1}</td>
            <td className="gauche">
              <NomEquipe id={l.equipeId} />
              <div className="sous-titre">
                {nomSaison(l.saison)} · {l.v}-{l.d}
                {l.enCours ? ' (en cours)' : ''}
              </div>
            </td>
            <td>
              <strong>{unite(cat, l.valeur)}</strong>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Liste de matchs d'équipe (points marqués, écart). */
function ListeMatchsEquipe({ lignes }: { lignes: PerfEquipe[] }) {
  const { ligue, aller } = useJeu();
  if (!lignes.length) return <p className="sous-titre">Pas encore de match.</p>;
  return (
    <table>
      <tbody>
        {lignes.map((p, i) => (
          <tr key={`${p.matchId}-${p.equipeId}`} className={p.equipeId === ligue.equipeJoueur ? 'moi' : ''}>
            <td className="sous-titre">{i + 1}</td>
            <td className="gauche">
              <NomEquipe id={p.equipeId} />
              <div className="sous-titre">
                {ligue.resultats[p.matchId] && p.saison === ligue.saison ? (
                  <button className="btn-lien" onClick={() => aller({ page: 'match', id: p.matchId })}>
                    {p.score}
                  </button>
                ) : (
                  p.score
                )}{' '}
                contre <NomEquipe id={p.adversaire} court lien={false} /> ·{' '}
                {p.saison === ligue.saison ? formaterDate(ligue, p.jour, true) : nomSaison(p.saison)}
                {PHASE[p.phase]}
              </div>
            </td>
            <td>
              <strong>{p.valeur}</strong>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RecordsEquipes({ phase }: { phase: PhaseRecords }) {
  const { ligue } = useJeu();
  const table = tableRecords(ligue, phase);
  if (phase === 'playoffs')
    return (
      <>
        <Carte titre="Points marqués sur un match de playoffs">
          <ListeMatchsEquipe lignes={table.equipes.pts} />
        </Carte>
        <Carte titre="Plus larges victoires en playoffs">
          <ListeMatchsEquipe lignes={table.equipes.ecart} />
        </Carte>
        <Carte titre="🏆 Équipes les plus titrées">
          <TableTitresEquipes />
        </Carte>
      </>
    );
  return (
    <>
      {CATS_SAISON_EQUIPE.map((c) => (
        <Carte key={c.cle} titre={c.nom}>
          <ListeSaisonsEquipe cat={c.cle} lignes={recordsSaisonEquipe(ligue, c.cle)} />
        </Carte>
      ))}
      <Carte titre="Le moins de victoires sur une saison">
        <ListeSaisonsEquipe cat="v" lignes={recordsSaisonEquipe(ligue, 'v', TAILLE, undefined, true)} />
      </Carte>
      <Carte titre="Points marqués sur un match">
        <ListeMatchsEquipe lignes={table.equipes.pts} />
      </Carte>
      <Carte titre="Plus larges victoires">
        <ListeMatchsEquipe lignes={table.equipes.ecart} />
      </Carte>
      <Carte titre="🏆 Équipes les plus titrées">
        <TableTitresEquipes />
      </Carte>
    </>
  );
}
const TAILLE = 10;

function TableTitresEquipes() {
  const { ligue } = useJeu();
  const equipes = titresEquipes(ligue);
  if (!equipes.length) return <p className="sous-titre">Aucun titre attribué pour l’instant.</p>;
  return (
    <table>
      <tbody>
        {equipes.map((e) => (
          <tr key={e.id} className={e.id === ligue.equipeJoueur ? 'moi' : ''}>
            <td className="gauche">
              <NomEquipe id={e.id} />
              <div className="sous-titre">
                {[...e.saisons]
                  .sort((a, b) => a - b)
                  .map(nomSaison)
                  .join(', ')}
              </div>
            </td>
            <td>
              <strong>{e.titres}</strong>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Onglet « Records » de la fiche équipe : la franchise, ses meilleurs joueurs de l'histoire, ses meilleurs matchs. */
export function RecordsFranchise({ id }: { id: string }) {
  const { ligue } = useJeu();
  const [phase, setPhase] = useEtatVue<PhaseRecords>('phaseRecords', 'saison');
  const po = phase === 'playoffs';
  const rec = recordsLigue(ligue);
  const table = tableRecords(ligue, phase);
  const b = bilanFranchise(ligue, id);
  const une = (cat: Parameters<typeof recordsSaisonEquipe>[1], pire = false) => recordsSaisonEquipe(ligue, cat, 1, id, pire)[0];
  const lignesFranchise: { nom: string; l?: LigneSaisonEquipe; cat: string; unite: string }[] = [
    { nom: 'Meilleure saison', l: une('v'), cat: 'v', unite: 'victoires' },
    ...(b.saisons > 1 ? [{ nom: 'Pire saison', l: une('v', true), cat: 'v', unite: 'victoires' }] : []),
    { nom: 'Meilleure attaque', l: une('pts'), cat: 'pts', unite: 'pts par match' },
    { nom: 'Meilleure défense', l: une('contre'), cat: 'contre', unite: 'pts encaissés par match' },
    { nom: 'Plus longue série de victoires', l: une('serieV'), cat: 'serieV', unite: 'victoires de suite' },
    { nom: 'Plus longue série de défaites', l: une('serieD'), cat: 'serieD', unite: 'défaites de suite' },
  ];
  const matchs = table.equipesParFranchise[id] ?? {};
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="deux-colonnes">
        <Carte titre="🏛️ La franchise">
          <p style={{ marginTop: 0 }}>
            <strong>{b.titres}</strong> titre{b.titres > 1 ? 's' : ''} · <strong>{b.finales}</strong> finale{b.finales > 1 ? 's' : ''} ·{' '}
            <strong>{b.playoffs}</strong> participation{b.playoffs > 1 ? 's' : ''} aux playoffs en {b.saisons} saison{b.saisons > 1 ? 's' : ''} terminée
            {b.saisons > 1 ? 's' : ''}.
          </p>
          <table>
            <tbody>
              {lignesFranchise.map((x) => (
                <tr key={x.nom}>
                  <td className="gauche">{x.nom}</td>
                  <td>
                    {x.l ? (
                      <>
                        <strong>{unite(x.cat, x.l.valeur)}</strong> <span className="sous-titre">{x.unite}</span>
                        <div className="sous-titre">
                          {nomSaison(x.l.saison)} ({x.l.v}-{x.l.d}){x.l.enCours ? ', en cours' : ''}
                        </div>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Carte>
        <Carte titre={`Meilleurs matchs de l’équipe${po ? ' en playoffs' : ''}`}>
          <ChoixPhase phase={phase} changer={setPhase} />
          <h4 style={{ margin: '0 0 4px' }}>Points marqués</h4>
          <ListeMatchsEquipe lignes={(matchs.pts ?? []).slice(0, 3)} />
          <h4 style={{ margin: '10px 0 4px' }}>Plus larges victoires</h4>
          <ListeMatchsEquipe lignes={(matchs.ecart ?? []).slice(0, 3)} />
        </Carte>
      </div>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <h3 style={{ margin: '4px 0 0' }}>Les meilleurs de l’histoire de la franchise{po ? ' en playoffs' : ''}</h3>
        <ChoixPhase phase={phase} changer={setPhase} />
      </div>
      <div className="grille">
        {[...CATS_RECORD.map((c) => ({ cle: c.cle as CatSaison | 'mj', nom: c.nom })), { cle: 'mj' as const, nom: 'Matchs joués' }].map((c) => (
          <Carte key={c.cle} titre={`${c.nom} (total)`}>
            <ListeRecords
              surligner={false}
              lignes={recordsCarriere(ligue, c.cle, 5, id, phase).map((l) => ({
                id: l.joueurId,
                valeur: l.valeur.toLocaleString('fr-FR'),
                detail: (
                  <span className="sous-titre">
                    {l.saisons} saison{l.saisons > 1 ? 's' : ''} · {l.mj} matchs
                  </span>
                ),
              }))}
            />
          </Carte>
        ))}
      </div>
      <h3 style={{ margin: '4px 0 0' }}>{po ? 'Meilleurs parcours en playoffs sous ce maillot' : 'Meilleures saisons sous ce maillot'}</h3>
      <div className="grille">
        {CATS_RECORD.map((c) => (
          <Carte key={c.cle} titre={c.cle === 'tpm' ? 'Paniers à 3 pts (total)' : `${c.nom} par match`}>
            <ListeRecords
              surligner={false}
              lignes={recordsSaison(ligue, c.cle as CatSaison, 5, id, phase).map((l) => ({
                id: l.joueurId,
                equipe: id,
                valeur: c.cle === 'tpm' ? String(l.valeur) : f1(l.valeur),
                detail: (
                  <span className="sous-titre">
                    {nomSaison(l.saison)} · {l.mj} matchs
                  </span>
                ),
              }))}
            />
          </Carte>
        ))}
      </div>
      <h3 style={{ margin: '4px 0 0' }}>Records sur un match{po ? ' de playoffs' : ''}</h3>
      <div className="grille">
        {CATS_RECORD.map((c) => (
          <Carte key={c.cle} titre={c.nom}>
            <ListeRecords
              surligner={false}
              lignes={(table.parEquipe[id]?.[c.cle] ?? []).map((p) => ({ id: p.joueurId, equipe: id, valeur: String(p.valeur), detail: <QuandPerf p={p} /> }))}
            />
          </Carte>
        ))}
      </div>
      <p className="sous-titre">
        Depuis le début de ta partie ({nomSaison(rec.depuis)} pour les records sur un match). Un joueur échangé en cours de saison est compté avec sa dernière
        équipe de la saison.
      </p>
    </div>
  );
}
