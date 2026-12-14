import { VersionJeu } from './MiseAJour';
import { useEffect, useMemo, useState } from 'react';
import { chargerJoueurs, EQUIPES_SOURCE } from '../moteur/donnees';
import { appliquerAjustement, type Ajustements } from '../moteur/editeur';
import { noteEquipe } from '../moteur/notes';
import { LIBELLE_FORMAT_PLAYOFFS, nomSaison, nouvellePartie, type FormatPlayoffs, type Ligue } from '../moteur/saison';
import type { Equipe } from '../moteur/types';
import { charger, chargerAjustements, importerFichier, listerParties, sauvegarder, supprimerAvecCopies, type ResumePartie } from '../sauvegarde/db';
import { Logo, Note, nomComplet } from './commun';
import { Editeur } from './pages/Editeur';
import { CreationCoach } from './CreationCoach';
import { coachParDefaut, type Coach } from '../moteur/coach';
import { minimumMatchs } from '../moteur/stats';
import { LIBELLE_DIFFICULTE, type Difficulte } from '../moteur/trades';
import { LIBELLE_FORMAT, matchsParEquipe, type FormatSaison } from '../moteur/calendrier';
import { VEGAS_PAR_DEFAUT, equipesExpansion, realigner, type IdentiteVegas } from '../moteur/expansion';

const SYMBOLES = ['🎰', '🃏', '🎲', '♠️', '⭐', '🌵', '🦂', '🐺', '🦅', '🔥', '⚡', '👑', 'LV'];
type ModeExpansion = 'aucune' | '2027' | '2028';

const PHASES: Record<string, string> = { saison: 'saison régulière', playin: 'play-in', playoffs: 'playoffs', terminee: 'saison terminée' };

