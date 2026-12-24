// Éléments d'interface partagés : contexte du jeu, logos, notes, formats.

import { repereTitre } from './ancres';
import { detectionEffective } from '../moteur/staff';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { formaterDate, type Ligue } from '../moteur/saison';
import { LogoScorpions } from './LogoScorpions';
import { SurvolJoueur } from './ApercuJoueur';
import { noteEquipe } from '../moteur/notes';
import { selectionsAllStar } from '../moteur/palmaresJoueur';
import type { Equipe, ResultatMatch } from '../moteur/types';

/** `ancre` : id d'un élément, ou « ~mots du titre » d'une carte, où descendre directement (voir ancres.ts). */
export type Vue = { ancre?: string } & (
  | { page: 'tableau' }
  | { page: 'calendrier'; jour?: number }
  | { page: 'classements' }
  | { page: 'leaders' }
  | { page: 'equipe'; id?: string; onglet?: string }
  | { page: 'joueur'; id: string; onglet?: string }
  | { page: 'match'; id: string }
  | { page: 'playoffs' }
  | { page: 'recompenses'; type?: string }
  | { page: 'evolutions' }
  | { page: 'direct' }
  | { page: 'transactions' }
  | { page: 'draft' }
  | { page: 'freeagency' }
  | { page: 'echanges'; offre?: import('../moteur/trades').OffreTrade }
  | { page: 'tactique' }
  | { page: 'rapportequipe' }
  | { page: 'coach' }
  | { page: 'staff' }
  | { page: 'proprio' }
  | { page: 'entrainement' }
  | { page: 'expansion' }
  | { page: 'ceremonie' }
  | { page: 'allstar' }
  | { page: 'histoire' }
  | { page: 'actualites'; depuis?: number; article?: string }
  | { page: 'vestiaire'; id?: string }
  | { page: 'trainingcamp' }
  | { page: 'commissaire' }
  | { page: 'vieperso' }
  | { page: 'international' }
  | { page: 'gleague' }
  | { page: 'agenda'; mois?: string }
  | { page: 'magazine' }
  | { page: 'sauvegardes' }
  | { page: 'salle'; id?: string }
  | { page: 'favoris' }
  | { page: 'joueurs' }
  | { page: 'equipes' }
  | { page: 'records' }
  | { page: 'messages' }
  | { page: 'dossiers'; id?: string }
  | { page: 'rapports'; id?: string }
  | { page: 'siege' }
  | { page: 'audiences' }
  | { page: 'droitstv' }
  | { page: 'expansionsiege' }
  | { page: 'liguesinter' }
  | { page: 'calendriersiege' }
  | { page: 'etranger' }
  | { page: 'mesmatchs'; saison?: number }
);

export interface ContexteJeu {
  ligue: Ligue;
  /** change à chaque simulation : sert de dépendance aux calculs mémorisés */
  version: number;
  aller: (vue: Vue) => void;
  /** Sauvegarde la partie et rafraîchit l'affichage après une action du joueur. */
  actualiser: () => Promise<void>;
  /** Remplace la partie affichée (retour à une sauvegarde manuelle). */
  remplacer: (l: Ligue) => void;
  /** Simule jour après jour jusqu'au jour donné (le calendrier se remplit sous tes yeux). */
  simulerJusqua: (jour: number) => void;
  enSimulation: boolean;
  /** Retour à l'écran d'accueil (la partie reste sauvegardée). */
  quitter: () => void;
}

export const Jeu = createContext<ContexteJeu | null>(null);

/** Mémoire des écrans de l'historique : onglets, filtres et position, pour revenir exactement où on était. */
export const memoireVues = new WeakMap<object, Record<string, unknown>>();
export const VueCourante = createContext<object | null>(null);

/** Comme useState, mais retrouvé quand on revient sur cet écran avec le bouton Retour. */
export function useEtatVue<T>(cle: string, initial: T): [T, (v: T) => void] {
  const vue = useContext(VueCourante);
  const memo = vue ? memoireVues.get(vue) : undefined;
  const [val, setVal] = useState<T>(memo && cle in memo ? (memo[cle] as T) : initial);
  const maj = (v: T) => {
    if (vue) memoireVues.set(vue, { ...(memoireVues.get(vue) ?? {}), [cle]: v });
    setVal(v);
  };
  return [val, maj];
}

