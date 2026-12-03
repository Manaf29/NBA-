import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  formaterDate,
  nomSaison,
  nouvelleSaison,
  simulerJour,
  prochainMatch,
  type Ligue,
} from '../moteur/saison';
import { charger, sauvegarder } from '../sauvegarde/db';
import { Accueil } from './Accueil';
import { Jeu, Logo, type Vue } from './commun';
import { BoxScore } from './pages/BoxScore';
import { Calendrier } from './pages/Calendrier';
import { Classements } from './pages/Classements';
import { FicheEquipe } from './pages/FicheEquipe';
import { FicheJoueur } from './pages/FicheJoueur';
import { Leaders } from './pages/Leaders';
import { Editeur } from './pages/Editeur';
import { Playoffs } from './pages/Playoffs';
import { Recompenses } from './pages/Recompenses';
import { TableauDeBord } from './pages/TableauDeBord';

const CLE_DERNIERE = 'nba-gm:derniere-partie';

const ONGLETS: { page: Vue['page']; nom: string }[] = [
  { page: 'tableau', nom: 'Tableau de bord' },
  { page: 'calendrier', nom: 'Calendrier' },
  { page: 'classements', nom: 'Classements' },
  { page: 'leaders', nom: 'Leaders' },
  { page: 'equipe', nom: 'Effectifs' },
  { page: 'playoffs', nom: 'Play-in & playoffs' },
  { page: 'recompenses', nom: 'Récompenses & médias' },
  { page: 'editeur', nom: 'Éditeur de notes' },
];

const LIBELLE_PHASE: Record<Ligue['phase'], string> = {
  saison: 'Saison régulière',
  playin: 'Play-in',
  playoffs: 'Playoffs',
  terminee: 'Saison terminée',
};

