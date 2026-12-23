import { ordinal } from '../moteur/redaction';
import { LIGUE } from '../moteur/marque';
import { useMemo } from 'react';
import { historiqueEquipe, trophees, visionClub } from '../moteur/historiqueEquipe';
import { coachDe } from '../moteur/coachsia';
import { gmDe } from '../moteur/reconversion';
import { equipeParId, formaterDate, nomSaison, type MatchCalendrier } from '../moteur/saison';
import type { ResultatMatch } from '../moteur/types';
import { Carte, Logo, NomJoueur, useJeu } from './commun';

const PHASE: Record<string, string> = { saison: '', playin: 'Play-in', playoffs: 'Playoffs' };

interface LigneCal {
  m: MatchCalendrier;
  r?: ResultatMatch;
}

function useMatchsEquipe(id: string): LigneCal[] {
  const { ligue, version } = useJeu();
  return useMemo(
    () =>
      ligue.calendrier
        .filter((m) => m.domicile === id || m.exterieur === id)
        .sort((a, b) => a.jour - b.jour)
        .map((m) => ({ m, r: ligue.resultats[m.id] })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ligue, version, id],
  );
}

/** Une ligne de match du point de vue d'une équipe : date, adversaire, score (cliquable vers le box score). */
function LigneMatchEquipe({ id, m, r }: { id: string } & LigneCal) {
  const { ligue, aller } = useJeu();
  const dom = m.domicile === id;
  const adv = equipeParId(ligue, dom ? m.exterieur : m.domicile);
  const pour = r ? (dom ? r.scoreDom : r.scoreExt) : 0;
  const contre = r ? (dom ? r.scoreExt : r.scoreDom) : 0;
  const gagne = r && pour > contre;
  return (
    <div className={`ligne-cal ${r ? 'cliquable' : ''}`} onClick={() => r && aller({ page: 'match', id: r.id })}>
      <span className="sous-titre ligne-cal-date">{formaterDate(ligue, m.jour, true)}</span>
      <span className="ligne-cal-adv">
        <span className="sous-titre">{dom ? 'vs' : '@'}</span> <Logo equipe={adv} taille={22} />{' '}
        <button
          className="btn-lien"
          onClick={(e) => {
            e.stopPropagation();
            aller({ page: 'equipe', id: adv.id });
          }}
        >
          {adv.ville} {adv.nom}
        </button>
        {PHASE[m.phase] && (
          <span className="badge" style={{ marginLeft: 6 }}>
            {PHASE[m.phase]}
          </span>
        )}
      </span>
      {r ? (
        <strong className={gagne ? 'texte-vert' : 'texte-rouge'}>
          {gagne ? 'V' : 'D'} {pour}-{contre}
          {r.quartsDom.length > 4 ? ` (${r.quartsDom.length - 4 > 1 ? `${r.quartsDom.length - 4} ` : ''}prol.)` : ''}
        </strong>
      ) : (
        <span className="sous-titre">{m.jour === ligue.jour ? 'Aujourd’hui' : 'À venir'}</span>
      )}
    </div>
  );
}

export function CarteVision({ id, compact = false }: { id: string; compact?: boolean }) {
  const { ligue } = useJeu();
  const v = visionClub(ligue, id);
  const gm = id === ligue.equipeJoueur ? null : gmDe(ligue, id);
  const coach = id === ligue.equipeJoueur ? null : coachDe(ligue, id);
  return (
    <Carte titre="Le projet du club">
      <div className="vision-grille">
        <div>
          <div className="sous-titre">Propriétaire</div>
          <strong>{v.proprio}</strong>
          <div className="sous-titre">
            {v.caractere.nom} : {v.caractere.description}
          </div>
        </div>
        <div>
          <div className="sous-titre">Vision</div>
          <strong>{v.vision}</strong>
        </div>
        <div>
          <div className="sous-titre">Objectif de la saison {nomSaison(ligue.saison)}</div>
          <strong>{v.objectif}</strong>
        </div>
        {!compact && gm && (
          <div>
            <div className="sous-titre">GM</div>
            <strong>{gm.nom}</strong>{' '}
            <span className="sous-titre">
              ({gm.age} ans, depuis {nomSaison(gm.depuis)}){gm.ancienJoueur ? ' · ancien joueur' : ''}
            </span>
          </div>
        )}
        {!compact && coach && (
          <div>
            <div className="sous-titre">Coach</div>
            <strong>{coach.nom}</strong> <span className="sous-titre">({coach.age} ans)</span>
          </div>
        )}
      </div>
    </Carte>
  );
}

