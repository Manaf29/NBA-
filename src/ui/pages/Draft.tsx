import { LIGUE } from '../../moteur/marque';
import { lancerLoterie } from '../../moteur/finsaison';
import { useState, type ReactNode } from 'react';
import {
  LIBELLE_LOTERIE,
  avancerDraft,
  candidatsLoterie,
  classeDraft,
  classeRevelee,
  MEDIA_DRAFT,
  statsProspect,
  choixCourant,
  draftEnCours,
  drafter,
  preparerDraft,
  prospectsDisponibles,
  choixSuivant,
  vueRecruteurs,
  comparaisonProspect,
  type EtatDraft,
  type Prospect,
  type SystemeLoterie,
} from '../../moteur/draft';
import { nomSaison } from '../../moteur/saison';
import { detectionEffective } from '../../moteur/staff';
import { formaterMillions } from '../../moteur/contrats';
import { Carte, NomEquipe, NomJoueur, Note, f1, useEtatVue, useJeu } from '../commun';
import { moyennes } from '../../moteur/stats';
import { nomPays } from './FicheJoueur';
import { Buzz, Fourchette, NomProspect } from '../FicheProspect';
import { buzzProspect } from '../../moteur/prospectsMedias';
import { LigneActu } from './Actualites';

const ORIGINE: Record<Prospect['origine'], string> = {
  college: 'College',
  international: 'International',
  prepa: 'Lycée / prépa',
};

