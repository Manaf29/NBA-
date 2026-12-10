import { useState } from 'react';
import { enPreparation, equipeParId, formaterDate, jouerMatchPresaison, jouerMatchsPresaison, nomSaison } from '../../moteur/saison';
import type { ResultatMatch } from '../../moteur/types';
import { Carte, Logo, useJeu, useEtatVue } from '../commun';
import { BilanPresaisonVue, type Periode } from '../BilanPresaisonVue';

type Phase = 'presaison' | 'saison' | 'playin' | 'playoffs';
const LIB_PHASE: Record<Phase, string> = {
  presaison: 'Présaison',
  saison: '',
  playin: 'Play-in',
  playoffs: 'Playoffs',
};

interface Ligne {
  /** identifiant pour ouvrir la feuille de match */
  cle?: string;
  ordre: number;
  date: string;
  phase: Phase;
  adv: string;
  dom: boolean;
  pour?: number;
  contre?: number;
  prol: number;
  meilleur?: string;
}

function meilleurDe(ligue: ReturnType<typeof useJeu>['ligue'], r: ResultatMatch, moi: string, noms?: Record<string, string>): string {
  const l = r.box.filter((x) => x.equipeId === moi).sort((a, b) => b.pts - a.pts)[0];
  if (!l) return '';
  const nom = ligue.joueurs[l.joueurId]?.nom ?? noms?.[l.joueurId] ?? '';
  return `${nom} ${l.pts} pts${l.oreb + l.dreb >= 10 ? `, ${l.oreb + l.dreb} rbd` : ''}${l.ast >= 10 ? `, ${l.ast} pd` : ''}`;
}

function ligneDe(ligue: ReturnType<typeof useJeu>['ligue'], r: ResultatMatch, moi: string, cle: string, date: string, phase: Phase): Ligne {
  const dom = r.domicile === moi;
  return {
    cle,
    ordre: r.jour,
    date,
    phase,
    adv: dom ? r.exterieur : r.domicile,
    dom,
    pour: dom ? r.scoreDom : r.scoreExt,
    contre: dom ? r.scoreExt : r.scoreDom,
    prol: Math.max(0, r.quartsDom.length - 4),
    meilleur: meilleurDe(ligue, r, moi),
  };
}

/** Présaison : les 4 matchs amicaux, joués un par un comme les autres (tu fais tourner ton effectif). */
function CartePresaison() {
  const { ligue, actualiser, aller } = useJeu();
  const p = ligue.presaison?.saison === ligue.saison ? ligue.presaison : null;
  if (!p || !enPreparation(ligue)) return null;
  const reste = p.matchs.filter((m) => m.pour === undefined).length;
  const jouer = async (tout: boolean) => {
    if (tout) jouerMatchsPresaison(ligue);
    else jouerMatchPresaison(ligue);
    await actualiser();
  };
  return (
    <Carte titre="🏟️ Matchs de présaison">
      <p className="sous-titre" style={{ marginTop: 0 }}>
        Ils ne comptent pas au classement : c’est le moment de faire tourner ton effectif et de tester des choses. Règle tes minutes et ta tactique avant chaque
        match.
      </p>
      <div className="ligne-actions" style={{ marginBottom: 8 }}>
        {reste > 0 ? (
          <>
            <button className="btn btn-principal" onClick={() => jouer(false)}>
              Jouer le prochain match ▸
            </button>
            <button className="btn" onClick={() => aller({ page: 'tactique' })}>
              Tactique et minutes
            </button>
            {reste > 1 && (
              <button className="btn" onClick={() => jouer(true)}>
                Simuler les {reste} matchs restants
              </button>
            )}
          </>
        ) : (
          <span className="sous-titre">Présaison terminée : les pronostics des médias sont publiés.</span>
        )}
      </div>
    </Carte>
  );
}

