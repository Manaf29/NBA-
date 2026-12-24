// Types partagés du moteur de simulation (TypeScript pur, sans dépendance à l'interface).

export type Poste = 'PG' | 'SG' | 'SF' | 'PF' | 'C';
export type Conference = 'Est' | 'Ouest';

/** Les ~20 attributs d'un joueur, notés sur 99 (cahier des charges, section 6). */
export interface Attributs {
  // Attaque
  tir3: number;
  miDistance: number;
  finition: number;
  lancerFranc: number;
  passe: number;
  dribble: number;
  // Défense
  defExt: number;
  defInt: number;
  interception: number;
  contre: number;
  rebond: number;
  // Physique
  vitesse: number;
  detente: number;
  force: number;
  endurance: number;
  // Mental
  qi: number;
  sangFroid: number;
  regularite: number;
  leadership: number;
  ethique: number;
}

export type CleAttribut = keyof Attributs;

/** Stats de référence d'un joueur (moyennes par match des dernières saisons), source des notes. */
export interface StatsReference {
  min: number;
  pts: number;
  reb: number;
  pas: number;
  int: number;
  ctr: number;
  bp: number;
  /** % aux tirs (0-100) */
  fg: number;
  /** tirs à 3 pts réussis par match */
  tirs3: number;
  /** % à 3 pts (0-100) */
  pct3: number;
  /** % aux lancers francs (0-100) */
  lf: number;
}

/** Fiche joueur telle qu'elle est écrite dans src/data/joueurs.json. */
export interface JoueurSource {
  id: string;
  /** graine des petites variations de notes (garde les notes stables si le nom change) */
  graine?: number;
  nom: string;
  equipe: string;
  poste: Poste;
  age: number;
  taille: number;
  stats: StatsReference;
  profil?: ('star' | 'defenseur')[];
  /** Corrections manuelles des notes calculées, ex. { "defExt": 90 } */
  ajustements?: Partial<Attributs>;
  rookie?: boolean;
  experience?: number;
  draft?: { annee: number; choix: number };
  pays?: string;
  formation?: string;
  salaire?: number;
  bref?: string;
}

/** Tendances de jeu dérivées des stats réelles : le rôle du joueur. */
export interface Tendances {
  /** Volume de possessions utilisées sur 36 min (tirs + lancers + pertes). */
  usage: number;
  /** Part des tirs tentés à 3 pts (0-1). */
  part3: number;
  /** Part des tirs à 2 pts pris près du cercle (0-1). */
  partCercle: number;
  /** Lancers tentés par tir tenté (0-1) : capacité à provoquer des fautes. */
  tauxLF: number;
  /** Passes décisives sur 36 min : rôle de créateur. */
  creation: number;
}

export interface Blessure {
  nom: string;
  joursRestants: number;
}

export type RaisonTransfert = 'tempsDeJeu' | 'ambiance' | 'ambitions' | 'salaire';

