// Couper un joueur, le passer en two-way ou l'envoyer en équipe de développement sans contrat pro.

import { LIGUE, LIGUE_DEV } from '../moteur/marque';
import { contratGaranti, formaterMillions } from '../moteur/contrats';
import {
  TWO_WAY_MAX,
  contratsATrier,
  coupeImpossible,
  couperJoueur,
  developpementImpossible,
  envoyerDeveloppement,
  signerTwoWay,
  twoWayImpossible,
} from '../moteur/effectif';
import type { Joueur } from '../moteur/types';
import { NomJoueur, useJeu } from './commun';

/** Les boutons possibles pour un de mes joueurs (ou un joueur de mon équipe de développement). */
export function BoutonsEffectif({ j }: { j: Joueur }) {
  const { ligue, actualiser } = useJeu();
  const faire = async (action: (l: typeof ligue, id: string) => string | null, question?: string) => {
    if (question && !window.confirm(question)) return;
    const refus = action(ligue, j.id);
    if (refus) window.alert(refus);
    await actualiser();
  };
  const c = j.contrat;
  const garanti = !!c && contratGaranti(c, ligue.saison);
  return (
    <span className="ligne-actions">
      {!twoWayImpossible(ligue, j) && (
        <button className="btn" onClick={() => faire(signerTwoWay)}>
          {c ? 'Passer en two-way' : 'Signer en two-way'}
        </button>
      )}
      {!developpementImpossible(ligue, j) && (
        <button
          className="btn"
          title={`Il n’a plus de contrat ${LIGUE} mais joue dans ton équipe de ${LIGUE_DEV}`}
          onClick={() =>
            faire(
              envoyerDeveloppement,
              `Envoyer ${j.nom} en équipe de développement ? Il n’aura plus de contrat pro. Tu pourras le re-signer en two-way, mais un autre club peut aussi le signer.`,
            )
          }
        >
          Équipe de développement
        </button>
      )}
      {!coupeImpossible(ligue, j) && (
        <button
          className="btn"
          onClick={() =>
            faire(
              couperJoueur,
              garanti
                ? `Couper ${j.nom} ? Son contrat est garanti : ${formaterMillions(c!.salaire)} par saison restent dans ta masse salariale (${c!.annees} saison(s)).`
                : `Couper ${j.nom} ? Il devient agent libre.`,
            )
          }
        >
          Couper
        </button>
      )}
    </span>
  );
}

function Ligne({ j }: { j: Joueur }) {
  const { ligue } = useJeu();
  const c = j.contrat;
  return (
    <div className="option-ligne">
      <span>
        <NomJoueur id={j.id} />{' '}
        <span className="sous-titre">
          {j.poste} · {j.age} ans · {j.general}
          {c && ` · ${formaterMillions(c.salaire)} × ${c.annees}`}
          {c && contratGaranti(c, ligue.saison) && ' · garanti'}
        </span>
      </span>
      <BoutonsEffectif j={j} />
    </div>
  );
}

/** Tri de l'effectif au coup d'envoi : les moins bien notés d'abord. */
export function TriEffectif() {
  const { ligue } = useJeu();
  const twoWay = Object.values(ligue.joueurs).filter((j) => j.equipeId === ligue.equipeJoueur && j.contrat?.type === 'twoWay');
  return (
    <div className="options-a-choisir tri-effectif">
      {contratsATrier(ligue).map((j) => (
        <Ligne key={j.id} j={j} />
      ))}
      {twoWay.length > 0 && (
        <strong style={{ marginTop: 10 }}>
          Tes two-way ({twoWay.length}/{TWO_WAY_MAX})
        </strong>
      )}
      {twoWay.map((j) => (
        <Ligne key={j.id} j={j} />
      ))}
    </div>
  );
}