/** Mode Commissaire : c'est toi qui procèdes au tirage… et qui peux l'arranger, en toute discrétion. */
function LoterieCommissaire() {
  const { ligue, actualiser } = useJeu();
  const systeme = ligue.reglages?.loterie ?? 'nba2019';
  const candidats = candidatsLoterie(ligue, systeme);
  const tires = candidats[0]?.tires ?? 4;
  const [imposes, setImposes] = useState<string[]>(Array(tires).fill(''));
  const [arranger, setArranger] = useState(false);
  const pris = (k: number) => new Set(imposes.filter((x, i) => x && i !== k));
  const tirer = async (truque: boolean) => {
    preparerDraft(ligue);
    lancerLoterie(ligue, systeme, truque ? imposes.map((x) => x || undefined) : undefined);
    await actualiser();
  };
  return (
    <Carte titre={`🎱 Loterie de la draft ${ligue.saison}`}>
      <p>
        C’est toi qui procèdes au tirage, devant les caméras. Système en vigueur : <strong>{LIBELLE_LOTERIE[systeme]}</strong> ({tires} choix tirés au sort).
      </p>
      <div className="table-defile">
        <table>
          <thead>
            <tr>
              <th>Rang</th>
              <th className="gauche">Équipe</th>
              <th>Bilan</th>
              <th>Chances (n°1)</th>
            </tr>
          </thead>
          <tbody>
            {candidats.map((c, i) => (
              <tr key={c.equipeId}>
                <td>{i + 1}</td>
                <td className="gauche">
                  <NomEquipe id={c.equipeId} />
                </td>
                <td>
                  {c.v}-{c.d}
                </td>
                <td>{c.chances.toFixed(1).replace('.', ',')} %</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="ligne-actions" style={{ marginTop: 10 }}>
        <button className="btn btn-principal" onClick={() => tirer(false)}>
          🎱 Procéder au tirage (dans les règles)
        </button>
        <button className={`btn ${arranger ? 'actif' : ''}`} onClick={() => setArranger(!arranger)}>
          🤫 Arranger le tirage…
        </button>
      </div>
      {arranger && (
        <div className="carte" style={{ marginTop: 10 }}>
          <p className="sous-titre" style={{ marginTop: 0 }}>
            Entre nous : choisis qui obtient les premiers choix. Les autres rangs restent tirés au hasard. Le tirage aura l’air parfaitement normal et personne
            n’en saura rien.
          </p>
          <div className="grille-tactique">
            {imposes.map((x, k) => (
              <label key={k} className="champ-tactique">
                <span>Choix n°{k + 1}</span>
                <select className="btn" value={x} onChange={(e) => setImposes(imposes.map((y, i) => (i === k ? e.target.value : y)))}>
                  <option value="">Au hasard</option>
                  {candidats
                    .filter((c) => !pris(k).has(c.equipeId))
                    .map((c) => {
                      const e = ligue.equipes.find((q) => q.id === c.equipeId);
                      return (
                        <option key={c.equipeId} value={c.equipeId}>
                          {e ? `${e.ville} ${e.nom}` : c.equipeId} ({c.chances.toFixed(1).replace('.', ',')} %)
                        </option>
                      );
                    })}
                </select>
              </label>
            ))}
          </div>
          <button className="btn btn-principal" disabled={!imposes.some(Boolean)} onClick={() => tirer(true)}>
            🎱 Procéder au tirage « arrangé »
          </button>
        </div>
      )}
    </Carte>
  );
}

function nomChoix(n: number) {
  return n === 1 ? '1er' : `${n}e`;
}

export function Draft() {
  const { ligue, actualiser } = useJeu();
  const [systeme, setSysteme] = useState<SystemeLoterie>(ligue.reglages?.loterie ?? 'nba2019');
  const [filtre, setFiltre] = useState<string>('');
  const enCours = draftEnCours(ligue);
  const precedente = !enCours && ligue.draft ? ligue.draft : null;
  const [onglet, setOnglet] = useEtatVue<'prochaine' | 'passees'>('onglet-draft', 'prochaine');

  if (ligue.phase !== 'terminee') {
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <nav className="onglets-fiche">
          <button className={onglet === 'prochaine' ? 'actif' : ''} onClick={() => setOnglet('prochaine')}>
            Prochaine draft
          </button>
          <button className={onglet === 'passees' ? 'actif' : ''} onClick={() => setOnglet('passees')}>
            Drafts passées
          </button>
        </nav>
        {onglet === 'passees' ? (
          <DraftsPassees />
        ) : ligue.phase === 'intersaison' ? (
          <Carte titre="Draft terminée">
            <p>La classe de la prochaine draft sera publiée au début de la saison.</p>
          </Carte>
        ) : (
          <BigBoard />
        )}
        {onglet === 'prochaine' && precedente && <Resultats d={precedente} />}
      </div>
    );
  }

  const d = enCours;
  const action = async (f: () => void) => {
    f();
    await actualiser();
  };

  if ((!d || !d.loterie) && ligue.mode === 'commissaire')
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <LoterieCommissaire />
        {d && <GrandTableau d={d} />}
      </div>
    );

  if (!d || !d.loterie) {
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <Carte titre={`Loterie de la draft ${ligue.saison}`}>
          <p>Les 14 équipes qui n'ont pas joué les playoffs se disputent les premiers choix. L'IA ne tanke jamais volontairement.</p>
          <div className="ligne-actions">
            <select className="btn" value={systeme} onChange={(e) => setSysteme(e.target.value as SystemeLoterie)}>
              {(Object.keys(LIBELLE_LOTERIE) as SystemeLoterie[]).map((k) => (
                <option key={k} value={k}>
                  {LIBELLE_LOTERIE[k]}
                </option>
              ))}
            </select>
            <button
              className="btn btn-principal"
              onClick={() =>
                action(() => {
                  ligue.reglages = {
                    ...(ligue.reglages ?? {}),
                    loterie: systeme,
                  };
                  preparerDraft(ligue);
                  lancerLoterie(ligue, systeme);
                })
              }
            >
              🎱 Tirer la loterie
            </button>
          </div>
        </Carte>
        {d && <GrandTableau d={d} />}
      </div>
    );
  }

  const courant = choixCourant(d);
  const monTour = courant?.equipeId === ligue.equipeJoueur;
  const mesChoix = d.ordre.filter((c) => c.equipeId === ligue.equipeJoueur);
  const dispo = prospectsDisponibles(d).filter((p) => !filtre || p.joueur.poste === filtre);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Loterie d={d} />
      <Carte titre={d.termine ? `Draft ${d.saison} terminée` : `Draft ${d.saison} — ${courant ? `${nomChoix(courant.numero)} choix` : ''}`}>
        {!d.termine && courant && (
          <>
            <p style={{ fontSize: 17 }}>
              {monTour ? (
                <strong style={{ color: 'var(--accent)' }}>C'est à toi de choisir ! Clique sur « Drafter » à côté du prospect que tu veux.</strong>
              ) : (
                <>
                  Au tour des <NomEquipe id={courant.equipeId} court />.
                </>
              )}
            </p>
            <p className="sous-titre">Tes choix : {mesChoix.length ? mesChoix.map((c) => nomChoix(c.numero)).join(', ') : 'aucun cette année'}.</p>
            <div className="ligne-actions">
              {!monTour && (
                <button className="btn btn-principal" onClick={() => action(() => avancerDraft(ligue, true))}>
                  {mesChoix.some((c) => !c.joueurId) ? "Avancer jusqu'à mon choix" : 'Simuler la fin de la draft'}
                </button>
              )}
              {!monTour && (
                <button className="btn" onClick={() => action(() => choixSuivant(ligue))}>
                  Choix suivant
                </button>
              )}
              <button className="btn" onClick={() => action(() => avancerDraft(ligue, false))}>
                Tout simuler (mes choix aussi)
              </button>
            </div>
          </>
        )}
        {d.termine && (
          <p>
            {d.nonDraftes
              ? `${d.prospects.length} prospects étaient inscrits, ${d.ordre.length} ont été draftés. Parmi les autres, ${d.nonDraftes.restes} restent agents libres (tu peux leur faire une offre ou les inviter au training camp) et ${d.nonDraftes.partis} partent jouer à l'étranger ; certains reviendront.`
              : 'Les meilleurs joueurs non draftés deviennent agents libres.'}{' '}
            Prochaine étape : « Passer à la free agency » (en haut) pour les progressions, les retraites, les fins de contrat et la négociation avec les agents
            libres avant la saison {nomSaison(ligue.saison + 1)}.
          </p>
        )}
      </Carte>
      {!d.termine && (
        <Carte titre="Prospects disponibles">
          <div className="ligne-actions">
            <select className="btn" value={filtre} onChange={(e) => setFiltre(e.target.value)}>
              <option value="">Tous les postes</option>
              {['PG', 'SG', 'SF', 'PF', 'C'].map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <TableProspects liste={dispo} onDrafter={monTour ? (id) => action(() => drafter(ligue, id)) : undefined} />
          <p className="sous-titre">
            Notes et potentiels : estimations des recruteurs, pas la vérité. Certains prospects déçoivent, d'autres (même au 2e tour) cachent une pépite.
          </p>
        </Carte>
      )}
      <Resultats d={d} />
    </div>
  );
}

