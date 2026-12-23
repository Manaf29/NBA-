import { FenetrePro, PRIX_PRO, SAISONS_GRATUITES, estCreateur, estPro, quitterModeCreateur } from './Pro';
import { VersionJeu } from './MiseAJour';
import { pc } from './pc';
import { useEffect, useMemo, useRef, useState } from 'react';
import { annoncerPriseDeFonction } from './PriseDeFonction';
import { chargerJoueurs, EQUIPES_SOURCE } from '../moteur/donnees';
import { appliquerAjustement, type Ajustements } from '../moteur/editeur';
import { noteEquipe } from '../moteur/notes';
import { LIBELLE_FORMAT_PLAYOFFS, nomSaison, nouvellePartie, type FormatPlayoffs, type Ligue } from '../moteur/saison';
import type { Equipe } from '../moteur/types';
import { charger, chargerAjustements, importerFichier, listerParties, supprimerAvecCopies, sauvegarder, type ResumePartie } from '../sauvegarde/db';
import { Logo, Note, nomComplet } from './commun';
import { Editeur } from './pages/Editeur';
import { CreationCoach } from './CreationCoach';
import { coachParDefaut, type Coach } from '../moteur/coach';
import { minimumMatchs } from '../moteur/stats';
import { LIBELLE_DIFFICULTE, type Difficulte } from '../moteur/trades';
import { LIBELLE_FORMAT, matchsParEquipe, type FormatSaison } from '../moteur/calendrier';
import { VEGAS_PAR_DEFAUT, equipesExpansion, realigner, type IdentiteVegas } from '../moteur/expansion';
import { changerPack, lirePack, packActif } from '../moteur/packNoms';
import { LIGUE, NOM_LIGUE_COMPLET, NOM_LIGUE_DEFAUT } from '../moteur/marque';
import { ChoixLangue } from './ChoixLangue';
import { Icone } from './Icones';

const SYMBOLES = ['🎰', '🃏', '🎲', '♠️', '⭐', '🌵', '🦂', '🐺', '🦅', '🔥', '⚡', '👑', 'LV'];
type ModeExpansion = 'aucune' | '2027' | '2028';
type Ecran = 'intro' | 'menu' | 'nouvelle' | 'creation' | 'charger' | 'pack' | 'options' | 'credits' | 'editeur';

/** Liens de la communauté (à remplir quand le subreddit et le serveur existeront). */
const LIENS_COMMUNAUTE = { reddit: '', discord: '' };

const PHASES: Record<string, string> = {
  saison: 'saison régulière',
  playin: 'play-in',
  playoffs: 'playoffs',
  terminee: 'saison terminée',
  intersaison: 'intersaison',
};

/** Difficulté d'une franchise d'après sa note, du point de vue du GM qui arrive. */
const DEFIS = {
  facile: { nom: 'Facile', couleur: 'var(--vert)', attente: 'Jouer le titre' },
  moyen: { nom: 'Moyen', couleur: 'var(--jaune)', attente: 'Aller en playoffs' },
  difficile: { nom: 'Difficile', couleur: '#f2885a', attente: 'Progresser' },
  reconstruction: { nom: 'Reconstruction', couleur: '#9bb4ff', attente: 'Développer les jeunes' },
};
type Defi = keyof typeof DEFIS;

