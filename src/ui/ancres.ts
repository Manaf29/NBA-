// Mener précisément à l'endroit où agir : chaque carte porte son titre en repère (data-titre),
// une ancre est soit l'id d'un élément, soit « ~mots du titre » de la carte visée.
import type { ReactNode } from 'react';
import type { Notif } from '../moteur/notifications';

export function repere(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/’/g, "'")
    .toLowerCase()
    .trim();
}

/** Repère d'une carte d'après son titre (seulement quand c'est du texte simple). */
export function repereTitre(titre: ReactNode): string | undefined {
  return typeof titre === 'string' ? repere(titre) : undefined;
}

export function trouverAncre(ancre: string): HTMLElement | null {
  if (!ancre.startsWith('~')) return document.getElementById(ancre);
  const mots = repere(ancre.slice(1));
  return [...document.querySelectorAll<HTMLElement>('main [data-titre]')].find((e) => e.dataset.titre!.includes(mots)) ?? null;
}

/** Descend jusqu'à l'élément, juste sous l'en-tête fixe. */
export function descendreA(el: HTMLElement): void {
  const entete = document.querySelector<HTMLElement>('.zone .entete');
  const fixe = entete && ['sticky', 'fixed'].includes(getComputedStyle(entete).position) ? entete.offsetHeight : 0;
  window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - fixe - 14) });
}

/** Où se trouve l'action d'un message, dans la page vers laquelle il mène. */
export function ancreMessage(n: Notif): string | undefined {
  if (n.ancre) return n.ancre;
  const t = repere(n.titre);
  switch (n.page) {
    case 'salle':
      return t.includes('droits de nom') ? 'droits-nom' : undefined;
    case 'proprio':
      return /te veu(len)?t/.test(t)
        ? '~clubs te veulent'
        : t.includes('contrat')
          ? '~ton contrat'
          : t.includes('bilan')
            ? '~evaluations du proprietaire'
            : undefined;
    case 'recompenses':
      return t.includes('ladder') ? '~mvp ladder' : '~recompenses de la';
    case 'transactions':
      return t.includes('retraite') ? '~retraites' : '~transactions';
    case 'allstar':
      return t.includes('vote') ? 'vote-allstar' : undefined;
    case 'commissaire':
      return '~reunion annuelle';
    case 'draft':
      return t.includes('loterie') ? '~loterie' : undefined;
    case 'coach':
      return '~mes attributs';
    case 'international':
      return n.cat === 'selection' ? 'int-appeles' : 'int-selection';
    case 'equipe':
      return n.onglet === 'club' ? '~maillots' : undefined;
    default:
      return undefined;
  }
}