export function Accueil({ onOuvrir, erreur }: { onOuvrir: (l: Ligue) => void; erreur: string | null }) {
  const [parties, setParties] = useState<ResumePartie[]>([]);
  const [choix, setChoix] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(erreur);
  const [occupe, setOccupe] = useState(false);
  const [editeur, setEditeur] = useState(false);
  const [creation, setCreation] = useState(false);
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
  const [nomCommissaire, setNomCommissaire] = useState('');

  // Équipes de la ligue de départ (avec Las Vegas et Seattle si l'expansion a lieu dès 2027).
  const equipesDepart = useMemo(() => {
    const eq: Equipe[] = EQUIPES_SOURCE.map((e) => ({ ...e }));
    if (modeExpansion === '2027') {
      eq.push(...equipesExpansion(vegas));
      realigner(eq, versEst);
    }
    return eq;
  }, [modeExpansion, versEst, vegas]);
  const nbMatchs = useMemo(() => matchsParEquipe(equipesDepart, format), [equipesDepart, format]);

  const rafraichir = () =>
    listerParties()
      .then(setParties)
      .catch((e) => setMessage(String(e.message ?? e)));
  useEffect(() => {
    rafraichir();
  }, []);
  useEffect(() => {
    if (!editeur)
      chargerAjustements()
        .then(setAjustements)
        .catch(() => undefined);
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

  const colonne = (conf: 'Est' | 'Ouest') => (
    <div>
      <h3>Conférence {conf}</h3>
      <div className="choix-equipes">
        {equipesDepart
          .filter((e) => e.conference === conf)
          .sort((a, b) => a.ville.localeCompare(b.ville))
          .map((e: Equipe) => (
            <button key={e.id} className={`choix-equipe ${choix === e.id ? 'selection' : ''}`} onClick={() => setChoix(e.id)}>
              <Logo equipe={e} taille={34} />
              <span style={{ flex: 1 }}>
                <div style={{ fontSize: 13, color: 'var(--texte-2)' }}>{e.ville}</div>
                <div style={{ fontWeight: 700 }}>{e.nom}</div>
              </span>
              {e.expansion ? <span className="badge vert">{e.id === 'LVG' ? 'Conseillé' : 'Nouveau'}</span> : <Note valeur={forces[e.id]} />}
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
        {!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() && (
          <p className="sous-titre" style={{ textAlign: 'center' }}>
            📱 Sur Android :{' '}
            <a href="https://github.com/Manaf29/NBA-/releases/download/android/nba-gm.apk" style={{ color: 'var(--accent)', fontWeight: 700 }}>
              télécharger l’appli (APK)
            </a>{' '}
            · ta partie navigateur et celle de l’appli sont séparées (exporte / importe une sauvegarde pour la transférer).
          </p>
        )}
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

      <section className="carte" style={{ marginBottom: 20 }}>
        <h2>Importer une partie</h2>
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Recharge une partie exportée en fichier (menu « Sauvegardes » dans le jeu).
        </p>
        <label className="btn">
          ⬆ Choisir un fichier
          <input type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={(e) => importer(e.target.files?.[0])} />
        </label>
      </section>

      {parties.length > 0 && (
        <section className="carte" style={{ marginBottom: 20 }}>
          <h2>Reprendre une partie</h2>
          {parties.map((p) => (
            <div key={p.id} className="score-match">
              {p.mode === 'commissaire' ? (
                <span style={{ fontSize: 26, width: 30, textAlign: 'center' }}>🏛️</span>
              ) : (
                <Logo equipe={p.equipe ?? parId(p.equipeJoueur)} taille={30} />
              )}
              <div style={{ flex: 1 }}>
                <strong>{p.mode === 'commissaire' ? 'Commissaire de la NBA' : nomComplet(p.equipe ?? parId(p.equipeJoueur))}</strong>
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
        <h2>Nouvelle partie</h2>
        <div className="choix-mode">
          <button className={`choix-mode-carte ${mode === 'gm' ? 'selection' : ''}`} onClick={() => setMode('gm')}>
            <span className="choix-mode-icone">🏀</span>
            <strong>GM d’une franchise</strong>
            <small>Tu diriges une équipe : effectif, échanges, draft, tactique, vestiaire.</small>
          </button>
          <button className={`choix-mode-carte ${mode === 'commissaire' ? 'selection' : ''}`} onClick={() => setMode('commissaire')}>
            <span className="choix-mode-icone">🏛️</span>
            <strong>Commissaire de la NBA</strong>
            <small>Aucune équipe : tu diriges la ligue depuis le siège, avec tes directeurs, tes dossiers, ton agenda.</small>
          </button>
        </div>
        {mode === 'gm' && (
          <p className="sous-titre" style={{ marginTop: 0 }}>
            Choisis ta franchise. La note affichée est celle de tout l'effectif (les titulaires comptent plus que le banc).
          </p>
        )}
        <div className="grille-tactique" style={{ marginBottom: 12 }}>
          <label className="champ-tactique">
            <span>Format de saison</span>
            <select className="btn" value={format} onChange={(e) => setFormat(e.target.value as FormatSaison)}>
              {(Object.keys(LIBELLE_FORMAT) as FormatSaison[]).map((f) => (
                <option key={f} value={f}>
                  {LIBELLE_FORMAT[f]}
                </option>
              ))}
            </select>
            <small className="sous-titre">
              {nbMatchs} matchs par équipe · minimum pour les awards : {minimumMatchs(nbMatchs)} matchs.
            </small>
          </label>
          {mode === 'commissaire' ? (
            <label className="champ-tactique">
              <span>Expansion (Las Vegas et Seattle)</span>
              <select className="btn" value={modeExpansion} onChange={(e) => setModeExpansion(e.target.value as ModeExpansion)}>
                <option value="aucune">Pilotée par moi (vote du Board, arrivée en 2027-28)</option>
                <option value="2027">Déjà décidée : dès 2026-27 (32 équipes tout de suite)</option>
                <option value="2028">Déjà décidée : en 2027-28 (après une saison à 30)</option>
              </select>
              <small className="sous-titre">
                {modeExpansion === 'aucune'
                  ? 'C’est toi qui la pilotes : droit d’entrée, choix des propriétaires, identité de Las Vegas, réalignement et vote du Board.'
                  : 'L’expansion est actée avant ta prise de fonctions : tu choisis ici l’identité de Las Vegas et qui passe à l’Est, puis la draft d’expansion a lieu.'}
              </small>
            </label>
          ) : (
            <label className="champ-tactique">
              <span>Expansion (Las Vegas et Seattle)</span>
              <select
                className="btn"
                value={modeExpansion}
                onChange={(e) => {
                  setModeExpansion(e.target.value as ModeExpansion);
                  if (e.target.value !== '2027' && (choix === 'LVG' || choix === 'SEA')) setChoix(null);
                }}
              >
                <option value="aucune">Non : la ligue actuelle à 30 équipes</option>
                <option value="2027">Oui, dès 2026-27 (32 équipes tout de suite)</option>
                <option value="2028">Oui, en 2027-28 (après une saison à 30)</option>
              </select>
              <small className="sous-titre">
                Draft d’expansion : chaque équipe protège 8 joueurs, Las Vegas et Seattle choisissent 14 joueurs chacune (un au plus par équipe).
                {modeExpansion === '2028' && ' Pour diriger une franchise d’expansion, choisis « dès 2026-27 ».'}
              </small>
            </label>
          )}
          {modeExpansion !== 'aucune' && (
            <label className="champ-tactique">
              <span>Qui passe à l’Est ?</span>
              <select className="btn" value={versEst} onChange={(e) => setVersEst(e.target.value as 'MEM' | 'MIN')}>
                <option value="MEM">Memphis Grizzlies</option>
                <option value="MIN">Minnesota Timberwolves</option>
              </select>
              <small className="sous-titre">Las Vegas et Seattle vont à l’Ouest : 16 équipes par conférence, 4 divisions de 4.</small>
            </label>
          )}
        </div>
        <details className="carte" style={{ marginBottom: 12 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>⚙️ Paramètres de la ligue (facultatif)</summary>
          <div className="grille-tactique" style={{ marginTop: 10 }}>
            <label className="champ-tactique">
              <span>Format des playoffs</span>
              <select className="btn" value={formatPlayoffs} onChange={(e) => setFormatPlayoffs(e.target.value as FormatPlayoffs)}>
                {(Object.keys(LIBELLE_FORMAT_PLAYOFFS) as FormatPlayoffs[]).map((f) => (
                  <option key={f} value={f}>
                    {LIBELLE_FORMAT_PLAYOFFS[f]}
                  </option>
                ))}
              </select>
            </label>
            <label className="champ-tactique">
              <span>Play-in</span>
              <select className="btn" value={playin ? 'oui' : 'non'} onChange={(e) => setPlayin(e.target.value === 'oui')}>
                <option value="oui">Oui (7e à 10e de chaque conférence)</option>
                <option value="non">Non (8 qualifiés directs)</option>
              </select>
            </label>
            <label className="champ-tactique">
              <span>Blessures</span>
              <select className="btn" value={blessures ? 'oui' : 'non'} onChange={(e) => setBlessures(e.target.value === 'oui')}>
                <option value="oui">Oui (fréquence réaliste)</option>
                <option value="non">Non, aucune blessure</option>
              </select>
            </label>
            <label className="champ-tactique">
              <span>Compétitions internationales</span>
              <select className="btn" value={international ? 'oui' : 'non'} onChange={(e) => setInternational(e.target.value === 'oui')}>
                <option value="oui">Oui (Coupe du monde, JO, championnats continentaux)</option>
                <option value="non">Non</option>
              </select>
            </label>
            <label className="champ-tactique">
              <span>Date limite des échanges</span>
              <select className="btn" value={String(deadline)} onChange={(e) => setDeadline(Number(e.target.value))}>
                <option value="0.55">Avancée (vers la mi-janvier)</option>
                <option value="0.635">Début février (actuelle NBA)</option>
                <option value="0.72">Repoussée (fin février)</option>
              </select>
            </label>
            <label className="champ-tactique">
              <span>Difficulté des échanges</span>
              <select className="btn" value={difficulte} onChange={(e) => setDifficulte(e.target.value as Difficulte)}>
                {(Object.keys(LIBELLE_DIFFICULTE) as Difficulte[]).map((d) => (
                  <option key={d} value={d}>
                    {LIBELLE_DIFFICULTE[d]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <small className="sous-titre">
            Ensuite, le play-in et la date limite évoluent par les votes des propriétaires ; blessures, format des playoffs et difficulté se changent dans «
            Règles de la ligue ».
          </small>
        </details>
        {modeExpansion !== 'aucune' && (
          <div className="carte" style={{ marginBottom: 12 }}>
            <h3 style={{ marginTop: 0 }}>Crée ta franchise de Las Vegas</h3>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
              <Logo equipe={equipesExpansion(vegas)[1]} taille={56} />
              <label className="champ-tactique">
                <span>Nom</span>
                <input className="saisie" value={vegas.nom} maxLength={24} onChange={(e) => setVegas({ ...vegas, nom: e.target.value })} />
              </label>
              <label className="champ-tactique">
                <span>Couleurs</span>
                <span style={{ display: 'flex', gap: 6 }}>
                  <input type="color" value={vegas.couleurs[0]} onChange={(e) => setVegas({ ...vegas, couleurs: [e.target.value, vegas.couleurs[1]] })} />
                  <input type="color" value={vegas.couleurs[1]} onChange={(e) => setVegas({ ...vegas, couleurs: [vegas.couleurs[0], e.target.value] })} />
                </span>
              </label>
              <div className="champ-tactique">
                <span>Logo</span>
                <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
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
                </span>
              </div>
            </div>
          </div>
        )}
        {mode === 'gm' ? (
          <div className="grille">
            {colonne('Est')}
            {colonne('Ouest')}
          </div>
        ) : (
          <div className="carte" style={{ marginBottom: 12 }}>
            <h3 style={{ marginTop: 0 }}>🏛️ Ton bureau t’attend au siège, à New York</h3>
            <p className="sous-titre" style={{ marginTop: 0 }}>
              Neuf départements (opérations basket, arbitrage, finances, médias, calendrier, international, juridique, communication, et ton cabinet), chacun
              avec son directeur. Ils t’apportent des dossiers avec leur recommandation, mènent les missions que tu leur confies et te font leurs rapports. Les
              propriétaires te jugent chaque saison ; ton mandat dure 5 ans.
            </p>
            <label className="champ-tactique" style={{ maxWidth: 320 }}>
              <span>Ton nom</span>
              <input className="saisie" value={nomCommissaire} maxLength={32} placeholder="Ex. : Manaf" onChange={(e) => setNomCommissaire(e.target.value)} />
            </label>
          </div>
        )}
        <div style={{ marginTop: 16, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          {mode === 'gm' ? (
            <button className="btn btn-principal" disabled={!choix || occupe} onClick={() => setCreation(true)}>
              {choix ? `Diriger les ${parId(choix).nom}` : 'Choisis une équipe'}
            </button>
          ) : (
            <button
              className="btn btn-principal"
              disabled={occupe}
              onClick={() => commencer({ ...coachParDefaut(), nom: nomCommissaire.trim() || 'Le commissaire' })}
            >
              Prendre mes fonctions de commissaire ▸
            </button>
          )}
          <span className="sous-titre">
            La partie est sauvegardée automatiquement dans ce navigateur. Tu peux aussi garder des sauvegardes à des moments précis (menu « Sauvegardes »).
          </span>
        </div>
      </section>
      <VersionJeu />
    </div>
  );
}
