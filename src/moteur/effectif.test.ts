import { describe, expect, it } from 'vitest';
import { actionsRequises, deleguerAction } from './actions';
import { EFFECTIF_MAX, masseCoupes, seuilsCap } from './contrats';
import { contratsATrier, couperJoueur, envoyerDeveloppement, mesAffilies, signerTwoWay, twoWayImpossible } from './effectif';
import { joueursGLeague } from './gleague';
import { affilieA, completerTwoWay, excedentEffectif } from './intersaison';
import {
  coupEnvoi,
  jouerMatchsPresaison,
  lancerSaison,
  nouvellePartie,
  ouvrirIntersaison,
  passerEtape,
  prochaineEtape,
  rencontrerProprio,
  type Ligue,
} from './saison';
import { evaluerTrade, executerTrade, rechercherPreneurs, reponseIA, valeurJoueur, type OffreTrade } from './trades';

const contrats = (l: Ligue, id: string) => Object.values(l.joueurs).filter((j) => j.equipeId === id && j.contrat?.type !== 'twoWay');
/** Remplit un effectif jusqu'à n contrats avec des joueurs au minimum. */
function remplir(l: Ligue, id: string, n: number) {
  const libres = Object.values(l.joueurs).filter((j) => j.equipeId === 'FA');
  while (contrats(l, id).length < n) {
    const j = libres.pop()!;
    j.equipeId = id;
    j.contrat = { salaire: seuilsCap(l.saison).minimum, annees: 1, type: 'minimum' };
  }
}
/** 1 contre 3 joueurs au minimum : B dépasse 16 contrats. */
function offre3contre1(l: Ligue, a: string, b: string): OffreTrade {
  const petits = (id: string, n: number, salaire: number) =>
    contrats(l, id)
      .sort((x, y) => x.general - y.general)
      .slice(0, n)
      .map((j) => {
        j.contrat = { salaire, annees: 1, type: 'standard' };
        return j.id;
      });
  const minimum = seuilsCap(l.saison).minimum;
  return { equipeA: a, equipeB: b, joueursA: petits(a, 3, minimum), choixA: [], joueursB: petits(b, 1, minimum * 3), choixB: [] };
}
function jusquauCoupEnvoi(l: Ligue) {
  rencontrerProprio(l);
  passerEtape(l, 'camp');
  jouerMatchsPresaison(l);
  passerEtape(l, 'reunion');
}

describe('effectifs : 16 contrats seulement au coup d’envoi', () => {
  it('un échange passe même si un club dépasse 16 contrats, et chaque club est validé au coup d’envoi', () => {
    const l = nouvellePartie('DAL', 5);
    remplir(l, 'DAL', 16);
    remplir(l, 'BOS', 16);
    const o = offre3contre1(l, 'BOS', 'DAL');
    expect(evaluerTrade(l, o).probleme).toBeNull();
    expect(reponseIA(l, o).raison).not.toContain('contrats');
    executerTrade(l, o);
    remplir(l, 'MIA', 16);
    remplir(l, 'BOS', 16);
    executerTrade(l, offre3contre1(l, 'MIA', 'BOS'));
    expect(contrats(l, 'BOS')).toHaveLength(18); // l'IA garde tout le monde jusqu'au coup d'envoi
    expect(excedentEffectif(l)).toBe(2);
    // Rien ne bloque avant l'étape de validation.
    expect(actionsRequises(l)).toHaveLength(0);
    jusquauCoupEnvoi(l);
    expect(prochaineEtape(l)?.id).toBe('effectif');
    expect(actionsRequises(l).map((a) => a.id)).toEqual(['effectif']);
    for (const j of contratsATrier(l).slice(0, 2)) expect(couperJoueur(l, j.id)).toBeNull();
    expect(actionsRequises(l)).toHaveLength(0);
    expect(prochaineEtape(l)?.id).toBe('coupEnvoi');
    coupEnvoi(l);
    for (const e of l.equipes) expect(contrats(l, e.id).length).toBeLessThanOrEqual(EFFECTIF_MAX);
  });

  it('saison lancée : l’IA coupe aussitôt, et moi avant le prochain match', () => {
    const l = nouvellePartie('DAL', 5);
    coupEnvoi(l);
    remplir(l, 'DAL', 16);
    remplir(l, 'BOS', 16);
    executerTrade(l, offre3contre1(l, 'DAL', 'BOS'));
    expect(contrats(l, 'BOS')).toHaveLength(16);
    remplir(l, 'DAL', 16);
    executerTrade(l, offre3contre1(l, 'BOS', 'DAL'));
    expect(contrats(l, 'DAL')).toHaveLength(18);
    expect(actionsRequises(l)[0].id).toBe('effectif');
    deleguerAction(l, 'effectif');
    expect(excedentEffectif(l)).toBe(0);
  });

  it('l’été suivant, lancer la saison ne coupe pas mes joueurs', () => {
    const l = nouvellePartie('DAL', 5, {}, undefined, { format: 'courte' });
    l.phase = 'terminee';
    ouvrirIntersaison(l);
    remplir(l, 'DAL', 18);
    lancerSaison(l, { couperAuto: false });
    expect(contrats(l, 'DAL')).toHaveLength(18);
    coupEnvoi(l);
    expect(contrats(l, 'DAL')).toHaveLength(16);
  });

  it('un two-way part en équipe de développement sans contrat, puis re-signe en two-way', () => {
    const l = nouvellePartie('DAL', 5);
    completerTwoWay(l);
    const tw = Object.values(l.joueurs).filter((j) => j.equipeId === 'DAL' && j.contrat?.type === 'twoWay');
    expect(tw).toHaveLength(3);
    const j = tw[0];
    expect(envoyerDeveloppement(l, j.id)).toBeNull();
    expect(j.contrat).toBeUndefined();
    expect(j.equipeId).toBe('FA');
    expect(affilieA(l, j)).toBe('DAL');
    expect(mesAffilies(l).map((x) => x.id)).toEqual([j.id]);
    expect(joueursGLeague(l, 'DAL').some((x) => x.id === j.id)).toBe(true);
    // Sa place n'est pas donnée à un autre sans moi, et personne ne le prend en two-way.
    completerTwoWay(l);
    expect(affilieA(l, j)).toBe('DAL');
    expect(Object.values(l.joueurs).filter((x) => x.equipeId === 'DAL' && x.contrat?.type === 'twoWay')).toHaveLength(2);
    expect(signerTwoWay(l, j.id)).toBeNull();
    expect(j.equipeId).toBe('DAL');
    expect(j.contrat?.type).toBe('twoWay');
    expect(j.affilie).toBeUndefined();
    // Trois places two-way, pas plus.
    const petit = contratsATrier(l).find((x) => (x.experience ?? 0) <= 3 && x.contrat!.salaire <= seuilsCap(l.saison).minimum * 2);
    if (petit) expect(twoWayImpossible(l, petit)).toContain('places two-way');
  });

  it('couper un gros contrat garanti le laisse dans la masse salariale', () => {
    const l = nouvellePartie('DAL', 5);
    remplir(l, 'DAL', 16);
    const cher = contratsATrier(l).sort((a, b) => b.contrat!.salaire - a.contrat!.salaire)[0];
    const salaire = cher.contrat!.salaire;
    expect(envoyerDeveloppement(l, cher.id)).not.toBeNull();
    expect(couperJoueur(l, cher.id)).toBeNull();
    expect(masseCoupes(l, 'DAL')).toBe(salaire);
    const petit = contratsATrier(l).find((j) => j.contrat!.type === 'minimum')!;
    couperJoueur(l, petit.id);
    expect(masseCoupes(l, 'DAL')).toBe(salaire);
  });
});