export function useJeu(): ContexteJeu {
  const c = useContext(Jeu);
  if (!c) throw new Error('Contexte du jeu absent');
  return c;
}

export function nomComplet(e: Equipe): string {
  return `${e.ville} ${e.nom}`;
}

/** Couleur lisible sur fond sombre pour le texte du logo. */
function contraste(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111' : '#fff';
}

/** Code des logos officiels sur le CDN d'ESPN (usage personnel, cahier des charges section 2). */

export function Logo({ equipe, taille = 28 }: { equipe: Equipe; taille?: number }) {
  const [c1, c2] = equipe.couleurs;
  if (equipe.id === 'LVG' && equipe.nom === 'Scorpions') return <LogoScorpions taille={taille} fond={c1} accent={c2} titre={nomComplet(equipe)} />;
  return (
    <span
      className="logo"
      style={{ width: taille, height: taille, background: c1, borderColor: c2, color: contraste(c1), fontSize: taille * 0.34 }}
      title={nomComplet(equipe)}
    >
      {equipe.symbole ?? equipe.id}
    </span>
  );
}

export function NomEquipe({ id, court = false, lien = true }: { id: string; court?: boolean; lien?: boolean }) {
  const { ligue, aller } = useJeu();
  const e = ligue.equipes.find((x) => x.id === id);
  if (!e) return <span className="sous-titre">Agent libre</span>;
  const contenu = (
    <span className={`equipe-nom${id === ligue.equipeJoueur ? ' mon-equipe' : ''}`}>
      <Logo equipe={e} taille={court ? 22 : 26} />
      <span>{court ? e.nom : nomComplet(e)}</span>
    </span>
  );
  if (!lien) return contenu;
  return (
    <button
      className="btn-lien"
      style={{ color: 'inherit' }}
      onClick={(ev) => {
        ev.stopPropagation();
        aller({ page: 'equipe', id });
      }}
    >
      {contenu}
    </button>
  );
}

export function NomJoueur({ id }: { id: string }) {
  const { ligue, aller } = useJeu();
  const j = ligue.joueurs[id];
  const bouton = (
    <button
      className={`btn-lien lien-nom${j && j.equipeId === ligue.equipeJoueur ? ' mon-joueur' : ''}`}
      onClick={(ev) => {
        ev.stopPropagation();
        aller({ page: 'joueur', id });
      }}
    >
      {j?.nom ?? ligue.retraites.find((r) => r.joueurId === id)?.nom ?? id}
      <BadgeAllStar id={id} />
    </button>
  );
  return j ? <SurvolJoueur id={id}>{bouton}</SurvolJoueur> : bouton;
}

/** Petite étoile dorée à côté du nom d'un joueur déjà sélectionné au All-Star (avec le nombre de sélections). */
export function BadgeAllStar({ id }: { id: string }) {
  const { ligue } = useJeu();
  const n = selectionsAllStar(ligue).get(id) ?? 0;
  if (!n) return null;
  return (
    <span className="badge-allstar" title={`${n}× All-Star dans ta partie`} aria-label={`${n} fois All-Star dans ta partie`}>
      ★{n > 1 ? <sub>{n}</sub> : null}
    </span>
  );
}

export function couleurNote(n: number): string {
  if (n >= 90) return '#3ecf8e';
  if (n >= 80) return '#7bd88f';
  if (n >= 70) return '#e2c44d';
  if (n >= 60) return '#f29b4b';
  return '#ff6b6b';
}

/** Note de l'équipe (effectif actuel), à afficher à côté de son nom. */
export function NoteEquipe({ id, taille = 'normal' }: { id: string; taille?: 'normal' | 'grand' }) {
  const { ligue } = useJeu();
  const v = noteEquipe(
    Object.values(ligue.joueurs)
      .filter((j) => j.equipeId === id)
      .map((j) => j.general),
  );
  if (!v) return null;
  const c = couleurNote(v);
  return (
    <span className={`note note-equipe ${taille}`} style={{ color: c, background: `${c}22` }} title="Note de l'équipe">
      {Math.round(v)}
    </span>
  );
}

