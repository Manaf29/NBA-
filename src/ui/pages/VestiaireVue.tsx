import { LIGUE_DEV } from '../../moteur/marque';
import { useState } from 'react';
import { formaterDate, nomSaison } from '../../moteur/saison';
import {
  LIBELLE_SUJET,
  SEUIL_ENTRETIEN,
  etatVestiaire,
  mener,
  minutesAttendues,
  minutesReelles,
  peutParler,
  sujetsEntretien,
  LIBELLE_RAISON,
  raisonPrincipale,
} from '../../moteur/vestiaire';
import { Carte, NomJoueur, f1, useJeu } from '../commun';
import { ReunionRentree } from './Groupe';
import { Fenetre } from '../panneau';
import { useEffect } from 'react';

function humeur(moral: number) {
  const [t, c] =
    moral >= 75
      ? ['très bon', 'var(--vert)']
      : moral >= 60
        ? ['bon', '#a7d98c']
        : moral >= 45
          ? ['correct', 'var(--texte-2)']
          : moral >= 32
            ? ['moyen', 'var(--jaune)']
            : ['mauvais', 'var(--rouge)'];
  return <span style={{ color: c }}>{t}</span>;
}

function Jauge({ v, seuil }: { v: number; seuil: number }) {
  const couleur = v >= 75 ? 'var(--rouge)' : v >= seuil ? 'var(--accent)' : 'var(--vert)';
  return (
    <div className="jauge" title={`${Math.round(v)}/100`}>
      <div style={{ width: `${Math.min(100, v)}%`, background: couleur }} />
    </div>
  );
}

