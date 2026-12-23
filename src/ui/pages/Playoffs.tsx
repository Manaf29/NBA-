import { LIGUE } from '../../moteur/marque';
import { LIBELLE_FORMAT_PLAYOFFS, nomSaison, type Serie } from '../../moteur/saison';
import type { Conference } from '../../moteur/types';
import { Carte, LigneMatch, NomEquipe, NomJoueur, Seed, useJeu } from '../commun';

const NOMS_TOURS: Record<number, string> = {
  1: '1er tour',
  2: 'Demi-finales de conférence',
  3: 'Finale de conférence',
  4: `Finales ${LIGUE}`,
};

function BlocSerie({ s }: { s: Serie }) {
  const { ligue, aller } = useJeu();
  const etat = s.vainqueur
    ? `${ligue.equipes.find((e) => e.id === s.vainqueur)!.nom} gagne ${Math.max(s.vHaut, s.vBas)}-${Math.min(s.vHaut, s.vBas)}`
    : s.vHaut === s.vBas
      ? `Égalité ${s.vHaut}-${s.vBas}`
      : `${ligue.equipes.find((e) => e.id === (s.vHaut > s.vBas ? s.haut : s.bas))!.nom} mène ${Math.max(s.vHaut, s.vBas)}-${Math.min(s.vHaut, s.vBas)}`;
  return (
    <div className="serie">
      {[
        [s.haut, s.seedHaut, s.vHaut],
        [s.bas, s.seedBas, s.vBas],
      ].map(([id, seed, v]) => (
        <div
          key={id as string}
          className="ligne-eq"
          style={{ fontWeight: s.vainqueur === id ? 700 : 400, opacity: s.vainqueur && s.vainqueur !== id ? 0.55 : 1 }}
        >
          <span>
            {s.conference === 'Finale' ? <Seed id={id as string} conference /> : <span className="seed">{seed}</span>} <NomEquipe id={id as string} court />
          </span>
          <strong>{v}</strong>
        </div>
      ))}
      <div className="sous-titre" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
        <span>{etat}</span>
        <span>
          {s.matchs
            .filter((m) => ligue.resultats[m])
            .map((m, i) => (
              <button key={m} className="btn-lien" style={{ marginLeft: 6 }} onClick={() => aller({ page: 'match', id: m })} title={`Match ${i + 1}`}>
                M{i + 1}
              </button>
            ))}
        </span>
      </div>
      {s.mvp && ligue.joueurs[s.mvp] && (
        <div className="sous-titre" style={{ marginTop: 4 }}>
          {s.tour === 4 ? 'MVP des Finales' : s.conference === 'Est' ? 'MVP (trophée Larry Byrd)' : 'MVP (trophée Majik Johnsen)'} : <NomJoueur id={s.mvp} />
        </div>
      )}
    </div>
  );
}

export function Playoffs() {
  const { ligue } = useJeu();
  if (ligue.phase === 'saison') {
    return (
      <Carte titre="Play-in et playoffs">
        <p>
          La saison régulière est en cours. À la fin des 82 matchs, les 7e à 10e de chaque conférence disputent le play-in (7e contre 8e, 9e contre 10e, puis un
          match décisif), et les 6 premiers sont directement qualifiés pour les playoffs.
        </p>
        <p className="sous-titre">{LIBELLE_FORMAT_PLAYOFFS[ligue.reglages?.formatPlayoffs ?? '5577']} (domicile : 2-2-1 en 5 matchs, 2-2-1-1-1 en 7).</p>
      </Carte>
    );
  }
  const confs: Conference[] = ['Est', 'Ouest'];
  const finale = ligue.series.find((s) => s.tour === 4);
  // Tant que les playoffs n'ont pas commencé, les résultats du play-in passent en premier.
  const playInDabord = ligue.playin.length > 0 && ligue.series.every((s) => s.vHaut + s.vBas === 0);
  const carteBloc = (
    <Carte titre="Play-in">
      <div className="grille">
        {confs.map((c) => (
          <div key={c}>
            <h3>{`Conférence ${c}`}</h3>
            {ligue.playin
              .filter((p) => p.conference === c)
              .map((p) => (
                <LigneMatch
                  key={p.id}
                  dom={p.domicile}
                  ext={p.exterieur}
                  resultat={ligue.resultats[p.id]}
                  seeds
                  etiquette={p.type === '7-8' ? '7e vs 8e' : p.type === '9-10' ? '9e vs 10e' : 'Pour la 8e place'}
                />
              ))}
          </div>
        ))}
      </div>
    </Carte>
  );
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {playInDabord && carteBloc}
      {ligue.champion && (
        <Carte titre={`Champion ${LIGUE} ${nomSaison(ligue.saison)}`}>
          <div style={{ fontSize: 22, fontWeight: 800 }}>
            <NomEquipe id={ligue.champion} />
          </div>
        </Carte>
      )}
      {finale && (
        <Carte titre={NOMS_TOURS[4]}>
          <BlocSerie s={finale} />
        </Carte>
      )}
      {ligue.series.length > 0 &&
        confs.map((c) => (
          <Carte key={c} titre={`Conférence ${c}`}>
            <div className="tableau-playoffs">
              {[1, 2, 3].map((t) => {
                const series = ligue.series.filter((s) => s.conference === c && s.tour === t);
                return (
                  <div key={t}>
                    <h3>{NOMS_TOURS[t]}</h3>
                    {series.length === 0 ? <div className="vide">À venir</div> : series.map((s) => <BlocSerie key={s.id} s={s} />)}
                  </div>
                );
              })}
            </div>
          </Carte>
        ))}
      {!playInDabord && ligue.playin.length > 0 && carteBloc}
    </div>
  );
}
