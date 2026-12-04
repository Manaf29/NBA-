import { useId } from 'react';

/**
 * Logo des Las Vegas Scorpions (franchise d'expansion), dessiné pour le jeu dans l'esprit des logos NBA :
 * un écusson rond, un ballon en filigrane et un scorpion, la queue dressée. Couleurs de la franchise.
 * En petit, seul le scorpion reste ; en grand, « LAS VEGAS » et « SCORPIONS » s'ajoutent sur le pourtour.
 */
export function LogoScorpions({ taille, fond, accent, titre }: { taille: number; fond: string; accent: string; titre?: string }) {
  const id = useId().replace(/:/g, '');
  const avecTexte = taille >= 56;
  const pinceGauche = (
    <g>
      <path d="M43 40 Q35 37 33 29" fill="none" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M29.5 29 Q25 19 32 15.5 Q29.5 21.5 32.5 26.5 Z" fill={accent} />
      <path d="M33.5 27.5 Q39.5 22 37 15 Q42.5 21 37.5 29.5 Z" fill={accent} />
      <path d="M42 47 L33 44.5 L28.5 48.5" />
      <path d="M42 51 L32 52 L28.5 57" />
      <path d="M43 55.5 L34.5 59.5 L32.5 65" />
      <path d="M44.5 59.5 L38 65.5 L37.5 71" />
    </g>
  );
  return (
    <svg className="logo-svg" width={taille} height={taille} viewBox="0 0 100 100" role="img" aria-label={titre ?? 'Las Vegas Scorpions'}>
      <title>{titre ?? 'Las Vegas Scorpions'}</title>
      <defs>
        <radialGradient id={`f${id}`} cx="50%" cy="38%" r="65%">
          <stop offset="0%" stopColor={fond} stopOpacity="0.85" />
          <stop offset="100%" stopColor={fond} />
        </radialGradient>
        <path id={`h${id}`} d="M 15.5 50 A 34.5 34.5 0 0 1 84.5 50" />
        <path id={`b${id}`} d="M 9.3 50 A 40.7 40.7 0 0 0 90.7 50" />
      </defs>
      <circle cx="50" cy="50" r="48" fill={`url(#f${id})`} stroke={accent} strokeWidth="3" />
      <circle cx="50" cy="50" r="42.5" fill="none" stroke={accent} strokeWidth="0.8" opacity="0.55" />
      {/* Ballon en filigrane */}
      <g fill="none" stroke={accent} strokeWidth="1.2" opacity="0.22">
        <circle cx="50" cy="50" r={avecTexte ? 27 : 36} />
        <path d={avecTexte ? 'M23 50 H77 M50 23 V77' : 'M14 50 H86 M50 14 V86'} />
        <path d={avecTexte ? 'M31 31 Q42 50 31 69 M69 31 Q58 50 69 69' : 'M25 25 Q40 50 25 75 M75 25 Q60 50 75 75'} />
      </g>
      {/* Le scorpion */}
      <g transform={avecTexte ? 'translate(50 50) scale(0.72) translate(-50 -48)' : 'translate(0 2)'}>
        <g stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
          {pinceGauche}
          <g transform="translate(100 0) scale(-1 1)">{pinceGauche}</g>
        </g>
        <ellipse cx="50" cy="44" rx="9" ry="8" fill={accent} />
        <ellipse cx="50" cy="55" rx="8" ry="5" fill={accent} />
        <ellipse cx="50" cy="62" rx="7" ry="4.4" fill={accent} />
        <ellipse cx="50" cy="68.5" rx="6" ry="4" fill={accent} />
        <circle cx="52" cy="75.5" r="3.7" fill={accent} />
        <circle cx="57.5" cy="79.5" r="3.5" fill={accent} />
        <circle cx="64" cy="80" r="3.3" fill={accent} />
        <circle cx="69.5" cy="76" r="3.1" fill={accent} />
        <circle cx="72.8" cy="69.5" r="2.9" fill={accent} />
        <circle cx="73.6" cy="62.5" r="2.8" fill={accent} />
        <path d="M71 62 C70.5 53.5 67 49 60.5 48.5 C66 51.5 69.5 55 76.2 61.5 Z" fill={accent} />
        {/* yeux */}
        <circle cx="47" cy="41" r="1.3" fill={fond} />
        <circle cx="53" cy="41" r="1.3" fill={fond} />
      </g>
      {avecTexte && (
        <g fill={accent} fontFamily="Georgia, 'Times New Roman', serif" fontWeight="900" letterSpacing="2.2" fontSize="9.5">
          <text>
            <textPath href={`#h${id}`} startOffset="50%" textAnchor="middle">
              LAS VEGAS
            </textPath>
          </text>
          <text>
            <textPath href={`#b${id}`} startOffset="50%" textAnchor="middle">
              SCORPIONS
            </textPath>
          </text>
          <text x="13.5" y="53" fontSize="7" textAnchor="middle">★</text>
          <text x="86.5" y="53" fontSize="7" textAnchor="middle">★</text>
        </g>
      )}
    </svg>
  );
}
