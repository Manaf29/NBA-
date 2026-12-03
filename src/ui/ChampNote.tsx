import { useEffect, useState } from 'react';
import { couleurNote } from './commun';

/** Petite saisie de note : boutons − / + (pratique au doigt) et champ libre. */
export function ChampNote({ valeur, onChange, min = 25, max = 99 }: { valeur: number; onChange: (v: number) => void; min?: number; max?: number }) {
  const [texte, setTexte] = useState(String(valeur));
  useEffect(() => setTexte(String(valeur)), [valeur]);
  const valider = (v: number) => {
    if (!Number.isFinite(v)) return setTexte(String(valeur));
    const b = Math.max(min, Math.min(max, Math.round(v)));
    setTexte(String(b));
    if (b !== valeur) onChange(b);
  };
  return (
    <span className="champ-note">
      <button type="button" onClick={() => valider(valeur - 1)} aria-label="Baisser">
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={texte}
        style={{ color: couleurNote(Number(texte) || valeur) }}
        onChange={(e) => setTexte(e.target.value)}
        onBlur={() => valider(Number(texte))}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      <button type="button" onClick={() => valider(valeur + 1)} aria-label="Monter">
        +
      </button>
    </span>
  );
}
