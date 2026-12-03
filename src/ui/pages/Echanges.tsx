import { useState } from 'react';
import { formaterMillions, masseSalariale } from '../../moteur/contrats';
import { dateDuJour } from '../../moteur/saison';
import {
  LIBELLE_STATUT,
  choixDe,
  completerOffre,
  evaluerTrade,
  jourDeadline,
  executerTrade,
  franchisePlayer,
  libelleChoix,
  positionProbable,
  reponseIA,
  statutEquipe,
  tradesOuverts,
  type ChoixFutur,
  type OffreTrade,
} from '../../moteur/trades';
import type { Joueur } from '../../moteur/types';
import { Carte, NomEquipe, NomJoueur, Note, useJeu } from '../commun';

const cle = (c: ChoixFutur) => `${c.saison}-${c.tour}-${c.origine}`;

export function Echanges({ initiale }: { initiale?: OffreTrade }) {
  const { ligue, actualiser } = useJeu();
  const moi = ligue.equipeJoueur;
  const autres = [...ligue.equipes].filter((e) => e.id !== moi).sort((a, b) => a.ville.localeCompare(b.ville));
  // Offre préparée (recherche d'échange depuis une fiche joueur) : on la met dans le bon sens (moi = A).
  const init = initiale
    ? initiale.equipeA === moi
      ? initiale
      : { equipeA: moi, equipeB: initiale.equipeA, joueursA: initiale.joueursB, choixA: initiale.choixB, joueursB: initiale.joueursA, choixB: initiale.choixA }
    : null;
  const [partenaire, setPartenaire] = useState(init?.equipeB ?? autres[0].id);
  const [mesJ, setMesJ] = useState<string[]>(init?.joueursA ?? []);
  const [leursJ, setLeursJ] = useState<string[]>(init?.joueursB ?? []);
  const [mesC, setMesC] = useState<string[]>(init?.choixA.map(cle) ?? []);
  const [leursC, setLeursC] = useState<string[]>(init?.choixB.map(cle) ?? []);
  const [message, setMessage] = useState<{ texte: string; ok: boolean } | null>(null);

  const ouverts = tradesOuverts(ligue);
  const deadline = dateDuJour(ligue, jourDeadline(ligue)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const choixMoi = choixDe(ligue, moi);
  const choixEux = choixDe(ligue, partenaire);
  const offre: OffreTrade = {
    equipeA: moi,
    equipeB: partenaire,
    joueursA: mesJ,
    choixA: choixMoi.filter((c) => mesC.includes(cle(c))),
    joueursB: leursJ,
    choixB: choixEux.filter((c) => leursC.includes(cle(c))),
  };
  const bilan = evaluerTrade(ligue, offre);
  const ratio = bilan.recuB / Math.max(0.01, bilan.donneB);
  const vide = !mesJ.length && !leursJ.length && !offre.choixA.length && !offre.choixB.length;

  const reset = (id?: string) => {
    setMesJ([]);
    setLeursJ([]);
    setMesC([]);
    setLeursC([]);
    if (id) setPartenaire(id);
  };
  const basculer = (liste: string[], set: (l: string[]) => void, id: string) => set(liste.includes(id) ? liste.filter((x) => x !== id) : [...liste, id]);
  const sal = (ids: string[]) => masseSalariale(ids.map((id) => ligue.joueurs[id]).filter(Boolean));

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre="Échanges">
        <div className="ligne-actions">
          <span>Avec :</span>
          <select className="btn" value={partenaire} onChange={(e) => { reset(e.target.value); setMessage(null); }}>
            {autres.map((e) => (
              <option key={e.id} value={e.id}>
                {e.ville} {e.nom}
              </option>
            ))}
          </select>
          <span className="badge">{LIBELLE_STATUT[statutEquipe(ligue, partenaire)]}</span>
        </div>
        <p className="sous-titre">
          {ouverts
            ? ligue.phase === 'saison'
              ? `Trade deadline : ${deadline}.`
              : 'Les échanges sont ouverts pendant l’intersaison.'
            : 'La trade deadline est passée : les échanges rouvriront après la saison.'}{' '}
          Chaque équipe juge un échange avec la même règle de valeur (niveau, âge, potentiel, contrat), selon son projet : une équipe qui
          reconstruit préfère les jeunes et les choix de draft, un prétendant veut du talent tout de suite. Les joueurs franchise ne partent
          presque jamais.
        </p>
      </Carte>

      <div className="deux-colonnes">
        <Cote titre="Tu envoies" equipe={moi} choisis={mesJ} basculer={(id) => basculer(mesJ, setMesJ, id)} choix={choixMoi} choixPris={mesC} basculerChoix={(k) => basculer(mesC, setMesC, k)} />
        <Cote titre="Tu reçois" equipe={partenaire} choisis={leursJ} basculer={(id) => basculer(leursJ, setLeursJ, id)} choix={choixEux} choixPris={leursC} basculerChoix={(k) => basculer(leursC, setLeursC, k)} />
      </div>

      <Carte titre="Proposition">
        <p>
          Tu envoies {formaterMillions(sal(mesJ))} de salaires, tu reçois {formaterMillions(sal(leursJ))}.
        </p>
        {!vide && (
          <div>
            <div className="sous-titre">Leur avis sur l'échange :</div>
            <div className="jauge-avis">
              <div style={{ width: `${Math.min(100, ratio * 60)}%`, background: ratio >= 1.08 ? 'var(--vert)' : ratio >= 0.92 ? 'var(--accent)' : 'var(--rouge)' }} />
            </div>
          </div>
        )}
        {bilan.probleme && !vide && <div className="erreur">{bilan.probleme}</div>}
        {message && <div className={message.ok ? 'succes' : 'erreur'}>{message.texte}</div>}
        <div className="ligne-actions">
          <button
            className="btn btn-principal"
            disabled={vide || !ouverts}
            onClick={async () => {
              const r = reponseIA(ligue, offre);
              if (r.accepte) {
                executerTrade(ligue, offre);
                reset();
                await actualiser();
              }
              setMessage({ texte: r.raison, ok: r.accepte });
            }}
          >
            Proposer l'échange
          </button>
          <button
            className="btn"
            disabled={!leursJ.length && !offre.choixB.length}
            onClick={() => {
              const c = completerOffre(ligue, offre);
              if (!c) setMessage({ texte: 'Ils ne voient rien dans ton effectif qui permette de conclure cet échange.', ok: false });
              else {
                setMesJ(c.joueursA);
                setMesC(c.choixA.map(cle));
                setMessage({ texte: 'Voilà ce qu’ils demandent. Tu peux proposer tel quel ou ajuster.', ok: true });
              }
            }}
          >
            Que demandent-ils ?
          </button>
          <button className="btn" onClick={() => { reset(); setMessage(null); }}>
            Vider
          </button>
        </div>
      </Carte>
    </div>
  );
}