export interface Joueur {
  id: string;
  nom: string;
  poste: Poste;
  age: number;
  taille: number;
  equipeId: string;
  attributs: Attributs;
  general: number;
  potentiel: number;
  tendances: Tendances;
  /** Forme du moment, de -10 (catastrophique) à +10 (en feu). */
  forme: number;
  /** Moral de 0 à 100. */
  moral: number;
  blessure: Blessure | null;
  reference: StatsReference;
  profil?: ('star' | 'defenseur')[];
  /** Archétype choisi à la main (sinon calculé automatiquement). */
  archetype?: string;
  /** Vrai si la note générale a été fixée à la main dans l'éditeur. */
  generalManuel?: boolean;
  rookie?: boolean;
  experience?: number;
  draft?: { annee: number; choix: number };
  pays?: string;
  formation?: string;
  salaire?: number;
  /** numéro de maillot */
  numero?: string;
  /** numéro choisi à la main (gardé en priorité) */
  numeroChoisi?: boolean;
  contrat?: import('./contrats').Contrat;
  /** Joueur inventé par le jeu (prospect de draft) : sa note ne dépend pas de son rang de draft. */
  genere?: boolean;
  /** Année de la draft dont il est issu (prospects inventés, draftés ou non). */
  classe?: number;
  /** Agent libre : équipe qui détient ses Bird rights (elle peut le re-signer au-dessus du cap). */
  droitsBird?: string;
  /** envoyé en G-League par ton club (ne joue pas en NBA, progresse avec le staff G-League) */
  gLeague?: boolean;
  /** sans contrat pro, mais il joue dans l'équipe de développement de ce club jusqu'à la fin de la saison indiquée */
  affilie?: { equipeId: string; saison: number };
  /** frustration (0-100) : rôle ou temps de jeu en dessous de ses attentes */
  frustration?: number;
  /** a demandé son transfert (saison, jour) */
  demandeTransfert?: { saison: number; jour: number; raison?: RaisonTransfert };
  /** négociation de prolongation en cours (refus successifs ; fermée un moment après trop de refus) */
  discussionProlongation?: { saison: number; jour: number; refus: number; ferme?: boolean };
  /** ce qui nourrit sa frustration (temps de jeu, ambiance, ambitions, salaire) */
  griefs?: Partial<Record<RaisonTransfert, number>>;
}

export interface Equipe {
  id: string;
  ville: string;
  nom: string;
  conference: Conference;
  division: string;
  couleurs: [string, string];
  /** franchise d'expansion (pas de logo officiel) */
  expansion?: boolean;
  /** symbole du logo créé par le joueur */
  symbole?: string;
}

/** Ligne de box score d'un joueur pour un match. */
export interface LigneStats {
  joueurId: string;
  equipeId: string;
  titulaire: boolean;
  /** secondes jouées */
  sec: number;
  pts: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  oreb: number;
  dreb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
  pm: number;
  /** points encaissés par son équipe pendant qu'il était sur le terrain (impact défensif) */
  pc?: number;
}

export type PhaseMatch = 'saison' | 'playin' | 'playoffs';

export interface ResultatMatch {
  id: string;
  jour: number;
  phase: PhaseMatch;
  domicile: string;
  exterieur: string;
  scoreDom: number;
  scoreExt: number;
  quartsDom: number[];
  quartsExt: number[];
  box: LigneStats[];
  /** Petit résumé texte des moments forts. */
  faits: string[];
  /** spectateurs dans la salle */
  affluence?: number;
  /** match joué à l'étranger (ville) */
  lieu?: string;
  /** audience TV en millions de téléspectateurs (mode Commissaire) */
  audience?: number;
  /** chaîne qui a diffusé le match */
  chaine?: string;
  /** contrat TV national concerné */
  contratTV?: string;
  /** Déroulé action par action (seulement pour un match suivi en direct, jamais sauvegardé). */
  actions?: ActionMatch[];
}

export type TypeAction = 'panier' | 'trois' | 'rate' | 'contre' | 'perte' | 'faute' | 'lf' | 'rebond' | 'changement' | 'periode' | 'info';

/** Une action du match en direct, avec l'état du match juste après. */
export interface ActionMatch {
  /** 0-3 : quarts-temps, 4+ : prolongations */
  periode: number;
  /** secondes restantes dans la période */
  restant: number;
  equipeId: string | null;
  type: TypeAction;
  texte: string;
  scoreDom: number;
  scoreExt: number;
  /** joueurs sur le terrain après l'action (domicile puis extérieur) */
  terrainDom: string[];
  terrainExt: string[];
  /** énergie (0-1) de chaque joueur */
  energie: Record<string, number>;
  /** box score à cet instant */
  box: LigneStats[];
}

/** Cumul de stats sur une saison (ou des playoffs). */
export interface StatsCumul {
  joueurId: string;
  equipeId: string;
  mj: number;
  tit: number;
  sec: number;
  pts: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  oreb: number;
  dreb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
  pm: number;
  /** points encaissés par son équipe quand il est sur le terrain */
  pc?: number;
}
