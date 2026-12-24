import { ordinal } from '../moteur/redaction';
import { descendreA, trouverAncre } from './ancres';
import { PriseDeFonction } from './PriseDeFonction';
import { classementConference } from '../moteur/classement';
import { LIGUE, LIGUE_DEV } from '../moteur/marque';
import { CalendrierSiege, MatchsEtranger } from './pages/Organisation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  dateDuJour,
  formaterDate,
  nomSaison,
  lancerSaison,
  enPreparation,
  ouvrirIntersaison,
  simulerJour,
  simulerMatchDirect,
  prochainMatch,
  estCommissaire,
  planifierPresaison,
  prochaineEtape,
  type Ligue,
} from '../moteur/saison';
import { AgendaSiege, Bureau, Dossiers, EquipeDirection, Rapports } from './pages/Siege';
import { Audiences, DroitsTV } from './pages/Mediatique';
import { ExpansionSiege, LiguesInter } from './pages/Developpement';
import { dossiersOuverts } from '../moteur/siege';
import { sauvegarder } from '../sauvegarde/db';
import { Accueil } from './Accueil';
import { Icone, LogoJeu } from './Icones';
import { renommerPartie } from '../moteur/packNoms';
import { Recherche } from './Recherche';
import { Jeu, memoireVues, type Vue, VueCourante } from './commun';
import { BoxScore } from './pages/BoxScore';
import { Calendrier } from './pages/Calendrier';
import { Classements } from './pages/Classements';
import { FicheEquipe } from './pages/FicheEquipe';
import { FicheJoueur } from './pages/FicheJoueur';
import { Leaders } from './pages/Leaders';
import { Transactions } from './pages/Transactions';
import { Draft } from './pages/Draft';
import { Messages } from './pages/Messages';
import { nonLues } from '../moteur/notifications';
import { BoutonsFinSaison } from './FinSaison';
import { etapeFinSaison } from '../moteur/finsaison';
import { Favoris } from './pages/Favoris';
import { MesMatchs } from './pages/MesMatchs';
import { TactiqueVue } from './pages/TactiqueVue';
import { RapportEquipeVue } from './pages/RapportEquipeVue';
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
import { ListeJoueurs } from './pages/ListeJoueurs';
import { ListeEquipes } from './pages/ListeEquipes';
import { Records } from './pages/Records';
import { FreeAgency } from './pages/FreeAgency';
import { freeAgencyEnCours, jourFreeAgency } from '../moteur/freeagency';
import { Playoffs } from './pages/Playoffs';
import { Recompenses } from './pages/Recompenses';
import { Evolutions } from './pages/Evolutions';
import { Direct } from './pages/Direct';
import type { ResultatMatch } from '../moteur/types';
import type { Intervention } from '../moteur/match';
import { TableauDeBord } from './pages/TableauDeBord';
import { InternationalVue } from './pages/InternationalVue';
import { GLeagueVue } from './pages/GLeagueVue';
import { Fenetre } from './panneau';
import { FenetrePro, SAISONS_GRATUITES, saisonVerrouillee, verifierLicence } from './Pro';
import { MonCalendrier } from './pages/MonCalendrier';
import { Magazine } from './pages/Magazine';
import { Sauvegardes } from './pages/Sauvegardes';
import { SalleVue } from './pages/SalleVue';
import { attribuerNumeros } from '../moteur/maillots';
import { BoutonsPreparation } from './Preparation';
import { NOMS_TOURS_DE, arretCalendrier, preparerContinuer, tourEnCours, type Arret } from '../moteur/continuer';
import { actionsRequises, type ActionRequise } from '../moteur/actions';
import { ActionsRequises } from './ActionsRequises';
import { annonceDue, type Annonce } from '../moteur/annonces';
import { jourCourant } from '../moteur/agendaPerso';
import { AideRaccourcis, RACCOURCIS, raccourciDe } from './raccourcis';
import { AnnonceEcran } from './AnnonceEcran';

const CLE_DERNIERE = 'nba-gm:derniere-partie';

type IdRubrique = 'expansionsiege' | 'direction' | 'accueil' | 'moi' | 'equipe' | 'club' | 'nba' | 'medias' | 'international' | 'siege' | 'ligue' | 'regles';
type Rubrique = { id: IdRubrique; nom: string; icone: string; pages: { page: Vue['page']; nom: string }[] };

