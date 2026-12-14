import { describe, expect, it } from 'vitest';
import { nouvellePartie, simulerJours, nouvelleSaison } from './saison';
import { coachParDefaut } from './coach';
import { confierMission, deciderDossier, dossiersOuverts, recruter, renvoyer, siegeDe, ORDRE_DEPARTEMENTS } from './siege';

const partie = (graine = 5) => nouvellePartie('', graine, {}, { ...coachParDefaut(), nom: 'Test' }, { mode: 'commissaire' });

describe('mode Commissaire : le siège', () => {
  it('une partie sans équipe : siège complet, neuf directeurs', () => {
    const l = partie();
    expect(l.mode).toBe('commissaire');
    expect(l.equipeJoueur).toBe('');
    const s = siegeDe(l);
    expect(s.directeurs.map((d) => d.dep)).toEqual(ORDRE_DEPARTEMENTS);
    expect(s.candidats.length).toBe(ORDRE_DEPARTEMENTS.length * 3);
  });

  it('une saison entière se joue : dossiers, rapports, agenda, évaluation du Board', () => {
    const l = partie();
    let decides = 0;
    for (let k = 0; k < 400 && l.phase !== 'terminee'; k++) {
      simulerJours(l, 1);
      for (const d of dossiersOuverts(l)) {
        deciderDossier(l, d.id, d.recommandation);
        decides++;
      }
    }
    const s = siegeDe(l);
    expect(l.phase).toBe('terminee');
    expect(l.champion).toBeTruthy();
    expect(decides).toBeGreaterThanOrEqual(6);
    expect(s.rapports.filter((r) => r.id.startsWith('hebdo')).length).toBeGreaterThan(20);
    expect(s.agenda.some((e) => e.titre === 'Matchs de Noël' && e.fait)).toBe(true);
    expect(s.mandat.evaluations).toHaveLength(1);
    // Aucun message d'équipe (vestiaire, contrats, proprio…) : seulement le siège et la ligue.
    expect((l.notifications ?? []).every((n) => ['siege', 'recompense', 'info'].includes(n.cat))).toBe(true);
    // L'été puis la saison suivante passent sans équipe.
    nouvelleSaison(l);
    simulerJours(l, 10);
    expect(l.phase).toBe('saison');
  });

  it('une suspension décidée prive vraiment le joueur de matchs', () => {
    const l = partie(9);
    simulerJours(l, 3);
    const s = siegeDe(l);
    const j = Object.values(l.joueurs).find((x) => x.equipeId === 'BOS')!;
    s.dossiers.push({
      id: 'test',
      dep: 'operations',
      titre: 'Test',
      texte: '',
      cree: 0,
      echeance: 99999,
      recommandation: 0,
      avis: '',
      options: [{ libelle: 'Suspendre', effets: { image: 1 }, actions: [{ type: 'suspension', joueurId: j.id, matchs: 3 }] }],
    });
    deciderDossier(l, 'test', 0);
    expect(j.blessure?.nom).toContain('Suspension');
    expect(j.blessure?.joursRestants).toBeGreaterThanOrEqual(6);
  });

  it('missions, renvoi et recrutement', () => {
    const l = partie(3);
    simulerJours(l, 2);
    const s = siegeDe(l);
    expect(confierMission(l, 'nbpa')).toBeNull();
    expect(confierMission(l, 'nbpa')).toMatch(/déjà/);
    simulerJours(l, 16);
    expect(s.rapports.some((r) => r.titre.includes('Rencontrer le syndicat'))).toBe(true);
    const ancien = s.directeurs.find((d) => d.dep === 'medias')!;
    renvoyer(l, ancien.id);
    const vacant = s.directeurs.find((d) => d.dep === 'medias')!;
    expect(vacant.interim).toBe(true);
    const candidat = s.candidats.filter((c) => c.dep === 'medias').sort((a, b) => a.salaire - b.salaire)[0];
    expect(recruter(l, candidat.id)).toBeNull();
    expect(s.directeurs.find((d) => d.dep === 'medias')!.nom).toBe(candidat.nom);
  });
});
