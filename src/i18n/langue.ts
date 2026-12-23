/**
 * Langue de l'interface. Le français est la langue d'origine ; en anglais, les textes de la page sont traduits au vol
 * (avant l'affichage) sans toucher aux données de la partie : on peut changer de langue à tout moment.
 */
import { creerTraducteur, suffixe, type Paire, type Traducteur } from './traducteur';

export type Langue = 'fr' | 'en';
const CLE = 'fo27-langue';
const ATTRIBUTS = ['title', 'placeholder', 'aria-label', 'alt'];

let langue: Langue = 'fr';
let traduire: Traducteur | null = null;
let observateur: MutationObserver | null = null;
const origines = new WeakMap<Text, { fr: string; en: string }>();
const attributs = new WeakMap<Element, Record<string, { fr: string; en: string }>>();
const abonnes = new Set<() => void>();

export const langueActuelle = () => langue;
export const abonnerLangue = (f: () => void) => {
  abonnes.add(f);
  return () => void abonnes.delete(f);
};

/** Choix enregistré ; au tout premier lancement, la langue de l'appareil (anglais s'il n'est pas en français). */
function langueDeDepart(): Langue {
  try {
    const l = localStorage.getItem(CLE);
    if (l === 'fr' || l === 'en') return l;
    if (localStorage.length) return 'fr';
  } catch {
    return 'fr';
  }
  return navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

const ignore = (n: Node) => {
  const e = n.parentElement;
  return !e || /^(SCRIPT|STYLE|TEXTAREA)$/.test(e.tagName) || !!e.closest('[data-sans-traduction]');
};
const origine = (n: Text) => {
  const o = origines.get(n);
  return o && o.en === n.data ? o.fr : n.data;
};
/** Le nombre et son unité « M$ » sont parfois dans deux nœuds voisins : « 2,5 » + « M$ par an » → « $2.5 » + « M per year ». */
const estMontant = (s: string) => /^\s*M\$/.test(s);
const finitParNombre = (s: string) => /\d\s*$/.test(s);

function traduireTexte(n: Text) {
  const o = origines.get(n);
  if (o && o.en === n.data) return;
  if (!/[\p{L}\d%]/u.test(n.data) || ignore(n)) return;
  const fr = n.data;
  let en = traduire!(fr);
  const suivant = n.nextSibling;
  const precedent = n.previousSibling;
  if (suivant instanceof Text && estMontant(origine(suivant)) && finitParNombre(fr)) en = en.replace(/([\d.,]+\s*)$/, '$$$1').trimEnd();
  if (precedent instanceof Text && estMontant(fr) && finitParNombre(origine(precedent))) en = en.replace(/^\s*(\$M|M\$)/, 'M');
  // Rang coupé en deux : « 6 » + « e ».
  const rang = /^(er|e)(?=\s|$)/.exec(fr);
  if (rang && precedent instanceof Text && finitParNombre(origine(precedent)))
    en = suffixe(+/(\d+)\s*$/.exec(origine(precedent))![1]).replace(/^\d+/, '') + traduire!(fr.slice(rang[1].length));
  if (/^\s+%/.test(fr) && precedent instanceof Text && finitParNombre(origine(precedent))) en = en.trimStart();
  origines.set(n, { fr, en });
  if (en !== fr) n.data = en;
}

function traduireAttribut(e: Element, nom: string) {
  const v = e.getAttribute(nom);
  if (!v || !/\p{L}/u.test(v)) return;
  const table = attributs.get(e) ?? {};
  if (table[nom]?.en === v) return;
  const en = traduire!(v);
  table[nom] = { fr: v, en };
  attributs.set(e, table);
  if (en !== v) e.setAttribute(nom, en);
}

function traduireArbre(racine: Node) {
  if (racine instanceof Text) return traduireTexte(racine);
  if (!(racine instanceof Element)) return;
  const visiteur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n: Node | null = racine; n; n = visiteur.nextNode()) {
    if (n instanceof Text) traduireTexte(n);
    else for (const a of ATTRIBUTS) if ((n as Element).hasAttribute(a)) traduireAttribut(n as Element, a);
  }
}

function remettreFrancais() {
  const visiteur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n: Node | null = document.body; n; n = visiteur.nextNode()) {
    if (n instanceof Text) {
      const o = origines.get(n);
      if (o && o.en === n.data) n.data = o.fr;
      origines.delete(n);
    } else {
      const t = attributs.get(n as Element);
      if (!t) continue;
      for (const [nom, v] of Object.entries(t)) if ((n as Element).getAttribute(nom) === v.en) (n as Element).setAttribute(nom, v.fr);
      attributs.delete(n as Element);
    }
  }
}

/** Noms de pays : l'appareil les connaît dans les deux langues. */
function pays(): Paire[] {
  try {
    const fr = new Intl.DisplayNames(['fr'], { type: 'region', fallback: 'none' });
    const en = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
    const res: Paire[] = [];
    const lettres = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (const a of lettres)
      for (const b of lettres) {
        const f = fr.of(a + b);
        const e = en.of(a + b);
        if (f && e) res.push([f, e]);
      }
    return res;
  } catch {
    return [];
  }
}

async function activerAnglais() {
  if (!traduire) {
    const { default: paires } = await import('./en.json');
    const manques = import.meta.env.DEV ? ((window as unknown as { __manques: Set<string> }).__manques = new Set<string>()) : null;
    traduire = creerTraducteur([...(paires as Paire[]), ...pays()], manques ? (t) => manques.add(t) : undefined);
    const { confirm, alert } = window;
    const t = (m?: unknown) => (langue === 'en' ? String(m).split('\n').map(traduire!).join('\n') : String(m));
    window.confirm = (m) => confirm.call(window, t(m));
    window.alert = (m) => alert.call(window, t(m));
  }
  traduireArbre(document.body);
  observateur ??= new MutationObserver((liste) => {
    for (const m of liste) {
      if (m.type === 'childList') m.addedNodes.forEach(traduireArbre);
      else if (m.type === 'characterData') traduireTexte(m.target as Text);
      else traduireAttribut(m.target as Element, m.attributeName!);
    }
  });
  observateur.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTS });
}

export async function changerLangue(l: Langue, enregistrer = true) {
  if (enregistrer)
    try {
      localStorage.setItem(CLE, l);
    } catch {
      /* stockage indisponible : le choix vaut pour cette fois */
    }
  langue = l;
  document.documentElement.lang = l;
  if (l === 'en') await activerAnglais();
  else if (traduire) {
    observateur?.disconnect();
    remettreFrancais();
  }
  abonnes.forEach((f) => f());
}

/** À appeler avant le premier affichage. */
export const demarrerLangue = () => changerLangue(langueDeDepart(), false).catch(() => void (langue = 'fr'));
