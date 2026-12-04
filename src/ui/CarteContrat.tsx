import { formaterMillions, seuilsCap } from '../moteur/contrats';
import { nomSaison } from '../moteur/saison';
import type { Joueur } from '../moteur/types';
import { Carte, NomEquipe, useJeu } from './commun';

const TYPE: Record<string, { nom: string; texte: string }> = {
  rookie: { nom: 'Contrat rookie', texte: 'Échelle des salaires des choix de draft. À la fin, le club peut le prolonger avant qu’il soit libre.' },
  standard: { nom: 'Contrat standard', texte: 'Négocié librement entre le joueur et le club.' },
  max: { nom: 'Contrat max', texte: 'Le salaire le plus haut autorisé (25 à 35 % du plafond selon l’ancienneté).' },
  minimum: { nom: 'Contrat minimum', texte: 'Le salaire le plus bas autorisé pour un joueur NBA.' },
  twoWay: { nom: 'Contrat two-way', texte: 'Partagé entre la NBA et la G League ; ne compte pas dans la masse salariale.' },
};

/** Contrat détaillé : salaire année par année, options, statut à la fin du contrat. */
export function CarteContrat({ j }: { j: Joueur }) {
  const { ligue } = useJeu();
  const c = j.contrat;
  if (!c) {
    return (
      <Carte titre="Contrat">
        <p className="sous-titre">
          Agent libre{j.droitsBird ? (
            <>
              {' '}· <NomEquipe id={j.droitsBird} court /> garde ses Bird rights (peut dépasser le plafond pour le re-signer)
            </>
          ) : null}
          .
        </p>
      </Carte>
    );
  }
  const twoWay = c.type === 'twoWay';
  // Le salaire augmente de 5 % par an (sauf two-way, fixe).
  const annees = Array.from({ length: c.annees }, (_, i) => {
    const saison = ligue.saison + i;
    const salaire = twoWay ? c.salaire : Math.round(c.salaire * 1.05 ** i);
    return { saison, salaire, cap: seuilsCap(saison).cap, option: i === c.annees - 1 ? c.option : undefined };
  });
  const total = annees.reduce((s, a) => s + a.salaire, 0);
  const fin = ligue.saison + c.annees - 1;
  const statutFin =
    c.type === 'rookie' || twoWay
      ? { sigle: 'RFA', texte: 'Agent libre restreint : son club a la priorité pour le prolonger (Bird rights).' }
      : { sigle: 'UFA', texte: 'Agent libre sans restriction : il signe où il veut (son club garde ses Bird rights pour dépasser le plafond).' };
  const t = TYPE[c.type] ?? TYPE.standard;
  return (
    <Carte titre="Contrat">
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <strong>{t.nom}</strong>
        {c.option && <span className="badge orange">{c.option === 'joueur' ? 'Option joueur' : 'Option équipe'} en {nomSaison(fin)}</span>}
        <span className="badge">{statutFin.sigle} à l’été {fin}</span>
      </div>
      <p className="sous-titre" style={{ margin: '6px 0' }}>{t.texte}</p>
      <table className="table-contrat">
        <thead>
          <tr>
            <th className="gauche">Saison</th>
            <th>Salaire</th>
            <th>% du plafond</th>
            <th className="gauche">Clause</th>
          </tr>
        </thead>
        <tbody>
          {annees.map((a) => (
            <tr key={a.saison} className={a.saison === ligue.saison ? 'actuelle' : ''}>
              <td className="gauche">{nomSaison(a.saison)}</td>
              <td>{formaterMillions(a.salaire)}</td>
              <td>{twoWay ? '—' : `${((a.salaire / a.cap) * 100).toFixed(1).replace('.', ',')} %`}</td>
              <td className="gauche sous-titre">
                {a.option === 'joueur' ? 'Le joueur choisit : rester ou devenir libre' : a.option === 'equipe' ? 'Le club choisit : garder ou libérer' : a.saison === fin ? 'Dernière année' : 'Garanti'}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td className="gauche">
              <strong>Total</strong>
            </td>
            <td>
              <strong>{formaterMillions(total)}</strong>
            </td>
            <td colSpan={2} className="gauche sous-titre">
              sur {c.annees} saison{c.annees > 1 ? 's' : ''}, augmentation de 5 % par an{twoWay ? ' (fixe pour un two-way)' : ''}
            </td>
          </tr>
        </tfoot>
      </table>
      <p className="sous-titre" style={{ marginBottom: 0 }}>
        Fin de contrat : <strong>{statutFin.sigle}</strong>. {statutFin.texte}
      </p>
    </Carte>
  );
}
