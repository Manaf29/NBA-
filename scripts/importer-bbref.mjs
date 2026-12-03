// Import des effectifs et des stats réelles depuis Basketball-Reference (usage personnel).
//
//   node scripts/importer-bbref.mjs --telecharger   # télécharge les pages (≈ 2 min) puis importe
//   node scripts/importer-bbref.mjs                 # ré-importe depuis les pages déjà téléchargées
//
// Résultat : src/data/joueurs.json. Les champs « profil » et « ajustements » déjà présents
// pour un joueur sont conservés.

import fs from 'node:fs';
import path from 'node:path';

const SAISON = 2027; // saison 2026-27
const CACHE = '.cache-bbref';
const SORTIE = 'src/data/joueurs.json';
const DATE_AGE = new Date('2027-02-01T00:00:00Z');

// Codes Basketball-Reference -> codes du jeu
const EQUIPES = {
  ATL: 'ATL', BOS: 'BOS', BRK: 'BKN', CHO: 'CHA', CHI: 'CHI', CLE: 'CLE', DAL: 'DAL', DEN: 'DEN', DET: 'DET', GSW: 'GSW',
  HOU: 'HOU', IND: 'IND', LAC: 'LAC', LAL: 'LAL', MEM: 'MEM', MIA: 'MIA', MIL: 'MIL', MIN: 'MIN', NOP: 'NOP', NYK: 'NYK',
  OKC: 'OKC', ORL: 'ORL', PHI: 'PHI', PHO: 'PHX', POR: 'POR', SAC: 'SAC', SAS: 'SAS', TOR: 'TOR', UTA: 'UTA', WAS: 'WAS',
};

const pages = {
  [`NBA_${SAISON}_per_game.html`]: `https://www.basketball-reference.com/leagues/NBA_${SAISON}_per_game.html`,
  [`NBA_${SAISON - 1}_per_game.html`]: `https://www.basketball-reference.com/leagues/NBA_${SAISON - 1}_per_game.html`,
  [`NBA_${SAISON - 2}_per_game.html`]: `https://www.basketball-reference.com/leagues/NBA_${SAISON - 2}_per_game.html`,
  [`draft_${SAISON - 1}.html`]: `https://www.basketball-reference.com/draft/NBA_${SAISON - 1}.html`,
};
for (const code of Object.keys(EQUIPES)) pages[`equipe_${code}.html`] = `https://www.basketball-reference.com/teams/${code}/${SAISON}.html`;

async function telecharger() {
  fs.mkdirSync(CACHE, { recursive: true });
  for (const [fichier, url] of Object.entries(pages)) {
    const rep = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!rep.ok) throw new Error(`${url} : HTTP ${rep.status}`);
    fs.writeFileSync(path.join(CACHE, fichier), await rep.text());
    console.log('téléchargé', fichier);
    await new Promise((r) => setTimeout(r, 3500)); // le site limite à ~20 requêtes par minute
  }
}

const decoder = (t) =>
  t
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();

/** Lit un tableau HTML de Basketball-Reference : une ligne = { data-stat: texte, <stat>_id, <stat>_csk }. */
function lireTable(html, id) {
  const i = html.indexOf(`id="${id}"`);
  if (i < 0) return [];
  const corps = html.slice(html.indexOf('<tbody', i), html.indexOf('</table>', i));
  const lignes = [];
  for (const [, tr] of corps.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const d = {};
    for (const m of tr.matchAll(/<(?:td|th)([^>]*)data-stat="([^"]+)"([^>]*)>([\s\S]*?)<\/(?:td|th)>/g)) {
      const attrs = m[1] + m[3];
      const cle = m[2];
      const pid = m[4].match(/\/players\/\w\/(\w+)\.html/);
      if (pid) d[`${cle}_id`] = pid[1];
      const csk = attrs.match(/csk="([^"]*)"/);
      if (csk) d[`${cle}_csk`] = csk[1];
      d[cle] = decoder(m[4]);
    }
    if (Object.keys(d).length) lignes.push(d);
  }
  return lignes;
}

