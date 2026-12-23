import { useState } from 'react';
import { ICONE_ACTU, LIBELLE_ACTU, actuALaUne, filActualites, saisonCalendrier, type Actu, type TypeActu } from '../../moteur/actualites';
import {
  LIBELLE_CONTEXTE,
  LIBELLE_TON,
  changerReglagePresse,
  deleguerConference,
  type ContexteReglable,
  etatPresse,
  repondre,
  type ConferencePresse,
  type EffetPresse,
} from '../../moteur/presse';
import { formaterDate, nomSaison } from '../../moteur/saison';
import { Carte, Logo, NomEquipe, NomJoueur, useJeu, useEtatVue } from '../commun';
import { Lecteur } from '../Lecteur';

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
      titre={`${c.titre}`}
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
        Tu peux passer ton tour (« Envoyer mon assistant ») sans conséquence. Si tu laisses passer la date sans rien dire, les journalistes n’apprécieront pas
        (popularité −1).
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
  const [lu, setLu] = useState(false);
  const eq = a.equipes[0] ? ligue.equipes.find((e) => e.id === a.equipes[0]) : undefined;
  return (
    <>
      {lu && <Lecteur a={a} onFermer={() => setLu(false)} />}
      <div
        className={`actu actu-${a.importance} ${a.corps ? 'cliquable' : ''}`}
        style={{ borderLeftColor: a.importance >= 2 ? eq?.couleurs[0] : undefined }}
        onClick={(e) => {
          if (a.corps && !(e.target as HTMLElement).closest('a, button')) setLu(true);
        }}
      >
        <div className="mag-rubrique">
          {ICONE_ACTU[a.type]} {LIBELLE_ACTU[a.type]}
          {date && <span className="sous-titre"> · {a.saison === ligue.saison ? formaterDate(ligue, a.jour, true) : nomSaison(a.saison)}</span>}
        </div>
        <div className="actu-titre">{a.titre}</div>
        <div className="actu-texte">{a.texte}</div>
        <div className="sous-titre">
          {a.media && `${a.media}${a.auteur ? `, par ${a.auteur}` : ''}`}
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
        {a.corps && <span className="lire-plus">Lire l’article →</span>}
      </div>
    </>
  );
}

type Filtre = 'une' | 'jour' | 'tout' | 'moi' | TypeActu;

const FILTRES: [Filtre, string][] = [
  ['une', 'À la une'],
  ['jour', 'Du jour'],
  ['tout', 'Tout'],
  ['moi', 'Mon équipe'],
  ['performance', 'Performances'],
  ['blessure', 'Blessures'],
  ['transaction', 'Transactions'],
  ['rumeur', 'Rumeurs'],
  ['article', 'Magazines'],
  ['presse', 'Presse'],
];

export function Actualites({ depuis, article }: { depuis?: number; article?: string }) {
  const { ligue } = useJeu();
  // Ouverte depuis un message : l'article d'origine s'affiche directement.
  const [articleOuvert, setArticleOuvert] = useState(() => (article ? ligue.actualites?.find((a) => a.id === article) : undefined));
  const [filtre, setFiltre] = useEtatVue<Filtre>('filtre', depuis !== undefined ? 'jour' : 'une');
  const [nb, setNb] = useState(40);
  const presse = etatPresse(ligue);
  const liste =
    filtre === 'jour'
      ? filActualites(ligue).filter((a) => a.saison === saisonCalendrier(ligue) && a.jour >= (depuis ?? ligue.jour - 1))
      : filtre === 'une'
        ? filActualites(ligue, { importanceMin: 2 })
        : filtre === 'tout'
          ? filActualites(ligue)
          : filtre === 'moi'
            ? filActualites(ligue, { equipe: ligue.equipeJoueur })
            : filActualites(ligue, { type: filtre });
  const historique = [...presse.historique].reverse().slice(0, 8);
  const une = actuALaUne(ligue);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {articleOuvert && <Lecteur a={articleOuvert} onFermer={() => setArticleOuvert(undefined)} />}
      <span id="conference" />
      {presse.enAttente.map((c) => (
        <Conference key={c.id} c={c} />
      ))}
      {filtre === 'presse' && <ReglagesPresse />}
      {une && filtre === 'une' && <UneActus a={une} />}
      <Carte titre="Le fil de la ligue">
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
          <div className="fil-actus grille-actus">
            {liste
              .filter((a) => !(filtre === 'une' && a === une))
              .slice(0, nb)
              .map((a) => (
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
        <Carte titre="Tes dernières conférences de presse">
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

/** Le gros titre du moment, en une. */
export function UneActus({ a }: { a: Actu }) {
  const { ligue } = useJeu();
  const [lu, setLu] = useState(false);
  const eq = a.equipes[0] ? ligue.equipes.find((e) => e.id === a.equipes[0]) : undefined;
  const [c1, c2] = eq?.couleurs ?? ['#1b2335', '#f28c28'];
  return (
    <>
      {lu && <Lecteur a={a} onFermer={() => setLu(false)} />}
      <article
        className="mag-une cliquable"
        onClick={() => a.corps && setLu(true)}
        style={{ background: `linear-gradient(135deg, ${c1} 0%, ${c1}cc 45%, ${c2}88 100%)` }}
      >
        <div className="mag-bandeau">
          <span className="mag-titre-journal">À LA UNE</span>
          <span>{formaterDate(ligue, a.jour)}</span>
        </div>
        <div className="mag-une-corps">
          <div>
            <div className="mag-rubrique">
              {ICONE_ACTU[a.type]} {LIBELLE_ACTU[a.type]}
            </div>
            <h1 className="mag-gros-titre">{a.titre}</h1>
            <p className="mag-chapo">{a.texte}</p>
            {a.corps && (
              <span className="lire-plus" style={{ color: '#fff' }}>
                Lire l’article →
              </span>
            )}
          </div>
          {eq && (
            <div className="mag-une-logo">
              <Logo equipe={eq} taille={110} />
            </div>
          )}
        </div>
      </article>
    </>
  );
}

/** Qui va aux conférences de presse par défaut. */
function ReglagesPresse() {
  const { ligue, actualiser } = useJeu();
  const p = etatPresse(ligue);
  return (
    <Carte titre="Qui va en conférence de presse ?">
      <p className="sous-titre">
        Par défaut, c’est toi. Mets ton assistant pour qu’il y aille à ta place, sans conséquence. Pour un gros match précis, tu peux quand même y aller :
        bouton dans « Prochains matchs » du tableau de bord. La conférence de rentrée, c’est toujours toi.
      </p>
      <div style={{ display: 'grid', gap: 8 }}>
        {(Object.keys(LIBELLE_CONTEXTE) as ContexteReglable[]).map((k) => (
          <label key={k} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ minWidth: 220 }}>{LIBELLE_CONTEXTE[k]}</span>
            <select
              className="btn"
              value={p.reglages?.[k] ?? 'moi'}
              onChange={async (e) => {
                changerReglagePresse(ligue, k, e.target.value as 'moi' | 'assistant');
                await actualiser();
              }}
            >
              <option value="moi">J’y vais moi-même</option>
              <option value="assistant">Mon assistant y va</option>
            </select>
          </label>
        ))}
      </div>
    </Carte>
  );
}
