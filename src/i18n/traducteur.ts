/**
 * Traduction français → anglais des textes affichés.
 *
 * Le jeu (moteur et écrans) est écrit en français ; en anglais, chaque texte affiché passe par ce traducteur.
 * Le dictionnaire (`en.json`) est une liste de paires [français, anglais]. Les parties variables sont notées {0}, {1}…
 * Pour repérer les textes nouveaux : `node scripts/extraire-textes.cjs`.
 * TypeScript pur, sans DOM : la partie navigateur est dans `langue.ts`.
 */
export type Paire = [string, string];

interface Modele {
  /** Plus long morceau fixe : filtre rapide avant l'expression régulière. */
  cle: string;
  expr: RegExp;
  indices: number[];
  en: string;
  /** Nombre de lettres fixes : plus il est grand, plus le modèle est sûr. */
  poids: number;
}

const MOIS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MOIS_FR: Record<string, number> = {};
'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split(' ').forEach((m, i) => (MOIS_FR[m] = i));
const MOIS_COURTS_FR: Record<string, number> = {};
'janv févr mars avr mai juin juil août sept oct nov déc'.split(' ').forEach((m, i) => (MOIS_COURTS_FR[m] = i));
const JOURS: Record<string, string> = {
  lundi: 'Monday',
  mardi: 'Tuesday',
  mercredi: 'Wednesday',
  jeudi: 'Thursday',
  vendredi: 'Friday',
  samedi: 'Saturday',
  dimanche: 'Sunday',
  lun: 'Mon',
  mar: 'Tue',
  mer: 'Wed',
  jeu: 'Thu',
  ven: 'Fri',
  sam: 'Sat',
  dim: 'Sun',
};
const NOMS_MOIS = 'janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre';
const NOMS_MOIS_COURTS = 'janv|févr|avr|juil|sept|oct|nov|déc';
const LETTRE = 'A-Za-zÀ-ÖØ-öø-ÿœŒ';

