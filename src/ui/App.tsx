import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  dateDuJour,
  formaterDate,
  nomSaison,
  lancerSaison,
  ouvrirIntersaison,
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
import { Transactions } from './pages/Transactions';
import { Draft } from './pages/Draft';
import { TactiqueVue } from './pages/TactiqueVue';
import { MonCoach } from './pages/MonCoach';
import { StaffVue } from './pages/StaffVue';
import { Ceremonie } from './pages/Ceremonie';
import { AllStarVue } from './pages/AllStarVue';
import { Histoire } from './pages/Histoire';
import { Actualites } from './pages/Actualites';
import { VestiaireVue } from './pages/VestiaireVue';
import { TrainingCampVue } from './pages/TrainingCampVue';
import { Commissaire } from './pages/Commissaire';
import { ViePersoVue } from './pages/ViePersoVue';
import { ExpansionVue } from './pages/ExpansionVue';
import { EntrainementVue } from './pages/EntrainementVue';
import { ProprioVue } from './pages/ProprioVue';
import { Echanges } from './pages/Echanges';
import { FreeAgency } from './pages/FreeAgency';
import { freeAgencyEnCours, jourFreeAgency } from '../moteur/freeagency';
import { Playoffs } from './pages/Playoffs';
import { Recompenses } from './pages/Recompenses';
import { Evolutions } from './pages/Evolutions';
import { Direct } from './pages/Direct';
import type { ResultatMatch } from '../moteur/types';
import { excedentEffectif } from '../moteur/intersaison';
import { TableauDeBord } from './pages/TableauDeBord';
import { InternationalVue } from './pages/InternationalVue';
import { GLeagueVue } from './pages/GLeagueVue';

const CLE_DERNIERE = 'nba-gm:derniere-partie';

const ONGLETS: { page: Vue['page']; nom: string }[] = [
  { page: 'tableau', nom: 'Tableau de bord' },
  { page: 'actualites', nom: 'Actualités' },
  { page: 'coach', nom: 'Mon coach' },
  { page: 'vieperso', nom: 'Vie perso' },
  { page: 'calendrier', nom: 'Calendrier' },
  { page: 'classements', nom: 'Classements' },
  { page: 'leaders', nom: 'Leaders' },
  { page: 'equipe', nom: 'Effectifs' },
  { page: 'vestiaire', nom: 'Vestiaire' },
  { page: 'tactique', nom: 'Tactique' },
  { page: 'entrainement', nom: 'Entraînement' },
  { page: 'trainingcamp', nom: 'Training camp' },
  { page: 'staff', nom: 'Staff' },
  { page: 'gleague', nom: 'G-League' },
  { page: 'proprio', nom: 'Propriétaire' },
  { page: 'expansion', nom: 'Expansion' },
  { page: 'allstar', nom: 'All-Star' },
  { page: 'ceremonie', nom: 'Awards' },
  { page: 'histoire', nom: 'Histoire' },
  { page: 'international', nom: 'International' },
  { page: 'commissaire', nom: 'Règles de la ligue' },
  { page: 'playoffs', nom: 'Play-in & playoffs' },
  { page: 'recompenses', nom: 'Récompenses & médias' },
  { page: 'evolutions', nom: 'Progressions' },
  { page: 'echanges', nom: 'Échanges' },
  { page: 'draft', nom: 'Draft' },
  { page: 'freeagency', nom: 'Free agency' },
  { page: 'transactions', nom: 'Transactions' },
];

const LIBELLE_PHASE: Record<Ligue['phase'], string> = {
  saison: 'Saison régulière',
  playin: 'Play-in',
  playoffs: 'Playoffs',
  terminee: 'Saison terminée',
  intersaison: 'Intersaison · free agency',
};

