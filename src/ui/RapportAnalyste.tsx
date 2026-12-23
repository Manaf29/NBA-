import { ChoixPlanRapide } from './PlansTactiques';
import { TactiqueDuMatch } from './TactiqueDuMatch';
import { rapportAdversaire, statsEquipes, type StatsEq } from '../moteur/analyste';
import { classementConference } from '../moteur/classement';
import { rapportEquipe, tactiqueProbable, type LigneDomaine } from '../moteur/rapportEquipe';
import { equipeParId } from '../moteur/saison';
import { LIBELLES } from '../moteur/tactiques';
import { Logo, NomJoueur, Note, useJeu } from './commun';

const f1 = (x: number) => x.toFixed(1).replace('.', ',');
const pc = (x: number) => `${f1(x * 100)} %`;
const rang = (r: number) => (r === 1 ? '1er' : `${r}e`);

/** Les six chiffres qui racontent le duel (`moins` : le plus petit est le meilleur). */
const DUEL: { cle: keyof StatsEq; nom: string; fmt: (x: number) => string; moins?: boolean }[] = [
  { cle: 'pts', nom: 'Points marqués', fmt: f1 },
  { cle: 'contre', nom: 'Points encaissés', fmt: f1, moins: true },
  { cle: 'tpPct', nom: 'Adresse à 3 pts', fmt: pc },
  { cle: 'reb', nom: 'Rebonds', fmt: f1 },
  { cle: 'ast', nom: 'Passes', fmt: f1 },
  { cle: 'tov', nom: 'Balles perdues', fmt: f1, moins: true },
];

function Cle({ l, danger }: { l: LigneDomaine; danger?: boolean }) {
  return (
    <li>
      <span className="ra-nom">
        {l.domaine.nom}
        {danger && l.meilleurs[0] && (
          <small>
            <NomJoueur id={l.meilleurs[0].id} />
          </small>
        )}
      </span>
      <b>{rang(l.rang)}</b>
    </li>
  );
}

/** Le rapport de l'analyste : le duel en chiffres, le cinq adverse, quoi surveiller, où attaquer, et sa consigne. */
export function RapportAnalyste({ advId }: { advId: string }) {
  const { ligue } = useJeu();
  const r = rapportAdversaire(ligue, advId);
  const profil = rapportEquipe(ligue, advId);
  const tp = tactiqueProbable(ligue, advId);
  const adv = equipeParId(ligue, advId);
  const moi = equipeParId(ligue, ligue.equipeJoueur);
  // Un analyste moyen voit moins de choses.
  const nbMax = r.fiabilite >= 75 ? 4 : r.fiabilite >= 60 ? 3 : 2;
  const stats = statsEquipes(ligue);
  const a = stats[moi.id];
  const b = stats[advId];
  const duel = a?.mj && b?.mj ? DUEL : [];
  const ligne = classementConference(ligue.equipes, Object.values(ligue.resultats), adv.conference).find((l) => l.equipeId === advId);
  const t = tp.tactique;
  const vedette = [...r.cinq].sort((x, y) => y.pts - x.pts)[0]?.id;
  const jeu: [string, string][] = [
    ['Leur rythme', LIBELLES.rythme[t.rythme]],
    ['Leur attaque', LIBELLES.attaque[t.attaque]],
    ['Leurs tirs à 3 pts', LIBELLES.volume3[t.volume3]],
    ['Leur défense', LIBELLES.defense[t.defense]],
  ];
  return (
    <section className="carte ra" data-titre="rapport de l'analyste">
      <header className="ra-tete" style={{ background: `linear-gradient(90deg, ${adv.couleurs[0]}66, transparent 70%)` }}>
        <Logo equipe={adv} taille={52} />
        <div className="ra-qui">
          <h2>
            {adv.ville} {adv.nom}
          </h2>
          <span>{ligne && ligne.v + ligne.d > 0 ? `${rang(ligne.rang)} à l’${adv.conference} · ${ligne.v}-${ligne.d}` : 'Pas encore de match joué'}</span>
        </div>
        {ligne && ligne.v + ligne.d > 0 && (
          <div className="ra-forme">
            <strong>{ligne.derniers10}</strong>
            <span>10 derniers</span>
          </div>
        )}
      </header>

      <blockquote className="ra-consigne">
        <p>{r.conseil}</p>
        <footer>
          {r.analyste}, analyste vidéo{r.fiabilite < 55 ? '. Rapport sommaire : un meilleur analyste en verrait plus.' : ''}
        </footer>
      </blockquote>

      <div className="ra-corps">
        <div>
          <h3>Leur cinq probable</h3>
          <ul className="ra-cinq">
            {r.cinq.map((j) => (
              <li key={j.id} className={j.id === vedette ? 'vedette' : undefined}>
                <span className="ra-poste">{j.poste}</span>
                <span className="ra-nom">
                  <NomJoueur id={j.id} />
                  {j.id === vedette && <small>Menace n°1</small>}
                </span>
                <span className="ra-pts">{f1(j.pts)} pts</span>
                {ligue.joueurs[j.id] && <Note valeur={ligue.joueurs[j.id].general} />}
              </li>
            ))}
          </ul>
          {r.absents.length > 0 && <p className="ra-absents">Absents : {r.absents.join(', ')}</p>}
        </div>

        <div className="ra-cles">
          <div className="ra-danger">
            <h3>À surveiller</h3>
            <ul>
              {profil.forces.slice(0, nbMax).map((l) => (
                <Cle key={l.domaine.cle} l={l} danger />
              ))}
            </ul>
          </div>
          <div className="ra-faille">
            <h3>Où les attaquer</h3>
            <ul>
              {profil.faiblesses.slice(0, nbMax).map((l) => (
                <Cle key={l.domaine.cle} l={l} />
              ))}
            </ul>
          </div>
          <p className="ra-note">Rang sur {profil.nbEquipes} équipes dans chaque domaine.</p>
        </div>

        {duel.length > 0 && (
          <div className="ra-duel">
            <h3>Le duel en chiffres</h3>
            <div className="ra-duel-tete">
              <span>{moi.nom}</span>
              <span>{adv.nom}</span>
            </div>
            {duel.map((d) => {
              const x = a[d.cle];
              const y = b[d.cle];
              const mieux = d.moins ? x <= y : x >= y;
              return (
                <div key={d.cle} className="ra-duel-ligne">
                  <b className={mieux ? 'mieux' : ''}>{d.fmt(x)}</b>
                  <span>{d.nom}</span>
                  <b className={mieux ? '' : 'mieux'}>{d.fmt(y)}</b>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="ra-jeu">
        {jeu.map(([l, v]) => (
          <div key={l}>
            <span>{l}</span>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <p className="ra-contre">{tp.contreToi.join(' ')}</p>

      <details className="ra-reponse">
        <summary>Préparer ma tactique pour ce match</summary>
        <ChoixPlanRapide />
        <TactiqueDuMatch advId={advId} />
      </details>
    </section>
  );
}
