import { useEffect, useMemo, useState } from 'react';
import { INFOS_AWARD, ORDRE_CEREMONIE, type ResultatAward } from '../../moteur/awards';
import { nomSaison } from '../../moteur/saison';
import { awardsAValider } from '../../moteur/finsaison';
import { publierAward, publierAwards } from '../../moteur/actualites';
import { Carte, Logo, NomEquipe, NomJoueur, useJeu } from '../commun';

const ESTRADE = ['1.', '2.', '3.'];

/** Nom d'un candidat : joueur cliquable, ou dirigeant (coach, GM) avec son équipe. */
function Candidat({ a, i }: { a: ResultatAward; i: number }) {
  const v = a.votes[i];
  if (!v) return null;
  if (a.type === 'coach' || a.type === 'gm')
    return (
      <span>
        <strong>{v.nom}</strong>{' '}
        <span className="sous-titre">
          · <NomEquipe id={v.equipeId} court lien={false} />
        </span>
      </span>
    );
  return (
    <span>
      <NomJoueur id={v.id} />{' '}
      <span className="sous-titre">
        · <NomEquipe id={v.equipeId} court lien={false} />
      </span>
    </span>
  );
}

function TableVotes({ a, max = 10 }: { a: ResultatAward; max?: number }) {
  return (
    <div className="table-defile">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th className="gauche">{a.type === 'coach' ? 'Coach' : a.type === 'gm' ? 'GM' : 'Joueur'}</th>
            <th className="gauche">Stats clés</th>
            <th>Points</th>
            <th>1res places</th>
          </tr>
        </thead>
        <tbody>
          {a.votes.slice(0, max).map((v, i) => (
            <tr key={v.id}>
              <td>{i + 1}</td>
              <td className="gauche">
                <Candidat a={a} i={i} />
              </td>
              <td className="gauche sous-titre">{v.stats}</td>
              <td>{v.points}</td>
              <td>{v.premiers}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Carte d'un nominé : logo de son équipe, nom et stats, qui apparaît en décalé. */
function CarteNomine({ a, i, delai }: { a: ResultatAward; i: number; delai: number }) {
  const { ligue } = useJeu();
  const v = a.votes[i];
  const eq = ligue.equipes.find((e) => e.id === v.equipeId);
  return (
    <div className="carte-nomine" style={{ animationDelay: `${delai * 140}ms`, borderTopColor: eq?.couleurs[0] }}>
      {eq && <Logo equipe={eq} taille={44} />}
      <div style={{ fontWeight: 700, marginTop: 6 }}>
        <Candidat a={a} i={i} />
      </div>
      <div className="sous-titre">{v.stats}</div>
    </div>
  );
}

const CONFETTIS = Array.from({ length: 36 }, (_, k) => ({ x: (k * 37) % 100, d: (k * 53) % 900, r: (k * 71) % 360, c: k % 3 }));

/** Le gagnant : carte aux couleurs de son équipe, trophée et confettis. */
function Gagnant({ a }: { a: ResultatAward }) {
  const { ligue } = useJeu();
  const v = a.votes[0];
  const eq = ligue.equipes.find((e) => e.id === v.equipeId);
  const [c1, c2] = eq?.couleurs ?? ['#333', '#f2c200'];
  const couleurs = [c1, c2, '#ffd23f'];
  return (
    <div className="gagnant-scene" style={{ background: `radial-gradient(circle at 50% 0%, ${c2}55, ${c1}dd 55%, #0b0f19 100%)` }}>
      <div className="confettis" aria-hidden>
        {CONFETTIS.map((x, k) => (
          <i key={k} style={{ left: `${x.x}%`, animationDelay: `${x.d}ms`, background: couleurs[x.c], transform: `rotate(${x.r}deg)` }} />
        ))}
      </div>
      <div className="trophee" aria-hidden="true">
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#E8C35A" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 4h8v5a4 4 0 0 1-8 0zM12 13v4M8 21h8M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" />
        </svg>
      </div>
      {eq && (
        <div className="gagnant-logo">
          <Logo equipe={eq} taille={88} />
        </div>
      )}
      <div className="gagnant-nom">
        <Candidat a={a} i={0} />
      </div>
      <div className="gagnant-detail">
        {v.stats} · {v.points} points, {v.premiers} votes de 1re place sur {a.votants}
      </div>
    </div>
  );
}

/** Révélation d'un award individuel : nominés, puis finalistes, puis le gagnant d'un clic. */
function AwardIndividuel({ a, etape, setEtape }: { a: ResultatAward; etape: number; setEtape: (n: number) => void }) {
  const nomines = useMemo(() => [...a.votes.slice(0, 5)].sort((x, y) => x.nom.localeCompare(y.nom)), [a]);
  const finalistes = useMemo(() => [...a.votes.slice(0, 3)].sort((x, y) => x.nom.localeCompare(y.nom)), [a]);
  const [suspense, setSuspense] = useState(false);
  useEffect(() => {
    if (!suspense) return;
    const t = setTimeout(() => {
      setSuspense(false);
      setEtape(2);
    }, 1700);
    return () => clearTimeout(t);
  }, [suspense, setEtape]);
  if (!a.votes.length) return <p className="sous-titre">Aucun candidat éligible cette saison.</p>;
  return (
    <div>
      {etape === 0 && (
        <>
          <p className="sous-titre">Les nominés sont…</p>
          <div className="nomines">
            {nomines.map((v, k) => (
              <CarteNomine key={v.id} a={a} i={a.votes.indexOf(v)} delai={k} />
            ))}
          </div>
          <button className="btn btn-principal" onClick={() => setEtape(1)}>
            Voir les finalistes
          </button>
        </>
      )}
      {etape === 1 && (
        <>
          <p className="sous-titre">Les trois finalistes :</p>
          <div className="nomines finalistes">
            {finalistes.map((v, k) => (
              <CarteNomine key={v.id} a={a} i={a.votes.indexOf(v)} delai={k} />
            ))}
          </div>
          {suspense ? (
            <div className="enveloppe">Ouverture de l’enveloppe…</div>
          ) : (
            <button className="btn btn-principal" onClick={() => setSuspense(true)}>
              Et le gagnant est…
            </button>
          )}
        </>
      )}
      {etape >= 2 && (
        <>
          <Gagnant a={a} />
          <h3>Top 10 du vote</h3>
          <TableVotes a={a} />
        </>
      )}
    </div>
  );
}

/** Équipes (All-NBA, All-Defensive, All-Rookie) : dévoilées de la dernière à la première. */
function AwardEquipes({ a, etape, setEtape }: { a: ResultatAward; etape: number; setEtape: (n: number) => void }) {
  const equipes = [...(a.equipes ?? [])].reverse();
  const visibles = equipes.slice(0, etape + 1);
  const nomEq = (r: number) => `${r === 1 ? '1re' : `${r}e`} équipe`;
  return (
    <div>
      {visibles.map((e) => (
        <div key={e.rang} className={`equipe-award ${e.rang === 1 ? 'premiere' : ''}`}>
          <strong>{nomEq(e.rang)}</strong>
          <div className="joueurs-award">
            {e.ids.map((id) => (
              <span key={id}>
                <NomJoueur id={id} />
              </span>
            ))}
          </div>
        </div>
      ))}
      {etape < equipes.length - 1 ? (
        <button className="btn btn-principal" onClick={() => setEtape(etape + 1)}>
          Dévoiler la {nomEq(equipes[etape + 1].rang)}
        </button>
      ) : (
        <>
          <h3>Points obtenus</h3>
          <TableVotes a={a} max={15} />
        </>
      )}
    </div>
  );
}

/** Mode Commissaire : l'enveloppe des résultats. Les journalistes ont voté ; tu valides, puis la presse peut annoncer. */
function ValidationAwards({ awards }: { awards: ResultatAward[] }) {
  const { ligue, actualiser } = useJeu();
  const valider = async (ceremonie: boolean) => {
    ligue.awardsValides = ligue.saison;
    if (!ceremonie) {
      ligue.ceremonieVue = ligue.saison;
      publierAwards(ligue);
    }
    await actualiser();
  };
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre={`Résultats des votes ${nomSaison(ligue.saison)} (confidentiel)`}>
        <p>
          Environ {awards[0]?.votants ?? 100} journalistes ont voté ; le cabinet d’audit t’apporte l’enveloppe. Le vote leur appartient : tu ne changes pas les
          résultats, tu les valides et tu décides comment la presse les annonce.
        </p>
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Trophée</th>
                <th className="gauche">Lauréat</th>
                <th className="gauche masque-mobile">2e</th>
              </tr>
            </thead>
            <tbody>
              {awards
                .filter((a) => !a.equipes)
                .map((a) => (
                  <tr key={a.type}>
                    <td className="gauche">{INFOS_AWARD[a.type].nom}</td>
                    <td className="gauche">
                      <Candidat a={a} i={0} />
                      {a.votes[0] && <span className="sous-titre"> · {a.votes[0].premiers} votes de 1re place</span>}
                    </td>
                    <td className="gauche masque-mobile">
                      <Candidat a={a} i={1} />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <div className="ligne-actions" style={{ marginTop: 10 }}>
          <button className="btn btn-principal" onClick={() => valider(true)}>
            Valider : place à la cérémonie
          </button>
          <button className="btn" onClick={() => valider(false)}>
            Valider : communiqué de presse (sans cérémonie)
          </button>
        </div>
      </Carte>
    </div>
  );
}

export function Ceremonie() {
  const { ligue, actualiser } = useJeu();
  const saisons = [...new Set((ligue.awards ?? []).map((a) => a.saison))].sort((a, b) => b - a);
  const [saison, setSaison] = useState(saisons[0]);
  // Reprend là où tu t'étais arrêté.
  const [index, setIndex] = useState(ligue.ceremoniePos && ligue.ceremoniePos.saison === saisons[0] ? ligue.ceremoniePos.index : 0);
  const [etape, setEtape] = useState(0);
  if (!saisons.length) return <Carte titre="Cérémonie des awards">La première cérémonie aura lieu à la fin des playoffs.</Carte>;
  const awards = ORDRE_CEREMONIE.map((t) => (ligue.awards ?? []).find((a) => a.saison === saison && a.type === t)).filter((a): a is ResultatAward => !!a);
  const a = awards[index];
  const fini = index >= awards.length;
  const deja = (ligue.ceremonieVue ?? 0) >= saison;
  if (awardsAValider(ligue) && saison === ligue.saison) return <ValidationAwards awards={awards} />;
  const suivant = async () => {
    setIndex(index + 1);
    setEtape(0);
    if (!deja) {
      if (a) publierAward(ligue, a);
      ligue.ceremoniePos = { saison, index: index + 1 };
      if (index + 1 >= awards.length) {
        ligue.ceremonieVue = saison;
        publierAwards(ligue);
      }
      await actualiser();
    }
  };
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte
        titre={`Cérémonie des awards ${nomSaison(saison)}`}
        actions={
          saisons.length > 1 && (
            <select
              className="btn"
              value={saison}
              onChange={(e) => {
                setSaison(Number(e.target.value));
                setIndex(0);
                setEtape(0);
              }}
            >
              {saisons.map((s) => (
                <option key={s} value={s}>
                  {nomSaison(s)}
                </option>
              ))}
            </select>
          )
        }
      >
        <p className="sous-titre">
          Environ {awards[0]?.votants ?? 100} journalistes ont voté. Les awards récompensent la saison réalisée : stats, minimum de matchs et bilan de l’équipe,
          jamais la note générale.
        </p>
        <div className="etapes-ceremonie">
          {awards.map((x, i) => (
            <button
              key={x.type}
              className={`btn ${i === index ? 'btn-principal' : ''}`}
              disabled={!deja && i > index}
              onClick={() => {
                setIndex(i);
                setEtape(deja || i < index ? 9 : 0);
              }}
            >
              {INFOS_AWARD[x.type].court}
            </button>
          ))}
        </div>
      </Carte>
      {fini ? (
        <Carte titre="Palmarès de la saison">
          <div className="liste-simple">
            {awards
              .filter((x) => !x.equipes)
              .map((x) => (
                <div key={x.type} style={{ padding: '4px 0' }}>
                  {ESTRADE[0]} <strong>{INFOS_AWARD[x.type].nom}</strong> : {x.votes.length ? <Candidat a={x} i={0} /> : '–'}
                </div>
              ))}
          </div>
          <button
            className="btn"
            onClick={() => {
              setIndex(0);
              setEtape(0);
            }}
          >
            Revoir la cérémonie
          </button>
        </Carte>
      ) : (
        <Carte titre={INFOS_AWARD[a.type].nom} actions={<span className="sous-titre">{INFOS_AWARD[a.type].critere}</span>}>
          <div key={`${a.type}-${etape}`} className="apparition">
            {a.equipes ? (
              <AwardEquipes a={a} etape={Math.min(etape, (a.equipes?.length ?? 1) - 1)} setEtape={setEtape} />
            ) : (
              <AwardIndividuel a={a} etape={etape} setEtape={setEtape} />
            )}
          </div>
          {(etape >= 2 || (a.equipes && etape >= a.equipes.length - 1)) && (
            <button className="btn btn-principal" style={{ marginTop: 12 }} onClick={suivant}>
              {index + 1 < awards.length ? `Award suivant : ${INFOS_AWARD[awards[index + 1].type].nom}` : 'Fin de la cérémonie'}
            </button>
          )}
        </Carte>
      )}
    </div>
  );
}
