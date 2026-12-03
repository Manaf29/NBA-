import { useState } from 'react';
import { ICONE_ACTU, LIBELLE_ACTU, filActualites, type Actu, type TypeActu } from '../../moteur/actualites';
import { LIBELLE_TON, deleguerConference, etatPresse, repondre, type ConferencePresse, type EffetPresse } from '../../moteur/presse';
import { formaterDate, nomSaison } from '../../moteur/saison';
import { Carte, NomEquipe, NomJoueur, useJeu } from '../commun';

/** Résumé lisible d'un effet de réponse (montré une fois la réponse donnée). */
export function texteEffet(e: EffetPresse): string {
  const p: string[] = [];
  const s = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  if (e.moralEquipe) p.push(`moral du groupe ${s(e.moralEquipe)}`);
  if (e.moralJoueur) p.push(`moral du joueur ${s(e.moralJoueur)}`);
  if (e.moralAdversaire) p.push(`motivation adverse ${s(e.moralAdversaire)}`);
  if (e.popularite) p.push(`popularité ${s(e.popularite)}`);
  if (e.confiance) p.push(`confiance du proprio ${s(e.confiance)}`);
  if (e.pari) p.push('tu as promis la victoire');
  return p.join(' · ') || 'sans effet notable';
}

export function Conference({ c }: { c: ConferencePresse }) {
  const { ligue, actualiser } = useJeu();
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <Carte
      titre={`🎤 ${c.titre}`}
      actions={
        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="sous-titre">{c.expire > ligue.jour ? `Réponds avant le ${formaterDate(ligue, c.expire, true)}` : 'Réponds avant le match'}</span>
          <button
            className="btn"
            title="Ton assistant y va à ta place, sans conséquence"
            onClick={async () => {
              deleguerConference(ligue, c.id);
              await actualiser();
            }}
          >
            Envoyer mon assistant
          </button>
        </span>
      }
    >
      <p className="sous-titre">
        Tu peux passer ton tour (« Envoyer mon assistant ») sans conséquence. Si tu laisses passer la date sans rien dire, les journalistes
        n’apprécieront pas (popularité −1).
      </p>
      {erreur && <div className="erreur">{erreur}</div>}
      <div style={{ display: 'grid', gap: 14 }}>
        {c.questions.map((q, i) => (
          <div key={i} className="question-presse">
            <div>
              <strong>{q.journaliste}</strong> <span className="sous-titre">({q.media})</span>
            </div>
            <p style={{ margin: '4px 0 8px' }}>« {q.texte} »</p>
            {q.choix ? (
              <div className="sous-titre">
                Ta réponse ({LIBELLE_TON[q.choix].toLowerCase()}) : « {q.reponses.find((r) => r.ton === q.choix)?.texte} »
                <br />
                Effet : {texteEffet(q.reponses.find((r) => r.ton === q.choix)!.effet)}
              </div>
            ) : (
              <div className="reponses-presse">
                {q.reponses.map((r) => (
                  <button
                    key={r.ton}
                    className="btn reponse-presse"
                    onClick={async () => {
                      const e = repondre(ligue, c.id, i, r.ton);
                      setErreur(e);
                      await actualiser();
                    }}
                  >
                    <strong>{LIBELLE_TON[r.ton]}</strong>
                    <span>« {r.texte} »</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </Carte>
  );
}

export function LigneActu({ a, date = true }: { a: Actu; date?: boolean }) {
  const { ligue } = useJeu();
  return (
    <div className={`actu actu-${a.importance}`}>
      <div className="actu-titre">
        <span>{ICONE_ACTU[a.type]}</span> <strong>{a.titre}</strong>
      </div>
      <div className="actu-texte">{a.texte}</div>
      <div className="sous-titre">
        {LIBELLE_ACTU[a.type]}
        {a.media && ` · ${a.media}${a.auteur ? `, par ${a.auteur}` : ''}`}
        {date && ` · ${a.saison === ligue.saison ? formaterDate(ligue, a.jour, true) : nomSaison(a.saison)}`}
        {a.joueurs.slice(0, 3).map((id) =>
          ligue.joueurs[id] ? (
            <span key={id}>
              {' · '}
              <NomJoueur id={id} />
            </span>
          ) : null,
        )}
        {a.equipes.slice(0, 2).map((id) => (
          <span key={id}>
            {' · '}
            <NomEquipe id={id} court />
          </span>
        ))}
      </div>
    </div>
  );
}

type Filtre = 'une' | 'tout' | 'moi' | TypeActu;

const FILTRES: [Filtre, string][] = [
  ['une', 'À la une'],
  ['tout', 'Tout'],
  ['moi', 'Mon équipe'],
  ['performance', 'Performances'],
  ['blessure', 'Blessures'],
  ['transaction', 'Transactions'],
  ['rumeur', 'Rumeurs'],
  ['article', 'Magazines'],
  ['presse', 'Presse'],
];

export function Actualites() {
  const { ligue } = useJeu();
  const [filtre, setFiltre] = useState<Filtre>('une');
  const [nb, setNb] = useState(40);
  const presse = etatPresse(ligue);
  const liste =
    filtre === 'une'
      ? filActualites(ligue, { importanceMin: 2 })
      : filtre === 'tout'
        ? filActualites(ligue)
        : filtre === 'moi'
          ? filActualites(ligue, { equipe: ligue.equipeJoueur })
          : filActualites(ligue, { type: filtre });
  const historique = [...presse.historique].reverse().slice(0, 8);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {presse.enAttente.map((c) => (
        <Conference key={c.id} c={c} />
      ))}
      <Carte titre="📰 Actualités de la ligue">
        <div className="onglets" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          {FILTRES.map(([f, n]) => (
            <button key={f} className={`btn ${filtre === f ? 'actif' : ''}`} onClick={() => setFiltre(f)}>
              {n}
            </button>
          ))}
        </div>
        {liste.length === 0 ? (
          <p className="sous-titre">Rien pour l’instant.</p>
        ) : (
          <div className="fil-actus">
            {liste.slice(0, nb).map((a) => (
              <LigneActu key={a.id} a={a} />
            ))}
          </div>
        )}
        {liste.length > nb && (
          <button className="btn" style={{ marginTop: 10 }} onClick={() => setNb(nb + 40)}>
            Plus d’actualités
          </button>
        )}
      </Carte>
      {historique.length > 0 && (
        <Carte titre="🎤 Tes dernières conférences de presse">
          <ul className="liste-simple">
            {historique.map((h) => (
              <li key={h.id} style={{ padding: '4px 0' }}>
                <strong>{h.titre}</strong>{' '}
                <span className="sous-titre">
                  · {h.saison === ligue.saison ? formaterDate(ligue, h.jour, true) : nomSaison(h.saison)} ·{' '}
                  {h.ignoree ? 'ignorée (ton assistant y est allé)' : texteEffet(h.effet)}
                </span>
              </li>
            ))}
          </ul>
          <p className="sous-titre">Popularité actuelle : {ligue.coach.popularite}/100.</p>
        </Carte>
      )}
    </div>
  );
}