describe('cote et intérêt d’un club', () => {
  it('les récompenses ne changent pas la valeur ; seule une cote propre à la partie la monte', () => {
    const l = nouvellePartie('DAL', 5);
    const [j, autre] = Object.values(l.joueurs).filter((x) => x.equipeId !== 'FA' && x.general >= 79 && x.age >= 31);
    const avant = valeurJoueur(l, j, 'playoffs');
    const avantAutre = valeurJoueur(l, autre, 'playoffs');
    l.palmares.push({ saison: l.saison - 1, champion: 'BOS', finaliste: 'DAL', meilleurBilan: 'BOS', mvpConference: { Ouest: autre.id } });
    l.cotes = { [j.id]: { bonus: 0.3, jusqua: l.saison } };
    expect(valeurJoueur(l, j, 'playoffs')).toBeGreaterThan(avant * 1.25);
    expect(valeurJoueur(l, autre, 'playoffs')).toBe(avantAutre);
    l.saison++;
    l.cotes[j.id].jusqua = l.saison - 1;
    const fini = valeurJoueur(l, j, 'playoffs');
    delete l.cotes;
    expect(valeurJoueur(l, j, 'playoffs')).toBe(fini);
  });

  it('un club qui suit un joueur lui donne plus de valeur, jusqu’à l’échange', () => {
    const l = nouvellePartie('DAL', 5);
    remplir(l, 'DAL', 14);
    remplir(l, 'BOS', 14);
    const o = offre3contre1(l, 'DAL', 'BOS');
    const avant = evaluerTrade(l, o);
    l.interets = [{ equipeId: 'BOS', joueurId: o.joueursA[0], facteur: 3 }];
    const apres = evaluerTrade(l, o);
    expect(apres.recuB).not.toBe(avant.recuB);
    expect(apres.donneA).toBe(avant.donneA);
    executerTrade(l, o);
    expect(l.interets).toEqual([]);
  });

  it('un bon joueur mis sur le marché reçoit des offres que le club accepterait telles quelles', () => {
    const l = nouvellePartie('DAL', 5);
    const j = contrats(l, 'DAL').filter((x) => x.general >= 74 && x.general <= 82)[0];
    const p = rechercherPreneurs(l, j.id);
    expect(p.length).toBeGreaterThan(0);
    for (const { offre: o } of p)
      expect(reponseIA(l, { equipeA: 'DAL', equipeB: o.equipeA, joueursA: o.joueursB, choixA: o.choixB, joueursB: o.joueursA, choixB: o.choixA }).accepte).toBe(
        true,
      );
  });
});
