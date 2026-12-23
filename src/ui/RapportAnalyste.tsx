import { ChoixPlanRapide } from './PlansTactiques';
import { TactiqueDuMatch } from './TactiqueDuMatch';
import { rapportAdversaire } from '../moteur/analyste';
import { rapportEquipe, tactiqueProbable, type LigneDomaine } from '../moteur/rapportEquipe';
import { equipeParId } from '../moteur/saison';
import { LIBELLES } from '../moteur/tactiques';
import { Carte, Logo, NomJoueur, useJeu } from './commun';

const rangTexte = (r: number) => (r === 1 ? '1er de la ligue' : `${r}e de la ligue`);

function LigneProfil({ l, signe }: { l: LigneDomaine; signe: string }) {
  const meilleur = l.meilleurs[0];
  return (
    <li>
      <b style={{ color: signe === '+' ? 'var(--vert)' : 'var(--rouge)' }}>{signe}</b> <strong>{l.domaine.nom}</strong>{' '}
      <span className="sous-titre">· {rangTexte(l.rang)}</span>
      {meilleur && signe === '+' && (
        <span className="sous-titre">
          {' '}
          — surtout <NomJoueur id={meilleur.id} />
        </span>
      )}
    </li>
  );
}

/** Le rapport de l'analyste sur le prochain adversaire : cinq, menace, style et tactique, points forts et faibles. */
export function RapportAnalyste({ advId }: { advId: string }) {
  const { ligue } = useJeu();
  const r = rapportAdversaire(ligue, advId);
  const profil = rapportEquipe(ligue, advId);
  const tp = tactiqueProbable(ligue, advId);
  const adv = equipeParId(ligue, advId);
  // Un analyste moyen voit moins de choses.
  const nbMax = r.fiabilite >= 75 ? 4 : r.fiabilite >= 60 ? 3 : 2;
  const forces = profil.forces.slice(0, nbMax);
  const faiblesses = profil.faiblesses.slice(0, nbMax);
  const t = tp.tactique;
  return (
    <Carte titre={`Rapport de l’analyste : ${adv.ville} ${adv.nom}`}>
      <div className="rapport-tete">
        <Logo equipe={adv} taille={40} />
        <div>
          <div>
            <strong>{r.classement}</strong>
          </div>
          <div className="sous-titre">Forme : {r.forme}</div>
        </div>
      </div>
      <div className="rapport-grille">
        <div>
          <h4>Cinq probable</h4>
          <ul className="rapport-liste">
            {r.cinq.map((j) => (
              <li key={j.id}>
                <span className="sous-titre">{j.poste}</span> <NomJoueur id={j.id} />{' '}
                <span className="sous-titre">{j.pts.toFixed(1).replace('.', ',')} pts</span>
              </li>
            ))}
          </ul>
          {r.menace && (
            <p style={{ margin: '6px 0' }}>
              Menace n°1 : <strong>{r.menace}</strong>
            </p>
          )}
          {r.absents.length > 0 && <p className="sous-titre">Absents : {r.absents.join(', ')}</p>}
          <h4>Tactique probable de leur coach</h4>
          <p className="sous-titre" style={{ margin: '2px 0 6px' }}>
            Rythme {LIBELLES.rythme[t.rythme].toLowerCase()} · attaque {LIBELLES.attaque[t.attaque].toLowerCase()} · tirs à 3 pts{' '}
            {LIBELLES.volume3[t.volume3].toLowerCase()} · défense {LIBELLES.defense[t.defense].toLowerCase()}
          </p>
          <ul className="rapport-liste">
            {tp.style.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <div className="sous-titre" style={{ marginTop: 6 }}>
            Contre toi :
          </div>
          <ul className="rapport-liste">
            {tp.contreToi.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
        <div>
          <h4>Points forts</h4>
          <ul className="rapport-liste">
            {forces.map((l) => (
              <LigneProfil key={l.domaine.cle} l={l} signe="+" />
            ))}
            {r.forces.map((f) => (
              <li key={f}>En match : {f}</li>
            ))}
          </ul>
          <h4>Points faibles</h4>
          <ul className="rapport-liste">
            {faiblesses.map((l) => (
              <LigneProfil key={l.domaine.cle} l={l} signe="–" />
            ))}
            {r.faiblesses.map((f) => (
              <li key={f}>En match : {f}</li>
            ))}
            {profil.banc.rang > profil.nbEquipes - 8 && <li>Banc peu profond · {rangTexte(profil.banc.rang)}</li>}
          </ul>
        </div>
      </div>
      <p style={{ marginBottom: 0 }}>
        <em>« {r.conseil} »</em>{' '}
        <span className="sous-titre">
          — {r.analyste}
          {r.fiabilite < 55 ? ' (rapport sommaire : un meilleur analyste en verrait plus)' : ''}
        </span>
      </p>
      <ChoixPlanRapide />
      <TactiqueDuMatch advId={advId} />
    </Carte>
  );
}
