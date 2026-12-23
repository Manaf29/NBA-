import { useState } from 'react';
import { INFOS_COMPETITION, MEDAILLE, drapeau, nation, type Tournoi } from '../../moteur/international';
import {
  LIBELLE_ROLE,
  accepterSelection,
  refuserSelection,
  bonusCoachSelection,
  convoquerMesJoueurs,
  etatSelection,
  joueursConvocables,
  monTournoi,
  prestigeNation,
  quitterSelection,
} from '../../moteur/selection';
import { nomSaison } from '../../moteur/saison';
import { Carte, useJeu } from '../commun';

const nomPays = (c: string) => `${drapeau(c)} ${nation(c)?.nom ?? c}`;

/** Ton poste en sélection nationale : offres, convocations (sélectionneur), parcours. */
export function SelectionVue({ tournois }: { tournois: Tournoi[] }) {
  const { ligue, actualiser } = useJeu();
  const e = etatSelection(ligue);
  const p = e.poste;
  const t = monTournoi(ligue, tournois);
  const [choix, setChoix] = useState<string[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const agir = async (f: () => string | null | void) => {
    setMessage(f() ?? null);
    await actualiser();
  };
  const eq = t && p ? t.equipes.find((x) => x.pays === p.pays) : undefined;
  const dispo = t && p?.role === 'head' ? joueursConvocables(ligue, t) : [];
  const selection = choix ?? eq?.joueurs.map((s) => s.nom) ?? [];

  return (
    <Carte titre="Ta sélection nationale">
      {p ? (
        <>
          <p>
            <strong>{nomPays(p.pays)}</strong> · {LIBELLE_ROLE[p.role]} depuis {nomSaison(p.depuis)} · prestige {prestigeNation(p.pays)}/100
          </p>
          <p className="sous-titre">
            {p.role === 'head'
              ? 'Tu choisis les 12 joueurs ; ton sens tactique et ta motivation pèsent sur les matchs.'
              : 'Tu épaules le sélectionneur : ton influence est plus faible, mais le prestige est là.'}
            {eq ? ` Effet de ton coaching : ${bonusCoachSelection(ligue, eq) >= 0 ? '+' : ''}${bonusCoachSelection(ligue, eq)} sur la force de l’équipe.` : ''}
          </p>
          {tournois.some((x) => !x.joue) && !t && <p className="sous-titre">Ta sélection n’est pas qualifiée pour les compétitions de cet été.</p>}
          {t && eq && p.role === 'head' && (
            <div>
              <h3>
                Convocations pour {INFOS_COMPETITION[t.comp].nom} {t.annee} ({selection.length}/12)
              </h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {dispo.map((s) => {
                  const pris = selection.includes(s.nom);
                  const forfait = !!s.id && eq.forfaits.includes(s.id);
                  return (
                    <button
                      key={s.nom}
                      className={`btn ${pris ? 'btn-principal' : ''}`}
                      disabled={forfait}
                      title={forfait ? 'A décliné la convocation' : undefined}
                      onClick={() => setChoix(pris ? selection.filter((x) => x !== s.nom) : selection.length < 12 ? [...selection, s.nom] : selection)}
                    >
                      {s.nom}{' '}
                      <span className="sous-titre">
                        {s.poste} · {s.general}
                        {s.id ? '' : ` · ${s.club}`}
                        {forfait ? ' · forfait' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                className="btn btn-principal"
                style={{ marginTop: 8 }}
                disabled={selection.length !== 12 || !choix}
                onClick={() => agir(() => convoquerMesJoueurs(ligue, t, selection))}
              >
                Valider ma liste de 12
              </button>{' '}
              <span className="sous-titre">Force actuelle : {eq.force}</span>
            </div>
          )}
          <button className="btn" style={{ marginTop: 8 }} onClick={() => agir(() => quitterSelection(ligue))}>
            Quitter mon poste
          </button>
        </>
      ) : (
        <p className="sous-titre">Tu n’as pas de sélection. Les fédérations t’appellent selon tes résultats récents, puis ta réputation (offres chaque été).</p>
      )}
      {e.offres.length > 0 && (
        <>
          <h3>
            Offres reçues{' '}
            {e.offres.length > 1 && (
              <button className="btn" style={{ fontSize: 12, marginLeft: 8 }} onClick={() => agir(() => refuserSelection(ligue))}>
                Tout refuser
              </button>
            )}
          </h3>
          <p className="sous-titre">Rien n’est obligatoire : tu peux diriger seulement ton club.</p>
          {e.offres.map((o) => (
            <div key={o.pays + o.role} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '4px 0' }}>
              <strong>{nomPays(o.pays)}</strong>
              <span className="sous-titre">
                {LIBELLE_ROLE[o.role]} · prestige {prestigeNation(o.pays)}/100 · {o.motif}
              </span>
              <button className="btn btn-principal" onClick={() => agir(() => accepterSelection(ligue, o.pays, o.role))}>
                Accepter
              </button>
              <button className="btn" onClick={() => agir(() => refuserSelection(ligue, o.pays, o.role))}>
                Refuser
              </button>
            </div>
          ))}
        </>
      )}
      {message && <div className="erreur">{message}</div>}
      {e.historique.length > 0 && (
        <>
          <h3>Ton parcours</h3>
          <ul className="liste-simple">
            {[...e.historique].reverse().map((h) => (
              <li key={h.annee + h.comp}>
                {MEDAILLE[h.rang] ?? ''} {INFOS_COMPETITION[h.comp].nom} {h.annee} · {nomPays(h.pays)} ({h.role === 'head' ? 'sélectionneur' : 'assistant'}) :{' '}
                <strong>{h.rang}e</strong> <span className="sous-titre">(attendu {h.attendu}e)</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {e.anciens.length > 0 && (
        <p className="sous-titre">Anciens postes : {e.anciens.map((a) => `${nomPays(a.pays)} ${a.de}-${a.a} (${a.raison.toLowerCase()})`).join(' · ')}</p>
      )}
    </Carte>
  );
}
