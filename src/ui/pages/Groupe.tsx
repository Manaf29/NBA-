import { useState } from 'react';
import {
  LIBELLE_CAUSERIE,
  LIBELLE_OBJECTIF_GROUPE,
  LIBELLE_REGLES,
  choisirCauserie,
  contexteCauserie,
  etatGroupe,
  leadership,
  objectifRealiste,
  reunionPossible,
  tenirReunion,
  type ObjectifGroupe,
  type Regles,
  type TonCauserie,
} from '../../moteur/groupe';
import { Carte, NomEquipe, NomJoueur, useJeu } from '../commun';
import { enPreparation, prochaineEtape } from '../../moteur/saison';

/** Carte du tableau de bord : causerie avant mon match du jour. */
export function CarteCauserie() {
  const { ligue, actualiser } = useJeu();
  const c = contexteCauserie(ligue);
  if (!c) return null;
  const g = etatGroupe(ligue);
  const choisi = g.causerie?.matchId === c.matchId ? g.causerie.ton : null;
  const derniere = g.historique.at(-1);
  return (
    <Carte titre="Causerie d’avant-match">
      <div className="causerie-tete">
        <div className="surtitre">Ce soir · vestiaire</div>
        <div className="causerie-adversaire">
          Contre les <NomEquipe id={c.adversaire} />
        </div>
        <p className="causerie-indices">{c.indices.join(' ')}</p>
      </div>
      <div className="reponses-presse">
        {(Object.keys(LIBELLE_CAUSERIE) as TonCauserie[]).map((t) => (
          <button
            key={t}
            className={`btn reponse-presse ${choisi === t ? 'btn-principal' : ''}`}
            onClick={async () => {
              choisirCauserie(ligue, choisi === t ? null : t);
              await actualiser();
            }}
          >
            <strong>{LIBELLE_CAUSERIE[t].nom}</strong>
            <span>{LIBELLE_CAUSERIE[t].phrase}</span>
          </button>
        ))}
      </div>
      <p className="sous-titre" style={{ marginTop: 8 }}>
        {choisi
          ? `Causerie prévue : ${LIBELLE_CAUSERIE[choisi].nom.toLowerCase()}. Elle agira juste avant le coup d’envoi.`
          : 'Sans causerie, les joueurs se préparent seuls.'}
        {derniere && ` Dernière causerie : ${derniere.texte}`}
      </p>
    </Carte>
  );
}

/** Réunion de début de saison : objectif annoncé, règles du groupe, capitaine. */
export function ReunionRentree() {
  const { ligue, actualiser } = useJeu();
  const joueurs = Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === ligue.equipeJoueur && !j.gLeague)
    .sort((a, b) => leadership(b) - leadership(a));
  const realiste = objectifRealiste(ligue);
  const [objectif, setObjectif] = useState<ObjectifGroupe>(realiste);
  const [regles, setRegles] = useState<Regles>('equilibree');
  const [capitaine, setCapitaine] = useState(
    etatGroupe(ligue).capitaine && ligue.joueurs[etatGroupe(ligue).capitaine!]?.equipeId === ligue.equipeJoueur
      ? etatGroupe(ligue).capitaine!
      : (joueurs[0]?.id ?? ''),
  );
  const [reactions, setReactions] = useState<string[] | null>(null);
  const g = etatGroupe(ligue);

  if (reactions)
    return (
      <Carte titre="Réunion de début de saison : compte rendu">
        <ul className="liste-simple">
          {reactions.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      </Carte>
    );

  // La réunion n'apparaît que quand le jeu y arrive (juste avant le coup d'envoi, ou en début de saison si elle a été repoussée).
  const moment =
    reunionPossible(ligue) &&
    (enPreparation(ligue)
      ? prochaineEtape(ligue)?.id === 'reunion'
      : ligue.phase === 'saison' && !(ligue.preparation?.saison === ligue.saison && ligue.preparation.reunionPassee));
  if (!moment)
    return g.reunion ? (
      <Carte titre="Le groupe">
        <p>
          Objectif annoncé : <strong>{g.objectif ? LIBELLE_OBJECTIF_GROUPE[g.objectif] : '–'}</strong> · {LIBELLE_REGLES[g.regles].nom} · Capitaine :{' '}
          {g.capitaine && ligue.joueurs[g.capitaine] ? <NomJoueur id={g.capitaine} /> : 'aucun'}
          {g.capitaine && ligue.joueurs[g.capitaine]?.equipeId !== ligue.equipeJoueur && ' (parti : nomme un nouveau capitaine à la prochaine réunion)'}
        </p>
        <p className="sous-titre">Prochaine réunion juste avant le coup d’envoi de la saison prochaine.</p>
      </Carte>
    ) : null;

  return (
    <Carte titre="Réunion de début de saison">
      <p className="sous-titre">
        Une fois par saison, juste avant le coup d’envoi : tu fixes l’objectif devant le groupe, les règles de vie et tu choisis ton capitaine. Les rôles de
        chacun sont présentés, ce qui apaise les frustrations.
      </p>
      <div className="deux-colonnes">
        <label className="champ-tactique">
          Objectif annoncé au groupe
          <select className="btn" value={objectif} onChange={(e) => setObjectif(e.target.value as ObjectifGroupe)}>
            {(Object.keys(LIBELLE_OBJECTIF_GROUPE) as ObjectifGroupe[]).map((o) => (
              <option key={o} value={o}>
                {LIBELLE_OBJECTIF_GROUPE[o]}
                {o === realiste ? ' (réaliste)' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="champ-tactique">
          Règles du groupe
          <select className="btn" value={regles} onChange={(e) => setRegles(e.target.value as Regles)}>
            {(Object.keys(LIBELLE_REGLES) as Regles[]).map((r) => (
              <option key={r} value={r}>
                {LIBELLE_REGLES[r].nom}
              </option>
            ))}
          </select>
          <span className="sous-titre">{LIBELLE_REGLES[regles].effet}</span>
        </label>
        <label className="champ-tactique">
          Capitaine
          <select className="btn" value={capitaine} onChange={(e) => setCapitaine(e.target.value)}>
            {joueurs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.nom} · {j.age} ans · leadership {leadership(j)}
              </option>
            ))}
          </select>
          <span className="sous-titre">Un vrai leader aide le moral à remonter après les défaites ; un capitaine sans expérience vexe les vétérans.</span>
        </label>
      </div>
      <button
        className="btn btn-principal"
        style={{ marginTop: 10 }}
        onClick={async () => {
          const r = tenirReunion(ligue, { objectif, regles, capitaine });
          setReactions(r.reactions);
          await actualiser();
        }}
      >
        Tenir la réunion
      </button>
    </Carte>
  );
}
