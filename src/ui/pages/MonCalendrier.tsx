import { useState } from 'react';
import { jourAllStar, villeAllStar } from '../../moteur/allstar';
import { dateDuJour, dernierJourSaison, equipeParId, etapesPreparation, formaterDate, prochainMatch } from '../../moteur/saison';
import { jourDeadline } from '../../moteur/trades';
import { jourDeRepos, saisonFinie } from '../../moteur/entrainement';
import { Carte, Logo, useJeu } from '../commun';

const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Mon calendrier : vue mensuelle (mes matchs, événements de la ligue) et le prochain match bien en avant. */
export function MonCalendrier() {
  const { ligue, aller, simulerJusqua, enSimulation } = useJeu();
  const peutSimuler = ligue.phase === 'saison' || ligue.phase === 'playin' || ligue.phase === 'playoffs';
  const moi = ligue.equipeJoueur;
  const aujourdHui = dateDuJour(ligue, ligue.jour);
  const [mois, setMois] = useState(() => iso(aujourdHui).slice(0, 7));
  const [an, m] = mois.split('-').map(Number);
  const premier = new Date(Date.UTC(an, m - 1, 1, 12));
  const nbJours = new Date(Date.UTC(an, m, 0, 12)).getUTCDate();
  const decalage = (premier.getUTCDay() + 6) % 7;

  // Index jour → matchs de mon équipe, et événements.
  const jourDe = (d: Date) => Math.round((d.getTime() - dateDuJour(ligue, 0).getTime()) / 86400000);
  const mesMatchs = new Map(ligue.calendrier.filter((x) => x.domicile === moi || x.exterieur === moi).map((x) => [x.jour, x]));
  const evenements = new Map<number, string[]>();
  const ajouter = (j: number, t: string) => evenements.set(j, [...(evenements.get(j) ?? []), t]);
  if (ligue.phase === 'saison' || ligue.phase === 'playin' || ligue.phase === 'playoffs') {
    const fin = dernierJourSaison(ligue);
    ajouter(jourDeadline(ligue), 'Trade deadline');
    ajouter(jourAllStar(ligue), `All-Star (${villeAllStar(ligue, ligue.saison)})`);
    ajouter(fin, 'Fin de saison régulière');
    ajouter(fin + 2, 'Play-in');
    if (!etapesPreparation(ligue).length) ajouter(0, 'Début de saison');
  }
  // Avant le coup d'envoi : chaque étape à sa date (le bouton Continuer y mène le moment venu).
  for (const e of etapesPreparation(ligue)) if (e.id !== 'presaison') ajouter(e.jour, `${e.titre}${e.faite ? ' ✓' : ''}`);
  // Présaison : les matchs amicaux.
  const pre = ligue.presaison?.saison === ligue.saison ? ligue.presaison : null;
  for (const x of pre?.matchs ?? [])
    if (x.jour !== undefined) ajouter(x.jour, `Amical ${x.domicile ? 'vs' : '@'} ${x.adversaire}${x.pour !== undefined ? ` (${x.pour}-${x.contre})` : ''}`);
  // Jours sans match : récupération le lendemain d'un match, entraînement sinon.
  const finSaison = dernierJourSaison(ligue);
  const vacances = saisonFinie(ligue, moi);
  const typeJour = (j: number): string | null => {
    const debut = Math.min(0, ...(pre?.matchs ?? []).map((x) => x.jour ?? 0));
    if (vacances && j >= ligue.jour && !mesMatchs.has(j)) return 'Vacances';
    if (j < debut || j > finSaison || mesMatchs.has(j) || (j < 0 && evenements.has(j))) return null;
    return jourDeRepos((x) => mesMatchs.has(x), j) ? 'Repos' : 'Entraînement';
  };
  const pm = prochainMatch(ligue, moi);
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
    <div style={{ display: 'grid', gap: 16 }}>
      {pm && (
        <section className="carte prochain-match">
          <div className="sous-titre">
            Prochain match · {formaterDate(ligue, pm.jour)}
            {pm.jour === ligue.jour ? ' · aujourd’hui' : pm.jour === ligue.jour + 1 ? ' · demain' : ''}
          </div>
          <div className="affiche">
            <div className="affiche-equipe">
              <Logo equipe={equipeParId(ligue, pm.exterieur)} taille={64} />
              <strong>{equipeParId(ligue, pm.exterieur).nom}</strong>
            </div>
            <div className="affiche-vs">@</div>
            <div className="affiche-equipe">
              <Logo equipe={equipeParId(ligue, pm.domicile)} taille={64} />
              <strong>{equipeParId(ligue, pm.domicile).nom}</strong>
            </div>
          </div>
          <div className="sous-titre" style={{ textAlign: 'center' }}>
            {pm.domicile === moi ? 'À domicile' : 'À l’extérieur'}
            {pm.phase !== 'saison' ? ` · ${pm.phase === 'playin' ? 'play-in' : 'playoffs'}` : ''}
          </div>
        </section>
      )}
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
            const futur = peutSimuler && j > ligue.jour && j <= dernierJourSaison(ligue) + 70;
            const clic = () => {
              if (enSimulation) return;
              if (r) aller({ page: 'match', id: r.id });
              else if (futur) simulerJusqua(j);
              else if (j < ligue.jour) aller({ page: 'calendrier', jour: j });
            };
            return (
              <div
                key={i}
                className={`cal-case ${j === ligue.jour ? 'aujourdhui' : ''} ${match ? 'avec-match' : ''} ${gagne === true ? 'gagne' : gagne === false ? 'perdu' : ''} ${futur ? 'futur' : ''} ${r && j === ligue.jour - 1 ? 'vient-de-jouer' : ''}`}
                onClick={clic}
                title={r ? 'Voir le box score' : futur ? 'Simuler jusqu’à ce jour' : undefined}
              >
                <div className="cal-num">{i + 1}</div>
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
                {!match && typeJour(j) && <div className="cal-type-jour">{typeJour(j)}</div>}
                {ev.map((e) => (
                  <div key={e} className="cal-evenement">
                    {e}
                  </div>
                ))}
                {futur && !enSimulation && <div className="cal-sim">⏩ Simuler jusqu’ici</div>}
              </div>
            );
          })}
        </div>
      </Carte>
    </div>
  );
}