/** L'historique de tes matchs : saison en cours (présaison comprise) et saisons passées, avec les feuilles de match. */
export function MesMatchs({ saison: saisonInitiale }: { saison?: number }) {
  const { ligue, aller } = useJeu();
  const moi = ligue.equipeJoueur;
  const archives = ligue.archiveMatchs ?? [];
  const saisons = [ligue.saison, ...[...new Set(archives.map((a) => a.saison))].sort((a, b) => b - a)];
  const [saison, setSaison] = useState(saisonInitiale ?? ligue.saison);
  const [filtre, setFiltre] = useEtatVue<'tous' | 'v' | 'd' | 'dom' | 'ext' | Phase>('filtre', 'tous');
  const [tri, setTri] = useState<'recent' | 'ancien' | 'ecart' | 'points'>('recent');
  const [avenir, setAvenir] = useState(false);

  let lignes: Ligne[] = [];
  if (saison === ligue.saison) {
    const p = ligue.presaison?.saison === ligue.saison ? ligue.presaison : null;
    for (const [i, m] of (p?.matchs ?? []).entries()) {
      const jour = m.jour ?? -8 + i * 2;
      if (m.resultat) lignes.push(ligneDe(ligue, m.resultat, moi, m.resultat.id, formaterDate(ligue, jour, true), 'presaison'));
      else
        lignes.push({
          ordre: jour - 100,
          date: formaterDate(ligue, jour, true),
          phase: 'presaison',
          adv: m.adversaire,
          dom: m.domicile,
          pour: m.pour,
          contre: m.contre,
          prol: 0,
          meilleur: m.meilleur,
        });
    }
    for (const m of ligue.calendrier) {
      if (m.domicile !== moi && m.exterieur !== moi) continue;
      const r = ligue.resultats[m.id];
      if (r) lignes.push(ligneDe(ligue, r, moi, r.id, formaterDate(ligue, m.jour, true), m.phase));
      else
        lignes.push({
          ordre: m.jour,
          date: formaterDate(ligue, m.jour, true),
          phase: m.phase,
          adv: m.domicile === moi ? m.exterieur : m.domicile,
          dom: m.domicile === moi,
          prol: 0,
        });
    }
  } else {
    lignes = archives
      .filter((a) => a.saison === saison)
      .map((a) => ligneDe(ligue, a.r, moi, a.cle, a.date, a.r.id.startsWith('pre') ? 'presaison' : a.r.phase));
    // Les présaisons d'avant (jours négatifs) restent en tête.
    lignes.forEach((l) => l.phase === 'presaison' && (l.ordre -= 100));
  }
  const jouees = lignes.filter((l) => l.pour !== undefined);
  const officiels = jouees.filter((l) => l.phase !== 'presaison');
  const v = officiels.filter((l) => l.pour! > l.contre!).length;
  const ecart = (l: Ligne) => (l.pour ?? 0) - (l.contre ?? 0);
  const plusBelle = [...officiels].sort((a, b) => ecart(b) - ecart(a))[0];
  const pire = [...officiels].sort((a, b) => ecart(a) - ecart(b))[0];
  const record = [...jouees].sort((a, b) => (b.pour ?? 0) - (a.pour ?? 0))[0];

  const visibles = lignes
    .filter((l) => avenir || l.pour !== undefined)
    .filter((l) => {
      if (filtre === 'tous') return true;
      if (filtre === 'v') return l.pour !== undefined && l.pour > l.contre!;
      if (filtre === 'd') return l.pour !== undefined && l.pour < l.contre!;
      if (filtre === 'dom') return l.dom;
      if (filtre === 'ext') return !l.dom;
      return l.phase === filtre;
    })
    .sort((a, b) =>
      tri === 'recent'
        ? b.ordre - a.ordre
        : tri === 'ancien'
          ? a.ordre - b.ordre
          : tri === 'ecart'
            ? Math.abs(ecart(b)) - Math.abs(ecart(a))
            : (b.pour ?? 0) - (a.pour ?? 0),
    );

  const resume = (l: Ligne | undefined, titre: string) =>
    l ? (
      <div className="mm-resume cliquable" onClick={() => l.cle && aller({ page: 'match', id: l.cle })}>
        <div className="sous-titre">{titre}</div>
        <strong>
          {l.pour}-{l.contre}
        </strong>{' '}
        {l.dom ? 'vs' : '@'} {equipeParId(ligue, l.adv).nom}
      </div>
    ) : null;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {saison === ligue.saison && <CartePresaison />}
      <StatsDeMesMatchs saison={saison} />
      <Carte
        titre={`📜 Mes matchs · ${nomSaison(saison)}`}
        actions={
          <select className="btn" value={saison} onChange={(e) => setSaison(Number(e.target.value))}>
            {saisons.map((s) => (
              <option key={s} value={s}>
                Saison {nomSaison(s)}
              </option>
            ))}
          </select>
        }
      >
        <div className="mm-resumes">
          <div className="mm-resume">
            <div className="sous-titre">Bilan (saison + playoffs)</div>
            <strong>
              {v}-{officiels.length - v}
            </strong>
          </div>
          {resume(plusBelle, 'Plus large victoire')}
          {resume(pire, 'Plus lourde défaite')}
          {resume(record, 'Plus gros total de points')}
        </div>
        <div className="ligne-actions" style={{ margin: '10px 0', flexWrap: 'wrap' }}>
          {(
            [
              ['tous', 'Tous'],
              ['v', 'Victoires'],
              ['d', 'Défaites'],
              ['dom', 'Domicile'],
              ['ext', 'Extérieur'],
              ['presaison', 'Présaison'],
              ['playoffs', 'Playoffs'],
            ] as const
          ).map(([k, lib]) => (
            <button key={k} className={`btn ${filtre === k ? 'btn-principal' : ''}`} onClick={() => setFiltre(k)}>
              {lib}
            </button>
          ))}
          <select className="btn" value={tri} onChange={(e) => setTri(e.target.value as typeof tri)}>
            <option value="recent">Plus récents</option>
            <option value="ancien">Plus anciens</option>
            <option value="ecart">Plus gros écarts</option>
            <option value="points">Plus de points marqués</option>
          </select>
          {saison === ligue.saison && (
            <label className="sous-titre" style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <input type="checkbox" checked={avenir} onChange={(e) => setAvenir(e.target.checked)} /> afficher les matchs à venir
            </label>
          )}
        </div>
        {visibles.length === 0 ? (
          <p className="sous-titre">Aucun match ici pour l’instant.</p>
        ) : (
          visibles.map((l, i) => {
            const adv = equipeParId(ligue, l.adv);
            const joue = l.pour !== undefined;
            const gagne = joue && l.pour! > l.contre!;
            return (
              <div
                key={`${l.cle ?? 'a'}-${i}`}
                className={`ligne-cal ${l.cle ? 'cliquable' : ''}`}
                onClick={() => l.cle && aller({ page: 'match', id: l.cle })}
              >
                <span className="sous-titre ligne-cal-date">{l.date}</span>
                <span className="ligne-cal-adv">
                  <span className="sous-titre">{l.dom ? 'vs' : '@'}</span> <Logo equipe={adv} taille={22} /> {adv.ville} {adv.nom}
                  {LIB_PHASE[l.phase] && (
                    <span className="badge" style={{ marginLeft: 6 }}>
                      {LIB_PHASE[l.phase]}
                    </span>
                  )}
                  {l.meilleur && <span className="sous-titre masque-mobile"> · {l.meilleur}</span>}
                </span>
                {joue ? (
                  <strong className={gagne ? 'texte-vert' : 'texte-rouge'}>
                    {gagne ? 'V' : 'D'} {l.pour}-{l.contre}
                    {l.prol ? ` (${l.prol > 1 ? `${l.prol} ` : ''}prol.)` : ''}
                  </strong>
                ) : (
                  <span className="sous-titre">À venir</span>
                )}
              </div>
            );
          })
        )}
        <p className="sous-titre">Clique sur un match pour revoir sa feuille de match complète.</p>
      </Carte>
    </div>
  );
}

