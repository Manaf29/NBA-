import { LIGUE_DEV } from '../../moteur/marque';
import { useState } from 'react';
import { joueursDisponibles } from '../../moteur/saison';
import {
  EXPLICATIONS,
  LIBELLES,
  TACTIQUE_DEFAUT,
  sommeMinutes,
  tactiqueAuto,
  type Rythme,
  type SystemeAttaque,
  type SystemeDefense,
  type Tactique,
  type Volume3,
} from '../../moteur/tactiques';
import { choisirCinq } from '../../moteur/match';
import { Carte, NomJoueur, Note, useJeu } from '../commun';
import { PlansTactiques } from '../PlansTactiques';

export function TactiqueVue() {
  const { ligue, actualiser } = useJeu();
  const moi = ligue.equipeJoueur;
  const effectifComplet = Object.values(ligue.joueurs).filter((j) => j.equipeId === moi);
  // Les joueurs envoyés en G-League jouent avec l'équipe affiliée : ils n'apparaissent plus ici jusqu'à leur rappel.
  const enGLeague = effectifComplet.filter((j) => j.gLeague);
  const joueurs = effectifComplet.filter((j) => !j.gLeague).sort((a, b) => b.general - a.general);
  const dispo = joueursDisponibles(ligue, moi);
  const conseil = tactiqueAuto(dispo);
  const t: Tactique = ligue.tactiques?.[moi] ?? { ...conseil };
  const perso = !!ligue.tactiques?.[moi];

  const enregistrer = async (n: Tactique | null) => {
    ligue.tactiques ??= {};
    if (n) ligue.tactiques[moi] = n;
    else delete ligue.tactiques[moi];
    await actualiser();
  };
  const changer = (p: Partial<Tactique>) => enregistrer({ ...t, ...p });

  const present = (id: string) => joueurs.some((j) => j.id === id);
  const cinqChoisi = t.cinq?.filter(present);
  const cinq = cinqChoisi?.length ? cinqChoisi : choisirCinq(dispo).map((j) => j.id);
  const minutes = Object.fromEntries(Object.entries(t.minutes ?? {}).filter(([id]) => present(id)));
  const totalMinutes = sommeMinutes(minutes);
  const fin = (t.finDeMatch ?? []).filter(present);
  // Titulaires d'abord, puis les remplaçants par minutes jouées (sans réglage : par note, comme la rotation du staff).
  const parMinutes = (a: (typeof joueurs)[number], b: (typeof joueurs)[number]) => (minutes[b.id] ?? -1) - (minutes[a.id] ?? -1) || b.general - a.general;
  const ordreRotation = [...joueurs.filter((j) => cinq.includes(j.id)).sort(parMinutes), ...joueurs.filter((j) => !cinq.includes(j.id)).sort(parMinutes)];

  const basculer = (liste: string[], id: string, max: number) =>
    liste.includes(id) ? liste.filter((x) => x !== id) : liste.length < max ? [...liste, id] : liste;

  const Choix = <K extends string>({
    titre,
    valeur,
    options,
    onChange,
  }: {
    titre: string;
    valeur: K;
    options: Record<K, string>;
    onChange: (v: K) => void;
  }) => (
    <label className="champ-tactique">
      <span>{titre}</span>
      <select className="btn" value={valeur} onChange={(e) => onChange(e.target.value as K)}>
        {(Object.keys(options) as K[]).map((k) => (
          <option key={k} value={k}>
            {options[k]}
          </option>
        ))}
      </select>
      {EXPLICATIONS[valeur] && <small className="sous-titre">{EXPLICATIONS[valeur]}</small>}
    </label>
  );

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="tac-haut">
        <Carte titre="Cinq de départ et minutes">
          <p className="sous-titre" style={{ marginTop: 0 }}>
            Clique sur un titulaire puis sur un remplaçant pour les échanger. Règle les minutes avec − et +.
          </p>
          <Terrain
            joueurs={joueurs}
            cinq={t.cinqOrdonne ? cinq : ordonnerParPoste(cinq, joueurs)}
            minutes={minutes}
            setCinq={(c) => changer({ cinq: c, cinqOrdonne: true })}
            setMinutes={(m) => changer({ minutes: Object.keys(m).length ? m : undefined })}
          />
          <p className="sous-titre">
            Total des minutes saisies : {totalMinutes} / 240 {totalMinutes && totalMinutes !== 240 ? '(ramené à 240 en match)' : ''}
          </p>
        </Carte>
        <Carte titre="Tactique de l'équipe">
          <p className="sous-titre" style={{ marginTop: 0 }}>
            {perso ? 'Appliquée à chaque match.' : 'Automatique : ton staff décide. Change un réglage pour prendre la main.'}
          </p>
          <div className="tac-reglages">
            <Choix<Rythme> titre="Rythme" valeur={t.rythme} options={LIBELLES.rythme} onChange={(v) => changer({ rythme: v })} />
            <Choix<SystemeAttaque> titre="Attaque" valeur={t.attaque} options={LIBELLES.attaque} onChange={(v) => changer({ attaque: v })} />
            <Choix<Volume3> titre="Tirs à 3 pts" valeur={t.volume3} options={LIBELLES.volume3} onChange={(v) => changer({ volume3: v })} />
            <Choix<SystemeDefense> titre="Défense" valeur={t.defense} options={LIBELLES.defense} onChange={(v) => changer({ defense: v })} />
            <label className="champ-tactique">
              <span>Prise à deux</span>
              <select className="btn" value={t.priseADeux ? 'oui' : 'non'} onChange={(e) => changer({ priseADeux: e.target.value === 'oui' })}>
                <option value="non">Non</option>
                <option value="oui">Oui</option>
              </select>
              <small className="sous-titre">{EXPLICATIONS.priseADeux}</small>
            </label>
          </div>
          <p className="sous-titre">
            Conseil du staff : rythme {LIBELLES.rythme[conseil.rythme].toLowerCase()}, attaque {LIBELLES.attaque[conseil.attaque].toLowerCase()}, volume à 3 pts{' '}
            {LIBELLES.volume3[conseil.volume3].toLowerCase()}.
          </p>
          <div className="ligne-actions">
            <button className="btn" onClick={() => enregistrer({ ...TACTIQUE_DEFAUT, ...conseil, cinq: t.cinq, minutes: t.minutes, finDeMatch: t.finDeMatch })}>
              Appliquer le conseil du staff
            </button>
            {perso && (
              <button className="btn" onClick={() => enregistrer(null)}>
                Tout repasser en automatique
              </button>
            )}
          </div>
        </Carte>
      </div>
      <div className="tac-bas">
        <PlansTactiques tactique={t} />
        <Carte titre="Rotation">
          <p className="sous-titre">
            Sans minutes saisies, le staff décide. Coche aussi tes 5 joueurs de fin de match serrée. Un titulaire blessé est remplacé automatiquement.
          </p>
          <div className="table-defile">
            <table className="tac-rotation">
              <thead>
                <tr>
                  <th className="gauche">Joueur</th>
                  <th>Poste</th>
                  <th>Note</th>
                  <th>Titulaire</th>
                  <th>Minutes</th>
                  <th>Fin de match</th>
                </tr>
              </thead>
              <tbody>
                {ordreRotation.map((j) => (
                  <tr key={j.id}>
                    <td className="gauche">
                      <NomJoueur id={j.id} /> {j.blessure && <span className="badge rouge">Blessé</span>}
                    </td>
                    <td>{j.poste}</td>
                    <td>
                      <Note valeur={j.general} />
                    </td>
                    <td>
                      <input type="checkbox" checked={cinq.includes(j.id)} onChange={() => changer({ cinq: basculer(cinq, j.id, 5) })} />
                    </td>
                    <td>
                      <input
                        className="saisie"
                        type="number"
                        min={0}
                        max={48}
                        style={{ width: 64 }}
                        value={minutes[j.id] ?? ''}
                        placeholder="auto"
                        onChange={(e) => {
                          const m = { ...minutes };
                          const v = e.target.value === '' ? NaN : Math.max(0, Math.min(48, Number(e.target.value)));
                          if (Number.isNaN(v)) delete m[j.id];
                          else m[j.id] = v;
                          changer({ minutes: Object.keys(m).length ? m : undefined });
                        }}
                      />
                    </td>
                    <td>
                      <input type="checkbox" checked={fin.includes(j.id)} onChange={() => changer({ finDeMatch: basculer(fin, j.id, 5) })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="sous-titre">
            {enGLeague.length > 0 && (
              <>
                En {LIGUE_DEV} (non disponibles jusqu’à leur rappel) : {enGLeague.map((j) => j.nom).join(', ')}.
                <br />
              </>
            )}
            Titulaires : {cinq.length}/5 · Fin de match : {fin.length}/5{t.minutes ? ` · Minutes saisies : ${totalMinutes} (ramenées à 240)` : ''}
          </p>
          {t.minutes && (
            <button className="btn" onClick={() => changer({ minutes: undefined })}>
              Minutes automatiques
            </button>
          )}
        </Carte>
      </div>
    </div>
  );
}

const ORDRE_POSTES = ['PG', 'SG', 'SF', 'PF', 'C'];

/** Place chaque titulaire au poste du terrain qui lui correspond le mieux (meneur en meneur, pivot en pivot…). */
export function ordonnerParPoste(cinq: string[], joueurs: JoueurTerrain[]): string[] {
  const reste = cinq.map((id) => joueurs.find((j) => j.id === id)).filter((j): j is JoueurTerrain => !!j);
  const ordre: string[] = [];
  for (let slot = 0; slot < 5 && reste.length; slot++) {
    reste.sort((a, b) => Math.abs(ORDRE_POSTES.indexOf(a.poste) - slot) - Math.abs(ORDRE_POSTES.indexOf(b.poste) - slot) || b.general - a.general);
    ordre.push(reste.shift()!.id);
  }
  return ordre;
}

const POSTES_TERRAIN = [
  { lib: 'Meneur', x: 50, y: 84 },
  { lib: 'Arrière', x: 19, y: 60 },
  { lib: 'Ailier', x: 81, y: 60 },
  { lib: 'Ailier fort', x: 26, y: 21 },
  { lib: 'Pivot', x: 74, y: 21 },
];

/** « Giannis Antetokounmpo » → « G. Antetokounmpo » : tient dans une case du terrain. */
const nomCourt = (nom: string) => nom.replace(/^(\S)\S*\s+(?=\S)/, '$1. ');

type JoueurTerrain = { id: string; nom: string; poste: string; general: number; blessure?: unknown };

/** Le terrain : les 5 titulaires à leur poste, le banc en dessous, minutes réglables. */
function Terrain({
  joueurs,
  cinq,
  minutes,
  setCinq,
  setMinutes,
}: {
  joueurs: JoueurTerrain[];
  cinq: string[];
  minutes: Record<string, number>;
  setCinq: (c: string[]) => void;
  setMinutes: (m: Record<string, number>) => void;
}) {
  const [sel, setSel] = useState<{ slot?: number; banc?: string } | null>(null);
  const parId = Object.fromEntries(joueurs.map((j) => [j.id, j]));
  // Remplaçants classés par minutes (les plus utilisés d'abord) ; sans minutes réglées : l'ordre de rotation du staff (note).
  const banc = joueurs.filter((j) => !cinq.includes(j.id)).sort((a, b) => (minutes[b.id] ?? -1) - (minutes[a.id] ?? -1) || b.general - a.general);
  const placer = (slot: number, id: string) => {
    const c = [...cinq];
    const ancien = c.indexOf(id);
    if (ancien >= 0) [c[ancien], c[slot]] = [c[slot], c[ancien]];
    else c[slot] = id;
    setCinq(c);
    setSel(null);
  };
  const regler = (id: string, d: number) => {
    const base = minutes[id] ?? (cinq.includes(id) ? 32 : 14);
    setMinutes({ ...minutes, [id]: Math.max(0, Math.min(48, base + d)) });
  };
  const auto = (id: string) => {
    const m = { ...minutes };
    delete m[id];
    setMinutes(m);
  };
  const Minutes = ({ id }: { id: string }) => (
    <div className="ter-min" onClick={(e) => e.stopPropagation()}>
      <button onClick={() => regler(id, -2)}>−</button>
      <span title="Double-clic : automatique" onDoubleClick={() => auto(id)}>
        {minutes[id] !== undefined ? `${minutes[id]}′` : 'auto'}
      </span>
      <button onClick={() => regler(id, 2)}>+</button>
    </div>
  );
  return (
    <div className="ter-zone">
      <div className="ter-terrain">
        <div className="ter-raquette" />
        <div className="ter-cercle" />
        <div className="ter-trois" />
        {POSTES_TERRAIN.map((p, i) => {
          const j = parId[cinq[i]];
          const actif = sel?.slot === i;
          return (
            <div
              key={i}
              className={`ter-joueur ${actif ? 'actif' : ''}`}
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
              onClick={() => {
                if (sel?.banc) placer(i, sel.banc);
                else if (sel?.slot !== undefined && sel.slot !== i && cinq[sel.slot]) placer(i, cinq[sel.slot]);
                else setSel(actif ? null : { slot: i });
              }}
            >
              <div className="ter-poste">{p.lib}</div>
              {j ? (
                <>
                  <div className="ter-nom" title={j.nom}>
                    {nomCourt(j.nom)}
                  </div>
                  <div>
                    <Note valeur={j.general} /> {j.blessure ? <span className="ter-blesse">Blessé</span> : <span className="sous-titre">{j.poste}</span>}
                  </div>
                  <Minutes id={j.id} />
                </>
              ) : (
                <div className="sous-titre">vide</div>
              )}
            </div>
          );
        })}
      </div>
      <div className="ter-banc">
        <div className="sous-titre">Banc</div>
        {banc.map((j) => (
          <div
            key={j.id}
            className={`ter-remplacant ${sel?.banc === j.id ? 'actif' : ''}`}
            onClick={() => (sel?.slot !== undefined ? placer(sel.slot, j.id) : setSel(sel?.banc === j.id ? null : { banc: j.id }))}
          >
            <Note valeur={j.general} />
            <span className="ter-nom" title={j.nom}>
              {nomCourt(j.nom)}
            </span>
            {j.blessure ? <span className="ter-blesse">Blessé</span> : <span className="sous-titre">{j.poste}</span>}
            <Minutes id={j.id} />
          </div>
        ))}
      </div>
    </div>
  );
}
