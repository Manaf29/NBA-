import { describe, expect, it } from 'vitest';
import { nouvellePartie, simulerJours } from '../moteur/saison';
import paires from './en.json';
import { creerTraducteur, type Paire } from './traducteur';

const t = creerTraducteur(paires as Paire[]);

describe('traduction en anglais', () => {
  it('textes exacts, espaces de bord et casse conservés', () => {
    expect(t('Effectif')).toBe('Roster');
    expect(t(' Effectif ')).toBe(' Roster ');
    expect(t('Conférence Ouest')).toBe('Western Conference');
  });

  it('nombres, montants, dates et rangs à l’américaine', () => {
    expect(t('40,5 M$')).toBe('$40.5M');
    expect(t('2,41 Md$')).toBe('$2.41B');
    expect(t('36,8 %')).toBe('36.8%');
    expect(t('sam. 19 décembre 2026')).toBe('Sat, December 19, 2026');
    expect(t('18 déc.')).toBe('Dec 18');
    expect(t('1er')).toBe('1st');
    expect(t('22e')).toBe('22nd');
    expect(t('13e')).toBe('13th');
    expect(t('Amende de 35 000 $')).toBe('$35,000 fine');
  });

  it('modèles avec parties variables, elles-mêmes traduites', () => {
    expect(t('Choix de 2e tour 2027')).toBe('2027 2nd-round pick');
    expect(t('FINALES NLB')).toBe('NLB FINALS');
    expect(t('Victoire contre les Lakerz')).toBe('Win against the Lakerz');
    expect(t('Le staff médical a examiné Alex Martin après le match : contracture. Indisponibilité estimée : 2 jours, rien de grave.')).toBe(
      'The medical staff examined Alex Martin after the game: muscle cramp. Estimated absence: 2 days, nothing serious.',
    );
  });

  it('laisse les noms propres tels quels', () => {
    expect(t('Jayson Tatem')).toBe('Jayson Tatem');
    expect(t('D’Angelo Ansley')).toBe('D’Angelo Ansley');
  });

  it('chaque trou de la version anglaise existe dans la version française', () => {
    for (const [fr, en] of paires as Paire[]) for (const trou of en.match(/\{\d+\}/g) ?? []) expect(fr, en).toContain(trou);
  });

  it('les articles et messages de deux mois de saison ne gardent presque pas de français', () => {
    const ligue = nouvellePartie('BOS', 77);
    simulerJours(ligue, 60);
    const textes = [...ligue.actualites!.flatMap((a) => [a.titre, a.texte ?? '']), ...ligue.notifications!.flatMap((n) => [n.titre, n.texte ?? ''])]
      .flatMap((x) => x.split('\n'))
      .filter(Boolean);
    expect(textes.length).toBeGreaterThan(200);
    const reste = textes.filter((x) => /(^| )(le|la|les|des|du|une|est|dans|avec|pour|sur|cette|saison|joueurs?|équipe)( |$|[.,])/.test(t(x)));
    expect(reste.length / textes.length, reste.slice(0, 5).join('\n')).toBeLessThan(0.02);
  });
});
