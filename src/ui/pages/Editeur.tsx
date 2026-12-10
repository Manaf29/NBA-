// Éditeur de notes, ouvert depuis l'écran d'accueil, AVANT de lancer une partie.
// Les retouches sont gardées dans le navigateur et appliquées à chaque nouvelle partie.

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { chargerJoueurs, EQUIPES_SOURCE } from '../../moteur/donnees';
import { appliquerAjustement, fixerAttribut, fixerGeneral, fixerPotentiel, generalCalcule } from '../../moteur/editeur';
import { ATTRIBUTS, attributsCles, poidsAttribut } from '../../moteur/notes';
import { ARCHETYPES, archetypeAuto, profilJoueur } from '../../moteur/profils';
import type { Joueur } from '../../moteur/types';
import { chargerAjustements, sauvegarderAjustements } from '../../sauvegarde/db';
import { ChampNote } from '../ChampNote';
import { Logo } from '../commun';
import { lireJson, memoriser, origine, reinitialiser, telechargerJson } from '../edition';
import { partagerFichier } from '../fichier';

const TOUTE_LA_LIGUE = '*';
const sansAccents = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function estModifie(j: Joueur): boolean {
  const o = origine(j.id);
  if (!o) return false;
  return !!j.archetype || j.general !== o.general || j.potentiel !== o.potentiel || ATTRIBUTS.some(({ cle }) => o.attributs[cle] !== j.attributs[cle]);
}