export function suffixe(n: number): string {
  const d = n % 100;
  if (d >= 11 && d <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

/** Nombres et dates : même écriture dans le dictionnaire et dans les textes, avant toute comparaison. */
function normaliser(s: string): string {
  return s
    .replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2')
    .replace(/(\d)[\u202f\u00a0](?=\d{3}(?!\d))/g, '$1,')
    .replace(/(\d) (?=000(?!\d))/g, '$1,')
    .replace(/\s+/g, ' ')
    .replace(/'/g, '’')
    .replace(
      new RegExp(`(^|[^${LETTRE}])(\\d{1,2})(?:er)? (${NOMS_MOIS})(?![${LETTRE}])(?: (\\d{4}))?`, 'gi'),
      (_t, av: string, j: string, m: string, a?: string) => `${av}${MOIS[MOIS_FR[m.toLowerCase()]]} ${j}${a ? `, ${a}` : ''}`,
    )
    .replace(
      new RegExp(`(^|[^${LETTRE}])(\\d{1,2})(?:er)? (${NOMS_MOIS_COURTS})\\.?(?![${LETTRE}])(?: (\\d{4}))?`, 'gi'),
      (_t, av: string, j: string, m: string, a?: string) => `${av}${MOIS[MOIS_COURTS_FR[m.toLowerCase()]].slice(0, 3)} ${j}${a ? `, ${a}` : ''}`,
    )
    .replace(
      new RegExp(`(^|[^${LETTRE}])(${NOMS_MOIS}) (\\d{4})`, 'gi'),
      (_t, av: string, m: string, a: string) => `${av}${MOIS[MOIS_FR[m.toLowerCase()]]} ${a}`,
    )
    .replace(
      new RegExp(`(^|[^${LETTRE}])(${Object.keys(JOURS).join('|')})\\.? (?=(?:${MOIS.map((m) => m.slice(0, 3)).join('|')})[a-z]* \\d)`, 'gi'),
      (_t, av: string, j: string) => `${av}${JOURS[j.toLowerCase()]}, `,
    )
    .trim();
}

/** Montants, rangs et ponctuation, sur le texte final. */
function finition(s: string): string {
  return s
    .replace(/([−+-]?)(\d[\d.,]*) ?M\$/g, '$1$$$2M')
    .replace(/([−+-]?)(\d[\d.,]*) ?(?:Md|G)\$/g, '$1$$$2B')
    .replace(/([−+-]?)(\d[\d.,]*) \$/g, '$1$$$2')
    .replace(/\$([−+])?\$/g, '$1$')
    .replace(/(\d) %/g, '$1%')
    .replace(new RegExp(`(^|[^${LETTRE}\\d])1(?:ers?|res?|ère)(?![${LETTRE}])`, 'g'), '$11st')
    .replace(new RegExp(`(^|[^${LETTRE}\\d#])(\\d{1,3})(?:th|st|nd|rd|es?)(?![${LETTRE}\\d])`, 'g'), (_t, av: string, n: string) => av + suffixe(+n))
    .replace(/Philadelphie/g, 'Philadelphia')
    .replace(/« ?/g, '“')
    .replace(/ ?»/g, '”')
    .replace(/(\S) ([?!:;])(?= |$)/g, '$1$2');
}

const majuscule = (s: string) => s.replace(/^([^\p{L}\d]*)(\p{L})/u, (_t, a: string, b: string) => a + b.toUpperCase());
const commenceMajuscule = (s: string) => /^\P{L}*\p{Lu}/u.test(s);
const phrases = (s: string) => s.split(/(?<=[.!?…]”?) (?=[\p{Lu}\d«“{\p{Extended_Pictographic}])/u);
const lettres = (s: string) => (s.match(/\p{L}/gu) ?? []).length;
const nonVide = (s: string) => /\p{L}/u.test(s);

/** Petits mots restés seuls entre deux noms propres (« Dupont et Martin »). */
const MOTS: [RegExp, string][] = [
  [/ et (?=[\p{Lu}\d])/gu, ' and '],
  [/ ou (?=[\p{Lu}\d])/gu, ' or '],
  [/ contre (?=[\p{Lu}\d])/gu, ' vs '],
  [/ à (?=\d)/gu, ' to '],
  [/(\d) ans\b/g, '$1 yrs'],
  [/(\d) an\b/g, '$1 yr'],
  [/(\d) pd\b/g, '$1 ast'],
  [/(\d) rbd\b/g, '$1 reb'],
  [/(\d) int\b/g, '$1 stl'],
  [/(\d) ctr\b/g, '$1 blk'],
  [/(\d) j\b/g, '$1 d'],
  [/(\d) matchs\b/g, '$1 games'],
  [/(\d) match\b/g, '$1 game'],
  [/n°(?=\d)/g, 'no. '],
  [/(\d.*) en (?=\d)/g, '$1 in '],
  [/^par match$/, 'per game'],
];
const ARTICLES: [RegExp, string][] = [
  [/^les (?=\p{Lu})/u, 'the '],
  [/^Les (?=\p{Lu})/u, 'The '],
  [/^(?:des|du) (?=\p{Lu})/u, 'of the '],
  [/^aux (?=\p{Lu})/u, 'to the '],
  [/^de (?=\p{Lu})/u, 'of '],
  [/^d’(?=\p{Lu})/u, 'of '],
  [/^à (?=\p{Lu})/u, 'in '],
  [/^par (?=\p{Lu})/u, 'by '],
  [/^en (?=\p{Lu}|\d)/u, 'in '],
];

export interface Traducteur {
  (texte: string): string;
}

export function creerTraducteur(paires: Paire[], surManque?: (texte: string) => void): Traducteur {
  const exact = new Map<string, string>();
  const minuscule = new Map<string, string>();
  const modeles: Modele[] = [];
  const vus = new Set<string>();

  const ajouter = (frBrut: string, enBrut: string) => {
    let fr = normaliser(frBrut);
    let en = enBrut;
    if (!fr || vus.has(fr)) return;
    vus.add(fr);
    if (!/\{\d+\}/.test(fr)) {
      exact.set(fr, en);
      if (fr.length > 2 && !minuscule.has(fr.toLowerCase())) minuscule.set(fr.toLowerCase(), en);
      return;
    }
    // Deux trous voisins dans les deux langues n'en font qu'un : « Coupe du monde 2027 » reste entier.
    for (let m; (m = /(?<!\p{L})\{(\d+)\} ?\{\d+\}/u.exec(fr)) && en.split(m[0]).length === 2 && fr.split(m[0]).length === 2; ) {
      fr = fr.replace(m[0], `{${m[1]}}`);
      en = en.replace(m[0], `{${m[1]}}`);
    }
    const morceaux = fr.split(/\{\d+\}/);
    const poids = lettres(morceaux.join(''));
    if (poids < 2) return;
    const indices = [...fr.matchAll(/\{(\d+)\}/g)].map((m) => +m[1]);
    // Collé à un mot (« match{1} »), un trou n'est qu'une terminaison : pluriel, accord…
    const source = morceaux
      .map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .reduce((a, b, i) => a + (/\p{L}$/u.test(morceaux[i - 1]) ? '((?:\\p{L}{1,3}(?!\\p{L})|(?!\\p{L})).*?)' : '(.*?)') + b);
    modeles.push({
      cle: morceaux.map((m, i) => (i === morceaux.length - 1 ? m.replace(/\.$/, '') : m).toLowerCase()).reduce((a, b) => (b.length > a.length ? b : a)),
      expr: new RegExp(`^${source.replace(/\\\.$/, '\\.?').replace(/^\p{L}/u, (c) => `[${c.toLowerCase()}${c.toUpperCase()}]`)}$`, 'su'),
      indices,
      en,
      poids,
    });
  };

  for (const [fr, en] of paires) ajouter(fr, en);
  // Chaque phrase d'un long texte sert aussi seule : les articles sont assemblés à partir de morceaux.
  for (const [fr, en] of paires) {
    const a = phrases(normaliser(fr));
    const b = phrases(en);
    if (a.length > 1 && a.length === b.length)
      a.forEach((p, i) => {
        const dans = new Set(p.match(/\{\d+\}/g) ?? []);
        if ((b[i].match(/\{\d+\}/g) ?? []).every((x) => dans.has(x))) ajouter(p, b[i]);
      });
  }
  modeles.sort((a, b) => b.poids - a.poids);
  const debutFaibles = modeles.findIndex((m) => m.poids < 12);

  const cache = new Map<string, string>();

  const direct = (s: string): string | undefined => {
    const d = casse(s);
    if (d !== undefined) return d;
    // Avec ou sans le point final.
    const sans = s.endsWith('.') ? casse(s.slice(0, -1)) : casse(`${s}.`);
    if (sans === undefined) return undefined;
    return s.endsWith('.') ? `${sans}.` : sans.replace(/\.$/, '');
  };

  const casse = (s: string): string | undefined => {
    const e = exact.get(s);
    if (e !== undefined) return e;
    // Même texte avec une autre casse (début de phrase, titres en capitales).
    const m = minuscule.get(s.toLowerCase());
    if (m === undefined) return undefined;
    if (s === s.toUpperCase() && lettres(s) > 1) return m.toUpperCase();
    return commenceMajuscule(s) ? majuscule(m) : m.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase());
  };

  const parModele = (s: string, debut: number, fin: number, prof: number): string | undefined => {
    const bas = s.toLowerCase();
    for (let i = debut; i < fin; i++) {
      const m = modeles[i];
      if (!bas.includes(m.cle)) continue;
      const r = m.expr.exec(s);
      if (!r) continue;
      // Un modèle court ne doit pas avaler plusieurs phrases.
      if (m.poids < 12 && r.slice(1).some((c) => /[.!?] \p{L}/u.test(c) || (/^\^\(/.test(m.expr.source) && !m.cle.includes(',') && /, /.test(c)))) continue;
      const v: Record<number, string> = {};
      m.indices.forEach((n, k) => (v[n] = nonVide(r[k + 1]) ? morceau(r[k + 1], prof + 1) : r[k + 1]));
      const sortie = m.en.replace(/\{(\d+)\}/g, (_t, n: string) => v[+n] ?? '');
      const fini = s.endsWith('.') ? sortie : sortie.replace(/([^.])\.$/, '$1');
      return commenceMajuscule(s) ? majuscule(fini) : fini;
    }
    return undefined;
  };

  const morceau = (brut: string, prof: number): string => {
    const avant = /^\s*/.exec(brut)![0];
    const s = brut.trim();
    const apres = brut.slice(avant.length + s.length);
    if (!nonVide(s)) return brut;
    return avant + coeur(s, prof) + apres;
  };

  const coeur = (s: string, prof: number): string => {
    const d = direct(s);
    if (d !== undefined) return d;
    if (prof > 12) return s;
    // « Échéance : … », « Dossier : … » : l'étiquette d'abord, sinon un autre modèle l'avale.
    const etiquette = /^([^\p{L}«]*)(Échéance|Dossier|Décision|Avant-match|Je recommande|À venir — [^:]+?) : (.+)$/su.exec(s);
    if (etiquette) return `${etiquette[1]}${morceau(etiquette[2], prof + 1)}: ${coeur(etiquette[3], prof + 1)}`;
    const limite = debutFaibles < 0 ? modeles.length : debutFaibles;
    const fort = parModele(s, 0, limite, prof);
    if (fort !== undefined) return fort;
    // Citation entière ou réplique : on traduit l'intérieur.
    const cite = /^« ?([^«»]*[^«» ]) ?»$/s.exec(s);
    if (cite) return `“${coeur(cite[1], prof + 1)}”`;
    const replique = /^([—–•] )(.+)$/s.exec(s);
    if (replique) return replique[1] + coeur(replique[2], prof + 1);
    const embleme = /^([^\p{L}\p{N}«(—–•#+−-]+ )(.+)$/su.exec(s);
    if (embleme) return embleme[1] + coeur(embleme[2], prof + 1);
    const ph = phrases(s);
    if (ph.length > 1) return ph.map((p) => morceau(p, prof + 1)).join(' ');
    if (s.includes(' · '))
      return s
        .split(' · ')
        .map((p) => morceau(p, prof + 1))
        .join(' · ');
    const faible = parModele(s, limite, modeles.length, prof);
    if (faible !== undefined) return faible;
    for (const sep of [' — ', ' : ', ' ; ', ' → ', ' / ', ', '])
      if (s.includes(sep)) {
        const lien = sep === ' : ' ? ': ' : sep === ' ; ' ? '; ' : sep;
        return s
          .split(sep)
          .map((p) => morceau(p, prof + 1))
          .join(lien);
      }
    const par = /^(.*?) ?\(([^()]+)\)(.*)$/s.exec(s);
    if (par && (nonVide(par[1]) || nonVide(par[3])))
      return `${morceau(par[1], prof + 1)}${/ \(/.test(s) ? ' ' : ''}(${morceau(par[2], prof + 1)})${morceau(par[3], prof + 1)}`;
    // Séries « V-V-D », « V9 ».
    if (/^[VD](?:-[VD])+$|^[VD]\d+$/.test(s)) return s.replace(/V/g, 'W').replace(/D/g, 'L');
    // Parenthèse ouverte ou fermée dans un autre morceau de texte.
    if (s.endsWith(')') && !s.includes('(')) return `${morceau(s.slice(0, -1), prof + 1)})`;
    if (s.startsWith('(') && !s.includes(')')) return `(${morceau(s.slice(1), prof + 1)}`;
    // Ponctuation ou symbole au bord : on traduit le cœur.
    const bord = /^([^\p{L}\d]*)(.*?)([^\p{L}\d)]*)$/su.exec(s);
    if (bord && (bord[1] || bord[3]) && bord[2]) {
      const c = morceau(bord[2], prof + 1);
      return bord[1] + c + bord[3];
    }
    // « 12 victoires » : le nombre reste, le mot se traduit.
    const nb = /^([−+-]?\d[\d.,]*(?: ?[–-] ?\d+)? ?%?(?:er|e)?) (.+)$/su.exec(s);
    if (nb) {
      const m = direct(nb[2]);
      if (m !== undefined) return `${nb[1]} ${m}`;
    }
    const suivi = /^(.+?) ([#n°×]*\d[\d.,:–-]*)$/su.exec(s);
    if (suivi) {
      const m = direct(suivi[1]);
      if (m !== undefined) return `${m} ${suivi[2]}`;
    }
    const duel = /^(.+?) contre (les )?(\p{Lu}.*|\d.*)$/su.exec(s);
    if (duel) return `${morceau(duel[1], prof + 1)} vs ${duel[2] ? 'the ' : ''}${morceau(duel[3], prof + 1)}`;
    for (const [re, en] of ARTICLES) if (re.test(s)) return en + morceau(s.replace(re, ''), prof + 1);
    let r = s;
    for (const [re, en] of MOTS) r = r.replace(re, en);
    if (r === s) surManque?.(s);
    return r;
  };

  return (texte: string) => {
    if (!nonVide(texte)) {
      // Nombres seuls : virgule décimale et séparateur de milliers.
      return /\d/.test(texte) && /[,\u202f\u00a0]|\$|%/.test(texte)
        ? finition(texte.replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2').replace(/(\d)[\u202f\u00a0](?=\d{3}(?!\d))/g, '$1,'))
        : texte;
    }
    const deja = cache.get(texte);
    if (deja !== undefined) return deja;
    const avant = /^\s*/.exec(texte)![0];
    const apres = /\s*$/.exec(texte)![0];
    const r = avant + finition(coeur(normaliser(texte), 0)) + apres;
    if (cache.size > 20000) cache.clear();
    cache.set(texte, r);
    return r;
  };
}
