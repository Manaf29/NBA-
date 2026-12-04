import { useEffect, useId, useState } from 'react';

/**
 * Photo d'une salle : la vraie photo de l'article Wikipédia (cherchée par le navigateur, gardée en cache),
 * ou une illustration dessinée aux couleurs du club pour une salle inventée ou sans connexion.
 */
export function PhotoSalle({
  wiki,
  nom,
  couleurs,
  hauteur = 220,
}: {
  wiki?: string;
  nom: string;
  couleurs: [string, string];
  hauteur?: number;
}) {
  const [url, setUrl] = useState<string | null>(() => lireCache(wiki));
  const [echec, setEchec] = useState(false);

  useEffect(() => {
    setEchec(false);
    const deja = lireCache(wiki);
    setUrl(deja);
    if (!wiki || deja) return;
    let annule = false;
    const api = `https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=thumbnail&pithumbsize=1280&redirects=1&format=json&origin=*&titles=${encodeURIComponent(wiki)}`;
    fetch(api)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const pages = d?.query?.pages ?? {};
        const src: string | undefined = (Object.values(pages)[0] as { thumbnail?: { source: string } } | undefined)?.thumbnail?.source;
        if (annule) return;
        if (src) {
          try {
            localStorage.setItem(CLE + wiki, src);
          } catch {
            /* stockage indisponible : tant pis */
          }
          setUrl(src);
        } else setEchec(true);
      })
      .catch(() => !annule && setEchec(true));
    return () => {
      annule = true;
    };
  }, [wiki]);

  if (url && !echec) {
    return (
      <figure className="photo-salle" style={{ height: hauteur }}>
        <img src={url} alt={nom} onError={() => setEchec(true)} loading="lazy" />
        <figcaption>Photo : Wikipédia</figcaption>
      </figure>
    );
  }
  return (
    <figure className="photo-salle" style={{ height: hauteur }}>
      <IllustrationSalle nom={nom} couleurs={couleurs} />
    </figure>
  );
}

const CLE = 'nba-gm:photo-salle:';

function lireCache(wiki?: string): string | null {
  if (!wiki) return null;
  try {
    return localStorage.getItem(CLE + wiki);
  } catch {
    return null;
  }
}

/** Salle dessinée : façade vitrée de nuit, nom en lettres lumineuses, couleurs du club. */
export function IllustrationSalle({ nom, couleurs }: { nom: string; couleurs: [string, string] }) {
  const id = useId().replace(/:/g, '');
  const [c1, c2] = couleurs;
  return (
    <svg viewBox="0 0 800 300" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" role="img" aria-label={nom}>
      <defs>
        <linearGradient id={`ciel${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1020" />
          <stop offset="0.7" stopColor="#1d2a4a" />
          <stop offset="1" stopColor={c1} stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id={`vitre${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c2} stopOpacity="0.85" />
          <stop offset="1" stopColor={c1} stopOpacity="0.9" />
        </linearGradient>
        <radialGradient id={`halo${id}`} cx="0.5" cy="0.4" r="0.6">
          <stop offset="0" stopColor={c2} stopOpacity="0.45" />
          <stop offset="1" stopColor={c2} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="800" height="300" fill={`url(#ciel${id})`} />
      {/* étoiles */}
      {Array.from({ length: 28 }, (_, i) => (
        <circle key={i} cx={(i * 137) % 800} cy={(i * 53) % 110} r={i % 3 === 0 ? 1.4 : 0.8} fill="#fff" opacity={0.5} />
      ))}
      <ellipse cx="400" cy="150" rx="380" ry="140" fill={`url(#halo${id})`} />
      {/* toit en dôme */}
      <path d="M90 200 Q400 40 710 200 Z" fill="#141a2b" stroke={c2} strokeWidth="3" />
      <path d="M140 200 Q400 75 660 200" fill="none" stroke={c2} strokeOpacity="0.35" strokeWidth="2" />
      {/* façade vitrée */}
      <rect x="110" y="170" width="580" height="90" rx="6" fill={`url(#vitre${id})`} />
      {Array.from({ length: 23 }, (_, i) => (
        <line key={i} x1={135 + i * 24} y1="172" x2={135 + i * 24} y2="258" stroke="#000" strokeOpacity="0.25" strokeWidth="2" />
      ))}
      <line x1="110" y1="215" x2="690" y2="215" stroke="#000" strokeOpacity="0.25" strokeWidth="2" />
      {/* enseigne */}
      <rect x="230" y="140" width="340" height="40" rx="6" fill="#0b0f19" stroke={c2} strokeWidth="2" />
      <text x="400" y="167" textAnchor="middle" fontFamily="Georgia, serif" fontWeight="900" fontSize={nom.length > 24 ? 17 : 21} fill="#fff" letterSpacing="1.5">
        {nom.toUpperCase()}
      </text>
      {/* parvis */}
      <rect x="0" y="260" width="800" height="40" fill="#0b0f19" />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={60 + i * 85} y="262" width="40" height="3" fill={c2} opacity="0.5" />
      ))}
    </svg>
  );
}
