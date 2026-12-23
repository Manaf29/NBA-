import { LIGUE } from './marque';
import { describe, expect, it } from 'vitest';
import { finances } from './proprio';
import { offresNaming, refuserNaming, signerNaming, coutNouvelleSalle, demanderDemenagement, lancerNouvelleSalle, lancerRenovation, salleDe } from './salles';
import { nouvellePartie, nouvelleSaison, simulerJours, type Ligue } from './saison';
import { carriereStaff, discuterStaff, rapportStaff } from './profilStaff';

const ligue: Ligue = nouvellePartie('MEM', 777);
simulerJours(ligue, 400);
/** Été puis saison complète, par tranches : on rend la main entre deux tranches pour que Vitest ne croie pas le test bloqué (machines lentes de GitHub). */
const saisonSuivante = async (l: Ligue) => {
  nouvelleSaison(l);
  for (let k = 0; k < 20; k++) {
    simulerJours(l, 20);
    await new Promise((r) => setTimeout(r, 0));
  }
};

describe('salles et billetterie', () => {
  it('chaque club joue dans sa vraie salle', () => {
    expect(salleDe(ligue, 'LAL').nom).toBe('Kryptos Arena');
    expect(salleDe(ligue, 'NYK').nom).toBe('Midtown Square Garden');
    expect(salleDe(ligue, 'GSW').capacite).toBe(18064);
  });

  it(`affluence proche de la ${LIGUE} : ~90-97 % en moyenne, toujours sous la capacité`, () => {
    let spect = 0;
    let places = 0;
    for (const e of ligue.equipes) {
      const s = salleDe(ligue, e.id);
      expect(s.courante.matchs).toBeGreaterThanOrEqual(41);
      expect(s.courante.spectateurs / s.courante.matchs).toBeLessThanOrEqual(s.capacite);
      spect += s.courante.spectateurs;
      places += s.capacite * s.courante.matchs;
    }
    const taux = spect / places;
    expect(taux).toBeGreaterThan(0.86);
    expect(taux).toBeLessThan(0.99);
    const r = Object.values(ligue.resultats).find((x) => x.phase === 'saison')!;
    expect(r.affluence).toBeGreaterThan(8000);
  });

  it('finances crédibles : billetterie 50-300 M$, revenus 210-560 M$', () => {
    for (const id of ['MEM', 'NYK', 'GSW', 'OKC']) {
      const f = finances(ligue, 0, 2, id);
      expect(f.billetterie).toBeGreaterThan(50e6);
      expect(f.billetterie).toBeLessThan(300e6);
      expect(f.revenus).toBeGreaterThan(210e6);
      // Un gros marché qui va loin en playoffs (matchs à domicile en plus) peut dépasser 520 M$ (vrais Warriorz : bien plus).
      expect(f.revenus).toBeLessThan(560e6);
    }
  });

  it(`projets : rénovation, nouvelle salle avec vote, déménagement voté par la ${LIGUE}`, async () => {
    const l: Ligue = structuredClone(ligue);
    l.proprio!.confiance = 90;
    l.proprio!.personnalite = 'flambeur';
    salleDe(l, 'MEM').etat = 40;
    const r = lancerRenovation(l, true);
    expect(r.ok).toBe(true);
    expect(lancerRenovation(l, false).ok).toBe(false); // un projet à la fois
    await saisonSuivante(l);
    expect(salleDe(l, 'MEM').etat).toBeGreaterThan(90);
    expect(coutNouvelleSalle(l, 18000, 'centre')).toBeGreaterThan(1e9);
    // Juste après des travaux, le proprio ne paie pas une salle neuve ; avec une salle usée, si.
    expect(lancerNouvelleSalle(l, { nom: 'Grizzliez Arena', capacite: 18500, emplacement: 'centre', partPublique: 0, naming: 0 }).ok).toBe(false);
    Object.assign(salleDe(l, 'MEM'), { etat: 35, standing: 2 });
    l.proprio!.confiance = 90;
    const n = lancerNouvelleSalle(l, { nom: 'Grizzliez Arena', capacite: 18500, emplacement: 'centre', partPublique: 0, naming: 0 });
    expect(n.ok).toBe(true);
    for (let k = 0; k < 3; k++) await saisonSuivante(l);
    expect(salleDe(l, 'MEM').nom).toBe('Grizzliez Arena');
    expect(salleDe(l, 'MEM').anciennes[0].nom).toBe('FastShip Forum');
    // Déménagement : la demande part, la NBA tranche à l'intersaison.
    const d = demanderDemenagement(l, 'Kansas City', true);
    if (d.ok) {
      await saisonSuivante(l);
      const p = l.salles!.projets.find((x) => x.type === 'demenagement')!;
      expect(['livre', 'refuse']).toContain(p.statut);
      if (p.statut === 'livre') expect(l.equipes.find((e) => e.id === 'MEM')!.ville).toBe('Kansas City');
    }
  }, 300000);
});

describe('droits de nom', () => {
  it('le sponsor réel court, puis le marketing apporte des offres ; on signe ou on refuse', () => {
    const l: Ligue = structuredClone(ligue);
    const s = salleDe(l, 'MEM');
    expect(s.contratNaming?.sponsor).toBe('FastShip');
    s.contratNaming!.jusqua = l.saison; // dernière saison du contrat
    const offres = offresNaming(l);
    expect(offres.length).toBe(4);
    expect(offres[0].renouvellement).toBe(true);
    refuserNaming(l);
    expect(offresNaming(l)).toHaveLength(0);
    delete s.refusNaming;
    const o = offresNaming(l).find((x) => !x.renouvellement)!;
    signerNaming(l, o);
    expect(s.nom).toBe(o.nom);
    expect(s.naming).toBe(o.montant);
    expect(offresNaming(l)).toHaveLength(0);
  });
});

describe('staff et reconversions', () => {
  it('fiche du staff : parcours, rapport, discussion', () => {
    const l: Ligue = structuredClone(ligue);
    const m = l.staff[0];
    expect(carriereStaff(l, m).length).toBeGreaterThan(0);
    for (const x of l.staff) expect(rapportStaff(l, x).length).toBeGreaterThan(10);
    const avant = m.satisfaction ?? 60;
    discuterStaff(l, m, 'feliciter');
    expect(m.satisfaction).toBeGreaterThan(avant);
  });

  it('des retraités restent dans le basket (assistants, coachs, GM)', async () => {
    const l: Ligue = structuredClone(ligue);
    for (let k = 0; k < 3; k++) await saisonSuivante(l);
    const rc = Object.values(l.reconversions ?? {});
    expect(rc.length).toBeGreaterThan(3);
    expect(rc.every((r) => r.historique.length >= 1)).toBe(true);
  }, 300000);
});
