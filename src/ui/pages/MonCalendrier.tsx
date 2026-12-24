import { useEffect, useState } from 'react';
import { jourCourant, mesEvenements, type EvenementPerso } from '../../moteur/agendaPerso';
import { dateDuJour, dernierJourSaison, enPreparation, equipeParId, formaterDate, prochaineEtape } from '../../moteur/saison';
import { jourDeRepos, saisonFinie } from '../../moteur/entrainement';
import { Carte, Logo, useJeu } from '../commun';
import { libelleEtape, useEtapes } from '../Preparation';

const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Mon calendrier : où on en est, tous mes matchs et événements du mois, et la suite du programme à côté. */
export function MonCalendrier() {
  const { ligue, aller, simulerJusqua, enSimulation } = useJeu();
  const { agir } = useEtapes();
  const preparation = enPreparation(ligue);
  const etape = prochaineEtape(ligue);
  const ici = jourCourant(ligue);
  const peutSimuler = !preparation && (ligue.phase === 'saison' || ligue.phase === 'playin' || ligue.phase === 'playoffs');
  const moi = ligue.equipeJoueur;
  const aujourdHui = dateDuJour(ligue, ici);
  const [mois, setMois] = useState(() => iso(aujourdHui).slice(0, 7));
  // Le calendrier suit la partie : quand on avance, il se remet sur le mois où on est.
  useEffect(() => setMois(iso(dateDuJour(ligue, ici)).slice(0, 7)), [ligue, ici]);
  const [an, m] = mois.split('-').map(Number);
  const premier = new Date(Date.UTC(an, m - 1, 1, 12));
  const nbJours = new Date(Date.UTC(an, m, 0, 12)).getUTCDate();
  const decalage = (premier.getUTCDay() + 6) % 7;

  // Index jour → matchs de mon équipe, et événements.
  const jourDe = (d: Date) => Math.round((d.getTime() - dateDuJour(ligue, 0).getTime()) / 86400000);
  const mesMatchs = new Map(ligue.calendrier.filter((x) => x.domicile === moi || x.exterieur === moi).map((x) => [x.jour, x]));
  const tous = mesEvenements(ligue);
  const evenements = new Map<number, EvenementPerso[]>();
  for (const e of tous) evenements.set(e.jour, [...(evenements.get(e.jour) ?? []), e]);
  // Jours sans match : récupération le lendemain d'un match, entraînement sinon.
  const finSaison = dernierJourSaison(ligue);
  const vacances = saisonFinie(ligue, moi);
  const typeJour = (j: number): string | null => {
    if (vacances && j >= ici && !mesMatchs.has(j)) return 'Vacances';
    if (j < -20 || j > finSaison || mesMatchs.has(j) || (j <= 0 && evenements.has(j))) return null;
    if (j < -15) return 'Training camp';
    if (j <= 0) return evenements.has(j - 1) && j > -15 && j < -7 ? 'Repos' : 'Entraînement';
    return jourDeRepos((x) => mesMatchs.has(x), j) ? 'Repos' : 'Entraînement';
  };
  // La suite du programme : événements et matchs mélangés, dans l'ordre.
  const suite: { jour: number; titre: string; genre: string }[] = [
    ...tous.filter((e) => !e.fait && e.jour >= ici),
    ...[...mesMatchs.values()]
      .filter((x) => x.jour >= ici && !ligue.resultats[x.id])
      .map((x) => ({
        jour: x.jour,
        titre: `${x.domicile === moi ? 'vs' : '@'} ${equipeParId(ligue, x.domicile === moi ? x.exterieur : x.domicile).nom}${x.phase === 'playoffs' ? ' (playoffs)' : x.phase === 'playin' ? ' (play-in)' : ''}`,
        genre: 'match',
      })),
  ]
    .sort((a, b) => a.jour - b.jour)
    .slice(0, 12);
  const changer = (delta: number) => {
    const d = new Date(Date.UTC(an, m - 1 + delta, 1, 12));
    setMois(iso(d).slice(0, 7));
  };
  const nomMois = premier.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const bilan = (() => {
    let v = 0,
      d = 0;
    for (const x of mesMatchs.values()) {
      const r = ligue.resultats[x.id];
      if (!r) continue;
      const gagne = r.scoreDom > r.scoreExt === (r.domicile === moi);
      const dd = dateDuJour(ligue, x.jour);
      if (dd.getUTCFullYear() === an && dd.getUTCMonth() === m - 1) gagne ? v++ : d++;
    }
    return { v, d };
  })();

  return (
    <div className="cal-page">
      <Carte
        titre={<span style={{ textTransform: 'capitalize' }}>{nomMois}</span>}
        actions={
          <span style={{ display: 'flex', gap: 6 }}>
            <button className="btn" onClick={() => changer(-1)}>
              ◀
            </button>
            <button className="btn" onClick={() => setMois(iso(aujourdHui).slice(0, 7))}>
              Aujourd’hui
            </button>
            <button className="btn" onClick={() => changer(1)}>
              ▶
            </button>
          </span>
        }
      >
        <div className="sous-titre" style={{ marginBottom: 8 }}>
          Ce mois-ci : {bilan.v} victoire(s), {bilan.d} défaite(s).
          {preparation && etape && ` Avant-saison : tu en es à « ${libelleEtape(etape)} ».`}
          {peutSimuler && ' Clique sur un jour à venir pour simuler jusque-là ; clique sur un score pour voir le box score.'}
        </div>
        <div className="cal-grille">
          {JOURS.map((j) => (
            <div key={j} className="cal-entete">
              {j}
            </div>
          ))}
          {Array.from({ length: decalage }, (_, i) => (
            <div key={'v' + i} className="cal-case vide-case" />
          ))}
          {Array.from({ length: nbJours }, (_, i) => {
            const d = new Date(Date.UTC(an, m - 1, i + 1, 12));
            const j = jourDe(d);
            const match = mesMatchs.get(j);
            const r = match ? ligue.resultats[match.id] : undefined;
            const adv = match ? (match.domicile === moi ? match.exterieur : match.domicile) : null;
            const gagne = r ? r.scoreDom > r.scoreExt === (r.domicile === moi) : null;
            const ev = evenements.get(j) ?? [];
            const cestIci = j === ici;
            const futur = peutSimuler && j > ligue.jour && j <= dernierJourSaison(ligue) + 70;
            const clic = () => {
              if (enSimulation) return;
              const amical = ev.find((e) => e.matchId);
              if (cestIci && preparation && etape) void agir(etape);
              else if (r) aller({ page: 'match', id: r.id });
              else if (amical) aller({ page: 'match', id: amical.matchId! });
              else if (futur) simulerJusqua(j);
              else if (!preparation && j >= 0 && j < ligue.jour) aller({ page: 'calendrier', jour: j });
            };
            return (
              <div
                key={i}
                className={`cal-case ${cestIci ? 'aujourdhui' : ''} ${j < ici ? 'passe' : ''} ${match ? 'avec-match' : ''} ${gagne === true ? 'gagne' : gagne === false ? 'perdu' : ''} ${futur ? 'futur' : ''} ${r && j === ligue.jour - 1 ? 'vient-de-jouer' : ''}`}
                onClick={clic}
                title={r ? 'Voir le box score' : futur ? 'Simuler jusqu’à ce jour' : undefined}
              >
                <div className="cal-num">
                  {i + 1}
                  {cestIci && <span className="cal-ici">Aujourd’hui</span>}
                </div>
                {match && adv && (
                  <div className="cal-match">
                    <Logo equipe={equipeParId(ligue, adv)} taille={22} />
                    <span>
                      {match.domicile === moi ? 'vs' : '@'} {adv}
                    </span>
                    {r && (
                      <span className="cal-score">
                        {gagne ? 'V' : 'D'} {r.domicile === moi ? r.scoreDom : r.scoreExt}-{r.domicile === moi ? r.scoreExt : r.scoreDom}
                      </span>
                    )}
                  </div>
                )}
                {!match && typeJour(j) && (
                  <div className="cal-type-jour">
                    <span className="grand-ecran">{typeJour(j)}</span>
                    <span className="petit-ecran">{typeJour(j) === 'Entraînement' ? 'Entr.' : typeJour(j)}</span>
                  </div>
                )}
                {ev.map((e) => (
                  <div key={e.titre} className={`cal-evenement g-${e.genre} ${e.fait ? 'fait' : ''}`}>
                    {e.titre}
                  </div>
                ))}
                {cestIci && preparation && etape && <div className="cal-etape">{libelleEtape(etape)} ▸</div>}
                {futur && !enSimulation && <div className="cal-sim">⏩ Simuler jusqu’ici</div>}
              </div>
            );
          })}
        </div>
      </Carte>
      <Carte titre="À venir">
        {suite.length === 0 && <p className="sous-titre">Rien de prévu pour l’instant.</p>}
        <ul className="cal-suite">
          {suite.map((e, i) => (
            <li key={i} className={`g-${e.genre}`}>
              <small>{e.jour === ici ? 'Aujourd’hui' : e.jour === ici + 1 ? 'Demain' : formaterDate(ligue, e.jour)}</small>
              <span>{e.titre}</span>
            </li>
          ))}
        </ul>
      </Carte>
    </div>
  );
}