function Cote(props: {
  titre: string;
  equipe: string;
  choisis: string[];
  basculer: (id: string) => void;
  choix: ChoixFutur[];
  choixPris: string[];
  basculerChoix: (k: string) => void;
}) {
  const { ligue } = useJeu();
  const joueurs = Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === props.equipe)
    .sort((a, b) => b.general - a.general);
  const fp = franchisePlayer(ligue, props.equipe);
  return (
    <Carte titre={props.titre}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>
        <NomEquipe id={props.equipe} />
      </div>
      <div className="table-defile">
        <table>
          <tbody>
            {joueurs.map((j: Joueur) => (
              <tr key={j.id} className={props.choisis.includes(j.id) ? 'moi' : ''}>
                <td>
                  <input type="checkbox" checked={props.choisis.includes(j.id)} onChange={() => props.basculer(j.id)} />
                </td>
                <td className="gauche">
                  <NomJoueur id={j.id} /> {fp?.id === j.id && <span className="badge orange" title="Joueur franchise">★</span>}
                  <div className="sous-titre">
                    {j.poste} · {j.age} ans{j.contrat?.type === 'twoWay' ? ' · two-way' : ''}
                  </div>
                </td>
                <td>
                  <Note valeur={j.general} />
                </td>
                <td className="sous-titre" style={{ whiteSpace: 'nowrap' }}>
                  {j.contrat ? `${formaterMillions(j.contrat.salaire)} × ${j.contrat.annees}` : ''}
                </td>
              </tr>
            ))}
            {props.choix.map((c) => {
              const k = cle(c);
              const pos = positionProbable(ligue, c);
              return (
                <tr key={k} className={props.choixPris.includes(k) ? 'moi' : ''}>
                  <td>
                    <input type="checkbox" checked={props.choixPris.includes(k)} onChange={() => props.basculerChoix(k)} />
                  </td>
                  <td className="gauche" colSpan={3}>
                    🎟️ {libelleChoix(ligue, c)} <span className="sous-titre">(position estimée ~{pos})</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Carte>
  );
}