function ilYA(date: string): string {
  const min = Math.round((Date.now() - new Date(date).getTime()) / 60000);
  if (min < 2) return 'à l’instant';
  if (min < 60) return `il y a ${min} minutes`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} heure${h > 1 ? 's' : ''}`;
  const j = Math.round(h / 24);
  return `il y a ${j} jour${j > 1 ? 's' : ''}`;
}

/** L'intro passe à chaque lancement du jeu ; pas quand on revient au menu depuis une partie. */
let introVue = false;

export function Accueil({ onOuvrir, erreur }: { onOuvrir: (l: Ligue) => void; erreur: string | null }) {
  const [ecran, setEcran] = useState<Ecran>(() => (introVue ? 'menu' : 'intro'));
  const [createur, setCreateur] = useState(estCreateur);
  const [, setProVersion] = useState(0);
  const [parties, setParties] = useState<ResumePartie[]>([]);
  const [choix, setChoix] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(erreur);
  const [occupe, setOccupe] = useState(false);
  const [ajustements, setAjustements] = useState<Ajustements>({});
  const [format, setFormat] = useState<FormatSaison>('nba');
  const [modeExpansion, setModeExpansion] = useState<ModeExpansion>('aucune');
  const [versEst, setVersEst] = useState<'MEM' | 'MIN'>('MEM');
  const [vegas, setVegas] = useState<IdentiteVegas>(VEGAS_PAR_DEFAUT);
  const [formatPlayoffs, setFormatPlayoffs] = useState<FormatPlayoffs>('5577');
  const [playin, setPlayin] = useState(true);
  const [blessures, setBlessures] = useState(true);
  const [international, setInternational] = useState(true);
  const [deadline, setDeadline] = useState(0.635);
  const [difficulte, setDifficulte] = useState<Difficulte>('normal');
  const [mode, setMode] = useState<'gm' | 'commissaire'>('gm');
  const [fenetrePro, setFenetrePro] = useState<string | null>(null);
  const pro = estPro() || createur;
  const [nomCommissaire, setNomCommissaire] = useState('');
  const [pack, setPack] = useState(packActif());

  const equipesDepart = useMemo(() => {
    const eq: Equipe[] = EQUIPES_SOURCE.map((e) => ({ ...e }));
    if (modeExpansion === '2027') {
      eq.push(...equipesExpansion(vegas));
      realigner(eq, versEst);
    }
    return eq;
    // Le pack change les noms des équipes de base : on recalcule.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modeExpansion, versEst, vegas, pack]);
  const nbMatchs = useMemo(() => matchsParEquipe(equipesDepart, format), [equipesDepart, format]);

  const rafraichir = () =>
    listerParties()
      .then((p) => setParties([...p].sort((a, b) => b.majLe.localeCompare(a.majLe))))
      .catch((e) => setMessage(String(e.message ?? e)));
  useEffect(() => {
    rafraichir();
  }, []);
  useEffect(() => {
    if (ecran !== 'editeur')
      chargerAjustements()
        .then(setAjustements)
        .catch(() => undefined);
    if (ecran !== 'intro') introVue = true;
  }, [ecran]);

  // Force de chaque équipe : tout l'effectif, titulaires pondérés plus fort.
  const forces = useMemo(() => {
    const js = chargerJoueurs();
    for (const j of js) if (ajustements[j.id]) appliquerAjustement(j, ajustements[j.id]);
    const res: Record<string, number> = {};
    for (const e of EQUIPES_SOURCE) res[e.id] = noteEquipe(js.filter((j) => j.equipeId === e.id).map((j) => j.general));
    return res;
  }, [ajustements]);
  const defis = useMemo(() => {
    const ordre = Object.entries(forces).sort((a, b) => b[1] - a[1]);
    const d: Record<string, Defi> = {};
    ordre.forEach(([id], i) => (d[id] = i < 8 ? 'facile' : i < 17 ? 'moyen' : i < 24 ? 'difficile' : 'reconstruction'));
    return d;
  }, [forces]);

  const parId = (id: string) =>
    equipesDepart.find((e) => e.id === id) ?? EQUIPES_SOURCE.find((e) => e.id === id) ?? equipesExpansion(VEGAS_PAR_DEFAUT).find((e) => e.id === id)!;

  const commencer = async (coach: Coach) => {
    if (!choix && mode === 'gm') return;
    setOccupe(true);
    try {
      const expansion = modeExpansion === 'aucune' ? undefined : { annee: modeExpansion === '2027' ? (2027 as const) : (2028 as const), versEst, vegas };
      const l = nouvellePartie(choix ?? '', undefined, await chargerAjustements(), coach, {
        mode,
        format,
        expansion,
        formatPlayoffs,
        playin,
        blessures,
        international,
        deadline,
        difficulte,
      });
      await sauvegarder(l);
      introVue = true;
      onOuvrir(l);
      if (mode === 'gm') annoncerPriseDeFonction();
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
    if (!confirm('Supprimer définitivement cette partie (et ses sauvegardes manuelles) ?')) return;
    await supprimerAvecCopies(id);
    rafraichir();
  };

  const importer = async (f: File | undefined) => {
    if (!f) return;
    try {
      onOuvrir(await importerFichier(await f.text()));
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const importerPack = async (f: File | undefined) => {
    if (!f) return;
    try {
      const p = lirePack(await f.text());
      changerPack(p);
      setPack(p);
      setMessage(null);
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  if (ecran === 'intro') return <Intro onFin={() => setEcran('menu')} />;
  if (ecran === 'editeur') return <Editeur onRetour={() => setEcran('menu')} />;
  if (ecran === 'creation' && choix)
    return (
      <div className="fo-ecran">
        <EnteteNouvelle etape={2} retour={() => setEcran('nouvelle')} />
        <div className="contenu" style={{ maxWidth: 1000, margin: '0 auto' }}>
          {message && <div className="erreur">{message}</div>}
          <CreationCoach equipe={nomComplet(parId(choix))} occupe={occupe} onValider={commencer} onAnnuler={() => setEcran('nouvelle')} />
        </div>
      </div>
    );

  const derniere = parties[0];

  if (ecran === 'menu')
    return (
      <div className="fo-ecran fo-menu">
        <header className="fo-entete">
          <button className="fo-marque" title="Front Office 27">
            <span className="fo-monogramme" data-sans-traduction>
              F<span>O</span>
            </span>
            <span className="fo-nom">
              Front Office <b>27</b>
            </span>
          </button>
          {createur && (
            <button
              className="badge"
              title="Quitter le mode créateur sur cet appareil"
              onClick={() => {
                if (!window.confirm('Quitter le mode créateur sur cet appareil ?')) return;
                quitterModeCreateur();
                setCreateur(false);
              }}
            >
              Mode créateur ✕
            </button>
          )}
          <ChoixLangue />
        </header>
        {message && <div className="erreur fo-message">{message}</div>}
        <main className="fo-menu-corps">
          <section className="fo-modes">
            <div>
              <div className="surtitre">Nouvelle partie</div>
              <h1 className="fo-h1">Choisis ton mode de jeu</h1>
            </div>
            <div className="fo-modes-cartes">
              <button
                className="fo-mode fo-mode-actif"
                onClick={() => {
                  setMode('gm');
                  setEcran('nouvelle');
                }}
              >
                <svg className="fo-mode-fond" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth=".6">
                  <rect x="3" y="7" width="18" height="13" rx="2" />
                  <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" />
                </svg>
                <span className="fo-etiquette vert">Gratuit</span>
                <span className="fo-mode-titre">
                  Carrière
                  <br />
                  General Manager
                </span>
                <span className="fo-mode-texte">
                  Prends les commandes d’une franchise. Recrute, échange, draft, négocie les contrats, gère ton staff et ton propriétaire. {SAISONS_GRATUITES}{' '}
                  saisons gratuites, sans limite avec le plan Pro.
                </span>
                <span className="fo-puces">
                  <span>30 franchises</span>
                  <span>Draft et agence libre</span>
                  <span>Vie perso du GM</span>
                </span>
                <span className="fo-mode-action">
                  Commencer une carrière <Icone nom="continuer" taille={15} />
                </span>
              </button>
              <button
                className={`fo-mode${pro ? '' : ' fo-mode-payant'}`}
                onClick={() => {
                  if (!pro) return setFenetrePro('Le mode Commissaire fait partie du plan Pro.');
                  setMode('commissaire');
                  setEcran('nouvelle');
                }}
              >
                <svg className="fo-mode-fond" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth=".6">
                  <path d="M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10l10-6 10 6z" />
                </svg>
                <span className={`fo-etiquette${pro ? ' vert' : ''}`}>{pro ? 'Débloqué' : 'Plan Pro'}</span>
                <span className="fo-mode-titre">
                  Commissaire
                  <br />
                  de la ligue
                </span>
                <span className="fo-mode-texte">Dirige toute la ligue depuis le siège : règles, droits TV, expansion, calendrier, matchs à l’étranger.</span>
                <span className="fo-mode-action">
                  {pro ? (
                    <>
                      Prendre mes fonctions <Icone nom="continuer" taille={15} />
                    </>
                  ) : (
                    <>
                      <span className="fo-prix">{PRIX_PRO}</span> débloqué pour toujours
                    </>
                  )}
                </span>
              </button>
              <button
                className={`fo-mode${pro ? '' : ' fo-mode-payant'}`}
                onClick={() => {
                  if (!pro) return setFenetrePro('Le mode Expansion fait partie du plan Pro.');
                  setMode('gm');
                  setModeExpansion('2027');
                  setEcran('nouvelle');
                }}
              >
                <svg className="fo-mode-fond" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth=".6">
                  <path d="M12 2v20M2 12h20M5 5l14 14M19 5 5 19" />
                </svg>
                <span className={`fo-etiquette${pro ? ' vert' : ''}`}>{pro ? 'Débloqué' : 'Plan Pro'}</span>
                <span className="fo-mode-titre">
                  Expansion
                  <br />
                  draft
                </span>
                <span className="fo-mode-texte">
                  Prends une des deux nouvelles franchises (Las Vegas ou Seattle) et monte ton effectif par la draft d’expansion, puis la draft classique.
                </span>
                <span className="fo-mode-action">
                  {pro ? (
                    <>
                      Créer ma franchise <Icone nom="continuer" taille={15} />
                    </>
                  ) : (
                    <>
                      <span className="fo-prix">{PRIX_PRO}</span> débloqué pour toujours
                    </>
                  )}
                </span>
              </button>
            </div>
          </section>
          <aside className="fo-cote">
            {derniere && (
              <div className="fo-reprendre">
                <div className="surtitre">Reprendre</div>
                <div className="fo-reprendre-equipe">
                  {derniere.mode === 'commissaire' ? (
                    <Icone nom="siege" taille={30} />
                  ) : (
                    <Logo equipe={derniere.equipe ?? parId(derniere.equipeJoueur)} taille={44} />
                  )}
                  <div>
                    <strong>{derniere.mode === 'commissaire' ? 'Commissaire de la ligue' : nomComplet(derniere.equipe ?? parId(derniere.equipeJoueur))}</strong>
                    <small>
                      Saison {nomSaison(derniere.saison)} · {PHASES[derniere.phase] ?? derniere.phase}
                    </small>
                  </div>
                </div>
                <button className="btn btn-principal fo-gros" onClick={() => reprendre(derniere.id)}>
                  Continuer la partie
                </button>
                <small className="sous-titre">Sauvegardé {ilYA(derniere.majLe)}</small>
              </div>
            )}
            <nav className="fo-liste" aria-label="Menu">
              <button onClick={() => setEcran('charger')} disabled={!parties.length}>
                <Icone nom="partie" />
                <span>Charger une partie</span>
                <small>{parties.length || ''}</small>
              </button>
              <label className="fo-liste-ligne">
                <Icone nom="importer" />
                <span>Importer un fichier</span>
                <input type="file" accept=".json,application/json" hidden onChange={(e) => importer(e.target.files?.[0])} />
              </label>
              <button onClick={() => setEcran('pack')}>
                <Icone nom="pack" />
                <span>Pack de données</span>
                <small>{pack ? 'Noms importés' : 'Ligue fictive'}</small>
              </button>
              {createur && (
                <button onClick={() => setEcran('editeur')}>
                  <Icone nom="regles" />
                  <span>Éditeur de notes</span>
                  <small>{Object.keys(ajustements).length || ''}</small>
                </button>
              )}
              <button onClick={() => setFenetrePro('')}>
                <Icone nom="credits" />
                <span>Plan Pro</span>
                <small>{pro ? 'Débloqué' : `${PRIX_PRO} · j’ai un code`}</small>
              </button>
              <button onClick={() => setEcran('options')}>
                <Icone nom="options" />
                <span>Communauté</span>
                <small>Reddit, Discord</small>
              </button>
              <button onClick={() => setEcran('credits')}>
                <Icone nom="credits" />
                <span>Crédits</span>
              </button>
              {pc && (
                <button onClick={() => pc?.quitter()}>
                  <Icone nom="quitter" />
                  <span>Quitter le jeu</span>
                </button>
              )}
            </nav>
            <p className="sous-titre">Le pack de données permet d’importer un fichier de noms (joueurs, équipes) pour remplacer la ligue fictive.</p>
          </aside>
        </main>
        <VersionJeu />
        {fenetrePro !== null && (
          <FenetrePro
            raison={fenetrePro || undefined}
            fermer={() => setFenetrePro(null)}
            debloque={() => {
              setCreateur(estCreateur());
              setProVersion((v) => v + 1);
            }}
          />
        )}
      </div>
    );

  if (ecran === 'charger')
    return (
      <PageSimple titre="Charger une partie" retour={() => setEcran('menu')}>
        {parties.map((p) => (
          <div key={p.id} className="fo-partie">
            {p.mode === 'commissaire' ? <Icone nom="siege" taille={28} /> : <Logo equipe={p.equipe ?? parId(p.equipeJoueur)} taille={36} />}
            <div style={{ flex: 1 }}>
              <strong>{p.mode === 'commissaire' ? 'Commissaire de la ligue' : nomComplet(p.equipe ?? parId(p.equipeJoueur))}</strong>
              <div className="sous-titre">
                Saison {nomSaison(p.saison)} · {PHASES[p.phase] ?? p.phase} · sauvegardée {ilYA(p.majLe)}
              </div>
            </div>
            <button className="btn btn-principal" onClick={() => reprendre(p.id)}>
              Jouer
            </button>
            <button className="btn" onClick={() => effacer(p.id)} title="Supprimer" aria-label="Supprimer la partie">
              ✕
            </button>
          </div>
        ))}
      </PageSimple>
    );

  if (ecran === 'pack')
    return (
      <PageSimple titre="Pack de données" retour={() => setEcran('menu')}>
        {message && <div className="erreur">{message}</div>}
        <p>
          Le jeu est livré avec une <strong>ligue fictive</strong> : villes réelles, noms d’équipes et de joueurs proches des vrais, logos à initiales.
        </p>
        <p className="sous-titre">
          Un pack de données remplace ces noms par ceux de ton fichier : nom de la ligue, équipes, joueurs, légendes, salles, médias et clubs. Il s’applique aux
          nouvelles carrières et à tes parties en cours (sauf les noms que tu as changés toi-même).
        </p>
        <div className="carte" style={{ margin: '14px 0' }}>
          <strong>{pack ? 'Pack importé' : 'Aucun pack : ligue fictive'}</strong>
          {pack && (
            <div className="sous-titre">
              Ligue : {LIGUE} · {Object.keys(pack.joueurs ?? {}).length} joueurs · {Object.keys(pack.equipes ?? {}).filter((k) => k !== 'anciens').length}{' '}
              équipes
            </div>
          )}
        </div>
        <div className="ligne-actions">
          <label className="btn btn-principal">
            Importer un pack (.json)
            <input type="file" accept=".json,application/json" hidden onChange={(e) => importerPack(e.target.files?.[0])} />
          </label>
          {pack && (
            <button
              className="btn"
              onClick={() => {
                changerPack(null);
                setPack(null);
              }}
            >
              Revenir à la ligue fictive
            </button>
          )}
        </div>
      </PageSimple>
    );

  if (ecran === 'options')
    return (
      <PageSimple titre="Communauté" retour={() => setEcran('menu')}>
        <p>Rejoins les autres joueurs : partage tes dynasties, tes échanges les plus fous, et récupère les packs de données de la communauté.</p>
        <div className="fo-communaute">
          <a
            className="fo-lien-communaute"
            href={LIENS_COMMUNAUTE.reddit || undefined}
            target="_blank"
            rel="noreferrer"
            aria-disabled={!LIENS_COMMUNAUTE.reddit}
          >
            <strong>Reddit</strong>
            <small>{LIENS_COMMUNAUTE.reddit ? 'Rejoindre le subreddit' : 'Lien à venir'}</small>
          </a>
          <a
            className="fo-lien-communaute"
            href={LIENS_COMMUNAUTE.discord || undefined}
            target="_blank"
            rel="noreferrer"
            aria-disabled={!LIENS_COMMUNAUTE.discord}
          >
            <strong>Discord</strong>
            <small>{LIENS_COMMUNAUTE.discord ? 'Rejoindre le serveur' : 'Lien à venir'}</small>
          </a>
          <button className="fo-lien-communaute" onClick={() => setEcran('pack')}>
            <strong>Packs de données</strong>
            <small>Importer un pack téléchargé</small>
          </button>
        </div>
        <p className="sous-titre">
          Raccourci : la touche <kbd>Espace</kbd> appuie sur le gros bouton Continuer (sauf quand tu écris dans un champ).
        </p>
        <VersionJeu />
      </PageSimple>
    );

  if (ecran === 'credits')
    return (
      <PageSimple titre="Crédits" retour={() => setEcran('menu')}>
        <p>
          <strong>Front Office 27 · Basketball Manager</strong>
        </p>
        <p className="sous-titre">Un jeu de Manaf.</p>
        <p className="sous-titre">{`${NOM_LIGUE_COMPLET} (${NOM_LIGUE_DEFAUT})`}</p>
        <p className="sous-titre">
          Ligue fictive : les noms des équipes, des joueurs, des salles et des médias sont inventés. Les ressemblances avec des personnes ou des marques réelles
          sont des clins d’œil, sans lien ni accord avec elles.
        </p>
        <p className="sous-titre">Polices : Barlow Condensed, Inter et Source Serif 4 (licence SIL Open Font).</p>
      </PageSimple>
    );

  // ---------- Nouvelle carrière : équipe et ligue ----------
  const sel = choix ? parId(choix) : null;
  const defiSel = sel ? DEFIS[defis[sel.id] ?? 'reconstruction'] : null;
  const colonne = (conf: 'Est' | 'Ouest') => (
    <div className="fo-conf">
      <div className="surtitre">{`Conférence ${conf}`}</div>
      {equipesDepart
        .filter((e) => e.conference === conf)
        .sort((a, b) => a.ville.localeCompare(b.ville))
        .map((e: Equipe) => {
          const d = DEFIS[defis[e.id] ?? 'reconstruction'];
          return (
            <button key={e.id} className={`fo-eq ${choix === e.id ? 'selection' : ''}`} onClick={() => setChoix(e.id)}>
              <Logo equipe={e} taille={28} />
              <span className="fo-eq-nom">
                <small>{e.ville}</small> {e.nom}
              </span>
              {e.expansion ? (
                <span className="fo-defi" style={{ color: 'var(--vert)' }}>
                  Nouveau
                </span>
              ) : (
                <>
                  <Note valeur={forces[e.id]} />
                  <span className="fo-defi" style={{ color: d.couleur }}>
                    {d.nom}
                  </span>
                </>
              )}
            </button>
          );
        })}
    </div>
  );

  return (
    <div className="fo-ecran">
      <EnteteNouvelle etape={1} retour={() => setEcran('menu')} commissaire={mode === 'commissaire'} />
      {message && <div className="erreur fo-message">{message}</div>}
      <main className="fo-nouvelle">
        <section>
          {mode === 'gm' ? (
            <>
              <div className="fo-titre-ligne">
                <h1 className="fo-h1">Choisis ta franchise</h1>
                <span className="sous-titre">
                  {equipesDepart.length} équipes · {pack ? 'pack de noms importé' : 'ligue fictive'}
                </span>
              </div>
              <div className="fo-confs">
                {colonne('Est')}
                {colonne('Ouest')}
              </div>
            </>
          ) : (
            <div className="carte">
              <h3 style={{ marginTop: 0 }}>Ton bureau t’attend au siège, à New York</h3>
              <p className="sous-titre" style={{ marginTop: 0 }}>
                Neuf départements, chacun avec son directeur. Ils t’apportent des dossiers avec leur recommandation, mènent les missions que tu leur confies et
                te font leurs rapports. Les propriétaires te jugent chaque saison ; ton mandat dure 5 ans.
              </p>
              <label className="champ-tactique" style={{ maxWidth: 320 }}>
                <span>Ton nom</span>
                <input className="saisie" value={nomCommissaire} maxLength={32} placeholder="Ex. : Manaf" onChange={(e) => setNomCommissaire(e.target.value)} />
              </label>
            </div>
          )}
        </section>
        <aside className="fo-cote">
          {sel && defiSel && mode === 'gm' && (
            <div className="fo-choisie" style={{ borderTopColor: sel.couleurs[0] }}>
              <div className="fo-choisie-tete">
                <Logo equipe={sel} taille={56} />
                <div>
                  <small>{sel.ville}</small>
                  <strong>{sel.nom}</strong>
                  <small>{`Conférence ${sel.conference}`}</small>
                </div>
              </div>
              <div className="fo-choisie-infos">
                <div>
                  <small>Défi</small>
                  <b style={{ color: defiSel.couleur }}>{sel.expansion ? 'Nouvelle franchise' : defiSel.nom}</b>
                </div>
                <div>
                  <small>Attente du proprio</small>
                  <b>{sel.expansion ? 'Bâtir' : defiSel.attente}</b>
                </div>
                {!sel.expansion && (
                  <div>
                    <small>Note</small>
                    <b>{Math.round(forces[sel.id])}</b>
                  </div>
                )}
              </div>
            </div>
          )}
          <div className="fo-reglages">
            <div className="surtitre">Réglages de la ligue</div>
            <label>
              Difficulté des échanges
              <select className="btn" value={difficulte} onChange={(e) => setDifficulte(e.target.value as Difficulte)}>
                {(Object.keys(LIBELLE_DIFFICULTE) as Difficulte[]).map((d) => (
                  <option key={d} value={d}>
                    {LIBELLE_DIFFICULTE[d]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Saison régulière
              <select className="btn" value={format} onChange={(e) => setFormat(e.target.value as FormatSaison)}>
                {(Object.keys(LIBELLE_FORMAT) as FormatSaison[]).map((f) => (
                  <option key={f} value={f}>
                    {LIBELLE_FORMAT[f]}
                  </option>
                ))}
              </select>
              <small>
                {nbMatchs} matchs par équipe · awards : {minimumMatchs(nbMatchs)} matchs minimum
              </small>
            </label>
            <label>
              Format des playoffs
              <select className="btn" value={formatPlayoffs} onChange={(e) => setFormatPlayoffs(e.target.value as FormatPlayoffs)}>
                {(Object.keys(LIBELLE_FORMAT_PLAYOFFS) as FormatPlayoffs[]).map((f) => (
                  <option key={f} value={f}>
                    {LIBELLE_FORMAT_PLAYOFFS[f]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Expansion (Las Vegas et Seattle)
              <select
                className="btn"
                value={modeExpansion}
                onChange={(e) => {
                  setModeExpansion(e.target.value as ModeExpansion);
                  if (e.target.value !== '2027' && (choix === 'LVG' || choix === 'SEA')) setChoix(null);
                }}
              >
                <option value="aucune">{mode === 'commissaire' ? 'Pilotée par moi' : 'Aucune : 30 équipes'}</option>
                <option value="2028" disabled={!pro}>
                  En 2027-28 (après une saison à 30){pro ? '' : ' · plan Pro'}
                </option>
                <option value="2027" disabled={!pro}>
                  Dès 2026-27 (32 équipes tout de suite){pro ? '' : ' · plan Pro'}
                </option>
              </select>
            </label>
            {modeExpansion !== 'aucune' && (
              <label>
                Qui passe à l’Est ?
                <select className="btn" value={versEst} onChange={(e) => setVersEst(e.target.value as 'MEM' | 'MIN')}>
                  <option value="MEM">{nomComplet(parId('MEM'))}</option>
                  <option value="MIN">{nomComplet(parId('MIN'))}</option>
                </select>
              </label>
            )}
            <label>
              Date limite des échanges
              <select className="btn" value={String(deadline)} onChange={(e) => setDeadline(Number(e.target.value))}>
                <option value="0.55">Avancée (mi-janvier)</option>
                <option value="0.635">Début février (classique)</option>
                <option value="0.72">Repoussée (fin février)</option>
              </select>
            </label>
            <div className="fo-cases">
              <label>
                <input type="checkbox" checked={playin} onChange={(e) => setPlayin(e.target.checked)} /> Play-in
              </label>
              <label>
                <input type="checkbox" checked={blessures} onChange={(e) => setBlessures(e.target.checked)} /> Blessures
              </label>
              <label>
                <input type="checkbox" checked={international} onChange={(e) => setInternational(e.target.checked)} /> Compétitions internationales
              </label>
            </div>
          </div>
          {modeExpansion !== 'aucune' && (
            <details className="fo-reglages">
              <summary className="surtitre" style={{ cursor: 'pointer' }}>
                Identité de Las Vegas
              </summary>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 8 }}>
                <Logo equipe={equipesExpansion(vegas)[1]} taille={44} />
                <input className="saisie" value={vegas.nom} maxLength={24} onChange={(e) => setVegas({ ...vegas, nom: e.target.value })} aria-label="Nom" />
                <input type="color" value={vegas.couleurs[0]} onChange={(e) => setVegas({ ...vegas, couleurs: [e.target.value, vegas.couleurs[1]] })} />
                <input type="color" value={vegas.couleurs[1]} onChange={(e) => setVegas({ ...vegas, couleurs: [vegas.couleurs[0], e.target.value] })} />
              </div>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
                {SYMBOLES.map((x) => (
                  <button
                    key={x}
                    className={`btn ${vegas.symbole === x ? 'btn-principal' : ''}`}
                    style={{ padding: '2px 8px' }}
                    onClick={() => setVegas({ ...vegas, symbole: x })}
                  >
                    {x}
                  </button>
                ))}
              </div>
            </details>
          )}
          <div className="fo-valider">
            {mode === 'gm' ? (
              <button className="btn btn-principal fo-gros" disabled={!choix || occupe} onClick={() => setEcran('creation')}>
                <span>{sel ? `Prendre les commandes des ${sel.nom}` : 'Choisis une franchise'}</span>
                <Icone nom="continuer" taille={16} />
              </button>
            ) : (
              <button
                className="btn btn-principal fo-gros"
                disabled={occupe}
                onClick={() => commencer({ ...coachParDefaut(), nom: nomCommissaire.trim() || 'Le commissaire' })}
              >
                <span>Prendre mes fonctions</span> <Icone nom="continuer" taille={16} />
              </button>
            )}
            {mode === 'gm' && <small className="sous-titre">Étape suivante : ton nom, ton âge et ton passé de GM</small>}
          </div>
        </aside>
      </main>
    </div>
  );
}

function EnteteNouvelle({ etape, retour, commissaire }: { etape: number; retour: () => void; commissaire?: boolean }) {
  const etapes = commissaire ? ['Ligue et réglages'] : ['Équipe et ligue', 'Ton profil de GM', 'Rencontre avec le propriétaire'];
  return (
    <header className="fo-entete">
      <button className="fo-retour" onClick={retour} aria-label="Retour">
        ←
      </button>
      <strong className="fo-entete-titre">{commissaire ? 'Nouveau mandat' : 'Nouvelle carrière'}</strong>
      <ol className="fo-etapes">
        {etapes.map((e, i) => (
          <li key={e} className={i + 1 === etape ? 'actif' : i + 1 < etape ? 'fait' : ''}>
            <span>{i + 1}</span>
            {e}
          </li>
        ))}
      </ol>
    </header>
  );
}

function PageSimple({ titre, retour, children }: { titre: string; retour: () => void; children: React.ReactNode }) {
  return (
    <div className="fo-ecran">
      <header className="fo-entete">
        <button className="fo-retour" onClick={retour} aria-label="Retour au menu">
          ←
        </button>
        <strong className="fo-entete-titre">{titre}</strong>
      </header>
      <main className="fo-page">{children}</main>
    </div>
  );
}

/** Durée minimale du logo à l'écran, en ms. */
const TEMPS_LOGO = 1700;

/** Intro : le logo se dessine, puis le menu s'ouvre tout seul. Un clic ou une touche abrège, sans être nécessaire. */
const DUREE_INTRO = 3600;
function Intro({ onFin }: { onFin: () => void }) {
  // Un clic trop rapide ne saute pas le logo : on attend qu'il se soit dessiné.
  const [debut] = useState(() => performance.now());
  const suite = useRef(onFin);
  suite.current = onFin;
  const attente = useRef<number | undefined>(undefined);
  const passer = () => {
    if (attente.current !== undefined) return;
    attente.current = window.setTimeout(() => suite.current(), Math.max(0, TEMPS_LOGO - (performance.now() - debut)));
  };
  const passerRef = useRef(passer);
  passerRef.current = passer;
  useEffect(() => {
    const auto = window.setTimeout(() => suite.current(), DUREE_INTRO);
    const t = (e: KeyboardEvent) => {
      if (!e.repeat) passerRef.current();
    };
    window.addEventListener('keydown', t);
    return () => {
      window.removeEventListener('keydown', t);
      window.clearTimeout(auto);
      window.clearTimeout(attente.current);
      attente.current = undefined;
    };
  }, []);
  return (
    <div className="fo-intro" onClick={passer}>
      <svg className="fo-intro-terrain" aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <g fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="720" cy="450" r="150" />
          <line x1="720" y1="0" x2="720" y2="900" />
          <path d="M0 170 H300 A280 280 0 0 1 300 730 H0" />
          <path d="M1440 170 H1140 A280 280 0 0 0 1140 730 H1440" />
        </g>
      </svg>
      <div className="fo-intro-centre">
        <div className="fo-intro-logo">
          <svg width="200" height="200" viewBox="0 0 200 200" aria-hidden="true">
            <circle
              className="fo-anneau"
              cx="100"
              cy="100"
              r="96"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="3"
              strokeDasharray="620"
              transform="rotate(-90 100 100)"
            />
            <circle cx="100" cy="100" r="84" fill="none" stroke="#2a3340" strokeWidth="1" />
          </svg>
          <span className="fo-intro-fo" data-sans-traduction>
            F<span>O</span>
          </span>
        </div>
        <div className="fo-intro-titre">
          <div>
            Front Office <b>27</b>
          </div>
          <small>Basketball Manager</small>
        </div>
      </div>
      <div className="fo-intro-bas">
        <div className="fo-intro-barre">
          <span />
        </div>
      </div>
      <div className="fo-intro-pied">
        <span>Version de base · Carrière GM</span>
        <span>{`${NOM_LIGUE_COMPLET} (${NOM_LIGUE_DEFAUT}) · ligue fictive`}</span>
      </div>
    </div>
  );
}