export function Note({ valeur }: { valeur: number }) {
  const c = couleurNote(valeur);
  return (
    <span className="note" style={{ color: c, background: `${c}22` }}>
      {Math.round(valeur)}
    </span>
  );
}

export const f1 = (x: number) => x.toFixed(1);
export const pct = (x: number) => (x * 100).toFixed(1);
export const minutes = (sec: number) => `${Math.floor(Math.round(sec) / 60)}:${String(Math.round(sec) % 60).padStart(2, '0')}`;

/** `classe="sans-surlignage"` : carte qui ne parle que de mon équipe (mes joueurs n'y sont pas surlignés). */
export function Carte({ titre, children, actions, classe }: { titre?: ReactNode; children: ReactNode; actions?: ReactNode; classe?: string }) {
  return (
    <section className={`carte${classe ? ` ${classe}` : ''}`} data-titre={repereTitre(titre)}>
      {(titre || actions) && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          {titre && <h2 style={{ margin: 0 }}>{titre}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

const LIBELLE_PHASE: Record<string, string> = { saison: '', playin: 'Play-in', playoffs: 'Playoffs' };

/** Ligne de score cliquable (ou affiche à venir). */
/** Tête de série (classement en saison régulière dans sa conférence) : « 3 », ou « 3 Est » en Finales. */
export function Seed({ id, conference = false }: { id: string; conference?: boolean }) {
  const { ligue } = useJeu();
  const n = ligue.seeds?.[id];
  if (!n) return null;
  const conf = conference ? ligue.equipes.find((e) => e.id === id)?.conference : undefined;
  return (
    <span className="seed" title={`${n}${n === 1 ? 'er' : 'e'} de la conférence ${conf ?? ''} en saison régulière`.trim()}>
      {n}
      {conf ? ` ${conf}` : ''}
    </span>
  );
}

export function LigneMatch({
  dom,
  ext,
  resultat,
  etiquette,
  seeds,
}: {
  dom: string;
  ext: string;
  resultat?: ResultatMatch;
  etiquette?: string;
  /** affiche les têtes de série (par défaut : matchs de play-in et de playoffs de la saison en cours) */
  seeds?: boolean;
}) {
  const { aller, ligue } = useJeu();
  const avecSeeds = seeds ?? (!!resultat && (resultat.phase === 'playin' || resultat.phase === 'playoffs') && ligue.resultats[resultat.id] === resultat);
  const gDom = resultat ? resultat.scoreDom > resultat.scoreExt : false;
  const prol = resultat ? resultat.quartsDom.length - 4 : 0;
  return (
    <div className={`score-match ${resultat ? 'cliquable' : ''}`} onClick={() => resultat && aller({ page: 'match', id: resultat.id })}>
      <div className="equipes">
        <div className={`ligne-eq ${resultat ? (gDom ? 'perdant' : 'gagnant') : ''}`}>
          <span>
            {avecSeeds && <Seed id={ext} />} <NomEquipe id={ext} court lien={false} />
          </span>
          <span>{resultat?.scoreExt ?? ''}</span>
        </div>
        <div className={`ligne-eq ${resultat ? (gDom ? 'gagnant' : 'perdant') : ''}`}>
          <span>
            {avecSeeds && <Seed id={dom} />} <NomEquipe id={dom} court lien={false} />
          </span>
          <span>{resultat?.scoreDom ?? ''}</span>
        </div>
      </div>
      <div className="etiquette">
        {resultat ? (prol > 0 ? `Final (${prol > 1 ? prol : ''}Prol.)` : 'Final') : 'À venir'}
        {etiquette && <div>{etiquette}</div>}
        {resultat && LIBELLE_PHASE[resultat.phase] && <div>{LIBELLE_PHASE[resultat.phase]}</div>}
      </div>
    </div>
  );
}

/** Date d'un jour d'une saison donnée (la saison en cours ou une saison passée). */
export function dateSaison(ligue: Ligue, saison: number, jour: number, court = false): string {
  const dateDebut = saison === ligue.saison ? ligue.dateDebut : `${saison - 1}-10-20`;
  return formaterDate({ dateDebut }, jour, court);
}

/** Petit hachage stable (0-1) pour que la fourchette d'un joueur ne bouge pas d'un écran à l'autre. */
function stable(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * Potentiel tel que ton club le connaît : une fourchette, plus large pour les jeunes et pour les joueurs
 * des autres équipes (en attendant les recruteurs et analystes de l'étape 3, qui l'affineront).
 */
export function fourchettePotentiel(
  j: { id: string; age: number; general: number; potentiel: number; equipeId: string },
  monEquipe: string,
  detection = 60,
): [number, number] {
  // Ton sens de la détection resserre les fourchettes.
  const precisionDetection = Math.max(0.45, 1.3 - detection / 100);
  if (j.age >= 27 || j.potentiel <= j.general) return [j.potentiel, j.potentiel];
  const largeur = j.equipeId === monEquipe ? 2 : Math.max(2, Math.round((j.age <= 21 ? 8 : j.age <= 24 ? 6 : 4) * precisionDetection));
  let bas = Math.round(j.potentiel - largeur * stable(j.id));
  bas = Math.max(j.general, bas);
  const haut = Math.min(99, bas + largeur);
  return [bas, haut];
}

export function Potentiel({ j }: { j: { id: string; age: number; general: number; potentiel: number; equipeId: string; rookie?: boolean; genere?: boolean } }) {
  const { ligue } = useJeu();
  // Joueurs déjà installés en NBA (les tiens comme ceux des adversaires) : tout est visible.
  // Seules les nouvelles recrues inventées gardent une part de mystère pendant leur première saison.
  const cache = j.rookie && j.genere && !(ligue.campReveles ?? []).includes(j.id);
  const [bas, haut] = !cache ? [j.potentiel, j.potentiel] : fourchettePotentiel(j, ligue.equipeJoueur, detectionEffective(ligue, 'analyste'));
  if (bas === haut) return <Note valeur={bas} />;
  const c = couleurNote((bas + haut) / 2);
  return (
    <span className="note" style={{ color: c, background: `${c}22`, whiteSpace: 'nowrap' }} title="Potentiel estimé par ton staff">
      {bas}-{haut}
    </span>
  );
}

/** Cœur : ajoute ou retire un joueur de tes favoris (ta liste de suivi). */
export function EtoileFavori({ id }: { id: string }) {
  const { ligue, actualiser } = useJeu();
  const favori = (ligue.favoris ?? []).includes(id);
  return (
    <button
      className={`btn-etoile btn-coeur${favori ? ' actif' : ''}`}
      title={favori ? 'Retirer de mes favoris' : 'Ajouter à mes favoris'}
      onClick={async (e) => {
        e.stopPropagation();
        ligue.favoris = favori ? (ligue.favoris ?? []).filter((x) => x !== id) : [...(ligue.favoris ?? []), id];
        await actualiser();
      }}
    >
      {favori ? '♥' : '♡'}
    </button>
  );
}

/** Avatar sobre : les initiales dans un rond (GM, propriétaire, staff). */
export function Avatar({ nom, taille = 56 }: { nom: string; taille?: number }) {
  const ini = nom
    .split(/[\s-]+/)
    .filter((m) => /^[A-Za-zÀ-ÿ]/.test(m))
    .slice(0, 2)
    .map((m) => m[0].toUpperCase())
    .join('');
  return (
    <span className="avatar-initiales" style={{ width: taille, height: taille, fontSize: taille * 0.4 }} aria-hidden="true">
      {ini || '?'}
    </span>
  );
}

/** Écusson carré aux couleurs de l'équipe (initiales), comme dans la barre latérale. */
export function BadgeEquipe({ e, taille = 40 }: { e: Equipe; taille?: number }) {
  const texte = e.symbole && [...e.symbole].length <= 3 && /^[A-Z0-9]+$/.test(e.symbole) ? e.symbole : e.id;
  return (
    <span
      className="badge-equipe"
      style={{
        width: taille,
        height: taille,
        borderRadius: taille * 0.21,
        fontSize: taille * 0.36,
        background: e.couleurs[0],
        boxShadow: `inset 0 -${Math.max(3, Math.round(taille / 13))}px 0 ${e.couleurs[1]}`,
      }}
    >
      {texte}
    </span>
  );
}
