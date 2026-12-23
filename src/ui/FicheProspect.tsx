import { useState } from 'react';
import { comparaisonProspect, MEDIA_DRAFT, POTENTIEL_MAX_ROOKIE, statsProspect, vueRecruteurs, type ClasseDraft, type Prospect } from '../moteur/draft';
import { articlesProspect, buzzProspect, forcesFaiblesses, niveauBuzz, rangsProspect } from '../moteur/prospectsMedias';
import { detectionEffective } from '../moteur/staff';
import { formaterDate, nomSaison } from '../moteur/saison';
import type { Actu } from '../moteur/actualites';
import { couleurNote, useJeu } from './commun';
import { Lecteur } from './Lecteur';
import { nomPays } from './pages/FicheJoueur';

const ORIGINE: Record<Prospect['origine'], string> = {
  college: 'Université',
  international: 'International',
  prepa: 'Lycée / prépa',
};
const f1 = (x: number) => x.toFixed(1).replace('.', ',');

export function Fourchette({ centre, largeur }: { centre: number; largeur: number }) {
  // Un rookie ne dépasse jamais 95 : la fourchette s'arrête là.
  const haut = Math.min(POTENTIEL_MAX_ROOKIE, Math.max(40, Math.round(centre - largeur / 2)) + largeur);
  const bas = Math.max(40, Math.min(haut - 2, Math.round(centre - largeur / 2)));
  const c = couleurNote(centre);
  return (
    <span className="note" style={{ color: c, background: `${c}22`, whiteSpace: 'nowrap' }}>
      {bas}-{haut}
    </span>
  );
}

/** La cote médiatique en petites flammes. */
export function Buzz({ valeur }: { valeur: number }) {
  return (
    <span title={`Cote médiatique : ${valeur}/100 · ${niveauBuzz(valeur)}`} style={{ whiteSpace: 'nowrap' }}>
      {valeur >= 30 ? (
        <span style={{ color: 'var(--accent)', letterSpacing: 1 }}>{valeur >= 80 ? '●●●' : valeur >= 55 ? '●●' : '●'}</span>
      ) : (
        <span className="sous-titre">·</span>
      )}
    </span>
  );
}

/** Le nom d'un prospect, cliquable : ouvre son portrait complet. */
export function NomProspect({ p, c }: { p: Prospect; c?: ClasseDraft }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button className="btn-lien lien-nom" style={{ fontWeight: 700 }} onClick={() => setOuvert(true)}>
        {p.joueur.nom}
      </button>
      {ouvert && <FicheProspect p={p} c={c} onFermer={() => setOuvert(false)} />}
    </>
  );
}

/** Portrait complet d'un prospect : identité, saison, estimations, évolution au big board, couverture médiatique. */
export function FicheProspect({ p, c, onFermer }: { p: Prospect; c?: ClasseDraft; onFermer: () => void }) {
  const { ligue } = useJeu();
  const [lu, setLu] = useState<Actu | null>(null);
  const j = p.joueur;
  const classe = c ?? (ligue.classeDraft?.saison === ligue.saison ? ligue.classeDraft : undefined);
  const st = statsProspect(ligue, p);
  const vue = vueRecruteurs(p, detectionEffective(ligue, 'recruteur'));
  const { forces, faiblesses } = forcesFaiblesses(p);
  const rangs = classe ? rangsProspect(classe, j.id) : [];
  const buzz = classe ? buzzProspect(ligue, classe, p) : null;
  const articles = articlesProspect(ligue, j.id);
  if (lu) return <Lecteur a={lu} onFermer={() => setLu(null)} />;
  return (
    <div className="lecteur-fond" onClick={onFermer}>
      <article className="lecteur" onClick={(e) => e.stopPropagation()}>
        <header
          className="lecteur-tete"
          style={{
            background: 'linear-gradient(135deg, #1d2b4f 0%, #33467a 60%, #c8102e99 100%)',
          }}
        >
          <div className="mag-rubrique">Prospect · draft {ligue.saison}</div>
          <h2 style={{ margin: '4px 0' }}>{j.nom}</h2>
          <div style={{ opacity: 0.85 }}>
            {j.poste} · {j.age} ans · {(j.taille / 100).toFixed(2).replace('.', ',')} m · {nomPays(j.pays ?? 'US')} · {ORIGINE[p.origine]} · {j.formation}
          </div>
        </header>
        <div className="lecteur-corps">
          <div className="grille-prospect">
            <div>
              <div className="sous-titre">Big board {MEDIA_DRAFT}</div>
              <strong style={{ fontSize: '1.4em' }}>n°{p.rangExperts}</strong>
            </div>
            {buzz !== null && (
              <div>
                <div className="sous-titre">Cote médiatique</div>
                <strong>{buzz}/100</strong> <Buzz valeur={buzz} />
                <div className="sous-titre">{niveauBuzz(buzz)}</div>
              </div>
            )}
            <div>
              <div className="sous-titre">Experts (note / pot.)</div>
              <Fourchette centre={p.noteVue} largeur={4} /> / <Fourchette centre={p.potVue} largeur={8} />
            </div>
            <div>
              <div className="sous-titre">Tes recruteurs</div>
              <Fourchette centre={vue.note} largeur={vue.largeurNote} /> / <Fourchette centre={vue.pot} largeur={vue.largeurPot} />
            </div>
          </div>
          <p>
            <strong>Sa saison :</strong>{' '}
            {st.mj
              ? `${st.mj} matchs, ${f1(st.pts)} pts, ${f1(st.reb)} rbd, ${f1(st.ast)} pd, ${Math.round(st.pct * 100)} % au tir.`
              : 'pas encore de match officiel.'}
          </p>
          <p>
            <strong>Il rappelle :</strong> {comparaisonProspect(ligue, p)}
          </p>
          <p>
            <strong>Points forts :</strong> {forces.join(', ')}
            <br />
            <strong>À travailler :</strong> {faiblesses.join(', ')}
          </p>
          {rangs.length > 1 && (
            <p>
              <strong>Son classement semaine après semaine :</strong>{' '}
              <span className="sous-titre" style={{ overflowWrap: 'anywhere' }}>
                {rangs.slice(-12).join(' → ')}
              </span>
              {rangs[0] !== p.rangExperts && (
                <span
                  style={{
                    display: 'block',
                    color: rangs[0] > p.rangExperts ? 'var(--vert)' : 'var(--rouge)',
                    fontWeight: 700,
                  }}
                >
                  {' '}
                  ({rangs[0] > p.rangExperts ? '▲' : '▼'}
                  {Math.abs(rangs[0] - p.rangExperts)} depuis le début de saison)
                </span>
              )}
            </p>
          )}
          <h3 style={{ marginBottom: 6 }}>Dans les médias ({articles.length})</h3>
          {articles.length === 0 ? (
            <p className="sous-titre">Aucun article pour l’instant : les médias s’intéressent d’abord aux prospects du haut du big board.</p>
          ) : (
            <ul className="liste-articles-prospect">
              {articles.slice(0, 12).map((a) => (
                <li key={a.id}>
                  <button className="btn-lien" onClick={() => (a.corps ? setLu(a) : undefined)} disabled={!a.corps}>
                    {a.titre}
                  </button>
                  <span className="sous-titre">
                    {' '}
                    · {a.media} · {a.saison === ligue.saison ? formaterDate(ligue, a.jour, true) : nomSaison(a.saison)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="sous-titre">Les notes sont des estimations : sa vraie note ne se révèle qu’une fois dans la ligue.</p>
          <button className="btn" onClick={onFermer}>
            Fermer
          </button>
        </div>
      </article>
    </div>
  );
}
