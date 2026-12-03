import { useMemo, useRef, useState } from 'react';
import { appliquerAjustement, fixerGeneral, fixerPotentiel } from '../../moteur/editeur';
import { ARCHETYPES, archetypeAuto } from '../../moteur/profils';
import type { Joueur } from '../../moteur/types';
import { chargerAjustements, sauvegarderAjustements } from '../../sauvegarde/db';
import { ChampNote } from '../ChampNote';
import { Carte, NomEquipe, NomJoueur, useJeu } from '../commun';
import { lireJson, memoriser, origine, reinitialiser, telechargerJson } from '../edition';

const TOUTE_LA_LIGUE = '*';

export function estModifie(j: Joueur): boolean {
  const o = origine(j.id);
  if (!o) return false;
  return !!j.archetype || j.general !== o.general || j.potentiel !== o.potentiel || Object.keys(o.attributs).some((k) => o.attributs[k as keyof typeof o.attributs] !== j.attributs[k as keyof typeof o.attributs]);
}

export function SelectArchetype({ joueur, onChange }: { joueur: Joueur; onChange: (a: string | undefined) => void }) {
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

export function Editeur({ equipeInitiale }: { equipeInitiale: string }) {
  const { ligue, version, modifier } = useJeu();
  const [equipe, setEquipe] = useState(equipeInitiale);
  const [recherche, setRecherche] = useState('');
  const [suivre, setSuivre] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const fichier = useRef<HTMLInputElement>(null);

  const liste = useMemo(() => {
    const r = recherche.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    let l = Object.values(ligue.joueurs);
    if (r) l = l.filter((j) => j.nom.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(r));
    else if (equipe !== TOUTE_LA_LIGUE) l = l.filter((j) => j.equipeId === equipe);
    l.sort((a, b) => b.general - a.general);
    return r || equipe !== TOUTE_LA_LIGUE ? l : l.slice(0, 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ligue, version, equipe, recherche]);

  const nbModifies = useMemo(() => Object.values(ligue.joueurs).filter(estModifie).length, [ligue, version]);

  const changer = async (j: Joueur, action: () => void) => {
    action();
    await memoriser([j]);
    await modifier();
  };

  const exporter = async () => {
    telechargerJson('notes-nba-gm.json', await chargerAjustements());
  };

  const importer = async (f: File) => {
    try {
      const aj = await lireJson(f);
      const actuels = await chargerAjustements();
      let n = 0;
      for (const [id, a] of Object.entries(aj)) {
        const j = ligue.joueurs[id];
        if (!j) continue;
        reinitialiser(j);
        appliquerAjustement(j, a);
        actuels[id] = a;
        n++;
      }
      await sauvegarderAjustements(actuels);
      await modifier();
      setMessage(`${n} joueur(s) mis à jour depuis le fichier.`);
    } catch (e) {
      setMessage(`Import impossible : ${(e as Error).message}`);
    }
  };

  const toutReinitialiser = async () => {
    if (!confirm('Remettre toutes les notes sur les valeurs calculées depuis les stats ? Tes retouches seront perdues.')) return;
    for (const j of Object.values(ligue.joueurs)) reinitialiser(j);
    await sauvegarderAjustements({});
    await modifier();
    setMessage('Toutes les notes sont revenues aux valeurs calculées.');
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre="Éditeur de notes">
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Pas d'accord avec une note ? Change-la ici. Tes retouches s'appliquent tout de suite à cette partie et sont gardées
          pour toutes tes prochaines parties. Pour changer un attribut précis (tir à 3 pts, défense…), ouvre la fiche du joueur
          et clique sur « Modifier les notes ».
        </p>
        <div className="ligne-actions" style={{ flexWrap: 'wrap' }}>
          <select className="btn" value={equipe} onChange={(e) => setEquipe(e.target.value)}>
            <option value={TOUTE_LA_LIGUE}>Toute la ligue (top 100)</option>
            {[...ligue.equipes]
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
          Case cochée : quand tu montes la note générale, les attributs de jeu montent aussi, donc le joueur joue vraiment mieux en
          match. Décochée : seule la note affichée change.
        </p>
        <div className="ligne-actions" style={{ flexWrap: 'wrap' }}>
          <button className="btn" onClick={exporter}>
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
      </Carte>
      <Carte>
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Joueur</th>
                {(recherche || equipe === TOUTE_LA_LIGUE) && <th className="gauche masque-mobile">Équipe</th>}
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
                return (
                  <tr key={j.id}>
                    <td className="gauche">
                      <NomJoueur id={j.id} /> {modif && <span className="modifie">● retouché</span>}
                    </td>
                    {(recherche || equipe === TOUTE_LA_LIGUE) && (
                      <td className="gauche masque-mobile">
                        <NomEquipe id={j.equipeId} court />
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
                );
              })}
            </tbody>
          </table>
        </div>
      </Carte>
    </div>
  );
}
