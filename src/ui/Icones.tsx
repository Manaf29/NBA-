/** Icônes au trait, toutes du même dessin (Front Office 27) : remplacent les emojis du menu. */
const TRACES: Record<string, string> = {
  accueil: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
  moi: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21a8 8 0 0 1 16 0',
  equipe: 'M8 3l-5 3 2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z',
  club: 'M4 3h16v18H4zM9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3',
  nba: 'M8 4h8v5a4 4 0 0 1-8 0zM16 5h3v2a3 3 0 0 1-3 3M8 5H5v2a3 3 0 0 0 3 3M12 13v4M8 21h8M9 17h6',
  ligue: 'M8 4h8v5a4 4 0 0 1-8 0zM16 5h3v2a3 3 0 0 1-3 3M8 5H5v2a3 3 0 0 0 3 3M12 13v4M8 21h8M9 17h6',
  medias: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7 8h6M7 12h10M7 16h10',
  international: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
  siege: 'M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10l10-6 10 6z',
  direction: 'M9 7a3 3 0 1 0 6 0 3 3 0 0 0-6 0M3 20a6 6 0 0 1 12 0M17 11a3 3 0 1 0 0-6M21 20a6 6 0 0 0-4-5.6',
  regles: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
  expansionsiege: 'M3 21h18M6 21v-8h5v8M13 21V7h5v14M15 3v4',
  partie: 'M5 3h11l3 3v15H5zM8 3v6h8V3M8 21v-6h8v6',
  quitter: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10',
  continuer: 'M6 4l8 8-8 8M13 4l8 8-8 8',
  recherche: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  importer: 'M12 3v12M7 10l5 5 5-5M4 17v3h16v-3',
  pack: 'M4 4h16v16H4zM4 9h16M9 9v11',
  options: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  credits: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v.01M11 12h1v5h1',
};

export function Icone({ nom, taille = 19, epaisseur = 1.7 }: { nom: string; taille?: number; epaisseur?: number }) {
  const d = TRACES[nom] ?? TRACES.accueil;
  return (
    <svg
      aria-hidden="true"
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={epaisseur}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

/** Le logo du jeu : initiales dans un cercle orange. */
export function LogoJeu({ taille = 30 }: { taille?: number }) {
  return (
    <span className="logo-jeu" style={{ width: taille, height: taille, fontSize: Math.round(taille * 0.43) }} data-sans-traduction>
      F<span>O</span>
    </span>
  );
}