/** Mode Commissaire : pas d'équipe, le siège et la ligue. */
const RUBRIQUES_COMMISSAIRE: Rubrique[] = [
  {
    id: 'siege',
    nom: 'Siège',
    icone: '',
    pages: [
      { page: 'tableau', nom: 'Mon bureau' },
      { page: 'messages', nom: 'Messages' },
      { page: 'dossiers', nom: 'Dossiers' },
      { page: 'agenda', nom: 'Agenda' },
      { page: 'calendriersiege', nom: 'Calendrier de la saison' },
      { page: 'rapports', nom: 'Rapports' },
      { page: 'audiences', nom: 'Audiences et popularité' },
      { page: 'droitstv', nom: 'Droits TV' },
    ],
  },
  { id: 'direction', nom: 'Équipe de direction', icone: '', pages: [{ page: 'siege', nom: 'Équipe de direction' }] },
  {
    id: 'ligue',
    nom: 'Ligue',
    icone: '',
    pages: [
      { page: 'calendrier', nom: 'Résultats' },
      { page: 'classements', nom: 'Classements' },
      { page: 'equipes', nom: 'Équipes' },
      { page: 'joueurs', nom: 'Joueurs' },
      { page: 'leaders', nom: 'Statistiques' },
      { page: 'playoffs', nom: 'Play-in et playoffs' },
      { page: 'transactions', nom: 'Transactions' },
      { page: 'freeagency', nom: 'Free agency' },
      { page: 'draft', nom: 'Draft' },
      { page: 'evolutions', nom: 'Progressions' },
      { page: 'allstar', nom: 'All-Star' },
      { page: 'ceremonie', nom: 'Awards' },
      { page: 'records', nom: 'Records' },
      { page: 'histoire', nom: 'Histoire' },
    ],
  },
  { id: 'moi', nom: 'Moi', icone: '', pages: [{ page: 'vieperso', nom: 'Vie perso' }] },
  { id: 'regles', nom: 'Règles', icone: '', pages: [{ page: 'commissaire', nom: 'Règles et réunion des propriétaires' }] },
  {
    id: 'medias',
    nom: 'Médias',
    icone: '',
    pages: [
      { page: 'magazine', nom: 'Le magazine' },
      { page: 'actualites', nom: 'Actualités' },
      { page: 'recompenses', nom: 'Classements des médias' },
    ],
  },
  {
    id: 'expansionsiege',
    nom: 'Expansion',
    icone: '',
    pages: [
      { page: 'expansionsiege', nom: 'Expansion (Seattle et Las Vegas)' },
      { page: 'expansion', nom: 'Draft d’expansion' },
    ],
  },
  {
    id: 'international',
    nom: 'International',
    icone: '',
    pages: [
      { page: 'etranger', nom: 'Matchs à l’étranger' },
      { page: 'liguesinter', nom: `${LIGUE} Europe et ${LIGUE} Africa` },
      { page: 'international', nom: 'Compétitions' },
    ],
  },
];

const RUBRIQUES: Rubrique[] = [
  {
    id: 'accueil',
    nom: 'Accueil',
    icone: '',
    pages: [
      { page: 'tableau', nom: 'Accueil' },
      { page: 'messages', nom: 'Messages' },
      { page: 'agenda', nom: 'Calendrier' },
      { page: 'mesmatchs', nom: 'Statistiques' },
    ],
  },
  {
    id: 'moi',
    nom: 'Moi',
    icone: '',
    pages: [
      { page: 'coach', nom: 'Profil et carrière' },
      { page: 'vieperso', nom: 'Vie perso' },
    ],
  },
  {
    id: 'equipe',
    nom: 'Mon équipe',
    icone: '',
    pages: [
      { page: 'equipe', nom: 'Effectif' },
      { page: 'tactique', nom: 'Tactique et minutes' },
      { page: 'rapportequipe', nom: 'Rapport d’équipe' },
      { page: 'vestiaire', nom: 'Vestiaire' },
      { page: 'entrainement', nom: 'Entraînement' },
      { page: 'trainingcamp', nom: 'Training camp' },
      { page: 'staff', nom: 'Staff' },
      { page: 'gleague', nom: `${LIGUE_DEV}` },
    ],
  },
  {
    id: 'club',
    nom: 'Club',
    icone: '',
    pages: [
      { page: 'proprio', nom: 'Propriétaire' },
      { page: 'salle', nom: 'Salle et finances' },
      { page: 'echanges', nom: 'Échanges' },
      { page: 'joueurs', nom: 'Joueurs de la ligue' },
      { page: 'equipes', nom: 'Équipes de la ligue' },
      { page: 'freeagency', nom: 'Free agency' },
      { page: 'draft', nom: 'Draft' },
      { page: 'favoris', nom: 'Mes favoris' },
      { page: 'transactions', nom: 'Transactions' },
      { page: 'expansion', nom: 'Expansion' },
    ],
  },
  {
    id: 'nba',
    nom: 'Ligue',
    icone: '',
    pages: [
      { page: 'calendrier', nom: 'Résultats' },
      { page: 'classements', nom: 'Classements' },
      { page: 'leaders', nom: 'Statistiques' },
      { page: 'playoffs', nom: 'Play-in et playoffs' },
      { page: 'evolutions', nom: 'Progressions' },
      { page: 'allstar', nom: 'All-Star' },
      { page: 'ceremonie', nom: 'Awards' },
      { page: 'records', nom: 'Records' },
      { page: 'histoire', nom: 'Histoire' },
      { page: 'commissaire', nom: 'Règles de la ligue' },
    ],
  },
  {
    id: 'medias',
    nom: 'Médias',
    icone: '',
    pages: [
      { page: 'magazine', nom: 'Le magazine' },
      { page: 'actualites', nom: 'Actualités et presse' },
      { page: 'recompenses', nom: 'Classements des médias' },
    ],
  },
  { id: 'international', nom: 'International', icone: '', pages: [{ page: 'international', nom: 'Compétitions' }] },
];

/** Rubrique d'une page (les fiches joueur, matchs et direct gardent la rubrique en cours). */
function rubriqueDe(vue: Vue, moi: string, rubriques: Rubrique[] = RUBRIQUES): IdRubrique | null {
  if (vue.page === 'equipe' && vue.id && vue.id !== moi) return rubriques === RUBRIQUES ? 'nba' : 'ligue';
  return rubriques.find((r) => r.pages.some((p) => p.page === vue.page))?.id ?? null;
}

/**
 * Mes joueurs et mon équipe sont surlignés partout (classements, stats, awards, listes), sauf sur les pages
 * qui ne parlent que de mon équipe : là, tout serait surligné.
 */