const lire = (f) => fs.readFileSync(path.join(CACHE, f), 'utf8');
const nombre = (x) => (x === undefined || x === '' ? 0 : Number(x));
const slug = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Stats par match d'une saison, par identifiant bbref (ligne « total » pour les joueurs transférés). */
function statsSaison(fichier) {
  const res = {};
  const derniereEquipe = {};
  for (const l of lireTable(lire(fichier), 'per_game_stats')) {
    const id = l.name_display_id;
    if (!id) continue;
    const eq = l.team_name_abbr;
    if (/^\dTM$|^TOT$/.test(eq)) res[id] = l;
    else {
      if (!res[id] || !/^\dTM$|^TOT$/.test(res[id].team_name_abbr)) res[id] = l;
      derniereEquipe[id] = eq;
    }
  }
  return { res, derniereEquipe };
}

function vecteur(l) {
  return {
    mj: nombre(l.games),
    min: nombre(l.mp_per_g),
    pts: nombre(l.pts_per_g),
    reb: nombre(l.trb_per_g),
    pas: nombre(l.ast_per_g),
    int: nombre(l.stl_per_g),
    ctr: nombre(l.blk_per_g),
    bp: nombre(l.tov_per_g),
    fga: nombre(l.fga_per_g),
    fgm: nombre(l.fg_per_g),
    tpa: nombre(l.fg3a_per_g),
    tpm: nombre(l.fg3_per_g),
    fta: nombre(l.fta_per_g),
    ftm: nombre(l.ft_per_g),
  };
}

/** Moyenne pondérée de plusieurs saisons (la saison en cours compte davantage). */
function melanger(saisons) {
  const total = saisons.reduce((s, x) => s + x.poids, 0);
  if (!total) return null;
  const m = {};
  for (const k of ['min', 'pts', 'reb', 'pas', 'int', 'ctr', 'bp', 'fga', 'fgm', 'tpa', 'tpm', 'fta', 'ftm']) {
    m[k] = saisons.reduce((s, x) => s + x.v[k] * x.poids, 0) / total;
  }
  const r1 = (x) => Math.round(x * 10) / 10;
  return {
    min: r1(m.min),
    pts: r1(m.pts),
    reb: r1(m.reb),
    pas: r1(m.pas),
    int: r1(m.int),
    ctr: r1(m.ctr),
    bp: r1(m.bp),
    fg: m.fga > 0 ? r1((m.fgm / m.fga) * 100) : 40,
    tirs3: r1(m.tpm),
    pct3: m.tpa > 0.05 ? r1((m.tpm / m.tpa) * 100) : 0,
    lf: m.fta > 0.05 ? r1((m.ftm / m.fta) * 100) : 65,
  };
}

/** Ligne estimée pour un rookie qui n'a pas encore joué, selon son rang de draft. */
function projectionRookie(pick, poste) {
  const niveau = !pick ? 0.35 : pick <= 3 ? 1 : pick <= 8 ? 0.85 : pick <= 14 ? 0.7 : pick <= 30 ? 0.55 : 0.4;
  const grand = poste === 'C' || poste === 'PF';
  return {
    min: Math.round(26 * niveau),
    pts: Math.round(14 * niveau * 10) / 10,
    reb: Math.round((grand ? 7 : 4) * niveau * 10) / 10,
    pas: Math.round((poste === 'PG' ? 4.5 : grand ? 1.5 : 2.2) * niveau * 10) / 10,
    int: Math.round(0.9 * niveau * 10) / 10,
    ctr: Math.round((grand ? 1 : 0.4) * niveau * 10) / 10,
    bp: Math.round(1.8 * niveau * 10) / 10,
    fg: grand ? 52 : 43,
    tirs3: grand ? 0.4 : Math.round(1.6 * niveau * 10) / 10,
    pct3: grand ? 30 : 34,
    lf: 74,
  };
}

const POSTES = { PG: 'PG', SG: 'SG', SF: 'SF', PF: 'PF', C: 'C', G: 'SG', F: 'SF', 'G-F': 'SF', 'F-G': 'SF', 'F-C': 'PF', 'C-F': 'C' };

