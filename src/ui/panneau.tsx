import { useEffect, type ReactNode } from 'react';
import { repereTitre } from './ancres';

/** Briques des maquettes validées (Front Office 27) : panneau, lignes libellé/valeur, jauge, tuiles chiffrées. */

export function Panneau({
  titre,
  droite,
  children,
  classe,
  plein,
  style,
}: {
  titre?: ReactNode;
  droite?: ReactNode;
  children?: ReactNode;
  classe?: string;
  /** contenu collé aux bords (tableaux) */
  plein?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <section className={`pn${plein ? ' pn-plein' : ''}${classe ? ` ${classe}` : ''}`} style={style} data-titre={repereTitre(titre)}>
      {(titre || droite) && (
        <div className="pn-tete">
          {titre && <div className="pn-titre">{titre}</div>}
          {droite && <div className="pn-droite">{droite}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Ligne({ l, children, couleur, title }: { l: ReactNode; children: ReactNode; couleur?: string; title?: string }) {
  return (
    <div className="pn-ligne" title={title}>
      <span>{l}</span>
      <b style={couleur ? { color: couleur } : undefined}>{children}</b>
    </div>
  );
}

export function Jauge({ pct, couleur = 'var(--vert)' }: { pct: number; couleur?: string }) {
  return (
    <div className="pn-jauge">
      <div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: couleur }} />
    </div>
  );
}

export function Tuile({ l, children, couleur }: { l: ReactNode; children: ReactNode; couleur?: string }) {
  return (
    <div className="pn pn-tuile">
      <div className="pn-tuile-l">{l}</div>
      <div className="pn-tuile-v" style={couleur ? { color: couleur } : undefined}>
        {children}
      </div>
    </div>
  );
}

/** Réputation en 5 segments, comme la maquette « Moi ». */
export function Segments({ valeur, max = 100 }: { valeur: number; max?: number }) {
  const n = Math.round((valeur / max) * 5);
  return (
    <span className="pn-segments" title={`${Math.round(valeur)}/${max}`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i} className={i < n ? 'on' : ''} />
      ))}
    </span>
  );
}

/** Pastille d'équipe avec initiales, comme dans les classements de la maquette. */
export function Pastille({ couleur, texte, taille = 22 }: { couleur: string; texte: string; taille?: number }) {
  return (
    <span className="pn-pastille" style={{ background: couleur, width: taille, height: taille, fontSize: Math.round(taille * 0.45) }}>
      {texte}
    </span>
  );
}

/** Fenêtre par-dessus l'écran (entretien, détail…) : elle s'ouvre là où on est, un clic à côté la ferme. */
export function Fenetre({ fermer, children, large }: { fermer: () => void; children: ReactNode; large?: boolean }) {
  // Échap ferme la fenêtre.
  useEffect(() => {
    const touche = (e: KeyboardEvent) => e.key === 'Escape' && fermer();
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [fermer]);
  return (
    <div className="lecteur-fond" onClick={fermer}>
      <div className={`fenetre${large ? ' fenetre-large' : ''}`} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