export function App() {
  const [ligue, setLigue] = useState<Ligue | null>(null);
  const [version, setVersion] = useState(0);
  const [historique, setHistorique] = useState<Vue[]>([{ page: 'tableau' }]);
  const [progression, setProgression] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const [direct, setDirect] = useState<ResultatMatch | null>(null);
  const [dateCible, setDateCible] = useState('');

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

  /** Joue la journée en suivant mon match action par action. */
  const jouerEnDirect = useCallback(async () => {
    if (!ligue || progression) return;
    setErreur(null);
    try {
      const r = simulerJour(ligue, ligue.equipeJoueur).find((x) => x.actions);
      await sauvegarder(ligue);
      setVersion((v) => v + 1);
      if (r) {
        setDirect(r);
        setHistorique((h) => [...h.slice(-30), { page: 'direct' }]);
        window.scrollTo({ top: 0 });
      }
    } catch (e) {
      setErreur(`Erreur pendant le match : ${(e as Error).message}`);
    }
  }, [ligue, progression]);

  const actualiser = useCallback(async () => {
    if (!ligue) return;
    await sauvegarder(ligue);
    setVersion((v) => v + 1);
  }, [ligue]);
  const contexte = useMemo(() => (ligue ? { ligue, version, aller, actualiser } : null), [ligue, version, aller, actualiser]);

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
              <div className="date-jeu">{phase === 'terminee' ? 'Fin de saison : draft' : phase === 'intersaison' ? 'Été : free agency' : formaterDate(ligue, ligue.jour)}</div>
            </div>
          </div>
          <div className="barre-sim">
            {phase !== 'terminee' && phase !== 'intersaison' ? (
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
                {monProchain && monProchain.jour === ligue.jour && (
                  <button className="btn btn-principal" onClick={jouerEnDirect} title="Suivre mon match action par action">
                    ▶ Mon match en direct
                  </button>
                )}
                {monProchain && (
                  <button
                    className="btn"
                    title="Simule jusqu'à mon prochain match inclus"
                    onClick={() => simuler((l) => l.jour > monProchain.jour, 'Simulation')}
                  >
                    Mon prochain match
                  </button>
                )}
                <span className="champ-date masque-mobile" title="Simuler jusqu'à une date précise">
                  <input
                    type="date"
                    className="saisie"
                    value={dateCible}
                    min={dateDuJour(ligue, ligue.jour).toISOString().slice(0, 10)}
                    onChange={(e) => setDateCible(e.target.value)}
                  />
                  <button
                    className="btn"
                    disabled={!dateCible}
                    onClick={() => simuler((l) => dateDuJour(l, l.jour).toISOString().slice(0, 10) >= dateCible, 'Simulation')}
                  >
                    Jusqu'à cette date
                  </button>
                </span>
                <button className="btn" onClick={() => simuler(finDePhase, libelleFin)}>
                  {libelleFin}
                </button>
              </>
            ) : phase === 'terminee' ? (
              <button
                className="btn btn-principal"
                title="La draft se jouera automatiquement si tu ne l'as pas faite"
                onClick={async () => {
                  if (ligue.emploi?.licencie) {
                    aller({ page: 'proprio' });
                    return;
                  }
                  ouvrirIntersaison(ligue);
                  await actualiser();
                  aller({ page: 'evolutions' });
                }}
              >
                Passer à la free agency
              </button>
            ) : (
              <>
                <button
                  className="btn"
                  disabled={!freeAgencyEnCours(ligue)}
                  onClick={async () => {
                    jourFreeAgency(ligue);
                    await actualiser();
                  }}
                >
                  Jour suivant (free agency {Math.min(ligue.freeAgency?.jour ?? 1, ligue.freeAgency?.jourMax ?? 10)}/{ligue.freeAgency?.jourMax ?? 10})
                </button>
                <button
                  className="btn btn-principal"
                  onClick={async () => {
                    const trop = excedentEffectif(ligue);
                    if (trop > 0) {
                      const ok = window.confirm(
                        `Tu as ${trop} joueur(s) de trop : 15 contrats au maximum pour commencer la saison (les two-way ne comptent pas).\n\n` +
                          `OK : ton assistant coupe les ${trop} moins utiles.\nAnnuler : tu choisis toi-même (libérer, échanger, two-way) dans l’effectif.`,
                      );
                      if (!ok) {
                        aller({ page: 'equipe' });
                        return;
                      }
                    }
                    lancerSaison(ligue, { couperAuto: true });
                    await actualiser();
                    aller({ page: 'tableau' });
                  }}
                >
                  Lancer la saison {nomSaison(ligue.saison)}
                </button>
              </>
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
          {ONGLETS.filter((o) => o.page !== 'expansion' || ligue.expansion).map((o) => (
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
        {vue.page === 'evolutions' && <Evolutions />}
        {vue.page === 'transactions' && <Transactions />}
        {vue.page === 'draft' && <Draft />}
        {vue.page === 'tactique' && <TactiqueVue />}
        {vue.page === 'coach' && <MonCoach />}
        {vue.page === 'staff' && <StaffVue />}
        {vue.page === 'ceremonie' && <Ceremonie />}
        {vue.page === 'allstar' && <AllStarVue />}
        {vue.page === 'histoire' && <Histoire />}
        {vue.page === 'actualites' && <Actualites />}
        {vue.page === 'trainingcamp' && <TrainingCampVue />}
        {vue.page === 'commissaire' && <Commissaire />}
        {vue.page === 'vieperso' && <ViePersoVue />}
        {vue.page === 'international' && <InternationalVue />}
        {vue.page === 'gleague' && <GLeagueVue />}
        {vue.page === 'vestiaire' && <VestiaireVue key={vue.id ?? ''} joueurInitial={vue.id} />}
        {vue.page === 'expansion' && <ExpansionVue />}
        {vue.page === 'entrainement' && <EntrainementVue />}
        {vue.page === 'proprio' && <ProprioVue />}
        {vue.page === 'echanges' && <Echanges key={JSON.stringify(vue.offre ?? null)} initiale={vue.offre} />}
        {vue.page === 'freeagency' && <FreeAgency />}
        {vue.page === 'direct' && (direct ? <Direct key={direct.id} resultat={direct} /> : <div className="vide">Aucun match en direct.</div>)}
      </main>
      {progression && (
        <div className="progression">
          <div className="carte">{progression}</div>
        </div>
      )}
    </Jeu.Provider>
  );
}
