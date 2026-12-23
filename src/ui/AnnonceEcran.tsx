import { LIGUE } from '../moteur/marque';
// Annonce plein écran des grands moments (All-Star, playoffs, Finales NBA) : elle apparaît où que tu sois,
// même en pleine simulation, puis « Entrer » t'emmène directement sur la page de l'événement.

import { jouerAllStar, villeAllStar } from '../moteur/allstar';
import { marquerAnnonce, type Annonce } from '../moteur/annonces';
import { useState } from 'react';
import { nomSaison, type Ligue, type MatchPlayIn } from '../moteur/saison';
import { Logo } from './commun';
import type { Vue } from './commun';

const TEXTES: Record<Annonce['type'], { sur: string; titre: string; bouton: string }> = {
  allstar: { sur: `${LIGUE} All-Star Weekend`, titre: 'ALL-STAR', bouton: 'Entrer dans la salle' },
  playin: { sur: 'Dernière chance', titre: 'PLAY-IN', bouton: 'Entrer au play-in' },
  playoffs: { sur: 'Le moment de vérité', titre: 'PLAYOFFS', bouton: 'Entrer en playoffs' },
  finales: { sur: 'Le dernier combat', titre: `FINALES ${LIGUE}`, bouton: 'Place aux Finales' },
};