type TriProspects = 'rang' | 'note' | 'pot';

/** En-tête cliquable pour trier (▼ sur la colonne active). */
function EnteteTri({
  cle,
  tri,
  setTri,
  children,
  titre,
}: {
  cle: TriProspects;
  tri: TriProspects;
  setTri: (t: TriProspects) => void;
  children: ReactNode;
  titre?: string;
}) {
  return (
    <th
      className="triable"
      title={titre ?? 'Cliquer pour trier'}
      onClick={() => setTri(cle)}
      style={{ cursor: 'pointer', textDecoration: tri === cle ? 'underline' : undefined }}
    >
      {children}
      {tri === cle ? ' ▼' : ''}
    </th>
  );
}

function TableProspects({ liste: brute, onDrafter }: { liste: Prospect[]; onDrafter?: (id: string) => void }) {
  const { ligue } = useJeu();
  const [tri, setTri] = useState<TriProspects>('rang');
  const vue = (p: Prospect) => vueRecruteurs(p, detectionEffective(ligue, 'recruteur'));
  // Rang des experts par défaut ; note ou potentiel estimés par tes recruteurs en cliquant sur l'en-tête.
  const liste = [...brute].sort((a, b) =>
    tri === 'note'
      ? vue(b).note - vue(a).note || a.rangExperts - b.rangExperts
      : tri === 'pot'
        ? vue(b).pot - vue(a).pot || a.rangExperts - b.rangExperts
        : a.rangExperts - b.rangExperts,
  );
  return (
    <div className="table-defile">
      <table>
        <thead>
          <tr>
            <EnteteTri cle="rang" tri={tri} setTri={setTri} titre="Rang du dernier big board">
              Rang
            </EnteteTri>
            <th className="gauche">Prospect</th>
            <th>Poste</th>
            <th>Âge</th>
            <th className="masque-mobile">Taille</th>
            <th className="gauche masque-mobile">Origine</th>
            <EnteteTri cle="note" tri={tri} setTri={setTri} titre="Trier par note estimée (tes recruteurs)">
              Note est.
            </EnteteTri>
            <EnteteTri cle="pot" tri={tri} setTri={setTri} titre="Trier par potentiel estimé (tes recruteurs)">
              Pot. est.
            </EnteteTri>
            {onDrafter && <th />}
          </tr>
        </thead>
        <tbody>
          {liste.map((p) => {
            const j = p.joueur;
            return (
              <tr key={j.id}>
                <td>{p.rangExperts}</td>
                <td className="gauche">
                  <NomProspect p={p} />
                  <div className="sous-titre">
                    {j.pays ? nomPays(j.pays) : ''} · rappelle {comparaisonProspect(ligue, p)}
                  </div>
                </td>
                <td>{j.poste}</td>
                <td>{j.age}</td>
                <td className="masque-mobile">{(j.taille / 100).toFixed(2).replace('.', ',')} m</td>
                <td className="gauche masque-mobile sous-titre">
                  {ORIGINE[p.origine]} · {j.formation}
                </td>
                <td>
                  <Fourchette centre={vue(p).note} largeur={vue(p).largeurNote} />
                </td>
                <td>
                  <Fourchette centre={vue(p).pot} largeur={vue(p).largeurPot} />
                </td>
                {onDrafter && (
                  <td>
                    <button className="btn btn-principal" onClick={() => onDrafter(j.id)}>
                      Drafter
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function GrandTableau({ d }: { d: EtatDraft }) {
  return (
    <Carte titre="Big board des experts">
      <TableProspects liste={[...d.prospects].sort((a, b) => a.rangExperts - b.rangExperts).slice(0, 30)} />
    </Carte>
  );
}

function Loterie({ d }: { d: EtatDraft }) {
  const { ligue } = useJeu();
  if (!d.loterie) return null;
  return (
    <Carte titre={`Résultat de la loterie — ${LIBELLE_LOTERIE[d.systeme]}`}>
      <div className="table-defile">
        <table>
          <thead>
            <tr>
              <th>Choix</th>
              <th className="gauche">Équipe</th>
              <th>Bilan</th>
              <th>Chances au 1er choix</th>
              <th>Évolution</th>
            </tr>
          </thead>
          <tbody>
            {[...d.loterie]
              .sort((a, b) => a.numero - b.numero)
              .map((l) => {
                const ecart = l.rangBilan - l.numero;
                return (
                  <tr key={l.equipeId} className={l.equipeId === ligue.equipeJoueur ? 'moi' : ''}>
                    <td>
                      <strong>{l.numero}</strong>
                    </td>
                    <td className="gauche">
                      <NomEquipe id={l.equipeId} court />
                    </td>
                    <td>
                      {l.v}-{l.d}
                    </td>
                    <td>{l.chances.toFixed(1).replace('.', ',')} %</td>
                    <td
                      style={{
                        color: ecart > 0 ? 'var(--vert)' : ecart < 0 ? 'var(--rouge)' : undefined,
                      }}
                    >
                      {ecart > 0 ? `▲ ${ecart}` : ecart < 0 ? `▼ ${-ecart}` : '='}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </Carte>
  );
}

function Resultats({ d }: { d: EtatDraft }) {
  const { ligue } = useJeu();
  const faits = d.ordre.filter((c) => c.joueurId);
  if (!faits.length) return null;
  const prospect = (id: string) => d.prospects.find((p) => p.joueur.id === id)!;
  return (
    <Carte titre={`Choix de la draft ${d.saison}`}>
      <div className="table-defile">
        <table>
          <thead>
            <tr>
              <th>Choix</th>
              <th className="gauche">Équipe</th>
              <th className="gauche">Joueur</th>
              <th>Poste</th>
              <th>Âge</th>
              <th className="masque-mobile">Rang experts</th>
              <th>Note</th>
              <th className="masque-mobile">Contrat</th>
            </tr>
          </thead>
          <tbody>
            {faits.map((c) => {
              const p = prospect(c.joueurId!);
              const j = ligue.joueurs[c.joueurId!];
              return (
                <tr key={c.numero} className={c.equipeId === ligue.equipeJoueur ? 'moi' : ''}>
                  <td>
                    {c.numero}
                    {c.numero === 31 && <div className="sous-titre">2e tour</div>}
                  </td>
                  <td className="gauche">
                    <NomEquipe id={c.equipeId} court />
                    {c.origine && <span className="sous-titre"> (via {c.origine})</span>}
                  </td>
                  <td className="gauche">{j ? <NomJoueur id={j.id} /> : p.joueur.nom}</td>
                  <td>{p.joueur.poste}</td>
                  <td>{p.joueur.age}</td>
                  <td className="masque-mobile">{p.rangExperts}</td>
                  <td>{j ? <Note valeur={j.general} /> : <Fourchette centre={p.noteVue} largeur={4} />}</td>
                  <td className="masque-mobile sous-titre">{j?.contrat ? `${formaterMillions(j.contrat.salaire)} × ${j.contrat.annees}` : '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {d.termine && <p className="sous-titre">Note réelle révélée une fois le joueur dans la ligue (tes recruteurs ne voyaient qu'une fourchette).</p>}
    </Carte>
  );
}

/** Pendant la saison : la classe suivie par un média spécialisé (big board qui bouge chaque semaine). */
function BigBoard() {
  const { ligue } = useJeu();
  const c = classeDraft(ligue);
  const detection = detectionEffective(ligue, 'recruteur');
  const revelee = classeRevelee(ligue);
  const [tri, setTri] = useState<TriProspects>('rang');
  const [source, setSource] = useState<'recruteurs' | 'experts'>('recruteurs');
  const est = (p: Prospect) => (source === 'experts' ? { note: p.noteVue, pot: p.potVue } : vueRecruteurs(p, detection));
  const liste = [...c.prospects].sort((a, b) =>
    tri === 'note'
      ? est(b).note - est(a).note || a.rangExperts - b.rangExperts
      : tri === 'pot'
        ? est(b).pot - est(a).pot || a.rangExperts - b.rangExperts
        : a.rangExperts - b.rangExperts,
  );
  const ids = new Set(c.prospects.map((p) => p.joueur.id));
  const unes = (ligue.actualites ?? [])
    .filter((a) => a.saison === ligue.saison && a.joueurs.some((id) => ids.has(id)))
    .slice(-4)
    .reverse();
  return (
    <>
      {unes.length > 0 && (
        <Carte titre="🎓 Les prospects dans les médias">
          <div className="une-prospects">
            {unes.map((a) => (
              <LigneActu key={a.id} a={a} />
            ))}
          </div>
        </Carte>
      )}
      <Carte titre={`📋 Big Board ${MEDIA_DRAFT} : draft ${ligue.saison}`}>
        <p className="sous-titre">
          {revelee
            ? `La classe est officielle : ${c.prospects.length} candidats sérieux inscrits, pour ${ligue.equipes.length * 2} choix. Les autres finiront agents libres, en training camp ou à l'étranger.`
            : `Toute la classe : ${c.prospects.length} candidats sérieux suivis par ${MEDIA_DRAFT}, pour ${ligue.equipes.length * 2} choix. Ce classement est celui du média, pas une vérité : il bouge chaque semaine selon les matchs des prospects (▲▼), et la classe ne devient officielle qu'à la fin de la saison régulière.`}{' '}
          Les notes et potentiels sont des estimations : celles des experts, et celles de tes recruteurs (plus précises si ton staff est bon).
        </p>
        <div className="ligne-actions" style={{ marginBottom: 8 }}>
          <span className="sous-titre">Trier :</span>
          {(
            [
              ['rang', 'Rang du big board'],
              ['note', 'Meilleures notes'],
              ['pot', 'Meilleurs potentiels'],
            ] as [TriProspects, string][]
          ).map(([k, n]) => (
            <button key={k} className={`btn ${tri === k ? 'btn-principal' : ''}`} onClick={() => setTri(k)}>
              {n}
            </button>
          ))}
          {tri !== 'rang' && (
            <select className="btn" value={source} onChange={(e) => setSource(e.target.value as 'recruteurs' | 'experts')}>
              <option value="recruteurs">selon tes recruteurs</option>
              <option value="experts">selon les experts</option>
            </select>
          )}
        </div>
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th>Rang</th>
                <th></th>
                <th title="Cote médiatique">Buzz</th>
                <th className="gauche">Prospect</th>
                <th>Poste</th>
                <th>Âge</th>
                <th className="gauche masque-mobile">Formation</th>
                <th>MJ</th>
                <th>PTS</th>
                <th>RBD</th>
                <th>PD</th>
                <th>Experts</th>
                <th>Tes recruteurs</th>
              </tr>
            </thead>
            <tbody>
              {liste.map((p) => {
                const avant = c.rangPrecedent[p.joueur.id];
                const tendance =
                  avant === undefined ? '' : avant > p.rangExperts ? `▲${avant - p.rangExperts}` : avant < p.rangExperts ? `▼${p.rangExperts - avant}` : '=';
                const st = statsProspect(ligue, p);
                const v = vueRecruteurs(p, detection);
                return (
                  <tr key={p.joueur.id}>
                    <td>{p.rangExperts}</td>
                    <td
                      className="sous-titre"
                      style={{
                        color: tendance.startsWith('▲') ? 'var(--vert)' : tendance.startsWith('▼') ? 'var(--rouge)' : undefined,
                      }}
                    >
                      {tendance}
                    </td>
                    <td>
                      <Buzz valeur={buzzProspect(ligue, c, p)} />
                    </td>
                    <td className="gauche">
                      <NomProspect p={p} c={c} /> <span className="sous-titre">{nomPays(p.joueur.pays ?? 'US')}</span>
                      <div className="sous-titre">Rappelle {comparaisonProspect(ligue, p)}</div>
                    </td>
                    <td>{p.joueur.poste}</td>
                    <td>{p.joueur.age}</td>
                    <td className="gauche masque-mobile sous-titre">
                      {ORIGINE[p.origine]} · {p.joueur.formation}
                    </td>
                    <td>{st.mj}</td>
                    <td>{st.pts.toFixed(1).replace('.', ',')}</td>
                    <td>{st.reb.toFixed(1).replace('.', ',')}</td>
                    <td>{st.ast.toFixed(1).replace('.', ',')}</td>
                    <td>
                      <Fourchette centre={p.noteVue} largeur={4} /> / <Fourchette centre={p.potVue} largeur={8} />
                    </td>
                    <td>
                      <Fourchette centre={v.note} largeur={v.largeurNote} /> / <Fourchette centre={v.pot} largeur={v.largeurPot} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Carte>
    </>
  );
}

/** Les drafts passées, classe par classe : qui a été pris, à quel rang, et ce qu'ils sont devenus. */
function DraftsPassees() {
  const { ligue, aller } = useJeu();
  const archives = [...(ligue.historiqueDrafts ?? [])].sort((a, b) => b.saison - a.saison);
  const [annee, setAnnee] = useEtatVue('annee-draft', archives[0]?.saison ?? 0);
  const [tri, setTri] = useEtatVue<'choix' | 'note'>('tri-draft', 'choix');
  if (!archives.length)
    return (
      <Carte titre="Drafts passées">
        <p className="sous-titre">Aucune draft jouée pour l’instant : la première apparaîtra ici après la draft de fin de saison.</p>
      </Carte>
    );
  // Stats de la saison en cours ; avant les premiers matchs, celles de la dernière saison jouée.
  const enCours = Object.values(ligue.stats.saison).some((s) => s.mj > 0);
  const statsDe = (id: string): { saison: number; mj: number; min: number; pts: number; reb: number; ast: number } | null => {
    const s = ligue.stats.saison[id];
    if (enCours) {
      if (!s || !s.mj) return null;
      const m = moyennes(s);
      return { saison: ligue.saison, mj: m.mj, min: m.min, pts: m.pts, reb: m.reb, ast: m.ast };
    }
    const l = ligue.carrieres?.[id]?.at(-1);
    return l ? { saison: l.saison, mj: l.mj, min: l.min, pts: l.pts, reb: l.reb, ast: l.ast } : null;
  };
  const a = archives.find((x) => x.saison === annee) ?? archives[0];
  const actuel = (id: string) => ligue.joueurs[id];
  const lignes = [...a.choix].sort((x, y) => (tri === 'choix' ? x.numero - y.numero : (actuel(y.joueurId)?.general ?? 0) - (actuel(x.joueurId)?.general ?? 0)));
  const rang = new Map([...a.choix].sort((x, y) => (actuel(y.joueurId)?.general ?? 0) - (actuel(x.joueurId)?.general ?? 0)).map((c, i) => [c.joueurId, i + 1]));
  return (
    <Carte
      titre="Drafts passées"
      actions={
        <span style={{ display: 'flex', gap: 6 }}>
          <select className="btn" value={a.saison} onChange={(e) => setAnnee(Number(e.target.value))}>
            {archives.map((x) => (
              <option key={x.saison} value={x.saison}>
                Draft {x.saison}
              </option>
            ))}
          </select>
          <select className="btn" value={tri} onChange={(e) => setTri(e.target.value as 'choix' | 'note')}>
            <option value="choix">Ordre de la draft</option>
            <option value="note">Re-draft (note actuelle)</option>
          </select>
        </span>
      }
    >
      <p className="sous-titre" style={{ marginTop: 0 }}>
        « Re-draft » : la classe reclassée selon ce que les joueurs sont devenus. Les flops et les vols sautent aux yeux. Stats :{' '}
        {enCours ? `saison ${nomSaison(ligue.saison)} en cours` : 'dernière saison jouée'}.
      </p>
      <div className="table-defile">
        <table>
          <thead>
            <tr>
              <th>Choix</th>
              <th className="gauche">Équipe</th>
              <th className="gauche">Joueur</th>
              <th>Poste</th>
              <th className="masque-mobile">Rang experts</th>
              <th>Note draft</th>
              <th>Note actuelle</th>
              <th>MJ</th>
              <th>Min</th>
              <th>Pts</th>
              <th>Reb</th>
              <th>Pd</th>
              <th>Re-draft</th>
              <th className="gauche masque-mobile">Aujourd’hui</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((c) => {
              const j = actuel(c.joueurId);
              const r = rang.get(c.joueurId)!;
              const st = statsDe(c.joueurId);
              return (
                <tr key={c.joueurId}>
                  <td>{c.numero}</td>
                  <td className="gauche">
                    <NomEquipe id={c.equipeId} court />
                  </td>
                  <td className="gauche">{j ? <NomJoueur id={c.joueurId} /> : <strong>{c.nom}</strong>}</td>
                  <td>{c.poste}</td>
                  <td className="masque-mobile sous-titre">{c.rangExperts}</td>
                  <td>
                    <Note valeur={c.note} />
                  </td>
                  <td>{j ? <Note valeur={j.general} /> : '–'}</td>
                  <td>{st ? st.mj : '–'}</td>
                  <td>{st ? f1(st.min) : '–'}</td>
                  <td>
                    <strong>{st ? f1(st.pts) : '–'}</strong>
                  </td>
                  <td>{st ? f1(st.reb) : '–'}</td>
                  <td>{st ? f1(st.ast) : '–'}</td>
                  <td
                    style={{
                      color: r < c.numero - 8 ? 'var(--vert)' : r > c.numero + 15 ? 'var(--rouge)' : undefined,
                      fontWeight: 700,
                    }}
                  >
                    {j ? r : '–'}
                  </td>
                  <td className="gauche masque-mobile">
                    {j ? (
                      j.equipeId === 'FA' ? (
                        <span className="sous-titre">agent libre</span>
                      ) : (
                        <button className="btn-lien" onClick={() => aller({ page: 'equipe', id: j.equipeId })}>
                          {ligue.equipes.find((e) => e.id === j.equipeId)?.nom}
                        </button>
                      )
                    ) : ligue.etranger?.[c.joueurId] ? (
                      <span className="sous-titre">joue {ligue.etranger[c.joueurId].ou}</span>
                    ) : (
                      <span className="sous-titre">hors {LIGUE} / retraité</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Carte>
  );
}
