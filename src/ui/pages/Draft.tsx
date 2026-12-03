import { useState } from 'react';
import {
  LIBELLE_LOTERIE,
  avancerDraft,
  choixCourant,
  draftEnCours,
  drafter,
  preparerDraft,
  prospectsDisponibles,
  choixSuivant,
  tirerLoterie,
  vueRecruteurs,
  type EtatDraft,
  type Prospect,
  type SystemeLoterie,
} from '../../moteur/draft';
import { nomSaison } from '../../moteur/saison';
import { detectionEffective } from '../../moteur/staff';
import { formaterMillions } from '../../moteur/contrats';
import { Carte, NomEquipe, NomJoueur, Note, couleurNote, useJeu } from '../commun';
import { nomPays } from './FicheJoueur';

const ORIGINE: Record<Prospect['origine'], string> = { college: 'College', international: 'International', prepa: 'Lycée / prépa' };

function Fourchette({ centre, largeur }: { centre: number; largeur: number }) {
  const bas = Math.max(40, Math.round(centre - largeur / 2));
  const haut = Math.min(99, bas + largeur);
  const c = couleurNote(centre);
  return (
    <span className="note" style={{ color: c, background: `${c}22`, whiteSpace: 'nowrap' }}>
      {bas}-{haut}
    </span>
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

  if (ligue.phase !== 'terminee') {
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <Carte titre={ligue.phase === 'intersaison' ? 'Draft terminée' : `Draft ${ligue.saison}`}>
          <p>
            La loterie et la draft ont lieu à la fin de la saison, après les playoffs. Une nouvelle classe de prospects inventés
            (college, international, lycée) sera alors dévoilée, avec un potentiel caché.
          </p>
        </Carte>
        {precedente && <Resultats d={precedente} />}
      </div>
    );
  }

  const d = enCours;
  const action = async (f: () => void) => {
    f();
    await actualiser();
  };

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
                  ligue.reglages = { ...(ligue.reglages ?? {}), loterie: systeme };
                  preparerDraft(ligue);
                  tirerLoterie(ligue, systeme);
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
            <p className="sous-titre">
              Tes choix : {mesChoix.length ? mesChoix.map((c) => nomChoix(c.numero)).join(', ') : 'aucun cette année'}.
            </p>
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
            Les meilleurs joueurs non draftés deviennent agents libres. Prochaine étape : « Passer à la free agency » (en haut) pour les
            progressions, les retraites, les fins de contrat et la négociation avec les agents libres avant la saison {nomSaison(ligue.saison + 1)}.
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
          <TableProspects liste={dispo.slice(0, 60)} onDrafter={monTour ? (id) => action(() => drafter(ligue, id)) : undefined} />
          <p className="sous-titre">
            Notes et potentiels : estimations des recruteurs, pas la vérité. Certains prospects déçoivent, d'autres (même au 2e tour) cachent une pépite.
          </p>
        </Carte>
      )}
      <Resultats d={d} />
    </div>
  );
}

function TableProspects({ liste, onDrafter }: { liste: Prospect[]; onDrafter?: (id: string) => void }) {
  const { ligue } = useJeu();
  const vue = (p: Prospect) => vueRecruteurs(p, detectionEffective(ligue, 'recruteur'));
  return (
    <div className="table-defile">
      <table>
        <thead>
          <tr>
            <th>Rang</th>
            <th className="gauche">Prospect</th>
            <th>Poste</th>
            <th>Âge</th>
            <th className="masque-mobile">Taille</th>
            <th className="gauche masque-mobile">Origine</th>
            <th>Note est.</th>
            <th>Pot. est.</th>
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
                  <strong>{j.nom}</strong>
                  <div className="sous-titre">{j.pays ? nomPays(j.pays) : ''}</div>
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
      <TableProspects liste={d.prospects.slice(0, 30)} />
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
                    <td style={{ color: ecart > 0 ? 'var(--vert)' : ecart < 0 ? 'var(--rouge)' : undefined }}>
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