async function main() {
  if (process.argv.includes('--telecharger')) await telecharger();
  const actuel = statsSaison(`NBA_${SAISON}_per_game.html`);
  const precedent = statsSaison(`NBA_${SAISON - 1}_per_game.html`);
  const avant = statsSaison(`NBA_${SAISON - 2}_per_game.html`);
  const draft = {};
  for (const l of lireTable(lire(`draft_${SAISON - 1}.html`), 'stats')) {
    if (l.player_id) draft[l.player_id] = { pick: nombre(l.pick_overall), college: l.college_name || undefined };
  }
  const existants = fs.existsSync(SORTIE) ? JSON.parse(fs.readFileSync(SORTIE, 'utf8')) : [];
  const ancien = Object.fromEntries(existants.map((j) => [j.id, j]));

  const joueurs = [];
  const vus = new Map();
  for (const [code, eq] of Object.entries(EQUIPES)) {
    const html = lire(`equipe_${code}.html`);
    const salaires = {};
    for (const l of lireTable(html, 'salaries2')) if (l.player_id) salaires[l.player_id] = nombre(l.salary.replace(/[$,]/g, ''));
    for (const l of lireTable(html, 'roster')) {
      const bref = l.player_id;
      if (!bref) continue;
      // Joueur transféré en cours de saison : on ne le garde que dans sa dernière équipe.
      const derniere = actuel.derniereEquipe[bref];
      if (derniere && derniere !== code) continue;
      const nom = l.player.replace(/\s*\(TW\)\s*$/, '').trim();
      const poste = POSTES[l.pos] ?? 'SF';
      const naissance = l.birth_date_csk;
      const age = naissance
        ? Math.floor((DATE_AGE - new Date(`${naissance.slice(0, 4)}-${naissance.slice(4, 6)}-${naissance.slice(6, 8)}T00:00:00Z`)) / (365.25 * 864e5))
        : 25;
      const taille = Math.round(nombre(l.height_csk) * 2.54) || 198;
      const rookie = l.years_experience === 'R';
      const saisons = [];
      const a = actuel.res[bref];
      const p = precedent.res[bref];
      const b = avant.res[bref];
      if (a) saisons.push({ v: vecteur(a), poids: vecteur(a).mj * 1.6 });
      if (p) saisons.push({ v: vecteur(p), poids: vecteur(p).mj });
      const mjRecents = (a ? vecteur(a).mj : 0) + (p ? vecteur(p).mj : 0);
      if (b && mjRecents < 25) saisons.push({ v: vecteur(b), poids: vecteur(b).mj * 0.6 });
      let stats = melanger(saisons);
      const mjTotal = saisons.reduce((s, x) => s + x.v.mj, 0);
      const projection = projectionRookie(draft[bref]?.pick, poste);
      if (!stats) stats = rookie ? projection : projectionRookie(0, poste);
      else if (rookie && mjTotal < 12) {
        // Très peu de matchs : on mélange avec la projection de draft.
        const w = mjTotal / 12;
        for (const k of Object.keys(stats)) stats[k] = Math.round((stats[k] * w + projection[k] * (1 - w)) * 10) / 10;
      }
      let id = slug(nom);
      if (vus.has(id)) id = `${id}-${bref}`;
      vus.set(id, true);
      const prec = ancien[id];
      const j = { id, nom, equipe: eq, poste, age, taille, stats };
      if (rookie) j.rookie = true;
      j.experience = rookie ? 0 : nombre(l.years_experience);
      if (draft[bref]?.pick) j.draft = { annee: SAISON - 1, choix: draft[bref].pick };
      const pays = (l.flag || '').split(' ').pop();
      if (pays) j.pays = pays;
      const college = l.college || draft[bref]?.college;
      if (college) j.formation = college;
      if (salaires[bref]) j.salaire = salaires[bref];
      j.bref = bref;
      const profil = new Set(prec?.profil ?? []);
      if (stats.pts >= 24 || (stats.pts >= 19 && stats.pas >= 7)) profil.add('star');
      if (profil.size) j.profil = [...profil];
      if (prec?.ajustements) j.ajustements = prec.ajustements;
      joueurs.push(j);
    }
  }
  joueurs.sort((x, y) => x.equipe.localeCompare(y.equipe) || y.stats.min - x.stats.min);
  fs.writeFileSync(SORTIE, '[\n' + joueurs.map((j) => '  ' + JSON.stringify(j)).join(',\n') + '\n]\n');
  const parEquipe = {};
  for (const j of joueurs) parEquipe[j.equipe] = (parEquipe[j.equipe] ?? 0) + 1;
  console.log(`${joueurs.length} joueurs, dont ${joueurs.filter((j) => j.rookie).length} rookies`);
  console.log(parEquipe);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
