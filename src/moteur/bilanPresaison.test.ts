import { describe, expect, it } from "vitest";
import { bilanPresaison } from "./bilanPresaison";
import { jouerMatchsPresaison, nouvellePartie } from "./saison";

describe("rapport de présaison", () => {
  it("cumule les stats de mes joueurs sur les 4 matchs et donne un bilan", () => {
    const l = nouvellePartie("BOS", 7);
    const p = jouerMatchsPresaison(l);
    const res = p.matchs.map((m) => m.resultat!);
    const b = bilanPresaison(res, "BOS", l.joueurs)!;
    expect(b.matchs).toBe(4);
    expect(b.victoires).toBe(
      p.matchs.filter((m) => m.pour! > m.contre!).length,
    );
    const pts = b.joueurs.reduce((s, j) => s + j.pts, 0);
    expect(pts).toBe(p.matchs.reduce((s, m) => s + m.pour!, 0));
    expect(
      b.joueurs.every((j) => l.joueurs[j.joueurId]?.equipeId === "BOS"),
    ).toBe(true);
    expect(b.nous.pts).toBeGreaterThan(85);
    expect(b.nous.pts).toBeLessThan(140);
    expect(b.notes[0]).toMatch(/^Bilan : /);
    expect(b.meilleur).toBeDefined();
  });
});