function surlignerMesJoueurs(vue: Vue, ligue: Ligue): boolean {
  const moi = ligue.equipeJoueur;
  const r = rubriqueDe(vue, moi);
  if (r === 'equipe' || r === 'moi') return false;
  if (['mesmatchs', 'agenda', 'proprio', 'echanges', 'match', 'direct'].includes(vue.page)) return false;
  if (vue.page === 'salle' && (!vue.id || vue.id === moi)) return false;
  if (vue.page === 'joueur' && ligue.joueurs[vue.id]?.equipeId === moi) return false;
  return true;
}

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
  const [animee, setAnimee] = useState(false);
  /** Écrans à montrer avant de reprendre la simulation (après un match). */
  const [suite, setSuite] = useState<Vue[]>([]);
  const arretDemande = useRef(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [direct, setDirect] = useState<{ resultat: ResultatMatch; interventions: Intervention[]; valide: boolean } | null>(null);
  const [dateCible, setDateCible] = useState('');
  const [arret, setArret] = useState<Arret | null>(null);
  const [confirmQuitter, setConfirmQuitter] = useState(false);
  const [fenetrePro, setFenetrePro] = useState(false);
  // Licence Pro : vérification discrète au lancement (un code remboursé est retiré ; hors ligne, rien ne change).
  useEffect(() => {
    void verifierLicence();
  }, []);
  /** Animation d'arrivée dans un club (nouvelle partie, nouveau poste). */
  const [arrivee, setArrivee] = useState(false);
  useEffect(() => {
    const montrer = () => setArrivee(true);
    window.addEventListener('fo-prise-de-fonction', montrer);
    return () => window.removeEventListener('fo-prise-de-fonction', montrer);
  }, []);
  /** Grand moment annoncé en plein écran (All-Star, playoffs, Finales). */
  const [annonce, setAnnonce] = useState<Annonce | null>(null);
  // Partie chargée pile sur un grand moment pas encore annoncé : on l'annonce tout de suite.
  useEffect(() => {
    if (!ligue) return;
    // Pack de noms importé (ou retiré) depuis la dernière fois : la partie suit.
    if (renommerPartie(ligue)) setVersion((v) => v + 1);
    setAnnonce(annonceDue(ligue));
  }, [ligue]);

  /** La fenêtre qui liste les raccourcis clavier. */
  const [aideTouches, setAideTouches] = useState(false);

  // Façon FM : la touche Espace appuie sur le grand bouton Continuer (sauf pendant une saisie).
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const cible = e.target as HTMLElement | null;
      if (cible && (cible.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName))) return;
      if (e.defaultPrevented || document.querySelector('.annonce-ecran, .progression, .pf, .lecteur-fond, [data-direct-en-cours]')) return;
      const bouton = document.querySelector<HTMLButtonElement>('.menu-lateral .btn-continuer');
      if (!bouton || bouton.disabled) return;
      e.preventDefault();
      bouton.click();
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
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

  const quitterRef = useRef(quitter);
  quitterRef.current = quitter;

  const aller = useCallback((vue: Vue) => {
    setHistorique((h) => {
      // Garde la position de l'écran qu'on quitte, pour y revenir au même endroit.
      const actuel = h[h.length - 1];
      memoireVues.set(actuel, { ...(memoireVues.get(actuel) ?? {}), __defil: window.scrollY });
      return [...h.slice(-30), vue];
    });
  }, []);

  const retour = () => setHistorique((h) => (h.length > 1 ? h.slice(0, -1) : h));

  // Appli Android : le bouton retour du téléphone ferme une fenêtre ouverte, sinon revient à l'écran précédent.
  useEffect(() => {
    let enlever: (() => void) | undefined;
    void import('@capacitor/core').then(async ({ Capacitor }) => {
      if (!Capacitor.isNativePlatform()) return;
      const { App: AppNative } = await import('@capacitor/app');
      const h = await AppNative.addListener('backButton', () => {
        const fond = document.querySelector('.lecteur-fond') as HTMLElement | null;
        if (fond) fond.click();
        else
          setHistorique((hist) => {
            if (hist.length > 1) return hist.slice(0, -1);
            // Premier écran : proposer de revenir à l'accueil (choix de partie), sinon l'appli passe en arrière-plan.
            if (window.confirm('Revenir à l’écran d’accueil ? Ta partie est sauvegardée.')) setTimeout(() => quitterRef.current(), 0);
            else void AppNative.minimizeApp();
            return hist;
          });
      });
      enlever = () => void h.remove();
    });
    return () => enlever?.();
  }, []);

  /** Un match en direct commencé mais pas fini : son résultat (joué jusqu'au bout) est inscrit avant d'avancer. */
  const directEnAttente = (l: Ligue) =>
    direct && !direct.valide && l.calendrier.some((m) => m.id === direct.resultat.id && m.jour === l.jour && !l.resultats[m.id]) ? direct : null;

  /** Simule jour après jour jusqu'à ce que `stop` soit vrai, en laissant respirer l'interface. */
  /** Une action importante t'attend : on ne bouge pas, on t'y emmène. */
  const bloquer = (a: ActionRequise) => {
    setArret({ raison: `Action requise : ${a.titre}`, page: a.page, ancre: a.ancre });
    aller({ page: a.page, ancre: a.ancre } as Vue);
  };
  const simuler = useCallback(
    async (stop: (l: Ligue, joues: number) => boolean, libelle: string, anime = false): Promise<boolean> => {
      if (!ligue || progression) return false;
      const requise = actionsRequises(ligue)[0];
      if (requise) {
        bloquer(requise);
        return true;
      }
      setErreur(null);
      setArret(null);
      arretDemande.current = false;
      setAnimee(anime);
      setSuite([]);
      let joues = 0;
      let cleArret: Arret | null = null;
      try {
        const d = directEnAttente(ligue);
        if (d) {
          simulerJour(ligue, undefined, d.resultat);
          setDirect({ ...d, valide: true });
          joues++;
        }
        while (!stop(ligue, joues) && ligue.phase !== 'terminee' && !arretDemande.current && !actionsRequises(ligue).length) {
          // Dates clés (veille de la trade deadline, All-Star break, All-Star Game) : on s'arrête toujours,
          // même en « une semaine » ou « jusqu'à la fin de la phase » (vérifié après `stop`, qui garde la priorité).
          const cle = joues > 0 ? arretCalendrier(ligue) : null;
          if (cle) {
            cleArret = cle;
            break;
          }
          simulerJour(ligue);
          joues++;
          if (anime) {
            // Les jours défilent sur le calendrier, comme dans NBA 2K.
            setProgression(`${formaterDate(ligue, ligue.jour)}`);
            setVersion((v) => v + 1);
            await new Promise((r) => setTimeout(r, 90));
          } else if (joues % 4 === 0) {
            setProgression(`${libelle}… ${formaterDate(ligue, ligue.jour)}`);
            await new Promise((r) => setTimeout(r, 0));
          }
        }
        await sauvegarder(ligue);
      } catch (e) {
        setErreur(`Erreur pendant la simulation : ${(e as Error).message}`);
      } finally {
        setProgression(null);
        setAnimee(false);
        setVersion((v) => v + 1);
      }
      // Grand moment (All-Star, playoffs, Finales) : annonce plein écran, elle t'emmène où il faut.
      const grandMoment = annonceDue(ligue);
      if (grandMoment) {
        setAnnonce(grandMoment);
        if (cleArret) setArret(cleArret);
        return true;
      }
      // Une action importante vient d'arriver (vote All-Star…) : on s'arrête et on t'y emmène.
      const nouvelle = actionsRequises(ligue)[0];
      if (nouvelle) {
        bloquer(nouvelle);
        return true;
      }
      if (cleArret) {
        setArret(cleArret);
        if (cleArret.page === 'allstar' || cleArret.page === 'playoffs') aller({ page: cleArret.page });
        return true;
      }
      return false;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ligue, progression, direct],
  );

  /** Ouvre (ou reprend) mon match du jour en direct : rien n'est inscrit avant la fin. */
  const jouerEnDirect = useCallback(() => {
    if (!ligue || progression) return;
    const requise = actionsRequises(ligue).find((a) => a.id === 'effectif');
    if (requise) {
      bloquer(requise);
      return;
    }
    setErreur(null);
    try {
      if (!directEnAttente(ligue)) {
        const r = simulerMatchDirect(ligue);
        if (!r) return;
        setDirect({ resultat: r, interventions: [], valide: false });
      }
      setHistorique((h) => [...h.slice(-30), { page: 'direct' }]);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setErreur(`Erreur pendant le match : ${(e as Error).message}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ligue, progression, direct]);

  const intervenir = useCallback(
    (iv: Intervention) => {
      if (!ligue || !direct || direct.valide) return;
      const interventions = [...direct.interventions, iv];
      const r = simulerMatchDirect(ligue, interventions);
      if (r) setDirect({ resultat: r, interventions, valide: false });
    },
    [ligue, direct],
  );

  const terminerDirect = useCallback(async () => {
    if (!ligue || !direct || direct.valide) return;
    if (directEnAttente(ligue)) simulerJour(ligue, undefined, direct.resultat);
    setDirect({ ...direct, valide: true });
    // Ensuite, « Continuer » montre les news du jour puis le tableau de bord avant de repartir.
    setSuite([{ page: 'actualites', depuis: ligue.jour - 1 }, { page: 'tableau' }]);
    await sauvegarder(ligue);
    setVersion((v) => v + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ligue, direct]);

  const actualiser = useCallback(async () => {
    if (!ligue) return;
    attribuerNumeros(ligue); // une signature ou un échange : numéros uniques dans chaque club
    await sauvegarder(ligue);
    setVersion((v) => v + 1);
  }, [ligue]);

  // Une lettre ouvre une page (E effectif, T tactique, M messages…). Pendant un direct, les touches pilotent le match.
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const cible = e.target as HTMLElement | null;
      if (cible && (cible.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName))) return;
      if (aideTouches && (e.key === 'Escape' || e.key === '?')) return setAideTouches(false);
      if (!ligue || document.querySelector('.annonce-ecran, .progression, .pf, .lecteur-fond, .modal-fond')) return;
      const k = e.key.toLowerCase();
      if (document.querySelector('[data-direct-en-cours]')) {
        const bouton = document.querySelector<HTMLButtonElement>(`[data-touche="${CSS.escape(k)}"]`);
        if (bouton) {
          e.preventDefault();
          bouton.click();
        }
        return;
      }
      if (k === '?') return setAideTouches(true);
      if (k === '/') {
        e.preventDefault();
        document.querySelector<HTMLInputElement>('.entete input')?.focus();
        return;
      }
      if (k === 'arrowleft') return document.querySelector<HTMLButtonElement>('.nav .nav-retour')?.click();
      const r = RACCOURCIS.find((x) => x.touche === k);
      const rubriques = estCommissaire(ligue) ? RUBRIQUES_COMMISSAIRE : RUBRIQUES;
      if (r && rubriques.some((x) => x.pages.some((p) => p.page === r.page))) aller({ page: r.page } as Vue);
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [ligue, aller, aideTouches]);

  // Arrivée à la présaison : les quatre matchs amicaux sont programmés et s'affichent au calendrier.
  useEffect(() => {
    if (!ligue || prochaineEtape(ligue)?.id !== 'presaison' || ligue.presaison?.saison === ligue.saison) return;
    planifierPresaison(ligue);
    void actualiser();
  }, [ligue, version, actualiser]);
  const simulerJusqua = useCallback((jour: number) => simuler((l) => l.jour >= jour, 'Simulation', true), [simuler]);
  const contexte = useMemo(
    () => (ligue ? { ligue, version, aller, actualiser, remplacer: ouvrir, simulerJusqua, enSimulation: !!progression, quitter } : null),
    [ligue, version, aller, actualiser, ouvrir, simulerJusqua, progression, quitter],
  );

  const vueHaut = historique[historique.length - 1];
  useLayoutEffect(() => {
    const y = (memoireVues.get(vueHaut)?.__defil as number | undefined) ?? 0;
    const ancre = vueHaut?.ancre;
    if (ancre && !y) {
      // Mène directement à l'endroit où agir (le contenu peut arriver un peu après le rendu).
      let essais = 0;
      const descendre = () => {
        const el = trouverAncre(ancre);
        if (el) {
          descendreA(el);
          // Des cartes au-dessus peuvent encore s'allonger : on se recale une fois.
          setTimeout(() => el.isConnected && descendreA(el), 200);
          el.classList.add('ancre-visee');
          setTimeout(() => el.classList.remove('ancre-visee'), 1800);
        } else if (essais++ < 20) setTimeout(descendre, 60);
        else window.scrollTo({ top: 0 });
      };
      requestAnimationFrame(descendre);
      return;
    }
    window.scrollTo({ top: y });
    // Le contenu peut s'allonger juste après le rendu : on réessaie une fois.
    if (y) requestAnimationFrame(() => window.scrollTo({ top: y }));
  }, [vueHaut]);
  if (!ligue || !contexte) return <Accueil onOuvrir={ouvrir} erreur={erreur} />;

  const vue = historique[historique.length - 1];
  const commissaire = estCommissaire(ligue);
  const rubriques = commissaire ? RUBRIQUES_COMMISSAIRE : RUBRIQUES;
  const monEquipe = ligue.equipes.find((e) => e.id === ligue.equipeJoueur);
  const phase = ligue.phase;
  const monProchain = prochainMatch(ligue, ligue.equipeJoueur);

  // En playoffs : on simule tour par tour (fin du 1er tour, des demi-finales…), jamais tout d'un coup.
  const tourActuel = phase === 'playoffs' ? tourEnCours(ligue) : 0;
  const finDePhase = (l: Ligue) => l.phase !== phase || (phase === 'playoffs' && tourEnCours(l) > tourActuel);
  const libelleFin =
    phase === 'saison' ? 'Fin de saison régulière' : phase === 'playin' ? 'Fin du play-in' : `Fin ${NOMS_TOURS_DE[Math.min(4, tourActuel)] ?? 'des playoffs'}`;

  const idRubrique =
    [...historique]
      .reverse()
      .map((v) => rubriqueDe(v, ligue.equipeJoueur, rubriques))
      .find((r): r is IdRubrique => !!r) ?? rubriques[0].id;
  const rubrique = rubriques.find((r) => r.id === idRubrique) ?? rubriques[0];
  const pagesVisibles = rubrique.pages.filter((o) => o.page !== 'expansion' || ligue.expansion);
  const pageActive = (p: Vue['page']) => vue.page === p && (p !== 'equipe' || !('id' in vue) || !vue.id || vue.id === ligue.equipeJoueur);
  const preparation = enPreparation(ligue);
  const nbNonLus = nonLues(ligue).length;
  const ligneMenu = monEquipe
    ? classementConference(ligue.equipes, Object.values(ligue.resultats), monEquipe.conference).find((x) => x.equipeId === monEquipe.id)
    : undefined;
  const bilanMenu = monEquipe && ligneMenu ? `${ligneMenu.v}-${ligneMenu.d} · ${ordinal(ligneMenu.rang)} ${monEquipe.conference}` : '';
  const etapeFin = phase === 'terminee' ? etapeFinSaison(ligue) : null;
  const matchAujourdhui = !preparation && monProchain && monProchain.jour === ligue.jour && (phase === 'saison' || phase === 'playin' || phase === 'playoffs');

  const continuer = async () => {
    // Après un match (façon FM) : résultat, puis conférence et news, puis tableau de bord, le même jour.
    if (suite.length) {
      const [v, ...reste] = suite;
      setSuite(reste);
      aller(v);
      return;
    }
    const enDirect = !!directEnAttente(ligue);
    const { stop, etat } = preparerContinuer(ligue);
    setArret(null);
    // Les jours défilent un par un jusqu'au prochain événement.
    if (await simuler(stop, 'On avance', true)) return;
    if (commissaire) {
      const a = etat.arret;
      setArret(a);
      if (a?.page === 'dossiers' || a?.page === 'rapports') aller({ page: a.page, id: a.id });
      else if (a?.page === 'playoffs') aller({ page: 'playoffs' });
      return;
    }
    if (etat.matchJoue) {
      const apres: Vue[] = [{ page: 'actualites', depuis: ligue.jour - 1 }, { page: 'tableau' }];
      if (enDirect) {
        aller(apres[0]);
        setSuite(apres.slice(1));
      } else {
        aller({ page: 'match', id: etat.matchJoue });
        setSuite(apres);
      }
      if (etat.arret?.raison !== 'Match terminé') setArret(etat.arret);
      return;
    }
    // Le jour de match se voit déjà sur le bouton du haut : pas de bandeau en plus.
    // Le week-end All-Star s'ouvre directement.
    if (etat.arret?.page === 'allstar') {
      aller({ page: 'allstar' });
      return;
    }
    // Fin d'un tour de playoffs : le tableau des séries, avec le bandeau du tour suivant.
    if (etat.arret?.page === 'playoffs' && etat.arret.raison.startsWith('Fin ')) {
      setArret(etat.arret);
      aller({ page: 'playoffs' });
      return;
    }
    setArret(etat.arret?.raison === 'Jour de match' ? null : etat.arret);
  };
  const libelleSuite =
    suite[0]?.page === 'actualites' ? (ligue.presse?.enAttente.length ? 'Conférence de presse' : 'Les news') : suite[0]?.page === 'tableau' ? 'Accueil' : null;

  return (
    <Jeu.Provider value={contexte}>
      <div className={`cadre ${vue.page === 'direct' && directEnAttente(ligue) ? 'en-direct' : ''}`}>
        {aideTouches && <AideRaccourcis pages={new Set(rubriques.flatMap((r) => r.pages.map((p) => p.page)))} onFermer={() => setAideTouches(false)} />}
        <aside className="menu-lateral">
          <div className="menu-marque">
            <span className="menu-mono" data-sans-traduction>
              F<span>O</span>
            </span>
            <span className="menu-libelle">
              Front Office <b>27</b>
            </span>
          </div>
          {monEquipe ? (
            <button className="menu-logo" title={`${monEquipe.ville} ${monEquipe.nom}`} onClick={() => aller({ page: 'equipe' })}>
              <span className="menu-badge" style={{ background: monEquipe.couleurs[0], boxShadow: `inset 0 -4px 0 ${monEquipe.couleurs[1]}` }}>
                {monEquipe.symbole && monEquipe.symbole.length <= 3 ? monEquipe.symbole : monEquipe.id}
              </span>
              <span className="menu-libelle">
                <strong>
                  {monEquipe.ville} {monEquipe.nom}
                </strong>
                <small>{bilanMenu}</small>
              </span>
            </button>
          ) : (
            <div className="menu-logo" title="Bureau du commissaire">
              <LogoJeu taille={34} />
              <span className="menu-libelle">
                <strong>Commissaire</strong>
                <small>{ligue.coach.nom}</small>
              </span>
            </div>
          )}
          <nav className="menu-rubriques">
            {rubriques.map((r) => (
              <button key={r.id} className={`menu-item ${r.id === idRubrique ? 'actif' : ''}`} onClick={() => aller({ page: r.pages[0].page } as Vue)}>
                <span className="menu-icone">
                  <Icone nom={r.id} />
                  {(r.id === 'accueil' || r.id === 'siege') && (commissaire ? dossiersOuverts(ligue).length : nbNonLus) > 0 && (
                    <span className="pastille">{commissaire ? dossiersOuverts(ligue).length : nbNonLus > 99 ? '99+' : nbNonLus}</span>
                  )}
                </span>
                <span className="menu-libelle">{r.nom}</span>
              </button>
            ))}
          </nav>
          <div className="menu-raccourcis">
            {RACCOURCIS.filter((r) => r.epingle && rubriques.some((x) => x.pages.some((p) => p.page === r.page))).map((r) => (
              <button key={r.touche} className={pageActive(r.page) ? 'actif' : ''} onClick={() => aller({ page: r.page } as Vue)}>
                <kbd data-sans-traduction>{r.touche.toUpperCase()}</kbd>
                <span>{r.nom}</span>
              </button>
            ))}
          </div>
          <div className="menu-pied">
            <div className="menu-date" title={`${nomSaison(ligue.saison)} · ${LIBELLE_PHASE[phase]}`}>
              <span>
                {phase === 'terminee'
                  ? 'Fin de saison : draft'
                  : phase === 'intersaison'
                    ? 'Été : free agency'
                    : preparation
                      ? `Présaison · ${formaterDate(ligue, jourCourant(ligue), false, true)}`
                      : formaterDate(ligue, ligue.jour, false, true)}
              </span>
              {!commissaire && (
                <button className="menu-messages" onClick={() => aller({ page: 'messages' } as Vue)}>
                  <i className={nbNonLus ? 'actif' : ''} />
                  {nbNonLus} message{nbNonLus > 1 ? 's' : ''}
                </button>
              )}
            </div>
            <div className="barre-sim">
              {preparation ? (
                <BoutonsPreparation />
              ) : phase !== 'terminee' && phase !== 'intersaison' ? (
                <>
                  {matchAujourdhui && !libelleSuite ? (
                    <>
                      <button className="btn btn-principal btn-continuer" onClick={jouerEnDirect} title="Ouvrir la page du match et le suivre en direct">
                        <span>{directEnAttente(ligue) ? 'Reprendre le direct' : 'Jour de match'}</span>
                        <Icone nom="continuer" taille={16} />
                      </button>
                      <button className="btn" onClick={continuer} title="Jouer le match directement, sans le suivre">
                        Simuler
                      </button>
                    </>
                  ) : (
                    <button
                      className="btn btn-principal btn-continuer"
                      onClick={continuer}
                      title="Avance jour par jour et s’arrête tout seul au prochain événement"
                    >
                      <span>{libelleSuite ?? 'Continuer'}</span>
                      <Icone nom="continuer" taille={16} />
                    </button>
                  )}
                  <details className="menu-sim">
                    <summary className="btn" title="Autres façons d’avancer">
                      ⋯
                    </summary>
                    <div
                      className="menu-sim-liste"
                      onClick={(e) => {
                        if ((e.target as HTMLElement).tagName === 'BUTTON') e.currentTarget.parentElement?.removeAttribute('open');
                      }}
                    >
                      <button className="btn" onClick={() => simuler((_, n) => n >= 1, 'Simulation')}>
                        Un jour
                      </button>
                      <button className="btn" onClick={() => simuler((_, n) => n >= 7, 'Simulation')}>
                        Une semaine
                      </button>
                      <button className="btn" onClick={() => simuler((_, n) => n >= 30, 'Simulation')}>
                        Un mois
                      </button>
                      {monProchain && (
                        <button className="btn" onClick={() => simuler((l) => l.jour > monProchain.jour, 'Simulation')}>
                          Jusqu’après mon prochain match
                        </button>
                      )}
                      <span className="champ-date">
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
                          Jusqu’à cette date
                        </button>
                      </span>
                      <button className="btn" onClick={() => simuler(finDePhase, libelleFin)}>
                        {libelleFin}
                      </button>
                    </div>
                  </details>
                </>
              ) : phase === 'terminee' && etapeFin !== 'freeagency' ? (
                <BoutonsFinSaison etape={etapeFin!} />
              ) : phase === 'terminee' ? (
                <button
                  className="btn btn-principal btn-continuer"
                  title="Ouvre la free agency"
                  onClick={async () => {
                    if (ligue.emploi?.licencie) {
                      aller({ page: 'proprio' });
                      return;
                    }
                    const requise = actionsRequises(ligue)[0];
                    if (requise) {
                      bloquer(requise);
                      return;
                    }
                    setArret(null);
                    ouvrirIntersaison(ligue);
                    await actualiser();
                    aller({ page: commissaire ? 'tableau' : 'evolutions' });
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
                    className="btn btn-principal btn-continuer"
                    onClick={async () => {
                      const requise = actionsRequises(ligue)[0];
                      if (requise) {
                        bloquer(requise);
                        return;
                      }
                      // Au-delà des saisons gratuites, la suite de la carrière demande le plan Pro.
                      if (!commissaire && saisonVerrouillee(ligue.saison, ligue.saisonInitiale)) {
                        setFenetrePro(true);
                        return;
                      }
                      setArret(null);
                      // Ton effectif est validé plus tard, au coup d'envoi (étape « Effectif à valider »).
                      lancerSaison(ligue, { couperAuto: false });
                      await actualiser();
                      aller({ page: 'tableau' });
                    }}
                  >
                    Lancer la saison {nomSaison(ligue.saison)}
                  </button>
                </>
              )}
            </div>
            <div className="menu-espace">
              ou touche Espace ·{' '}
              <button className="btn-lien" onClick={() => setAideTouches(true)}>
                Tous les raccourcis
              </button>
            </div>
          </div>
        </aside>
        <div className="zone">
          <header className="entete">
            <div className="entete-haut">
              <h1 className="titre-jeu">{vue.page === 'joueur' ? 'Fiche joueur' : (rubriques.find((r) => r.id === idRubrique)?.nom ?? 'Accueil')}</h1>
              <Recherche />
              <div className="entete-partie">
                <button
                  className={`btn ${vue.page === 'sauvegardes' ? 'actif' : ''}`}
                  onClick={() => aller({ page: 'sauvegardes' })}
                  title="Sauvegarder la partie à ce moment, revenir à une sauvegarde, exporter un fichier"
                >
                  <Icone nom="partie" taille={15} />
                  <span>Partie</span>
                </button>
                <button className="btn" onClick={() => setConfirmQuitter(true)} title="Revenir au menu principal">
                  <Icone nom="quitter" taille={15} />
                  <span>Quitter</span>
                </button>
              </div>
            </div>
            <nav className="nav">
              {historique.length > 1 && (
                <button className="nav-retour" onClick={retour} title="Retour">
                  ←
                </button>
              )}
              {pagesVisibles.map((o) => (
                <button key={o.page} className={pageActive(o.page) ? 'actif' : ''} onClick={() => aller({ page: o.page } as Vue)}>
                  {o.nom}
                  {raccourciDe(o.page) && <kbd data-sans-traduction>{raccourciDe(o.page)}</kbd>}
                  {o.page === 'dossiers' && dossiersOuverts(ligue).length > 0 && (
                    <span className="pastille pastille-ligne">{dossiersOuverts(ligue).length}</span>
                  )}
                  {o.page === 'messages' && nbNonLus > 0 && <span className="pastille pastille-ligne">{nbNonLus > 99 ? '99+' : nbNonLus}</span>}
                </button>
              ))}
            </nav>
            {arret && !(arret.raison.startsWith('Action requise') && !actionsRequises(ligue).length) && (
              <div className="bandeau-arret">
                <span>⏸ {arret.raison}</span>
                {arret.page && (
                  <button
                    className="btn-lien"
                    onClick={() => {
                      aller({ page: arret.page!, id: arret.id, article: arret.id, ancre: arret.ancre } as Vue);
                      setArret(null);
                    }}
                  >
                    Voir
                  </button>
                )}
                <button className="btn-lien" onClick={() => setArret(null)} title="Fermer">
                  ✕
                </button>
              </div>
            )}
          </header>
          {/* Retour toujours à portée de main, sans remonter en haut de la page. */}
          {historique.length > 1 && (
            <button className="retour-flottant" onClick={retour} title="Retour" aria-label="Retour à la page précédente">
              ←
            </button>
          )}
          <main className={`contenu${surlignerMesJoueurs(vue, ligue) ? ' surligne-moi' : ''}`}>
            <VueCourante.Provider value={vue}>
              {erreur && <div className="erreur">{erreur}</div>}
              <ActionsRequises />
              {vue.page === 'tableau' && (commissaire ? <Bureau /> : <TableauDeBord />)}
              {vue.page === 'dossiers' && <Dossiers key={vue.id ?? ''} id={vue.id} />}
              {vue.page === 'rapports' && <Rapports key={vue.id ?? ''} id={vue.id} />}
              {vue.page === 'siege' && <EquipeDirection />}
              {vue.page === 'audiences' && <Audiences />}
              {vue.page === 'droitstv' && <DroitsTV />}
              {vue.page === 'expansionsiege' && <ExpansionSiege />}
              {vue.page === 'liguesinter' && <LiguesInter />}
              {vue.page === 'calendriersiege' && <CalendrierSiege />}
              {vue.page === 'etranger' && <MatchsEtranger />}
              {vue.page === 'calendrier' && <Calendrier jourInitial={vue.jour} />}
              {vue.page === 'classements' && <Classements />}
              {vue.page === 'leaders' && <Leaders />}
              {vue.page === 'equipe' && <FicheEquipe key={`${vue.id ?? ''}-${vue.onglet ?? ''}`} id={vue.id ?? ligue.equipeJoueur} onglet={vue.onglet} />}
              {vue.page === 'joueur' && <FicheJoueur key={`${vue.id}-${vue.onglet ?? ''}`} id={vue.id} onglet={vue.onglet} />}
              {vue.page === 'match' && <BoxScore id={vue.id} />}
              {vue.page === 'playoffs' && <Playoffs />}
              {vue.page === 'recompenses' && <Recompenses key={vue.type ?? ''} type={vue.type} />}
              {vue.page === 'evolutions' && <Evolutions />}
              {vue.page === 'transactions' && <Transactions />}
              {vue.page === 'draft' && <Draft />}
              {vue.page === 'favoris' && <Favoris />}
              {vue.page === 'messages' && <Messages />}
              {vue.page === 'mesmatchs' && <MesMatchs saison={vue.saison} />}
              {vue.page === 'tactique' && <TactiqueVue />}
              {vue.page === 'rapportequipe' && <RapportEquipeVue />}
              {vue.page === 'coach' && <MonCoach />}
              {vue.page === 'staff' && <StaffVue />}
              {vue.page === 'ceremonie' && <Ceremonie />}
              {vue.page === 'allstar' && <AllStarVue />}
              {vue.page === 'histoire' && <Histoire />}
              {vue.page === 'actualites' && <Actualites key={`${vue.depuis ?? -1}-${vue.article ?? ''}`} depuis={vue.depuis} article={vue.article} />}
              {vue.page === 'trainingcamp' && <TrainingCampVue />}
              {vue.page === 'commissaire' && <Commissaire />}
              {vue.page === 'vieperso' && <ViePersoVue />}
              {vue.page === 'international' && <InternationalVue />}
              {vue.page === 'gleague' && <GLeagueVue />}
              {vue.page === 'vestiaire' && <VestiaireVue key={vue.id ?? ''} joueurInitial={vue.id} />}
              {vue.page === 'expansion' && <ExpansionVue />}
              {vue.page === 'entrainement' && <EntrainementVue />}
              {vue.page === 'proprio' && <ProprioVue />}
              {vue.page === 'joueurs' && <ListeJoueurs />}
              {vue.page === 'equipes' && <ListeEquipes />}
              {vue.page === 'records' && <Records />}
              {vue.page === 'echanges' && <Echanges key={JSON.stringify(vue.offre ?? null)} initiale={vue.offre} />}
              {vue.page === 'freeagency' && <FreeAgency />}
              {vue.page === 'direct' &&
                (direct ? (
                  <Direct
                    key={direct.resultat.id}
                    resultat={direct.resultat}
                    interventions={direct.interventions}
                    valide={direct.valide}
                    onIntervenir={intervenir}
                    onTerminer={terminerDirect}
                  />
                ) : (
                  <div className="vide">Aucun match en direct.</div>
                ))}
              {vue.page === 'agenda' && (commissaire ? <AgendaSiege /> : <MonCalendrier />)}
              {vue.page === 'magazine' && <Magazine />}
              {vue.page === 'sauvegardes' && <Sauvegardes />}
              {vue.page === 'salle' && <SalleVue key={vue.id ?? ''} id={vue.id} />}
            </VueCourante.Provider>
          </main>
        </div>
      </div>
      {progression && animee && (
        <div className="progression-discrete">
          <span>⏩ Simulation · {progression}</span>
          <button className="btn" onClick={() => (arretDemande.current = true)}>
            Arrêter
          </button>
        </div>
      )}
      {progression && !animee && (
        <div className="progression">
          <div className="carte">{progression}</div>
        </div>
      )}
      {arrivee && ligue.mode !== 'commissaire' && <PriseDeFonction ligue={ligue} fermer={() => setArrivee(false)} />}
      {fenetrePro && (
        <FenetrePro
          fermer={() => setFenetrePro(false)}
          raison={`Tes ${SAISONS_GRATUITES} saisons gratuites sont jouées. Pour lancer la saison ${nomSaison(ligue.saison)} et continuer ta carrière, passe au plan Pro : ta partie reprend exactement où tu l’as laissée.`}
        />
      )}
      {confirmQuitter && (
        <Fenetre fermer={() => setConfirmQuitter(false)}>
          <div className="carte">
            <h2>Quitter la partie ?</h2>
            <p>
              Ta partie est enregistrée telle qu’elle est maintenant ({nomSaison(ligue.saison)}, {formaterDate(ligue, Math.max(0, ligue.jour), false, true)}).
              Tu la retrouveras dans « Continuer » au menu principal.
            </p>
            <div className="ligne-actions" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => setConfirmQuitter(false)}>
                Rester
              </button>
              <button
                className="btn btn-principal"
                onClick={async () => {
                  await sauvegarder(ligue);
                  setConfirmQuitter(false);
                  quitter();
                }}
              >
                Sauvegarder et quitter
              </button>
            </div>
          </div>
        </Fenetre>
      )}
      {annonce && (
        <AnnonceEcran
          a={annonce}
          ligue={ligue}
          aller={aller}
          fermer={async () => {
            setAnnonce(null);
            await sauvegarder(ligue);
            setVersion((v) => v + 1);
          }}
        />
      )}
    </Jeu.Provider>
  );
}