/** Stats de tes joueurs sur tes matchs : saison régulière (à jour après chaque match), playoffs, présaison. */
function StatsDeMesMatchs({ saison }: { saison: number }) {
  const { ligue } = useJeu();
  const moi = ligue.equipeJoueur;
  const archives = ligue.archiveMatchs ?? [];
  const courante = saison === ligue.saison;
  const pre = ligue.presaison?.saison === ligue.saison ? ligue.presaison : null;
  const mien = (r: ResultatMatch) => r.domicile === moi || r.exterieur === moi;
  const liste: Record<Periode, ResultatMatch[]> = courante
    ? {
        saison: Object.values(ligue.resultats).filter((r) => mien(r) && r.phase === 'saison'),
        playoffs: Object.values(ligue.resultats).filter((r) => mien(r) && r.phase !== 'saison'),
        presaison: (pre?.matchs ?? []).map((m) => m.resultat).filter((r): r is ResultatMatch => !!r),
      }
    : {
        saison: archives.filter((a) => a.saison === saison && !a.r.id.startsWith('pre') && a.r.phase === 'saison').map((a) => a.r),
        playoffs: archives.filter((a) => a.saison === saison && !a.r.id.startsWith('pre') && a.r.phase !== 'saison').map((a) => a.r),
        presaison: archives.filter((a) => a.saison === saison && a.r.id.startsWith('pre')).map((a) => a.r),
      };
  const dispo = (['saison', 'playoffs', 'presaison'] as Periode[]).filter((p) => liste[p].length > 0);
  const [choix, setChoix] = useState<Periode | null>(null);
  if (!dispo.length) return null;
  const periode = choix && dispo.includes(choix) ? choix : dispo[0];
  const termine =
    !courante ||
    (periode === 'presaison'
      ? !!pre?.matchs.every((m) => m.pour !== undefined)
      : periode === 'saison'
        ? ligue.phase !== 'saison'
        : ligue.phase === 'terminee' || ligue.phase === 'intersaison');
  const noms: Record<Periode, string> = { saison: 'Saison régulière', playoffs: 'Playoffs', presaison: 'Présaison' };
  return (
    <BilanPresaisonVue
      key={`${saison}-${periode}`}
      resultats={liste[periode]}
      termine={termine}
      periode={periode}
      entete={
        dispo.length > 1 && (
          <div className="ligne-actions" style={{ marginBottom: 8 }}>
            {dispo.map((p) => (
              <button key={p} className={`btn ${p === periode ? 'btn-principal' : ''}`} onClick={() => setChoix(p)}>
                {noms[p]} ({liste[p].length})
              </button>
            ))}
          </div>
        )
      }
    />
  );
}