export function AnnonceEcran({ a, ligue, fermer, aller }: { a: Annonce; ligue: Ligue; fermer: () => void; aller: (v: Vue) => void }) {
  // Début des playoffs après un play-in : on montre d'abord ses résultats, puis le tableau des playoffs.
  const [resultatsPlayIn, setResultatsPlayIn] = useState(a.type === 'playoffs' && ligue.playin.some((p) => ligue.resultats[p.id]));
  const t = resultatsPlayIn ? { sur: 'Les derniers billets sont distribués', titre: 'PLAY-IN', bouton: 'Voir le tableau des playoffs' } : TEXTES[a.type];
  const moi = ligue.equipeJoueur;
  const equipe = (id: string) => ligue.equipes.find((e) => e.id === id);
  const nomJ = (id: string) => ligue.joueurs[id]?.nom ?? id;
  let detail: React.ReactNode = null;

  if (a.type === 'allstar') {
    const prep = ligue.allStarPrep?.saison === ligue.saison ? ligue.allStarPrep : undefined;
    const mes = (['Est', 'Ouest'] as const)
      .flatMap((c) => [...(prep?.titulaires?.[c]?.ids ?? []), ...(prep?.remplacants?.[c] ?? [])])
      .filter((id) => ligue.joueurs[id]?.equipeId === moi);
    detail = (
      <>
        <div className="annonce-lieu">{equipe(villeAllStar(ligue, ligue.saison))?.ville}</div>
        <p>Match des rookies, concours à 3 points, concours de dunk et All-Star Game.</p>
        {mes.length > 0 && <p className="annonce-moi">⭐ Tes All-Stars : {mes.map(nomJ).join(', ')}</p>}
      </>
    );
  } else if (a.type === 'playin' || resultatsPlayIn) {
    const fini = resultatsPlayIn;
    const mien = ligue.playin.filter((p) => p.domicile === moi || p.exterieur === moi);
    const qualifie = fini && ligue.series.some((s) => s.tour === 1 && (s.haut === moi || s.bas === moi));
    detail = (
      <>
        <p>
          {fini ? 'Résultats du play-in : les têtes de série n°7 et n°8 sont connues.' : '7e contre 8e, 9e contre 10e, puis un match décisif pour la 8e place.'}
        </p>
        <div className="annonce-playin">
          {(['Est', 'Ouest'] as const).map((c) => (
            <div key={c}>
              <div className="annonce-sur">Conférence {c}</div>
              {ligue.playin
                .filter((p) => p.conference === c)
                .map((p) => (
                  <LignePlayIn key={p.id} p={p} ligue={ligue} />
                ))}
            </div>
          ))}
        </div>
        {mien.length > 0 && (
          <p className="annonce-moi">
            {fini
              ? qualifie
                ? `Tes ${equipe(moi)?.nom} décrochent leur billet pour les playoffs !`
                : `Tes ${equipe(moi)?.nom} sont éliminés au play-in.`
              : `Tes ${equipe(moi)?.nom} jouent leur place en playoffs.`}
          </p>
        )}
      </>
    );
  } else if (a.type === 'playoffs') {
    const s = ligue.series.find((x) => x.tour === 1 && (x.haut === moi || x.bas === moi));
    const adv = s ? (s.haut === moi ? s.bas : s.haut) : null;
    const seed = s ? (s.haut === moi ? s.seedHaut : s.seedBas) : null;
    detail = (
      <>
        <p>16 équipes, un seul titre.</p>
        {s && adv ? (
          <div className="annonce-duel">
            <Logo equipe={equipe(moi)!} taille={64} />
            <span className="annonce-vs">VS</span>
            <Logo equipe={equipe(adv)!} taille={64} />
          </div>
        ) : null}
        <p className="annonce-moi">
          {s && adv
            ? `Tes ${equipe(moi)?.nom} (tête de série n°${seed}) affrontent les ${equipe(adv)?.nom} au 1er tour.`
            : `Tes ${equipe(moi)?.nom} ne sont pas qualifiés cette saison.`}
        </p>
      </>
    );
  } else {
    const f = ligue.series.find((x) => x.tour === 4);
    detail = f ? (
      <>
        <div className="annonce-duel">
          <Logo equipe={equipe(f.haut)!} taille={76} />
          <span className="annonce-vs">VS</span>
          <Logo equipe={equipe(f.bas)!} taille={76} />
        </div>
        <p>
          {equipe(f.haut)?.ville} {equipe(f.haut)?.nom} contre {equipe(f.bas)?.ville} {equipe(f.bas)?.nom}, au meilleur des 7 matchs.
        </p>
        {(f.haut === moi || f.bas === moi) && <p className="annonce-moi">🏆 Ton équipe joue le titre !</p>}
      </>
    ) : null;
  }

  const entrer = () => {
    if (resultatsPlayIn) return setResultatsPlayIn(false);
    marquerAnnonce(ligue, a);
    if (a.type === 'allstar') {
      const as = ligue.allStar?.find((x) => x.saison === ligue.saison) ?? jouerAllStar(ligue);
      as.etape = 0;
      aller({ page: 'allstar' });
    } else aller({ page: 'playoffs' });
    fermer();
  };
  const plusTard = () => {
    marquerAnnonce(ligue, a);
    fermer();
  };

  return (
    <div
      key={resultatsPlayIn ? 'resultats' : 'annonce'}
      className={`annonce-ecran annonce-${resultatsPlayIn ? 'playin' : a.type}`}
      role="dialog"
      aria-label={t.titre}
    >
      <div className="annonce-eclat" aria-hidden />
      <div className="as-etoiles" aria-hidden>
        {Array.from({ length: 18 }, (_, i) => (
          <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 9) * 0.35}s` }}>
            {a.type === 'allstar' ? '★' : a.type === 'finales' ? '🏆' : '●'}
          </span>
        ))}
      </div>
      <div className="annonce-contenu">
        <div className="annonce-sur">{t.sur}</div>
        <h1 className="annonce-titre">{t.titre}</h1>
        <div className="annonce-annee">{nomSaison(ligue.saison)}</div>
        {detail}
        <div className="annonce-boutons">
          <button className="btn btn-principal annonce-entrer" onClick={entrer}>
            {t.bouton} ▸
          </button>
          <button className="btn-lien" onClick={plusTard}>
            Plus tard
          </button>
        </div>
      </div>
    </div>
  );
}

function LignePlayIn({ p, ligue }: { p: MatchPlayIn; ligue: Ligue }) {
  const r = ligue.resultats[p.id];
  const eq = (id: string) => ligue.equipes.find((e) => e.id === id)!;
  const etiquette = p.type === '7-8' ? '7e vs 8e' : p.type === '9-10' ? '9e vs 10e' : 'Pour la 8e place';
  const cote = (id: string, score?: number) => (
    <span className={`annonce-pi-eq ${r && p.vainqueur === id ? 'gagnant' : r ? 'perdant' : ''}`}>
      <Logo equipe={eq(id)} taille={26} /> {eq(id).nom} {score !== undefined && <strong>{score}</strong>}
    </span>
  );
  return (
    <div className="annonce-pi">
      <span className="annonce-pi-type">{etiquette}</span>
      {cote(p.domicile, r?.scoreDom)}
      <span className="annonce-pi-sep">–</span>
      {cote(p.exterieur, r?.scoreExt)}
    </div>
  );
}