export function ApercuEquipe({ id }: { id: string }) {
  const { ligue } = useJeu();
  const matchs = useMatchsEquipe(id);
  const joues = matchs.filter((x) => x.r);
  const derniers = joues.slice(-5).reverse();
  const prochains = matchs.filter((x) => !x.r).slice(0, 5);
  const forme = joues
    .slice(-10)
    .map((x) => ((x.m.domicile === id) === x.r!.scoreDom > x.r!.scoreExt ? 'V' : 'D'))
    .join('');
  const t = trophees(ligue, id);
  return (
    <>
      <div className="deux-colonnes">
        <Carte titre={`Derniers matchs${forme ? ` · forme ${forme.slice(-5)}` : ''}`}>
          {derniers.length === 0 ? (
            <p className="sous-titre">Pas encore de match joué cette saison.</p>
          ) : (
            derniers.map((x) => <LigneMatchEquipe key={x.m.id} id={id} {...x} />)
          )}
        </Carte>
        <Carte titre="Prochains matchs">
          {prochains.length === 0 ? (
            <p className="sous-titre">Aucun match programmé.</p>
          ) : (
            prochains.map((x) => <LigneMatchEquipe key={x.m.id} id={id} {...x} />)
          )}
        </Carte>
      </div>
      <CarteVision id={id} compact />
      <Carte titre="Palmarès">
        <div className="stat-cle">
          <div>
            <strong>{t.nba.length}</strong>
            <span>
              Titre{t.nba.length > 1 ? 's' : ''} {LIGUE}
            </span>
          </div>
          <div>
            <strong>{t.conference.length}</strong>
            <span>Titres de conférence (partie)</span>
          </div>
          <div>
            <strong>{t.division.length}</strong>
            <span>Titres de division (partie)</span>
          </div>
        </div>
        {t.nba.length > 0 && (
          <p className="sous-titre">
            Dernier titre {LIGUE} : {t.nba[0].saison}
            {t.nba[0].reel ? '' : ' (dans la partie)'}.
          </p>
        )}
      </Carte>
    </>
  );
}

export function CalendrierEquipe({ id }: { id: string }) {
  const { ligue } = useJeu();
  const matchs = useMatchsEquipe(id);
  const joues = matchs.filter((x) => x.r && x.m.phase === 'saison');
  const v = joues.filter((x) => (x.m.domicile === id) === x.r!.scoreDom > x.r!.scoreExt).length;
  const dom = joues.filter((x) => x.m.domicile === id);
  const vDom = dom.filter((x) => x.r!.scoreDom > x.r!.scoreExt).length;
  const vExt = v - vDom;
  // Regroupement par mois.
  const mois = new Map<string, LigneCal[]>();
  for (const x of matchs) {
    const d = new Date(ligue.dateDebut + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + x.m.jour);
    const nom = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    if (!mois.has(nom)) mois.set(nom, []);
    mois.get(nom)!.push(x);
  }
  return (
    <Carte titre={`Calendrier ${nomSaison(ligue.saison)}`}>
      <div className="stat-cle" style={{ marginBottom: 10 }}>
        <div>
          <strong>
            {v}-{joues.length - v}
          </strong>
          <span>Bilan</span>
        </div>
        <div>
          <strong>
            {vDom}-{dom.length - vDom}
          </strong>
          <span>À domicile</span>
        </div>
        <div>
          <strong>
            {vExt}-{joues.length - dom.length - vExt}
          </strong>
          <span>À l’extérieur</span>
        </div>
        <div>
          <strong>{matchs.filter((x) => !x.r).length}</strong>
          <span>Matchs à jouer</span>
        </div>
      </div>
      {[...mois.entries()].map(([nom, l]) => (
        <div key={nom} style={{ marginBottom: 12 }}>
          <h3 className="fin-titre" style={{ textTransform: 'capitalize' }}>
            {nom}
          </h3>
          {l.map((x) => (
            <LigneMatchEquipe key={x.m.id} id={id} {...x} />
          ))}
        </div>
      ))}
    </Carte>
  );
}

const RESULTAT_ICONE: Record<string, string> = { Champion: '', Finale: '', 'Finale de conférence': '' };