function Entretien({ id, fermer }: { id: string; fermer: () => void }) {
  const { ligue, actualiser } = useJeu();
  const [reponse, setReponse] = useState<string | null>(null);
  const j = ligue.joueurs[id];
  if (!j) return null;
  const refus = peutParler(ligue, j);
  return (
    <Carte
      titre={`Entretien avec ${j.nom}`}
      actions={
        <button className="btn" onClick={fermer}>
          Fermer
        </button>
      }
    >
      <p className="sous-titre">
        Moral {Math.round(j.moral)}/100 {humeur(j.moral)} · frustration {Math.round(j.frustration ?? 0)}/100 · attend environ {minutesAttendues(ligue, j)} min
        par match, en joue {minutesReelles(ligue, j) !== null ? f1(minutesReelles(ligue, j)!) : '–'}
        {j.demandeTransfert && ` · a demandé son transfert${j.demandeTransfert.raison ? ` (${LIBELLE_RAISON[j.demandeTransfert.raison].court})` : ''}`}
        {!j.demandeTransfert && (j.frustration ?? 0) >= 20 && ` · ce qui le travaille : ${LIBELLE_RAISON[raisonPrincipale(j)].court}`}
      </p>
      {reponse ? (
        <div className="reaction-joueur">
          <p>{reponse}</p>
          <button className="btn" onClick={fermer}>
            Terminer l’entretien
          </button>
        </div>
      ) : refus ? (
        <p>{refus}</p>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {sujetsEntretien(ligue, j).map((s) => (
            <div key={s.sujet}>
              <h3 style={{ margin: '4px 0 6px' }}>{LIBELLE_SUJET[s.sujet]}</h3>
              <div className="reponses-presse">
                {s.choix.map((c) => (
                  <button
                    key={c.option}
                    className="btn reponse-presse"
                    onClick={async () => {
                      const r = mener(ligue, j.id, s.sujet, c.option);
                      setReponse(r.texte);
                      await actualiser();
                    }}
                  >
                    <strong>{c.libelle}</strong>
                    <span>{c.indice}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Carte>
  );
}

export function VestiaireVue({ joueurInitial }: { joueurInitial?: string }) {
  const { ligue } = useJeu();
  const [choisi, setChoisi] = useState<string | undefined>(joueurInitial);
  const v = etatVestiaire(ligue);
  const joueurs = Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === ligue.equipeJoueur)
    .sort((a, b) => b.general - a.general);
  const enSaison = ligue.phase === 'saison' || ligue.phase === 'playin' || ligue.phase === 'playoffs';
  // Arrivé depuis « X veut te voir » : on descend jusqu'à sa ligne, surlignée.
  useEffect(() => {
    if (!joueurInitial) return;
    const el = document.getElementById(`vest-${joueurInitial}`);
    el?.scrollIntoView({ block: 'center' });
  }, [joueurInitial]);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {choisi && (
        <Fenetre fermer={() => setChoisi(undefined)}>
          <Entretien key={choisi} id={choisi} fermer={() => setChoisi(undefined)} />
        </Fenetre>
      )}
      <ReunionRentree />
      <Carte titre="Le vestiaire">
        <p className="sous-titre">
          Chaque joueur attend un temps de jeu à la hauteur de son rang dans l’effectif. S’il joue moins, sa frustration monte : au-delà de {SEUIL_ENTRETIEN} il
          demande à te voir, à bout il peut demander son transfert (et sa valeur sur le marché baisse). Les jeunes et les vétérans acceptent plus facilement un
          petit rôle.
        </p>
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Joueur</th>
                <th>Note</th>
                <th>Moral</th>
                <th className="masque-mobile">Min. attendues</th>
                <th className="masque-mobile">Min. jouées</th>
                <th className="gauche">Frustration</th>
                <th className="gauche">Statut</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {joueurs.map((j) => {
                const reel = minutesReelles(ligue, j);
                const promesse = v.promesses.find((p) => p.joueurId === j.id);
                const statut = j.demandeTransfert
                  ? `Demande son transfert${j.demandeTransfert.raison ? ` (${LIBELLE_RAISON[j.demandeTransfert.raison].court})` : ''}`
                  : promesse
                    ? promesse.type === 'minutes'
                      ? `${promesse.minutes} min promises (jusqu’au ${formaterDate(ligue, promesse.echeance, true)})`
                      : `Échange promis (avant le ${formaterDate(ligue, promesse.echeance, true)})`
                    : (j.frustration ?? 0) >= SEUIL_ENTRETIEN
                      ? 'Demande à te voir'
                      : j.gLeague
                        ? `En ${LIGUE_DEV}`
                        : '';
                return (
                  <tr key={j.id} id={`vest-${j.id}`} className={j.id === joueurInitial || statut === 'Demande à te voir' ? 'moi' : undefined}>
                    <td className="gauche">
                      <NomJoueur id={j.id} />{' '}
                      {ligue.groupe?.capitaine === j.id && (
                        <span className="badge" title="Capitaine">
                          C
                        </span>
                      )}
                    </td>
                    <td>{j.general}</td>
                    <td>
                      {humeur(j.moral)} {Math.round(j.moral)}
                    </td>
                    <td className="masque-mobile">{minutesAttendues(ligue, j) || '–'}</td>
                    <td className="masque-mobile">{reel !== null ? f1(reel) : '–'}</td>
                    <td className="gauche">
                      <Jauge v={j.frustration ?? 0} seuil={SEUIL_ENTRETIEN} />
                    </td>
                    <td className="gauche sous-titre">{statut}</td>
                    <td>
                      <button className="btn" disabled={!enSaison} onClick={() => setChoisi(j.id)}>
                        Entretien
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!enSaison && <p className="sous-titre">Les entretiens reprennent avec la saison.</p>}
      </Carte>
      {v.journal.length > 0 && (
        <Carte titre="Journal des entretiens et promesses">
          <ul className="liste-simple">
            {[...v.journal]
              .reverse()
              .slice(0, 15)
              .map((e, i) => (
                <li key={i} style={{ padding: '3px 0' }}>
                  <span className="sous-titre">{e.saison === ligue.saison ? formaterDate(ligue, e.jour, true) : nomSaison(e.saison)} · </span>
                  {e.texte}
                </li>
              ))}
          </ul>
        </Carte>
      )}
    </div>
  );
}
