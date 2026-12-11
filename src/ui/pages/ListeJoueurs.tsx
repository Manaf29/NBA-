import { useMemo, useState, type ReactNode } from 'react';
import { formaterMillions } from '../../moteur/contrats';
import { detectionEffective } from '../../moteur/staff';
import { moyennes } from '../../moteur/stats';
import type { Joueur, Poste } from '../../moteur/types';
import { basculerDansBrouillon, brouillonVide, ecrireBrouillon, lireBrouillon } from '../brouillonEchange';
import { Carte, NomEquipe, NomJoueur, Note, Potentiel, f1, fourchettePotentiel, useEtatVue, useJeu } from '../commun';

type Tri = 'note' | 'pot' | 'age' | 'salaire' | 'annees' | 'pts' | 'reb' | 'ast' | 'nom';
const POSTES: Poste[] = ['PG', 'SG', 'SF', 'PF', 'C'];
const PAR_PAGE = 50;

/**
 * Tous les joueurs de la ligue : recherche, filtres (poste, équipe, âge, note, contrat) et tri.
 * Chaque joueur peut être mis directement dans l'échange en préparation.
 */
export function ListeJoueurs() {
  const { ligue, aller } = useJeu();
  const moi = ligue.equipeJoueur;
  const [texte, setTexte] = useEtatVue('texte', '');
  const [poste, setPoste] = useEtatVue<Poste | ''>('poste', '');
  const [equipe, setEquipe] = useEtatVue('equipe', 'toutes');
  const [age, setAge] = useEtatVue('age', '');
  const [noteMin, setNoteMin] = useEtatVue('noteMin', 0);
  const [contrat, setContrat] = useEtatVue('contrat', '');
  const [tri, setTri] = useEtatVue<Tri>('tri', 'note');
  const [croissant, setCroissant] = useEtatVue('croissant', false);
  const [nb, setNb] = useState(PAR_PAGE);
  const [message, setMessage] = useState<string | null>(null);
  const [, forcer] = useState(0);
  const brouillon = lireBrouillon(ligue);

  const detection = detectionEffective(ligue, 'analyste');
  // Potentiel tel que mon staff le voit (fourchette pour les rookies encore mystérieux) : c'est lui qu'on trie.
  const potVu = (j: Joueur) => {
    const cache = j.rookie && j.genere && !(ligue.campReveles ?? []).includes(j.id);
    if (!cache) return j.potentiel;
    const [b, h] = fourchettePotentiel(j, moi, detection);
    return (b + h) / 2;
  };
  const stats = useMemo(() => Object.fromEntries(Object.values(ligue.stats.saison).map((s) => [s.joueurId, moyennes(s)])), [ligue.stats.saison]);

  const q = texte.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const filtres = Object.values(ligue.joueurs).filter((j) => {
    if (q && !j.nom.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q)) return false;
    if (poste && j.poste !== poste) return false;
    if (equipe === 'autres' ? j.equipeId === moi || j.equipeId === 'FA' : equipe !== 'toutes' && j.equipeId !== equipe) return false;
    if (age === 'j22' && j.age > 22) return false;
    if (age === 'j25' && j.age > 25) return false;
    if (age === 'm2629' && (j.age < 26 || j.age > 29)) return false;
    if (age === 'v30' && j.age < 30) return false;
    if (j.general < noteMin) return false;
    if (contrat === 'fin' && (j.equipeId === 'FA' || (j.contrat?.annees ?? 0) > 1)) return false;
    if (contrat === 'rookie' && j.contrat?.type !== 'rookie') return false;
    if (contrat === 'petit' && (!j.contrat || j.contrat.salaire > 10_000_000)) return false;
    if (contrat === 'gros' && (!j.contrat || j.contrat.salaire < 30_000_000)) return false;
    return true;
  });
  const valeur = (j: Joueur): number | string => {
    const s = stats[j.id];
    switch (tri) {
      case 'note':
        return j.general;
      case 'pot':
        return potVu(j);
      case 'age':
        return j.age;
      case 'salaire':
        return j.contrat?.salaire ?? 0;
      case 'annees':
        return j.contrat?.annees ?? 0;
      case 'pts':
        return s?.pts ?? -1;
      case 'reb':
        return s?.reb ?? -1;
      case 'ast':
        return s?.ast ?? -1;
      case 'nom':
        return j.nom;
    }
  };
  const tries = [...filtres].sort((a, b) => {
    const va = valeur(a);
    const vb = valeur(b);
    const c = typeof va === 'string' ? va.localeCompare(vb as string) : (va as number) - (vb as number);
    return (croissant ? c : -c) || b.general - a.general;
  });

  const trier = (t: Tri) => {
    if (t === tri) setCroissant(!croissant);
    else {
      setTri(t);
      setCroissant(t === 'nom' || t === 'age');
    }
    setNb(PAR_PAGE);
  };
  const Entete = ({ t, children, classe, titre }: { t: Tri; children: ReactNode; classe?: string; titre?: string }) => (
    <th
      className={`triable ${classe ?? ''}`}
      title={titre ?? 'Cliquer pour trier'}
      onClick={() => trier(t)}
      style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}
    >
      <span style={{ textDecoration: tri === t ? 'underline' : undefined }}>{children}</span>
      {tri === t ? (croissant ? ' ▲' : ' ▼') : ''}
    </th>
  );
  const equipes = [...ligue.equipes].sort((a, b) => a.ville.localeCompare(b.ville));
  const reinit = () => {
    setTexte('');
    setPoste('');
    setEquipe('toutes');
    setAge('');
    setNoteMin(0);
    setContrat('');
    setNb(PAR_PAGE);
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <BarreEchange
        message={message}
        ouvrir={() => aller({ page: 'echanges' })}
        vider={() => {
          ecrireBrouillon(null);
          setMessage(null);
          forcer((n) => n + 1);
        }}
      />
      <Carte titre="🔎 Joueurs de la ligue">
        <div className="ligne-actions">
          <input
            className="btn"
            style={{ minWidth: 200, flex: '1 1 200px', textAlign: 'left' }}
            placeholder="Rechercher un joueur…"
            value={texte}
            onChange={(e) => (setTexte(e.target.value), setNb(PAR_PAGE))}
          />
          <select className="btn" value={equipe} onChange={(e) => (setEquipe(e.target.value), setNb(PAR_PAGE))}>
            <option value="toutes">Toutes les équipes</option>
            <option value="autres">Les autres équipes (échangeables)</option>
            <option value={moi}>Mon équipe</option>
            <option value="FA">Agents libres</option>
            {equipes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.ville} {e.nom}
              </option>
            ))}
          </select>
        </div>
        <div className="onglets">
          <button className={`btn ${poste === '' ? 'actif' : ''}`} onClick={() => (setPoste(''), setNb(PAR_PAGE))}>
            Tous les postes
          </button>
          {POSTES.map((p) => (
            <button key={p} className={`btn ${poste === p ? 'actif' : ''}`} onClick={() => (setPoste(p), setNb(PAR_PAGE))}>
              {p}
            </button>
          ))}
        </div>
        <div className="ligne-actions">
          <select className="btn" value={age} onChange={(e) => (setAge(e.target.value), setNb(PAR_PAGE))}>
            <option value="">Tous les âges</option>
            <option value="j22">22 ans et moins</option>
            <option value="j25">25 ans et moins</option>
            <option value="m2629">26 à 29 ans</option>
            <option value="v30">30 ans et plus</option>
          </select>
          <select className="btn" value={noteMin} onChange={(e) => (setNoteMin(Number(e.target.value)), setNb(PAR_PAGE))}>
            <option value={0}>Toutes les notes</option>
            {[60, 65, 70, 75, 80, 85, 90].map((n) => (
              <option key={n} value={n}>
                Note {n} et plus
              </option>
            ))}
          </select>
          <select className="btn" value={contrat} onChange={(e) => (setContrat(e.target.value), setNb(PAR_PAGE))}>
            <option value="">Tous les contrats</option>
            <option value="fin">Contrat qui se termine cette saison</option>
            <option value="rookie">Contrats rookie</option>
            <option value="petit">10 M$ ou moins</option>
            <option value="gros">30 M$ ou plus</option>
          </select>
          <button className="btn" onClick={reinit}>
            Effacer les filtres
          </button>
        </div>
        <p className="sous-titre">
          {tries.length} joueur{tries.length > 1 ? 's' : ''}. Clique sur un titre de colonne pour trier (note, potentiel, âge, salaire, stats de la saison). Le
          bouton ➕ met le joueur dans l’échange en préparation.
        </p>
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <Entete t="nom" classe="gauche">
                  Joueur
                </Entete>
                <th>Poste</th>
                <Entete t="age">Âge</Entete>
                <Entete t="note">Note</Entete>
                <Entete t="pot" titre="Potentiel (estimé par ton staff pour les rookies)">
                  Pot.
                </Entete>
                <Entete t="salaire" classe="masque-mobile">
                  Salaire
                </Entete>
                <Entete t="annees" classe="masque-mobile" titre="Années de contrat restantes">
                  Ans
                </Entete>
                <Entete t="pts" titre="Points par match cette saison">
                  Pts
                </Entete>
                <Entete t="reb" classe="masque-mobile">
                  Reb
                </Entete>
                <Entete t="ast" classe="masque-mobile">
                  Pas
                </Entete>
                <th>Échange</th>
              </tr>
            </thead>
            <tbody>
              {tries.slice(0, nb).map((j) => {
                const s = stats[j.id];
                const dedans = !!brouillon && (brouillon.joueursA.includes(j.id) || brouillon.joueursB.includes(j.id));
                return (
                  <tr key={j.id} className={j.equipeId === moi ? 'moi' : ''}>
                    <td className="gauche">
                      <NomJoueur id={j.id} />
                      <div className="sous-titre">{j.equipeId === 'FA' ? 'Agent libre' : <NomEquipe id={j.equipeId} court />}</div>
                    </td>
                    <td>{j.poste}</td>
                    <td>{j.age}</td>
                    <td>
                      <Note valeur={j.general} />
                    </td>
                    <td>
                      <Potentiel j={j} />
                    </td>
                    <td className="masque-mobile" style={{ whiteSpace: 'nowrap' }}>
                      {j.contrat ? formaterMillions(j.contrat.salaire) : '—'}
                    </td>
                    <td className="masque-mobile">{j.contrat?.annees ?? '—'}</td>
                    <td>{s ? f1(s.pts) : '—'}</td>
                    <td className="masque-mobile">{s ? f1(s.reb) : '—'}</td>
                    <td className="masque-mobile">{s ? f1(s.ast) : '—'}</td>
                    <td>
                      {j.equipeId !== 'FA' && (
                        <button
                          className={`btn ${dedans ? 'btn-principal' : ''}`}
                          title={dedans ? 'Retirer de l’échange' : 'Mettre dans l’échange'}
                          onClick={() => {
                            setMessage(basculerDansBrouillon(ligue, j.id));
                            forcer((n) => n + 1);
                          }}
                        >
                          {dedans ? '✓' : '➕'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {tries.length > nb && (
          <div className="ligne-actions" style={{ marginTop: 10 }}>
            <button className="btn" onClick={() => setNb(nb + PAR_PAGE)}>
              Voir {Math.min(PAR_PAGE, tries.length - nb)} de plus
            </button>
            <button className="btn" onClick={() => setNb(tries.length)}>
              Tout afficher ({tries.length})
            </button>
          </div>
        )}
      </Carte>
    </div>
  );
}

/** Rappel de l'échange en préparation, avec un accès direct à la page Échanges. */
export function BarreEchange({ message, ouvrir, vider }: { message?: string | null; ouvrir: () => void; vider?: () => void }) {
  const { ligue } = useJeu();
  const o = lireBrouillon(ligue);
  const noms = (ids: string[]) =>
    ids
      .map((id) => ligue.joueurs[id]?.nom)
      .filter(Boolean)
      .join(', ');
  if (brouillonVide(o) && !message) return null;
  return (
    <Carte titre="🔁 Échange en préparation">
      {message && <div className="succes">{message}</div>}
      {o && !brouillonVide(o) && (
        <p style={{ margin: '6px 0' }}>
          Tu envoies : <strong>{noms(o.joueursA) || 'rien pour l’instant'}</strong>
          {o.choixA.length ? ` + ${o.choixA.length} choix de draft` : ''}
          <br />
          Tu reçois
          {o.equipeB ? (
            <>
              {' '}
              (<NomEquipe id={o.equipeB} court />)
            </>
          ) : null}{' '}
          : <strong>{noms(o.joueursB) || 'rien pour l’instant'}</strong>
          {o.choixB.length ? ` + ${o.choixB.length} choix de draft` : ''}
        </p>
      )}
      <div className="ligne-actions" style={{ marginBottom: 0 }}>
        <button className="btn btn-principal" onClick={ouvrir}>
          Ouvrir l’échange →
        </button>
        {vider && o && !brouillonVide(o) && (
          <button className="btn" onClick={vider}>
            Vider
          </button>
        )}
      </div>
    </Carte>
  );
}