export function App() {
  const [ligue, setLigue] = useState<Ligue | null>(null);
  const [version, setVersion] = useState(0);
  const [historique, setHistorique] = useState<Vue[]>([{ page: 'tableau' }]);
  const [progression, setProgression] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);

  // Reprend automatiquement la dernière partie jouée.
  useEffect(() => {
    const id = (() => {
      try {
        return localStorage.getItem(CLE_DERNIERE);
      } catch {
        return null;
      }
    })();
    if (!id) {
      setChargement(false);
      return;
    }
    charger(id)
      .then((l) => l && setLigue(l))
      .catch((e) => setErreur(String(e.message ?? e)))
      .finally(() => setChargement(false));
  }, []);

  const ouvrir = useCallback((l: Ligue) => {
    setLigue(l);
    setHistorique([{ page: 'tableau' }]);
    setVersion((v) => v + 1);
    try {
      localStorage.setItem(CLE_DERNIERE, l.id);
    } catch {
      /* stockage indisponible : sans conséquence */
    }
  }, []);

  const quitter = useCallback(() => {
    setLigue(null);
    try {
      localStorage.removeItem(CLE_DERNIERE);
    } catch {
      /* rien */
    }
  }, []);

  const aller = useCallback((vue: Vue) => {
    setHistorique((h) => [...h.slice(-30), vue]);
    window.scrollTo({ top: 0 });
  }, []);

  const retour = () => setHistorique((h) => (h.length > 1 ? h.slice(0, -1) : h));

  /** Simule jour après jour jusqu'à ce que `stop` soit vrai, en laissant respirer l'interface. */
  const simuler = useCallback(
    async (stop: (l: Ligue, joues: number) => boolean, libelle: string) => {
      if (!ligue || progression) return;
      setErreur(null);
      let joues = 0;
      try {
        while (!stop(ligue, joues) && ligue.phase !== 'terminee') {
          simulerJour(ligue);
          joues++;
          if (joues % 4 === 0) {
            setProgression(`${libelle}… ${formaterDate(ligue, ligue.jour)}`);
            await new Promise((r) => setTimeout(r, 0));
          }
        }
        await sauvegarder(ligue);
      } catch (e) {
        setErreur(`Erreur pendant la simulation : ${(e as Error).message}`);
      } finally {
        setProgression(null);
        setVersion((v) => v + 1);
      }
    },
    [ligue, progression],
  );

  const modifier = useCallback(async () => {
    if (!ligue) return;
    setVersion((v) => v + 1);
    await sauvegarder(ligue);
  }, [ligue]);

  const contexte = useMemo(() => (ligue ? { ligue, version, aller, modifier } : null), [ligue, version, aller, modifier]);

  if (chargement) return <div className="contenu">Chargement…</div>;
  if (!ligue || !contexte) return <Accueil onOuvrir={ouvrir} erreur={erreur} />;

  const vue = historique[historique.length - 1];
  const monEquipe = ligue.equipes.find((e) => e.id === ligue.equipeJoueur)!;
  const phase = ligue.phase;
  const monProchain = prochainMatch(ligue, ligue.equipeJoueur);

  const finDePhase = (l: Ligue) => l.phase !== phase;
  const libelleFin = phase === 'saison' ? 'Fin de saison régulière' : phase === 'playin' ? 'Fin du play-in' : 'Fin des playoffs';

  return (
    <Jeu.Provider value={contexte}>
      <header className="entete">
        <div className="entete-haut">
          <div className="titre-jeu">
            <Logo equipe={monEquipe} taille={32} />
            <div>
              NBA GM <small>{nomSaison(ligue.saison)} · {LIBELLE_PHASE[phase]}</small>
              <div className="date-jeu">{phase === 'terminee' ? 'Intersaison' : formaterDate(ligue, ligue.jour)}</div>
            </div>
          </div>
          <div className="barre-sim">
            {phase !== 'terminee' ? (
              <>
                <button className="btn btn-principal" onClick={() => simuler((_, n) => n >= 1, 'Simulation')}>
                  Jour suivant
                </button>
                <button className="btn" onClick={() => simuler((_, n) => n >= 7, 'Simulation')}>
                  Semaine
                </button>
                <button className="btn masque-mobile" onClick={() => simuler((_, n) => n >= 30, 'Simulation')}>
                  Mois
                </button>
                {monProchain && (
                  <button
                    className="btn"
                    title="Simule jusqu'à mon prochain match inclus"
                    onClick={() => simuler((l) => l.jour > monProchain.jour, 'Simulation')}
                  >
                    Mon prochain match
                  </button>
                )}
                <button className="btn" onClick={() => simuler(finDePhase, libelleFin)}>
                  {libelleFin}
                </button>
              </>
            ) : (
              <button
                className="btn btn-principal"
                onClick={async () => {
                  nouvelleSaison(ligue);
                  await sauvegarder(ligue);
                  setVersion((v) => v + 1);
                  aller({ page: 'tableau' });
                }}
              >
                Lancer la saison {nomSaison(ligue.saison + 1)}
              </button>
            )}
            <button className="btn" onClick={quitter} title="Revenir à l'écran d'accueil (la partie est sauvegardée)">
              Menu
            </button>
          </div>
        </div>
        <nav className="nav">
          {historique.length > 1 && (
            <button onClick={retour} title="Retour">
              ←
            </button>
          )}
          {ONGLETS.map((o) => (
            <button key={o.page} className={vue.page === o.page ? 'actif' : ''} onClick={() => aller({ page: o.page } as Vue)}>
              {o.nom}
            </button>
          ))}
        </nav>
      </header>
      <main className="contenu">
        {erreur && <div className="erreur">{erreur}</div>}
        {vue.page === 'tableau' && <TableauDeBord />}
        {vue.page === 'calendrier' && <Calendrier jourInitial={vue.jour} />}
        {vue.page === 'classements' && <Classements />}
        {vue.page === 'leaders' && <Leaders />}
        {vue.page === 'equipe' && <FicheEquipe id={vue.id ?? ligue.equipeJoueur} />}
        {vue.page === 'joueur' && <FicheJoueur id={vue.id} />}
        {vue.page === 'match' && <BoxScore id={vue.id} />}
        {vue.page === 'playoffs' && <Playoffs />}
        {vue.page === 'recompenses' && <Recompenses />}
        {vue.page === 'editeur' && <Editeur equipeInitiale={vue.equipe ?? ligue.equipeJoueur} />}
      </main>
      {progression && (
        <div className="progression">
          <div className="carte">{progression}</div>
        </div>
      )}
    </Jeu.Provider>
  );
}
