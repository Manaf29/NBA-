// Affiche les notes calculées : `npm run notes` (option : code équipe, ex. `npm run notes -- BOS`).
import { chargerJoueurs } from '../src/moteur/donnees';

const filtre = process.argv[2];
const joueurs = chargerJoueurs()
  .filter((j) => !filtre || j.equipeId === filtre)
  .sort((a, b) => b.general - a.general);
for (const j of joueurs.slice(0, filtre ? 20 : 60)) {
  const a = j.attributs;
  console.log(
    `${String(j.general).padStart(2)} pot${String(j.potentiel).padStart(3)} ${j.equipeId} ${j.poste.padEnd(2)} ${j.nom.padEnd(26)}` +
      ` 3pt${a.tir3} mid${a.miDistance} fin${a.finition} lf${a.lancerFranc} pas${a.passe} dri${a.dribble} dE${a.defExt} dI${a.defInt} int${a.interception} ctr${a.contre} reb${a.rebond} usg${j.tendances.usage.toFixed(1)}`,
  );
}
const tous = chargerJoueurs().map((j) => j.general).sort((a, b) => b - a);
console.log('médiane', tous[Math.floor(tous.length / 2)], 'min', tous[tous.length - 1], 'top', tous.slice(0, 10).join(','));
