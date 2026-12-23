import { LIGUE, LIGUE_DEV } from './marque';
// Fiche d'un membre du staff : son parcours avant ton club, ce qu'il a fait chez toi, ses consignes,
// et les discussions (faire le point, féliciter, recadrer, prolonger).

import clubsInter from '../data/clubs_internationaux.json';
import { COLLEGES } from './noms';
import { finances } from './proprio';
import { Aleatoire, hacher } from './rng';
import { offresNaming, billetterieSaison, salleDe, sponsorsSaison, LIBELLE_PRIX } from './salles';
import { effectif, nomSaison, type Ligue } from './saison';
import { DIRECTIVES, INFOS_ROLE, masseStaff, salaireStaff, type MembreStaff } from './staff';

const M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M$`;
const P = (x: number) => `${Math.round(x * 100)} %`;

const POSTES_AVANT: Record<MembreStaff['role'], string[]> = {
  assistantAttaque: ['Assistant coach', 'Coordinateur offensif', 'Coach vidéo'],
  assistantDefense: ['Assistant coach', 'Coordinateur défensif', 'Coach vidéo'],
  preparateur: ['Préparateur physique', 'Adjoint du préparateur'],
  medical: ['Kiné', 'Médecin du sport', 'Responsable médical'],
  psychologue: ['Psychologue du sport', 'Préparateur mental'],
  developpement: ['Coach individuel', 'Coach du développement', 'Coach de shoot'],
  recruteur: ['Recruteur', 'Recruteur international', 'Directeur du scouting'],
  analyste: ['Analyste vidéo', 'Analyste data', 'Responsable analytics'],
  coachGLeague: [`Assistant ${LIGUE_DEV}`, 'Coach universitaire', `Assistant ${LIGUE}`],
  assistantGLeague: ['Coach de jeunes', 'Assistant universitaire'],
  marketing: ['Chef de projet marketing', 'Responsable sponsoring', 'Directeur commercial'],
  financier: ['Analyste financier', 'Contrôleur de gestion', 'Directeur administratif'],
};

/** Parcours avant ton club (inventé, stable, cohérent avec l'âge) ; pour un ancien joueur, sa carrière de joueur. */
export function carriereStaff(ligue: Ligue, m: MembreStaff): { de: number; a: number; club: string; poste: string }[] {
  if (m.carriere) return m.carriere;
  const arrivee = m.arrivee ?? ligue.saison;
  if (m.ancienJoueur) {
    const lignes = ligue.carrieres?.[m.ancienJoueur] ?? [];
    const out: { de: number; a: number; club: string; poste: string }[] = [];
    for (const l of lignes) {
      const e = ligue.equipes.find((x) => x.id === l.equipeId);
      const club = e ? `${e.ville} ${e.nom}` : l.equipeId;
      const der = out[out.length - 1];
      if (der && der.club === club) der.a = l.saison;
      else out.push({ de: l.saison, a: l.saison, club, poste: 'Joueur' });
    }
    const rc = ligue.reconversions?.[m.ancienJoueur];
    if (rc) out.push({ de: rc.depuis - (out.length ? 0 : 10), a: rc.depuis, club: `${LIGUE}`, poste: `Joueur (${rc.resume})` });
    return out.slice(-6);
  }
  const rng = new Aleatoire(hacher('carriere' + m.id + m.nom));
  const europe = (clubsInter as { europe: { nom: string }[] }).europe.map((c) => c.nom);
  const nba = ligue.equipes.filter((e) => e.id !== ligue.equipeJoueur).map((e) => `${e.ville} ${e.nom}`);
  const annees = Math.max(2, m.age - 26);
  let fin = arrivee - 1;
  const etapes: { de: number; a: number; club: string; poste: string }[] = [];
  let reste = annees;
  const n = Math.min(4, Math.max(1, Math.round(annees / 7)));
  for (let i = 0; i < n && reste > 1; i++) {
    const duree = i === n - 1 ? reste : Math.max(2, Math.min(reste - 1, rng.entier(2, 8)));
    const r = rng.suivant();
    const club =
      m.role === 'marketing' || m.role === 'financier'
        ? ['un équipementier sportif', 'une banque d’affaires', 'une marque de sport', 'une agence de sport', 'une ligue de football américain', 'un club de soccer', `la ${LIGUE} (bureaux)`][rng.entier(0, 6)]
        : r < 0.5 + i * 0.1
          ? nba[rng.entier(0, nba.length - 1)]
          : r < 0.8
            ? COLLEGES[rng.entier(0, COLLEGES.length - 1)]
            : europe[rng.entier(0, europe.length - 1)];
    const postes = POSTES_AVANT[m.role];
    etapes.unshift({ de: fin - duree + 1, a: fin, club, poste: postes[Math.min(postes.length - 1, n - 1 - i)] });
    fin -= duree;
    reste -= duree;
  }
  return etapes;
}

/** Ce qu'il a fait chez toi : saisons, bilans, et les chiffres de son domaine. */
export function realisationsStaff(ligue: Ligue, m: MembreStaff): { saisons: { saison: number; texte: string }[]; domaine: string[] } {
  const debut = m.arrivee ?? ligue.bilansSaisons?.[0]?.saison ?? ligue.saison;
  const moi = ligue.equipeJoueur;
  const saisons = (ligue.bilansSaisons ?? [])
    .filter((b) => b.saison >= debut && b.bilans[moi])
    .map((b) => {
      const champion = ligue.palmares.find((p) => p.saison === b.saison)?.champion === moi;
      return { saison: b.saison, texte: `${nomSaison(b.saison)} : ${b.bilans[moi].v}-${b.bilans[moi].d}${champion ? ' · 🏆 Champion' : ''}` };
    });
  const domaine: string[] = [];
  const joueurs = effectif(ligue, moi);
  switch (m.role) {
    case 'marketing': {
      const b = billetterieSaison(ligue, moi);
      const s = salleDe(ligue, moi);
      domaine.push(`Remplissage de ${s.nom} : ${P(b.remplissage)}.`, `Sponsors cette saison : ${M(sponsorsSaison(ligue, moi))}.`);
      for (const h of s.historique.slice(-3))
        if (h.saison >= debut)
          domaine.push(`${nomSaison(h.saison)} : ${P(h.spectateurs / h.matchs / s.capacite)} de remplissage, ${M(h.recette)} de billetterie.`);
      break;
    }
    case 'financier': {
      const f = finances(ligue, 0, 0);
      domaine.push(`Résultat prévu cette saison : ${M(f.resultat)}.`, `Budget staff obtenu du proprio : ${M(ligue.budgetStaff)}.`);
      break;
    }
    case 'developpement':
    case 'coachGLeague':
    case 'assistantGLeague': {
      const progres = ligue.evolutions
        .filter((e) => e.saison >= debut)
        .flatMap((e) => e.entrees.filter((x) => x.equipeId === moi && x.age <= 25 && x.apres > x.avant));
      const top = [...progres].sort((a, b) => b.apres - b.avant - (a.apres - a.avant)).slice(0, 3);
      domaine.push(`${progres.length} jeune(s) ont progressé avec lui.`);
      for (const x of top) domaine.push(`${ligue.joueurs[x.joueurId]?.nom ?? 'Un ancien joueur'} : ${x.avant} → ${x.apres}.`);
      break;
    }
    case 'preparateur':
    case 'medical': {
      const blesses = joueurs.filter((j) => j.blessure);
      domaine.push(blesses.length ? `${blesses.length} blessé(s) en ce moment.` : 'Aucun blessé en ce moment.');
      break;
    }
    case 'psychologue': {
      const moral = joueurs.reduce((s, j) => s + j.moral, 0) / Math.max(1, joueurs.length);
      domaine.push(`Moral moyen du groupe : ${Math.round(moral)}/100.`);
      break;
    }
    case 'recruteur': {
      const picks = (ligue.historiqueDrafts ?? [])
        .filter((d) => d.saison >= debut)
        .flatMap((d) => d.choix.filter((c) => c.equipeId === moi).map((c) => `${c.nom} (n°${c.numero}, ${d.saison})`));
      domaine.push(picks.length ? `Drafts avec lui : ${picks.join(', ')}.` : 'Pas encore de draft avec lui.');
      break;
    }
    default: {
      const rs = Object.values(ligue.resultats).filter((r) => r.phase === 'saison' && (r.domicile === moi || r.exterieur === moi));
      if (rs.length) {
        const pour = rs.reduce((s, r) => s + (r.domicile === moi ? r.scoreDom : r.scoreExt), 0) / rs.length;
        const contre = rs.reduce((s, r) => s + (r.domicile === moi ? r.scoreExt : r.scoreDom), 0) / rs.length;
        domaine.push(
          m.role === 'assistantDefense'
            ? `Points encaissés par match : ${contre.toFixed(1).replace('.', ',')}.`
            : `Points marqués par match : ${pour.toFixed(1).replace('.', ',')}.`,
        );
      }
    }
  }
  return { saisons, domaine };
}

/** « Faire le point » : son rapport et son conseil, selon son domaine. */
export function rapportStaff(ligue: Ligue, m: MembreStaff): string {
  const moi = ligue.equipeJoueur;
  const joueurs = effectif(ligue, moi);
  const fiable = m.note >= 65;
  switch (m.role) {
    case 'marketing': {
      const b = billetterieSaison(ligue, moi);
      const s = salleDe(ligue, moi);
      const conseil =
        b.remplissage > 0.97 && s.prix !== 'eleve'
          ? 'La salle est pleine : on peut monter le prix des billets.'
          : b.remplissage < 0.85 && s.prix !== 'bas'
            ? 'Il y a des trous en tribune : baissons les prix pour faire revenir les gens.'
            : 'Les prix sont bien calés, je continue.';
      const offres = offresNaming(ligue);
      const naming = offres.length
        ? ` J’ai ${offres.length} propositions de sponsors pour le nom de la salle (jusqu’à ${Math.max(...offres.map((o) => o.montant))} M$ par an).`
        : '';
      return `On remplit ${s.nom} à ${P(b.remplissage)}. Billetterie prévue : ${M(b.prevue)}, sponsors : ${M(sponsorsSaison(ligue, moi))}. ${conseil} (Prix actuel : ${LIBELLE_PRIX[s.prix].nom.toLowerCase()}.)${naming}`;
    }
    case 'financier': {
      const f = finances(ligue, 0, 0);
      return `Revenus prévus ${M(f.revenus)} (billetterie ${M(f.billetterie)}, sponsors ${M(f.sponsors)}, TV ${M(f.tv)}). Dépenses : salaires ${M(f.salaires)}, taxe ${M(f.taxe)}, staff ${M(f.staff)}, salle ${M(f.salle)}. Résultat : ${M(f.resultat)}. ${f.taxe > 0 ? 'La taxe de luxe pèse lourd, attention.' : f.resultat < 0 ? 'On perd de l’argent : il faudra des victoires ou des économies.' : 'Les comptes sont sains.'}`;
    }
    case 'medical':
    case 'preparateur': {
      const blesses = joueurs.filter((j) => j.blessure);
      const fatigues = [...joueurs].sort((a, b) => b.age - a.age).slice(0, 2);
      return blesses.length
        ? `Blessés : ${blesses.map((j) => `${j.nom} (${j.blessure!.nom}, encore ${j.blessure!.joursRestants} j)`).join(', ')}. ${m.role === 'preparateur' ? `Je surveille aussi ${fatigues.map((j) => j.nom).join(' et ')}.` : ''}`
        : `Tout le monde est apte. ${m.role === 'preparateur' ? `Je garde un œil sur les plus âgés : ${fatigues.map((j) => j.nom).join(' et ')}.` : ''}`;
    }
    case 'psychologue': {
      const bas = [...joueurs].sort((a, b) => a.moral - b.moral).slice(0, 2);
      return `Le vestiaire va ${joueurs.reduce((s, j) => s + j.moral, 0) / Math.max(1, joueurs.length) > 60 ? 'bien' : 'moyennement'}. ${bas.map((j) => `${j.nom} (${Math.round(j.moral)})`).join(' et ')} ont besoin qu’on leur parle.`;
    }
    case 'developpement':
    case 'coachGLeague':
    case 'assistantGLeague': {
      const jeunes = joueurs.filter((j) => j.age <= 23).sort((a, b) => b.potentiel - a.potentiel);
      if (!jeunes.length) return 'Pas de vrai jeune dans l’effectif : je travaille avec tout le monde.';
      const j = jeunes[0];
      const pot = fiable ? `${j.potentiel}` : `${j.potentiel - 4} à ${j.potentiel + 4}`;
      return `Mon plus gros chantier : ${j.nom} (${j.age} ans, ${j.general} aujourd’hui, potentiel ${pot}). ${
        jeunes.length > 1
          ? `Je bosse aussi avec ${jeunes
              .slice(1, 3)
              .map((x) => x.nom)
              .join(' et ')}.`
          : ''
      }`;
    }
    case 'recruteur':
    case 'analyste': {
      const d = ligue.draft;
      const top = d?.prospects ? [...d.prospects].sort((a, b) => (a.rangExperts ?? 99) - (b.rangExperts ?? 99)).slice(0, 3) : [];
      return top.length
        ? `Les prospects à suivre : ${top.map((p) => p.joueur.nom).join(', ')}. ${fiable ? 'Je suis sûr de mes évaluations.' : 'Il me faut encore les voir jouer.'}`
        : 'Je prépare les rapports sur la prochaine classe de draft.';
    }
    default: {
      const rs = Object.values(ligue.resultats).filter((r) => r.phase === 'saison' && (r.domicile === moi || r.exterieur === moi));
      if (!rs.length) return 'On prépare les systèmes pour la saison.';
      const contre = rs.reduce((s, r) => s + (r.domicile === moi ? r.scoreExt : r.scoreDom), 0) / rs.length;
      const pour = rs.reduce((s, r) => s + (r.domicile === moi ? r.scoreDom : r.scoreExt), 0) / rs.length;
      return m.role === 'assistantDefense'
        ? `On encaisse ${contre.toFixed(1).replace('.', ',')} points par match. ${contre > 115 ? 'C’est trop : il faut plus d’intensité.' : 'La défense tient.'}`
        : `On marque ${pour.toFixed(1).replace('.', ',')} points par match. ${pour < 110 ? 'L’attaque manque d’adresse, on travaille les systèmes.' : 'L’attaque tourne bien.'}`;
    }
  }
}

export type SujetDiscussion = 'point' | 'feliciter' | 'recadrer' | 'prolonger';

/** Une discussion : sa réponse, et l'effet sur sa satisfaction (et parfois sur son travail). */
export function discuterStaff(ligue: Ligue, m: MembreStaff, sujet: SujetDiscussion): { texte: string; ok: boolean } {
  const cle = `${ligue.saison}-${ligue.jour}`;
  const sat = m.satisfaction ?? 60;
  const rng = new Aleatoire(hacher(`discussion${m.id}${cle}${sujet}`));
  if (sujet === 'point') return { texte: rapportStaff(ligue, m), ok: true };
  if (sujet === 'prolonger') {
    const salaire = salaireStaff(m.role, m.note);
    const apres = masseStaff(ligue.staff) - m.salaire + salaire;
    if (apres > ligue.budgetStaff) return { texte: `Il demande ${M(salaire)} par an : le budget staff ne le permet pas (${M(ligue.budgetStaff)}).`, ok: false };
    if (sat < 35) return { texte: '« Je ne suis pas sûr de vouloir rester. On verra en fin de contrat. »', ok: false };
    m.salaire = salaire;
    m.annees = Math.max(m.annees, 0) + 2;
    m.satisfaction = Math.min(100, sat + 8);
    return { texte: `« Merci pour la confiance, coach. » Contrat prolongé : ${m.annees} ans à ${M(salaire)} par an.`, ok: true };
  }
  if (m.derniereDiscussion === cle) return { texte: '« On s’est déjà parlé aujourd’hui, coach. »', ok: false };
  m.derniereDiscussion = cle;
  if (sujet === 'feliciter') {
    m.satisfaction = Math.min(100, sat + (sat > 85 ? 1 : 6));
    return { texte: sat > 85 ? '« Merci, mais tu me l’as déjà dit, haha. »' : '« Ça fait plaisir. On continue comme ça ! »', ok: true };
  }
  // Recadrer : vexant, mais parfois ça le pousse à travailler plus.
  m.satisfaction = Math.max(0, sat - 8);
  if (m.note < 75 && rng.chance(0.3)) {
    m.note++;
    return { texte: '« Message reçu. Je vais bosser plus. » (Il s’améliore un peu.)', ok: true };
  }
  return { texte: sat < 40 ? '« Si tu n’es pas content, trouve quelqu’un d’autre. »' : '« D’accord… Je ferai mieux. »', ok: true };
}

export function donnerDirective(m: MembreStaff, id: string | undefined): void {
  if (!id) delete m.directive;
  else if (DIRECTIVES[m.role]?.some((d) => d.id === id)) m.directive = id;
}

export function humeurStaff(m: MembreStaff): string {
  const s = m.satisfaction ?? 60;
  return s >= 80 ? 'Très heureux' : s >= 60 ? 'Content' : s >= 40 ? 'Mitigé' : 'Mécontent';
}

export const libelleRole = (m: MembreStaff) => INFOS_ROLE[m.role].nom;
