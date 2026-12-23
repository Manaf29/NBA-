import { LIGUE } from './marque';
import { describe, expect, it } from 'vitest';
import { nouvellePartie, simulerJours, nouvelleSaison } from './saison';
import { coachParDefaut } from './coach';
import { debutSaisonSiege, deciderDossier, dossiersOuverts, siegeDe } from './siege';
import { candidatsLoterie, ordreDraft } from './draft';
import { Aleatoire } from './rng';
import { audiencesDe, moyenneNationale } from './audiences';
import { finSaisonTV, lancerAppelOffres, totalTV, tvDe } from './droitsTV';
import { CONFIG_INTER, inviter, lancerLigue, lancerProjet, ligueInter, rencontrer, scoreClub } from './liguesInter';

const partie = (graine = 5) => nouvellePartie('', graine, {}, { ...coachParDefaut(), nom: 'Test' }, { mode: 'commissaire' });
const recommandations = (l: ReturnType<typeof partie>) => {
  for (const d of dossiersOuverts(l)) deciderDossier(l, d.id, d.recommandation);
};

describe('mode Commissaire : audiences, droits TV, expansion, ligues internationales', () => {
  it('chaque match a une audience ; les chaînes nationales prennent les meilleures affiches', () => {
    const l = partie(4);
    simulerJours(l, 40);
    const joues = Object.values(l.resultats).filter((r) => r.phase === 'saison');
    expect(joues.length).toBeGreaterThan(200);
    expect(joues.every((r) => r.audience !== undefined && r.chaine)).toBe(true);
    const nat = joues.filter((r) => r.contratTV);
    const loc = joues.filter((r) => !r.contratTV);
    expect(nat.length).toBeGreaterThan(40);
    const moy = (xs: typeof joues) => xs.reduce((s, r) => s + r.audience!, 0) / xs.length;
    // Comme en vrai : ~1,5 M sur les chaînes nationales, quelques centaines de milliers en local.
    expect(moy(nat)).toBeGreaterThan(0.9);
    expect(moy(nat)).toBeLessThan(2.6);
    expect(moy(loc)).toBeLessThan(0.6);
    expect(moyenneNationale(l)).toBeGreaterThan(0.9);
    const a = audiencesDe(l);
    expect(a.popularite.LAL).toBeGreaterThan(a.popularite.UTA);
    expect(siegeDe(l).rapports.some((r) => r.sections.some((s) => s.titre === 'Audiences de la semaine'))).toBe(true);
  });

  it('droits TV : les vrais contrats, un appel d’offres, un nouveau diffuseur qui prend le relais', () => {
    const l = partie(6);
    simulerJours(l, 5);
    const tv = tvDe(l);
    expect(tv.contrats.filter((c) => c.marche === 'us').map((c) => c.diffuseur)).toEqual(['espn', 'nbc', 'amazon']);
    expect(totalTV(l)).toBeGreaterThan(7000);
    // Le contrat français se termine après la première saison : appel d'offres.
    expect(lancerAppelOffres(l, 'france', 'intl-france')).toBeNull();
    const d = dossiersOuverts(l).find((x) => x.titre.includes('France'))!;
    expect(d).toBeTruthy();
    const i = d.options.findIndex((o) => o.actions?.some((a) => a.type === 'tv' && a.tv.op === 'signer'));
    deciderDossier(l, d.id, i);
    const fr = tv.contrats.find((c) => c.id === 'intl-france')!;
    expect(fr.suivant).toBeTruthy();
    const avant = siegeDe(l).revenus;
    const suivant = fr.suivant!;
    finSaisonTV(l);
    expect(fr.diffuseur).toBe(suivant.diffuseur);
    expect(fr.montant).toBe(suivant.montant);
    expect(siegeDe(l).revenus).not.toBe(avant);
  });

  it('expansion pilotée : Seattle et Las Vegas arrivent la saison suivante', () => {
    const l = partie(8);
    for (let k = 0; k < 400 && l.phase !== 'terminee'; k++) {
      simulerJours(l, 1);
      recommandations(l);
    }
    const p = siegeDe(l).expansionProc!;
    expect(p.droitEntree).toBeTruthy();
    expect(p.choix.SEA && p.choix.LVG).toBeTruthy();
    expect(p.vote).toBeTruthy();
    if (p.etape === 'approuvee') {
      expect(l.expansion?.options.annee).toBe(l.saison + 1);
      nouvelleSaison(l);
      expect(l.equipes.length).toBe(32);
      expect(l.equipes.find((e) => e.id === 'LVG')?.nom).toBe(p.vegas.nom);
    } else expect(p.etape).toBe('refusee');
  });

  it(`${LIGUE} Europe : consultations, invitations, lancement, une saison complète`, () => {
    const l = partie(11);
    simulerJours(l, 10);
    expect(lancerProjet(l, 'europe')).toBeNull();
    const li = ligueInter(l, 'europe');
    expect(li.etape).toBe('consultations');
    for (let semaine = 0; semaine < 30 && li.clubs.filter((c) => c.statut === 'membre').length < CONFIG_INTER.europe.min; semaine++) {
      for (const c of li.clubs.filter((x) => x.statut === 'inconnu').slice(0, 3)) rencontrer(l, 'europe', c.id);
      for (const c of li.clubs.filter((x) => x.statut === 'partant')) inviter(l, 'europe', c.id);
      if (semaine % 4 === 3) l.siege!.indicateurs.mondial += 3; // on soigne le rayonnement
      simulerJours(l, 7);
      recommandations(l);
    }
    expect(lancerLigue(l, 'europe')).toBeNull();
    expect(li.etape).toBe('active');
    for (let k = 0; k < 400 && l.phase !== 'terminee'; k++) {
      simulerJours(l, 1);
      recommandations(l);
    }
    nouvelleSaison(l);
    for (let k = 0; k < 400 && l.phase !== 'terminee'; k++) {
      simulerJours(l, 1);
      recommandations(l);
    }
    expect(li.palmares.length).toBe(1);
    expect(li.revenus).toBeGreaterThan(100);
    expect(li.courante?.champion).toBeTruthy();
  });

  it(`${LIGUE} Africa League : un projet de développement, la ${LIGUE} investit et les clubs gagnent de l’argent`, () => {
    const l = partie(12);
    const li = ligueInter(l, 'afrique');
    expect(li.conditions.investissement).toBe(3);
    const club = li.clubs.find((c) => c.moyens < 50)!;
    li.conditions.investissement = 1;
    const peu = scoreClub(l, li, club).score;
    li.conditions.investissement = 6;
    expect(scoreClub(l, li, club).score).toBeGreaterThan(peu + 10);
    li.conditions.investissement = 3;
    expect(lancerProjet(l, 'afrique')).toBeNull();
    for (const c of li.clubs.slice(0, 10)) c.statut = 'membre';
    expect(lancerLigue(l, 'afrique')).toBeNull();
    const avant = siegeDe(l).revenus;
    simulerJours(l, 14);
    expect(li.revenus).toBe(-30);
    expect(siegeDe(l).revenus).toBeLessThan(avant);
    expect(li.clubs.filter((c) => c.statut === 'membre').every((c) => (c.revenusClub ?? 0) > 0)).toBe(true);
  });

  it('le département des médias prévient un an avant la fin d’un contrat TV ; la loterie peut être arrangée', () => {
    const l = partie(13);
    debutSaisonSiege(l);
    const d = dossiersOuverts(l).find((x) => x.titre.startsWith('📺 Plus qu’un an'));
    expect(d).toBeTruthy();
    deciderDossier(l, d!.id, 0);
    expect(dossiersOuverts(l).some((x) => x.titre.includes('les offres sont arrivées'))).toBe(true);
    const candidats = candidatsLoterie(l, 'nba2019');
    const outsider = candidats[candidats.length - 1].equipeId;
    const { loterie } = ordreDraft(l, 'nba2019', new Aleatoire(7), [outsider]);
    expect(loterie.find((x) => x.numero === 1)!.equipeId).toBe(outsider);
  });
});