function SelectArchetype({ joueur, onChange }: { joueur: Joueur; onChange: (a: string | undefined) => void }) {
  return (
    <select className="saisie" value={joueur.archetype ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
      <option value="">Auto : {archetypeAuto(joueur)}</option>
      {ARCHETYPES.map((a) => (
        <option key={a} value={a}>
          {a}
        </option>
      ))}
    </select>
  );
}

/** Panneau détaillé d'un joueur : les 20 attributs et son profil. */
function DetailJoueur({ j, changer }: { j: Joueur; changer: (action: () => void) => void }) {
  const groupes = [...new Set(ATTRIBUTS.map((a) => a.groupe))];
  const profil = profilJoueur(j);
  const cles = attributsCles(j.poste, 6);
  const calculee = generalCalcule(j);
  return (
    <div style={{ display: 'grid', gap: 10, padding: '6px 0 12px' }}>
      <div className="carte" style={{ background: 'var(--carte-2)' }}>
        <h3 style={{ marginTop: 0 }}>Attributs clés pour un {j.poste} : ce sont eux qui font la note générale</h3>
        <div className="attributs">
          {cles.map((c) => (
            <div key={c} className="attribut-edit">
              <span>
                {ATTRIBUTS.find((a) => a.cle === c)!.nom} <span className="sous-titre">({poidsAttribut(j.poste, c)} %)</span>
              </span>
              <ChampNote valeur={j.attributs[c]} onChange={(x) => changer(() => fixerAttribut(j, c, x))} />
            </div>
          ))}
        </div>
        <p className="sous-titre" style={{ marginBottom: 0 }}>
          Note calculée depuis les attributs : <strong style={{ color: 'var(--texte)' }}>{calculee}</strong>
          {j.generalManuel && calculee !== j.general && ` (note affichée fixée à la main : ${j.general})`}. Monte ou baisse un attribut et la note générale
          bouge avec. Le % indique combien l'attribut compte dans la note à ce poste. La note tient aussi compte des vraies stats du joueur (production,
          minutes).
        </p>
      </div>
      <div className="sous-titre">
        <strong style={{ color: 'var(--texte)' }}>{profil.archetype}</strong> · profil {profil.style.toLowerCase()}
        {profil.etiquettes.length > 0 && ` · ${profil.etiquettes.join(', ')}`}
        <br />
        {profil.description}
      </div>
      <h3 style={{ margin: '4px 0' }}>Tous les attributs</h3>
      <div className="attributs">
        {groupes.map((g) => (
          <div key={g}>
            <h3>{g}</h3>
            {ATTRIBUTS.filter((a) => a.groupe === g).map((a) => (
              <div key={a.cle} className="attribut-edit">
                <span>{a.nom}</span>
                <ChampNote valeur={j.attributs[a.cle]} onChange={(x) => changer(() => fixerAttribut(j, a.cle, x))} />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div>
        <button
          className="btn"
          title="La note générale redevient celle calculée à partir des attributs"
          onClick={() =>
            changer(() => {
              delete j.generalManuel;
              j.general = generalCalcule(j);
              if (j.potentiel < j.general) j.potentiel = j.general;
            })
          }
        >
          Recalculer la note générale depuis les attributs
        </button>
      </div>
    </div>
  );
}

export function Editeur({ onRetour }: { onRetour: () => void }) {
  const [joueurs, setJoueurs] = useState<Joueur[] | null>(null);
  const [version, setVersion] = useState(0);
  const [equipe, setEquipe] = useState(TOUTE_LA_LIGUE);
  const [recherche, setRecherche] = useState('');
  const [suivre, setSuivre] = useState(true);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const fichier = useRef<HTMLInputElement>(null);

  // Les joueurs tels qu'ils seront dans ta prochaine partie : notes calculées + tes retouches.
  const recharger = async () => {
    const aj = await chargerAjustements();
    const js = chargerJoueurs();
    for (const j of js) if (aj[j.id]) appliquerAjustement(j, aj[j.id]);
    setJoueurs(js);
    setVersion((v) => v + 1);
  };
  useEffect(() => {
    recharger().catch((e) => setMessage(String(e.message ?? e)));
  }, []);

  const liste = useMemo(() => {
    if (!joueurs) return [];
    const r = sansAccents(recherche.trim());
    let l = joueurs;
    if (r) l = l.filter((j) => sansAccents(j.nom).includes(r));
    else if (equipe !== TOUTE_LA_LIGUE) l = l.filter((j) => j.equipeId === equipe);
    l = [...l].sort((a, b) => b.general - a.general);
    return r || equipe !== TOUTE_LA_LIGUE ? l : l.slice(0, 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joueurs, version, equipe, recherche]);

  const nbModifies = useMemo(() => (joueurs ?? []).filter(estModifie).length, [joueurs, version]);

  const changer = async (j: Joueur, action: () => void) => {
    action();
    setVersion((v) => v + 1);
    await memoriser([j]);
  };

  const importer = async (f: File) => {
    try {
      const aj = await lireJson(f);
      const actuels = await chargerAjustements();
      let n = 0;
      for (const [id, a] of Object.entries(aj)) {
        if (!origine(id)) continue;
        actuels[id] = a;
        n++;
      }
      await sauvegarderAjustements(actuels);
      await recharger();
      setMessage(`${n} joueur(s) mis à jour depuis le fichier.`);
    } catch (e) {
      setMessage(`Import impossible : ${(e as Error).message}`);
    }
  };

  const toutReinitialiser = async () => {
    if (!confirm('Remettre toutes les notes sur les valeurs calculées depuis les stats ? Tes retouches seront perdues.')) return;
    await sauvegarderAjustements({});
    await recharger();
    setMessage('Toutes les notes sont revenues aux valeurs calculées.');
  };

  const avecEquipe = !!recherche || equipe === TOUTE_LA_LIGUE;

  return (
    <div className="accueil" style={{ maxWidth: 1200 }}>
      <div className="ligne-actions" style={{ marginBottom: 12 }}>
        <button className="btn btn-principal" onClick={onRetour}>
          ← Retour à l'accueil
        </button>
      </div>
      <section className="carte" style={{ marginBottom: 16 }}>
        <h2>Éditeur de notes</h2>
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Pas d'accord avec une note ? Change-la ici avant de lancer ta partie. Tes retouches sont enregistrées tout de suite et s'appliquent à{' '}
          <strong>toutes tes nouvelles parties</strong> (une partie déjà commencée garde ses notes). Clique sur un joueur pour régler ses attributs un par un
          (tir à 3 pts, défense, rebond…).
        </p>
        <div className="ligne-actions" style={{ flexWrap: 'wrap' }}>
          <select className="btn" value={equipe} onChange={(e) => setEquipe(e.target.value)}>
            <option value={TOUTE_LA_LIGUE}>Toute la ligue (top 100)</option>
            {[...EQUIPES_SOURCE]
              .sort((a, b) => a.ville.localeCompare(b.ville))
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.ville} {e.nom}
                </option>
              ))}
          </select>
          <input className="saisie" placeholder="Chercher un joueur…" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
          <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="checkbox" checked={suivre} onChange={(e) => setSuivre(e.target.checked)} />
            Les attributs suivent la note générale
          </label>
        </div>
        <p className="sous-titre">
          Case cochée : quand tu montes la note générale, les attributs de jeu montent aussi, donc le joueur joue vraiment mieux en match. Décochée : seule la
          note affichée change.
        </p>
        <div className="ligne-actions" style={{ flexWrap: 'wrap' }}>
          <button
            className="btn"
            onClick={async () => {
              const r = await telechargerJson('notes-nba-gm.json', await chargerAjustements());
              if (r.partage) {
                if (confirm(`${r.message}\n\nLe partager maintenant (Drive, WhatsApp…) ?`))
                  await partagerFichier(r.partage, 'notes-nba-gm.json').catch(() => undefined);
              } else if (!r.ok) alert(r.message);
            }}
          >
            Exporter mes notes
          </button>
          <button className="btn" onClick={() => fichier.current?.click()}>
            Importer un fichier
          </button>
          <button className="btn" onClick={toutReinitialiser}>
            Tout réinitialiser
          </button>
          <span className="sous-titre">{nbModifies} joueur(s) retouché(s)</span>
          <input
            ref={fichier}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importer(f);
              e.target.value = '';
            }}
          />
        </div>
        {message && <p className="sous-titre">{message}</p>}
      </section>
      <section className="carte">
        {!joueurs ? (
          <div className="vide">Chargement…</div>
        ) : (
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Joueur</th>
                  {avecEquipe && <th className="gauche">Équipe</th>}
                  <th>Poste</th>
                  <th>Âge</th>
                  <th>Note</th>
                  <th>Potentiel</th>
                  <th className="gauche">Profil</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {liste.map((j) => {
                  const modif = estModifie(j);
                  const eq = EQUIPES_SOURCE.find((e) => e.id === j.equipeId)!;
                  return (
                    <Fragment key={j.id}>
                      <tr>
                        <td className="gauche">
                          <button className="btn-lien" onClick={() => setOuvert(ouvert === j.id ? null : j.id)}>
                            {ouvert === j.id ? '▾' : '▸'} {j.nom}
                          </button>{' '}
                          {j.rookie && <span className="badge">R</span>} {modif && <span className="modifie">● retouché</span>}
                        </td>
                        {avecEquipe && (
                          <td className="gauche">
                            <span className="equipe-nom">
                              <Logo equipe={eq} taille={22} /> <span className="masque-mobile">{eq.nom}</span>
                            </span>
                          </td>
                        )}
                        <td>{j.poste}</td>
                        <td>{j.age}</td>
                        <td>
                          <ChampNote valeur={j.general} min={35} onChange={(v) => changer(j, () => fixerGeneral(j, v, suivre))} />
                        </td>
                        <td>
                          <ChampNote valeur={j.potentiel} min={35} onChange={(v) => changer(j, () => fixerPotentiel(j, v))} />
                        </td>
                        <td className="gauche">
                          <SelectArchetype
                            joueur={j}
                            onChange={(a) =>
                              changer(j, () => {
                                if (a) j.archetype = a;
                                else delete j.archetype;
                              })
                            }
                          />
                        </td>
                        <td>
                          {modif && (
                            <button className="btn" title="Revenir aux notes calculées" onClick={() => changer(j, () => reinitialiser(j))}>
                              ↺
                            </button>
                          )}
                        </td>
                      </tr>
                      {ouvert === j.id && (
                        <tr>
                          <td colSpan={avecEquipe ? 8 : 7} className="gauche" style={{ whiteSpace: 'normal' }}>
                            <DetailJoueur j={j} changer={(action) => changer(j, action)} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
