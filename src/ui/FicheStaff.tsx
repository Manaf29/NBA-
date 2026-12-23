import { useEffect, useState } from 'react';
import { formaterMillions } from '../moteur/contrats';
import { carriereStaff, discuterStaff, donnerDirective, humeurStaff, realisationsStaff, type SujetDiscussion } from '../moteur/profilStaff';
import { nomSaison } from '../moteur/saison';
import { DIRECTIVES, INFOS_ROLE, type MembreStaff } from '../moteur/staff';
import { Note, couleurNote, useJeu } from './commun';

/** Fiche d'un membre du staff : parcours, réalisations, consignes et discussion. */
export function FicheStaff({ membre, onFermer }: { membre: MembreStaff; onFermer: () => void }) {
  const { ligue, actualiser } = useJeu();
  const [reponses, setReponses] = useState<{ q: string; r: string }[]>([]);
  const m = ligue.staff.find((x) => x.id === membre.id) ?? membre;
  const equipe = ligue.equipes.find((e) => e.id === ligue.equipeJoueur)!;
  const [c1, c2] = equipe.couleurs;
  const carriere = carriereStaff(ligue, m);
  const real = realisationsStaff(ligue, m);
  const directives = DIRECTIVES[m.role];
  const rc = m.ancienJoueur ? ligue.reconversions?.[m.ancienJoueur] : undefined;
  const sat = m.satisfaction ?? 60;
  const initiales = m.nom
    .split(' ')
    .map((x) => x[0])
    .join('')
    .slice(0, 2);

  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && onFermer();
    window.addEventListener('keydown', echap);
    return () => window.removeEventListener('keydown', echap);
  }, [onFermer]);

  const parler = async (sujet: SujetDiscussion, question: string) => {
    const r = discuterStaff(ligue, m, sujet);
    setReponses((x) => [...x, { q: question, r: r.texte }]);
    await actualiser();
  };

  return (
    <div className="lecteur-fond" onClick={onFermer}>
      <article className="lecteur" onClick={(e) => e.stopPropagation()}>
        <header className="fs-tete" style={{ background: `linear-gradient(135deg, ${c1} 0%, ${c1}dd 55%, ${c2}99 100%)` }}>
          <div className="fs-avatar">{initiales}</div>
          <div style={{ flex: 1 }}>
            <div
              className="mag-rubrique"
              style={{ color: '#fff', background: 'rgba(0,0,0,0.3)', padding: '2px 8px', borderRadius: 4, display: 'inline-block' }}
            >
              {INFOS_ROLE[m.role].nom}
            </div>
            <h1>{m.nom}</h1>
            <div style={{ opacity: 0.9 }}>
              {m.age} ans · {m.parcours}
            </div>
          </div>
          <Note valeur={m.note} />
        </header>
        <div className="fs-corps">
          <div className="stat-cle">
            <div>
              <strong>{formaterMillions(m.salaire)}</strong>
              <span>Salaire / an</span>
            </div>
            <div>
              <strong>
                {m.annees} an{m.annees > 1 ? 's' : ''}
              </strong>
              <span>Contrat restant</span>
            </div>
            <div>
              <strong>{m.arrivee ? nomSaison(m.arrivee) : 'Avant toi'}</strong>
              <span>Arrivé au club</span>
            </div>
            <div>
              <strong style={{ color: couleurNote(40 + sat * 0.5) }}>{humeurStaff(m)}</strong>
              <span>Humeur ({sat}/100)</span>
            </div>
          </div>
          <div className="sous-titre">Son domaine : {INFOS_ROLE[m.role].effet}</div>

          <section>
            <h3>Parcours</h3>
            <div className="fs-parcours">
              {carriere.map((c, i) => (
                <div key={i}>
                  <strong>{c.de === c.a ? c.de : `${c.de}–${c.a}`}</strong> · {c.poste} · {c.club}
                </div>
              ))}
              {rc &&
                rc.historique.slice(1).map((h, i) => (
                  <div key={'r' + i}>
                    <strong>{h.saison}</strong> · {h.texte}
                  </div>
                ))}
              <div>
                <strong>{m.arrivee ?? (ligue.bilansSaisons?.[0]?.saison ?? ligue.saison) - 1}–</strong> · {INFOS_ROLE[m.role].nom} · {equipe.ville} {equipe.nom}
              </div>
            </div>
          </section>

          <section>
            <h3>Avec toi</h3>
            {real.saisons.length === 0 && real.domaine.length === 0 ? (
              <p className="sous-titre">Pas encore de saison complète ensemble.</p>
            ) : (
              <>
                {real.saisons.map((s) => (
                  <div key={s.saison}>{s.texte}</div>
                ))}
                {real.domaine.map((t, i) => (
                  <div key={i} className="sous-titre">
                    {t}
                  </div>
                ))}
              </>
            )}
          </section>

          {directives && (
            <section>
              <h3>Consigne</h3>
              <div className="fs-directives">
                {directives.map((d) => (
                  <button
                    key={d.id}
                    className={`btn ${m.directive === d.id ? 'btn-principal' : ''}`}
                    title={d.effet}
                    onClick={async () => {
                      donnerDirective(m, m.directive === d.id ? undefined : d.id);
                      setReponses((x) => [
                        ...x,
                        {
                          q: `Consigne : ${d.nom.toLowerCase()}.`,
                          r: m.directive === d.id ? '« Bien reçu, je m’y mets. »' : '« OK, je reviens à ma façon de faire. »',
                        },
                      ]);
                      await actualiser();
                    }}
                  >
                    {d.nom}
                  </button>
                ))}
              </div>
              <div className="sous-titre">{directives.find((d) => d.id === m.directive)?.effet ?? 'Pas de consigne : il fait à sa façon.'}</div>
            </section>
          )}

          <section>
            <h3>Discuter</h3>
            <div className="fs-directives" style={{ marginBottom: 10 }}>
              <button className="btn" onClick={() => parler('point', 'Fais-moi le point.')}>
                Faire le point
              </button>
              <button className="btn" onClick={() => parler('feliciter', 'Beau travail.')}>
                Le féliciter
              </button>
              <button className="btn" onClick={() => parler('recadrer', 'J’attends plus de toi.')}>
                Le recadrer
              </button>
              <button className="btn" onClick={() => parler('prolonger', 'On prolonge ?')}>
                Prolonger son contrat
              </button>
            </div>
            <div style={{ display: 'grid', gap: 8 }}>
              {reponses.map((x, i) => (
                <div key={i}>
                  <div className="sous-titre" style={{ textAlign: 'right' }}>
                    Toi : {x.q}
                  </div>
                  <div className="fs-bulle">{x.r}</div>
                </div>
              ))}
            </div>
          </section>

          <button className="btn" onClick={onFermer}>
            Fermer
          </button>
        </div>
      </article>
    </div>
  );
}
