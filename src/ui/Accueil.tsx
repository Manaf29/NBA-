import { useEffect, useMemo, useState } from 'react';
import { chargerJoueurs, EQUIPES_SOURCE } from '../moteur/donnees';
import { appliquerAjustement, type Ajustements } from '../moteur/editeur';
import { noteEquipe } from '../moteur/notes';
import { nomSaison, nouvellePartie, type Ligue } from '../moteur/saison';
import type { Equipe } from '../moteur/types';
import { charger, chargerAjustements, listerParties, sauvegarder, supprimer, type ResumePartie } from '../sauvegarde/db';
import { Logo, Note, nomComplet } from './commun';
import { Editeur } from './pages/Editeur';
import { CreationCoach } from './CreationCoach';
import type { Coach } from '../moteur/coach';

const PHASES: Record<string, string> = { saison: 'saison régulière', playin: 'play-in', playoffs: 'playoffs', terminee: 'saison terminée' };

export function Accueil({ onOuvrir, erreur }: { onOuvrir: (l: Ligue) => void; erreur: string | null }) {
  const [parties, setParties] = useState<ResumePartie[]>([]);
  const [choix, setChoix] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(erreur);
  const [occupe, setOccupe] = useState(false);
  const [editeur, setEditeur] = useState(false);
  const [creation, setCreation] = useState(false);
  const [ajustements, setAjustements] = useState<Ajustements>({});

  const rafraichir = () => listerParties().then(setParties).catch((e) => setMessage(String(e.message ?? e)));
  useEffect(() => {
    rafraichir();
  }, []);
  useEffect(() => {
    if (!editeur) chargerAjustements().then(setAjustements).catch(() => undefined);
  }, [editeur]);

  // Force de chaque équipe : tout l'effectif, titulaires pondérés plus fort.
  const forces = useMemo(() => {
    const js = chargerJoueurs();
    for (const j of js) if (ajustements[j.id]) appliquerAjustement(j, ajustements[j.id]);
    const res: Record<string, number> = {};
    for (const e of EQUIPES_SOURCE) {
      res[e.id] = noteEquipe(js.filter((j) => j.equipeId === e.id).map((j) => j.general));
    }
    return res;
  }, [ajustements]);

  const parId = (id: string) => EQUIPES_SOURCE.find((e) => e.id === id)!;

  const commencer = async (coach: Coach) => {
    if (!choix) return;
    setOccupe(true);
    try {
      const l = nouvellePartie(choix, undefined, await chargerAjustements(), coach);
      await sauvegarder(l);
      onOuvrir(l);
    } catch (e) {
      setMessage(`Impossible de créer la partie : ${(e as Error).message}`);
      setOccupe(false);
    }
  };

  const reprendre = async (id: string) => {
    try {
      const l = await charger(id);
      if (l) onOuvrir(l);
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const effacer = async (id: string) => {
    if (!confirm('Supprimer définitivement cette partie ?')) return;
    await supprimer(id);
    rafraichir();
  };

  const colonne = (conf: 'Est' | 'Ouest') => (
    <div>
      <h3>Conférence {conf}</h3>
      <div className="choix-equipes">
        {EQUIPES_SOURCE.filter((e) => e.conference === conf)
          .sort((a, b) => a.ville.localeCompare(b.ville))
          .map((e: Equipe) => (
            <button key={e.id} className={`choix-equipe ${choix === e.id ? 'selection' : ''}`} onClick={() => setChoix(e.id)}>
              <Logo equipe={e} taille={34} />
              <span style={{ flex: 1 }}>
                <div style={{ fontSize: 13, color: 'var(--texte-2)' }}>{e.ville}</div>
                <div style={{ fontWeight: 700 }}>{e.nom}</div>
              </span>
              <Note valeur={forces[e.id]} />
            </button>
          ))}
      </div>
    </div>
  );

  if (editeur) return <Editeur onRetour={() => setEditeur(false)} />;
  if (creation && choix)
    return (
      <div className="contenu">
        {message && <div className="erreur">{message}</div>}
        <CreationCoach equipe={nomComplet(parId(choix))} occupe={occupe} onValider={commencer} onAnnuler={() => setCreation(false)} />
      </div>
    );

  const nbRetouches = Object.keys(ajustements).length;

  return (
    <div className="accueil">
      <div className="accueil-titre">
        <h1>🏀 NBA GM</h1>
        <div className="sous-titre">Simulation NBA en mode GM · saison {nomSaison(2027)}</div>
      </div>
      {message && <div className="erreur">{message}</div>}

      <section className="carte" style={{ marginBottom: 20 }}>
        <h2>Éditeur de notes</h2>
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Règle toi-même les notes, les potentiels et les profils des joueurs avant de lancer une nouvelle partie.
          {nbRetouches > 0 && ` ${nbRetouches} joueur(s) retouché(s) pour l'instant.`}
        </p>
        <button className="btn btn-principal" onClick={() => setEditeur(true)}>
          Ouvrir l'éditeur de notes
        </button>
      </section>

      {parties.length > 0 && (
        <section className="carte" style={{ marginBottom: 20 }}>
          <h2>Reprendre une partie</h2>
          {parties.map((p) => (
            <div key={p.id} className="score-match">
              <Logo equipe={parId(p.equipeJoueur)} taille={30} />
              <div style={{ flex: 1 }}>
                <strong>{nomComplet(parId(p.equipeJoueur))}</strong>
                <div className="sous-titre">
                  Saison {nomSaison(p.saison)} · {PHASES[p.phase]} · sauvegardée le {new Date(p.majLe).toLocaleString('fr-FR')}
                </div>
              </div>
              <button className="btn btn-principal" onClick={() => reprendre(p.id)}>
                Jouer
              </button>
              <button className="btn" onClick={() => effacer(p.id)} title="Supprimer">
                ✕
              </button>
            </div>
          ))}
        </section>
      )}

      <section className="carte">
        <h2>Nouvelle partie : choisis ta franchise</h2>
        <p className="sous-titre" style={{ marginTop: 0 }}>
          La note affichée est celle de tout l'effectif (les titulaires comptent plus que le banc). Les franchises d'expansion (Las Vegas,
          Seattle) arriveront à l'étape 4.
        </p>
        <div className="grille">
          {colonne('Est')}
          {colonne('Ouest')}
        </div>
        <div style={{ marginTop: 16, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn btn-principal" disabled={!choix || occupe} onClick={() => setCreation(true)}>
            {choix ? `Diriger les ${parId(choix).nom}` : 'Choisis une équipe'}
          </button>
          <span className="sous-titre">La partie est sauvegardée automatiquement dans ce navigateur.</span>
        </div>
      </section>
    </div>
  );
}
