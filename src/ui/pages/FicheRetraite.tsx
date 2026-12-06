// Fiche d'un joueur retraité : sa carrière de joueur (stats saison par saison avec le club, palmarès, clubs),
// puis ce qu'il est devenu (poste actuel, carrière de coach ou de dirigeant).

import { palmaresJoueur } from '../../moteur/palmaresJoueur';
import { bilanCarriere, registreCoachs } from '../../moteur/coachsia';
import { LIBELLE_VOIE } from '../../moteur/reconversion';
import { nomSaison } from '../../moteur/saison';
import { drapeau } from '../../moteur/international';
import { Carte, Logo, NomEquipe, Note, f1, pct, useJeu } from '../commun';
import { nomPays } from './FicheJoueur';

export function FicheRetraite({ id }: { id: string }) {
  const { ligue } = useJeu();
  const r = [...ligue.retraites].reverse().find((x) => x.joueurId === id);
  if (!r) return <div className="vide">Joueur introuvable.</div>;
  const j = r.joueur;
  const carriere = ligue.carrieres?.[id] ?? [];
  const palmares = palmaresJoueur(ligue, id);
  const rc = ligue.reconversions?.[id];
  const coach = Object.values(registreCoachs(ligue).coachs).find((c) => c.ancienJoueur === id);
  const gm = Object.entries(ligue.gmsIA ?? {}).find(([, g]) => g.ancienJoueur === id);
  const equipe = ligue.equipes.find((e) => e.id === r.equipeId);
  const [c1, c2] = equipe?.couleurs ?? ['#3a4660', '#1b2335'];
  // Clubs de la carrière dans la partie, dans l'ordre (saisons regroupées).
  const clubs: { equipeId: string; debut: number; fin: number }[] = [];
  for (const l of carriere) {
    const der = clubs[clubs.length - 1];
    if (der && der.equipeId === l.equipeId) der.fin = l.saison;
    else clubs.push({ equipeId: l.equipeId, debut: l.saison, fin: l.saison });
  }
  // Totaux en carrière (dans la partie).
  const mj = carriere.reduce((s, l) => s + l.mj, 0);
  const tot = (cle: 'pts' | 'reb' | 'ast') => carriere.reduce((s, l) => s + l[cle] * l.mj, 0);

  return (
    <div className="fiche-joueur">
      <section className="fj-hero" style={{ background: `linear-gradient(120deg, ${c1} 0%, ${c1}cc 45%, ${c2} 100%)` }}>
        <div className="fj-identite">
          {equipe && <Logo equipe={equipe} taille={72} />}
          <div>
            <div className="fj-surtitre">Retraité · {j?.poste ?? ''}</div>
            <h1 className="fj-nom">{r.nom}</h1>
            <div className="fj-bio">
              {j && (
                <>
                  {drapeau(j.pays ?? 'US')} {j.pays ? nomPays(j.pays) : ''} · {(j.taille / 100).toFixed(2).replace('.', ',')} m ·{' '}
                </>
              )}
              Retraite en {nomSaison(r.saison)}, à {r.age} ans
              {equipe && ` · dernier club : ${equipe.ville} ${equipe.nom}`}
            </div>
            {rc && <div className="fj-bio">{rc.resume}</div>}
          </div>
        </div>
        <div className="fj-notes">
          <div className="fj-rond">
            <Note valeur={r.general} />
            <span>Note finale</span>
          </div>
        </div>
      </section>

      <div className="deux-colonnes">
        <Carte titre="Aujourd’hui">
          {rc ? (
            <>
              <p>
                <strong>{rc.poste ? rc.poste.libelle : rc.attente !== undefined ? 'Profite de sa retraite' : 'Sans poste pour le moment'}</strong>
                {rc.poste?.depuis ? <span className="sous-titre"> (depuis {nomSaison(rc.poste.depuis)})</span> : null}
              </p>
              <p className="sous-titre">
                Voie : {LIBELLE_VOIE[rc.voie]} · talent dans son nouveau métier : {rc.note}
              </p>
              <ul className="liste-simple">
                {[...rc.historique].reverse().map((h, i) => (
                  <li key={i}>
                    <span className="sous-titre">{nomSaison(h.saison)}</span> · {h.texte}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="sous-titre">A quitté le monde du basket.</p>
          )}
          {gm && (
            <p>
              🏢 GM des <NomEquipe id={gm[0]} /> depuis {nomSaison(gm[1].depuis)}.
            </p>
          )}
        </Carte>
        <Carte titre="Palmarès">
          {palmares.groupes.length === 0 && palmares.avantPartie.length === 0 && <p className="sous-titre">Pas de récompense majeure.</p>}
          <div className="palmares-liste">
            {palmares.groupes.map((g) => (
              <div key={g.cle} className="palmares-ligne">
                <span className="palmares-icone">{g.icone}</span>
                <span className="palmares-nombre">{g.details.length > 1 ? `${g.details.length}×` : ''}</span>
                <span>
                  <strong>{g.libelle}</strong> <span className="sous-titre">{g.details.join(', ')}</span>
                </span>
              </div>
            ))}
          </div>
          {palmares.avantPartie.length > 0 && (
            <p className="sous-titre palmares-avant">
              Avant la partie : {palmares.avantPartie.map((x) => `${x.n > 1 ? `${x.n}× ` : ''}${x.libelle}`).join(' · ')}
            </p>
          )}
          {clubs.length > 0 && (
            <>
              <h4 style={{ margin: '12px 0 6px' }}>Clubs</h4>
              <ul className="liste-simple">
                {clubs.map((c) => (
                  <li key={c.equipeId + c.debut}>
                    <NomEquipe id={c.equipeId} />{' '}
                    <span className="sous-titre">
                      {nomSaison(c.debut)}
                      {c.fin !== c.debut ? ` → ${nomSaison(c.fin)}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Carte>
      </div>

      {coach && (
        <Carte titre="Carrière de coach">
          {(() => {
            const b = bilanCarriere(coach);
            return (
              <p>
                {coach.equipeId ? (
                  <>
                    Head coach des <NomEquipe id={coach.equipeId} />.{' '}
                  </>
                ) : (
                  'Sans banc actuellement. '
                )}
                {b.saisons} saison{b.saisons > 1 ? 's' : ''} · {b.v} V – {b.d} D · {b.titres} titre{b.titres > 1 ? 's' : ''}
              </p>
            );
          })()}
          {coach.saisons.length > 0 && (
            <div className="table-defile">
              <table>
                <thead>
                  <tr>
                    <th className="gauche">Saison</th>
                    <th className="gauche">Équipe</th>
                    <th>Bilan</th>
                    <th className="gauche">Résultat</th>
                  </tr>
                </thead>
                <tbody>
                  {[...coach.saisons].reverse().map((s) => (
                    <tr key={s.saison + s.equipeId}>
                      <td className="gauche">{nomSaison(s.saison)}</td>
                      <td className="gauche">
                        <NomEquipe id={s.equipeId} court />
                      </td>
                      <td>
                        {s.v}-{s.d}
                      </td>
                      <td className="gauche">{s.resultat}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Carte>
      )}

      <Carte titre="Carrière de joueur">
        {mj > 0 && (
          <p className="sous-titre" style={{ marginTop: 0 }}>
            Dans la partie : {mj} matchs · {Math.round(tot('pts')).toLocaleString('fr-FR')} points · {Math.round(tot('reb')).toLocaleString('fr-FR')} rebonds ·{' '}
            {Math.round(tot('ast')).toLocaleString('fr-FR')} passes
          </p>
        )}
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Saison</th>
                <th className="gauche">Club</th>
                <th>MJ</th>
                <th>Min</th>
                <th>Pts</th>
                <th>Rbd</th>
                <th>Pd</th>
                <th>Int</th>
                <th>Ctr</th>
                <th>TR%</th>
                <th>3P%</th>
                <th className="masque-mobile">Playoffs</th>
              </tr>
            </thead>
            <tbody>
              {[...carriere].reverse().map((l) => (
                <tr key={l.saison + l.equipeId}>
                  <td className="gauche">{nomSaison(l.saison)}</td>
                  <td className="gauche">
                    <NomEquipe id={l.equipeId} court />
                  </td>
                  <td>{l.mj}</td>
                  <td>{f1(l.min)}</td>
                  <td>{f1(l.pts)}</td>
                  <td>{f1(l.reb)}</td>
                  <td>{f1(l.ast)}</td>
                  <td>{f1(l.stl)}</td>
                  <td>{f1(l.blk)}</td>
                  <td>{pct(l.fgPct)}</td>
                  <td>{pct(l.tpPct)}</td>
                  <td className="masque-mobile sous-titre">{l.po ? `${l.po.mj} m · ${f1(l.po.pts)} pts` : '–'}</td>
                </tr>
              ))}
              {j && !j.classe && (
                <tr>
                  <td className="gauche sous-titre">Avant la partie</td>
                  <td className="gauche sous-titre">moyennes réelles</td>
                  <td>–</td>
                  <td>{f1(j.reference.min)}</td>
                  <td>{f1(j.reference.pts)}</td>
                  <td>{f1(j.reference.reb)}</td>
                  <td>{f1(j.reference.pas)}</td>
                  <td>{f1(j.reference.int)}</td>
                  <td>{f1(j.reference.ctr)}</td>
                  <td>{f1(j.reference.fg)}</td>
                  <td>{j.reference.pct3 ? f1(j.reference.pct3) : '–'}</td>
                  <td className="masque-mobile">–</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Carte>
    </div>
  );
}
