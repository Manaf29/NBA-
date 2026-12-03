import { useState } from 'react';
import { fixerAttribut, fixerGeneral, fixerPotentiel, generalCalcule } from '../../moteur/editeur';
import { ATTRIBUTS } from '../../moteur/notes';
import { profilJoueur } from '../../moteur/profils';
import { libelleRecompense } from '../../moteur/recompenses';
import { nomSaison } from '../../moteur/saison';
import { moyennes } from '../../moteur/stats';
import type { Joueur } from '../../moteur/types';
import { ChampNote } from '../ChampNote';
import { Carte, NomEquipe, Note, couleurNote, dateSaison, f1, pct, useJeu } from '../commun';
import { memoriser, reinitialiser } from '../edition';
import { estModifie, SelectArchetype } from './Editeur';

const COULEUR_STYLE: Record<string, string> = { Offensif: 'orange', Défensif: 'vert', Équilibré: '' };

function salaire(s?: number): string {
  if (!s) return '–';
  return s >= 1e6 ? `${(s / 1e6).toFixed(1).replace('.', ',')} M$` : `${Math.round(s / 1000)} k$`;
}

function nomPays(code: string): string {
  try {
    return new Intl.DisplayNames(['fr'], { type: 'region' }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

function Bio({ j }: { j: Joueur }) {
  const elems: string[] = [];
  if (j.rookie) elems.push('Rookie');
  else if (j.experience !== undefined) elems.push(j.experience <= 1 ? `${j.experience} an d'expérience` : `${j.experience} ans d'expérience`);
  if (j.draft) elems.push(`Draft ${j.draft.annee} : ${j.draft.choix === 1 ? '1er' : `${j.draft.choix}e`} choix`);
  else if (j.experience !== undefined) elems.push('Non drafté');
  if (j.formation) elems.push(j.formation);
  if (j.pays) elems.push(nomPays(j.pays));
  if (j.salaire) elems.push(`Salaire 2026-27 : ${salaire(j.salaire)}`);
  return elems.length ? <div className="sous-titre">{elems.join(' · ')}</div> : null;
}

export function FicheJoueur({ id }: { id: string }) {
  const { ligue, modifier } = useJeu();
  const [edition, setEdition] = useState(false);
  const [suivre, setSuivre] = useState(true);
  const j = ligue.joueurs[id];
  if (!j) return <div className="vide">Joueur introuvable.</div>;
  const profil = profilJoueur(j);
  const modif = estModifie(j);
  const prix = ligue.recompenses.filter((r) => r.joueurId === id);
  const ladders = ligue.ladders.filter((l) => l.entrees.some((e) => e.joueurId === id));
  const changer = async (action: () => void) => {
    action();
    await memoriser([j]);
    await modifier();
  };
  const groupes = [...new Set(ATTRIBUTS.map((a) => a.groupe))];
  const saison = ligue.stats.saison[id] ? moyennes(ligue.stats.saison[id]) : null;
  const po = ligue.stats.playoffs[id] ? moyennes(ligue.stats.playoffs[id]) : null;
  const r = j.reference;

  const ligneStats = (titre: string, m: ReturnType<typeof moyennes> | null) =>
    m && (
      <tr>
        <td className="gauche">{titre}</td>
        <td>{m.mj}</td>
        <td>{f1(m.min)}</td>
        <td>{f1(m.pts)}</td>
        <td>{f1(m.reb)}</td>
        <td>{f1(m.ast)}</td>
        <td>{f1(m.stl)}</td>
        <td>{f1(m.blk)}</td>
        <td>{f1(m.tov)}</td>
        <td>{pct(m.fgPct)}</td>
        <td>{pct(m.tpPct)}</td>
        <td>{pct(m.ftPct)}</td>
      </tr>
    );

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h1 style={{ margin: 0 }}>{j.nom}</h1>
            <div className="sous-titre" style={{ marginBottom: 6 }}>
              {j.poste} · {j.age} ans · {(j.taille / 100).toFixed(2).replace('.', ',')} m
            </div>
            <NomEquipe id={j.equipeId} />
            <div style={{ marginTop: 6 }}>
              <Bio j={j} />
            </div>
          </div>
          <div className="stat-cle">
            <div>
              <strong>
                <Note valeur={j.general} />
              </strong>
              <span>Note générale</span>
            </div>
            <div>
              <strong>
                <Note valeur={j.potentiel} />
              </strong>
              <span>Potentiel</span>
            </div>
            <div>
              <strong>{j.forme > 0 ? '+' : ''}{f1(j.forme)}</strong>
              <span>Forme</span>
            </div>
            <div>
              <strong>{Math.round(j.moral)}</strong>
              <span>Moral</span>
            </div>
          </div>
        </div>
        {j.blessure && (
          <p>
            <span className="badge rouge">Blessé</span> {j.blessure.nom}, encore {j.blessure.joursRestants} jour(s).
          </p>
        )}
      </Carte>
      <Carte titre="Profil de jeu">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: 18 }}>{profil.archetype}</strong>
          <span className={`badge ${COULEUR_STYLE[profil.style]}`}>Profil {profil.style.toLowerCase()}</span>
          {j.archetype && <span className="modifie">choisi à la main</span>}
        </div>
        {profil.etiquettes.length > 0 && (
          <div className="etiquettes">
            {profil.etiquettes.map((e) => (
              <span key={e} className="badge">
                {e}
              </span>
            ))}
          </div>
        )}
        <p style={{ marginBottom: 0 }}>{profil.description}</p>
      </Carte>
      <Carte
        titre="Attributs"
        actions={
          <button className={`btn ${edition ? 'btn-principal' : ''}`} onClick={() => setEdition(!edition)}>
            {edition ? 'Terminé' : 'Modifier les notes'}
          </button>
        }
      >
        {edition && (
          <div className="carte" style={{ background: 'var(--carte-2)', marginBottom: 14, display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
              <span>
                Note générale <ChampNote valeur={j.general} min={35} onChange={(v) => changer(() => fixerGeneral(j, v, suivre))} />
              </span>
              <span>
                Potentiel <ChampNote valeur={j.potentiel} min={35} onChange={(v) => changer(() => fixerPotentiel(j, v))} />
              </span>
              <span>
                Profil{' '}
                <SelectArchetype
                  joueur={j}
                  onChange={(a) =>
                    changer(() => {
                      if (a) j.archetype = a;
                      else delete j.archetype;
                    })
                  }
                />
              </span>
            </div>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input type="checkbox" checked={suivre} onChange={(e) => setSuivre(e.target.checked)} />
              Quand je change la note générale, les attributs de jeu suivent (le joueur joue vraiment mieux ou moins bien)
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                className="btn"
                title="La note générale redevient celle calculée à partir des attributs ci-dessous"
                onClick={() =>
                  changer(() => {
                    delete j.generalManuel;
                    j.general = generalCalcule(j);
                    if (j.potentiel < j.general) j.potentiel = j.general;
                  })
                }
              >
                Recalculer la note depuis les attributs
              </button>
              {modif && (
                <button className="btn" onClick={() => changer(() => reinitialiser(j))}>
                  Réinitialiser ce joueur
                </button>
              )}
            </div>
            <span className="sous-titre">Tes retouches sont sauvegardées et reprises dans tes prochaines parties.</span>
          </div>
        )}
        <div className="attributs">
          {groupes.map((g) => (
            <div key={g}>
              <h3>{g}</h3>
              {ATTRIBUTS.filter((a) => a.groupe === g).map((a) => {
                const v = j.attributs[a.cle];
                if (edition)
                  return (
                    <div key={a.cle} className="attribut-edit">
                      <span>{a.nom}</span>
                      <ChampNote valeur={v} onChange={(x) => changer(() => fixerAttribut(j, a.cle, x))} />
                    </div>
                  );
                return (
                  <div key={a.cle} className="attribut">
                    <span>{a.nom}</span>
                    <strong style={{ color: couleurNote(v), textAlign: 'right' }}>{v}</strong>
                    <div className="jauge">
                      <div style={{ width: `${v}%`, background: couleurNote(v) }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </Carte>
      <Carte titre="Statistiques">
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche"></th>
                <th>MJ</th>
                <th>Min</th>
                <th>Pts</th>
                <th>Rbd</th>
                <th>Pd</th>
                <th>Int</th>
                <th>Ctr</th>
                <th>BP</th>
                <th>TR%</th>
                <th>3P%</th>
                <th>LF%</th>
              </tr>
            </thead>
            <tbody>
              {ligneStats('Saison en cours', saison)}
              {ligneStats('Playoffs', po)}
              <tr>
                <td className="gauche sous-titre">Référence réelle</td>
                <td>–</td>
                <td>{f1(r.min)}</td>
                <td>{f1(r.pts)}</td>
                <td>{f1(r.reb)}</td>
                <td>{f1(r.pas)}</td>
                <td>{f1(r.int)}</td>
                <td>{f1(r.ctr)}</td>
                <td>{f1(r.bp)}</td>
                <td>{f1(r.fg)}</td>
                <td>{r.pct3 ? f1(r.pct3) : '–'}</td>
                <td>{f1(r.lf)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="sous-titre">La « référence réelle » correspond aux moyennes des dernières saisons qui ont servi à calculer les notes.</p>
      </Carte>
      {(prix.length > 0 || ladders.length > 0) && (
        <Carte titre="Récompenses et MVP ladder">
          {[...prix].reverse().map((r) => (
            <div key={`${r.saison}-${r.type}-${r.jour}`} className="recompense">
              <span>
                <strong>{libelleRecompense(r.type)}</strong> ({r.conference}) · {nomSaison(r.saison)}
              </span>
              <span className="sous-titre">
                {dateSaison(ligue, r.saison, r.jour)} · {f1(r.ligne.pts)} pts, {f1(r.ligne.reb)} rbd, {f1(r.ligne.ast)} pd
              </span>
            </div>
          ))}
          {ladders.length > 0 && (
            <p className="sous-titre">
              MVP ladder :{' '}
              {ladders
                .map((l) => `${l.final ? 'final' : `n°${l.numero}`} ${nomSaison(l.saison)} → ${l.entrees.find((e) => e.joueurId === id)!.rang}e`)
                .join(' · ')}
            </p>
          )}
        </Carte>
      )}
    </div>
  );
}