export function HistoriqueEquipe({ id }: { id: string }) {
  const { ligue } = useJeu();
  const h = historiqueEquipe(ligue, id);
  const t = trophees(ligue, id);
  return (
    <Carte titre="Historique de la franchise">
      {h.length === 0 ? (
        <p className="sous-titre">Aucune saison terminée dans la partie pour l’instant. L’historique se remplit à la fin de chaque saison.</p>
      ) : (
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Saison</th>
                <th>Bilan</th>
                <th>%</th>
                <th>Conf.</th>
                <th className="gauche">Division</th>
                <th className="gauche">Playoffs</th>
                <th className="gauche masque-mobile">Coach</th>
              </tr>
            </thead>
            <tbody>
              {h.map((s) => (
                <tr key={s.saison}>
                  <td className="gauche">{nomSaison(s.saison)}</td>
                  <td>
                    {s.v}-{s.d}
                  </td>
                  <td>{((s.v / Math.max(1, s.v + s.d)) * 100).toFixed(1).replace('.', ',')}</td>
                  <td>{s.rang ? `${ordinal(s.rang)} ${s.conference === 'Est' ? 'Est' : 'Ouest'}` : '—'}</td>
                  <td className="gauche">{s.champDivision ? `1er ${s.division ?? ''}` : (s.division ?? '')}</td>
                  <td className="gauche">
                    {RESULTAT_ICONE[s.resultat] ?? ''} {s.resultat}
                  </td>
                  <td className="gauche masque-mobile sous-titre">{s.coach ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {t.nba.some((x) => x.reel) && (
        <p className="sous-titre">
          Avant la partie : {t.nba.filter((x) => x.reel).length} titre(s) {LIGUE} (voir l’onglet Trophées).
        </p>
      )}
    </Carte>
  );
}

/** L'armoire à trophées : titres NBA, de conférence, de division, puis les récompenses individuelles. */
export function ArmoireTrophees({ id }: { id: string }) {
  const { ligue } = useJeu();
  const equipe = equipeParId(ligue, id);
  const t = trophees(ligue, id);
  const vide = !t.nba.length && !t.conference.length && !t.division.length && !t.individuels.length;
  const etagere = (titre: string, icone: string, items: { cle: string; texte: string; sous?: string }[], classe = '') => (
    <div className="armoire-etagere">
      <div className="armoire-titre">
        {titre} <span className="sous-titre">· {items.length}</span>
      </div>
      <div className="armoire-rangee">
        {items.length === 0 && <span className="sous-titre">—</span>}
        {items.map((x) => (
          <div key={x.cle} className={`armoire-trophee ${classe}`} title={x.sous ?? x.texte}>
            <span className="armoire-icone">{icone}</span>
            <span className="armoire-annee">{x.texte}</span>
            {x.sous && <span className="armoire-sous">{x.sous}</span>}
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <Carte titre={`Armoire à trophées · ${equipe.ville} ${equipe.nom}`}>
      <div className="armoire" style={{ borderColor: equipe.couleurs[1] }}>
        {etagere(
          `Champion ${LIGUE} (trophée Larry O’Brian)`,
          '',
          t.nba.map((x) => ({ cle: `n${x.saison}`, texte: String(x.saison), sous: x.ancienNom ?? (x.reel ? undefined : 'dans la partie') })),
          'or',
        )}
        {etagere(
          `Champion de conférence`,
          '',
          t.conference.map((s) => ({ cle: `c${s}`, texte: String(s) })),
        )}
        {etagere(
          'Champion de division',
          '',
          t.division.map((s) => ({ cle: `d${s}`, texte: String(s) })),
        )}
        {t.meilleurBilan.length > 0 &&
          etagere(
            'Meilleur bilan de la ligue',
            '',
            t.meilleurBilan.map((s) => ({ cle: `b${s}`, texte: String(s) })),
          )}
      </div>
      {vide && <p className="sous-titre">L’armoire est encore vide : à toi de la remplir.</p>}
      <p className="sous-titre">
        Les titres {LIGUE} d’avant 2026-27 sont les vrais (jusqu’en 2025). Les titres de conférence et de division comptent à partir de la partie.
      </p>
      {t.individuels.length > 0 && (
        <>
          <h3 className="fin-titre">Récompenses individuelles gagnées au club</h3>
          <ul className="liste-simple">
            {t.individuels.map((x) => (
              <li key={x.type + x.saison}>
                <strong>{x.libelle}</strong> {x.saison} :{' '}
                {x.type === 'coach' || x.type === 'gm' ? x.nom : ligue.joueurs[x.joueurId] ? <NomJoueur id={x.joueurId} /> : x.nom}
              </li>
            ))}
          </ul>
        </>
      )}
    </Carte>
  );
}
