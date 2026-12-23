import { LIGUE } from '../../moteur/marque';
// Mode Commissaire : audiences TV et popularité des équipes, droits TV (diffuseurs, contrats, appels d'offres).
import { useMemo, useState } from 'react';
import { audiencesDe, millions } from '../../moteur/audiences';
import {
  DIFFUSEURS,
  MARCHES,
  ORDRE_MARCHES,
  couverture,
  diffuseur,
  lancerAppelOffres,
  libelleSatisfaction,
  moyenneContrat,
  ratioContrat,
  totalTV,
  tvDe,
  type ContratTV,
} from '../../moteur/droitsTV';
import { formaterDate, nomSaison } from '../../moteur/saison';
import { siegeDe } from '../../moteur/siege';
import { Carte, NomEquipe, useJeu } from '../commun';

const JOURS = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
const couleur = (v: number) => (v >= 62 ? 'var(--vert)' : v >= 40 ? 'var(--accent)' : 'var(--rouge)');
const ms = (m: number) => `${m.toLocaleString('fr-FR')} M$`;

function Jauge({ valeur }: { valeur: number }) {
  return (
    <div className="siege-jauge" style={{ minWidth: 60 }}>
      <div style={{ width: `${Math.max(2, Math.min(100, valeur))}%`, background: couleur(valeur) }} />
    </div>
  );
}

type Tri = 'pop' | 'moy' | 'nat' | 'tendance' | 'meilleure';

/** Audiences et popularité des équipes. */
export function Audiences() {
  const { ligue, aller, version } = useJeu();
  const a = audiencesDe(ligue);
  const [tri, setTri] = useState<Tri>('pop');
  const encours = a.saison === ligue.saison;
  const lignes = useMemo(
    () =>
      ligue.equipes
        .map((e) => {
          const l = encours ? a.parEquipe[e.id] : undefined;
          const pop = a.popularite[e.id] ?? 50;
          return {
            id: e.id,
            pop,
            tendance: pop - (a.debut[e.id] ?? pop),
            base: a.base[e.id] ?? pop,
            moy: l && l.matchs ? l.total / l.matchs : 0,
            nat: l?.nationaux ?? 0,
            moyNat: l && l.nationaux ? l.totalNationaux / l.nationaux : 0,
            meilleure: l?.meilleure ?? 0,
          };
        })
        .sort((x, y) =>
          tri === 'pop'
            ? y.pop - x.pop
            : tri === 'moy'
              ? y.moy - x.moy
              : tri === 'nat'
                ? y.nat - x.nat
                : tri === 'tendance'
                  ? y.tendance - x.tendance
                  : y.meilleure - x.meilleure,
        ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version, tri],
  );
  const th = (t: Tri, libelle: string, classe = '') => (
    <th className={`triable ${tri === t ? 'trie' : ''} ${classe}`} onClick={() => setTri(t)}>
      {libelle}
    </th>
  );
  const moyNat = encours && a.nationaux.matchs ? a.nationaux.total / a.nationaux.matchs : 0;
  const moyTous = encours && a.tous.matchs ? a.tous.total / a.tous.matchs : 0;
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <p className="sous-titre" style={{ margin: 0 }}>
        Chaque soir, les chaînes nationales prennent les plus belles affiches (selon les soirées de leur contrat) ; les autres matchs passent sur les chaînes
        locales et le League Pass. L’audience dépend de la popularité des deux équipes, des stars, des bilans, des rivalités, du suspense et de la chaîne. La
        popularité suit les résultats, les stars et la base de fans, qui se construit lentement (les titres comptent).
      </p>
      <div className="siege-indicateurs">
        <div className="siege-indicateur">
          <div className="sous-titre">📺 Moyenne nationale ({nomSaison(ligue.saison)})</div>
          <div className="siege-valeur">{moyNat ? millions(moyNat) : '—'}</div>
          <div className="sous-titre">
            saison régulière · {encours ? a.nationaux.matchs : 0} matchs · la norme {LIGUE} : ~1,5 M
          </div>
        </div>
        <div className="siege-indicateur">
          <div className="sous-titre">📡 Tous les matchs</div>
          <div className="siege-valeur">{moyTous ? millions(moyTous) : '—'}</div>
          <div className="sous-titre">chaînes locales comprises</div>
        </div>
        <div className="siege-indicateur">
          <div className="sous-titre">🏆 Finales {LIGUE}</div>
          <div className="siege-valeur">{encours && a.finales.matchs ? millions(a.finales.total / a.finales.matchs) : '—'}</div>
          <div className="sous-titre">moyenne par match</div>
        </div>
      </div>
      <Carte titre="⭐ Popularité et audiences des équipes">
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th className="gauche">Équipe</th>
                {th('pop', 'Popularité')}
                {th('tendance', 'Tendance')}
                <th className="masque-mobile" title="Base de fans : ce vers quoi la popularité revient">
                  Base
                </th>
                {th('moy', 'Audience moy.')}
                {th('nat', 'Matchs nat.', 'masque-mobile')}
                <th className="masque-mobile">Moy. nat.</th>
                {th('meilleure', 'Record', 'masque-mobile')}
              </tr>
            </thead>
            <tbody>
              {lignes.map((l, i) => (
                <tr key={l.id}>
                  <td>{i + 1}</td>
                  <td className="gauche">
                    <NomEquipe id={l.id} court />
                  </td>
                  <td>
                    <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                      <strong style={{ color: couleur(l.pop) }}>{Math.round(l.pop)}</strong>
                      <Jauge valeur={l.pop} />
                    </span>
                  </td>
                  <td style={{ color: l.tendance >= 0.5 ? 'var(--vert)' : l.tendance <= -0.5 ? 'var(--rouge)' : undefined }}>
                    {Math.abs(l.tendance) < 0.5 ? '=' : `${l.tendance > 0 ? '▲ +' : '▼ '}${l.tendance.toFixed(1).replace('.', ',')}`}
                  </td>
                  <td className="masque-mobile">{Math.round(l.base)}</td>
                  <td>{l.moy ? millions(l.moy) : '—'}</td>
                  <td className="masque-mobile">{l.nat}</td>
                  <td className="masque-mobile">{l.moyNat ? millions(l.moyNat) : '—'}</td>
                  <td className="masque-mobile">{l.meilleure ? millions(l.meilleure) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Carte>
      <Carte titre="🔥 Les plus grosses audiences de la saison">
        {(!encours || !a.top.length) && <p className="sous-titre">Pas encore de match cette saison.</p>}
        {encours && a.top.length > 0 && (
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th className="gauche">Match</th>
                  <th className="gauche masque-mobile">Date</th>
                  <th className="gauche">Chaîne</th>
                  <th>Audience</th>
                </tr>
              </thead>
              <tbody>
                {a.top.slice(0, 15).map((m, i) => (
                  <tr key={m.id} className="cliquable" onClick={() => ligue.resultats[m.id] && aller({ page: 'match', id: m.id })}>
                    <td>{i + 1}</td>
                    <td className="gauche">
                      <NomEquipe id={m.exterieur} court lien={false} /> @ <NomEquipe id={m.domicile} court lien={false} />
                      {m.phase === 'playoffs' ? ' 🏆' : m.noel ? ' 🎄' : m.phase === 'playin' ? ' (play-in)' : ''}
                    </td>
                    <td className="gauche masque-mobile">{formaterDate(ligue, m.jour, true)}</td>
                    <td className="gauche">{m.chaine}</td>
                    <td>
                      <strong>{millions(m.audience)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Carte>
      {a.historique.length > 0 && (
        <Carte titre="📈 Saison après saison">
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Saison</th>
                  <th>Moy. nationale</th>
                  <th>Tous les matchs</th>
                  <th>Finales {LIGUE}</th>
                </tr>
              </thead>
              <tbody>
                {[...a.historique].reverse().map((h) => (
                  <tr key={h.saison}>
                    <td className="gauche">{nomSaison(h.saison)}</td>
                    <td>{millions(h.moyenneNationale)}</td>
                    <td>{millions(h.moyenneGenerale)}</td>
                    <td>{h.finales ? millions(h.finales) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Carte>
      )}
    </div>
  );
}

function Grille({ c }: { c: ContratTV }) {
  const d = diffuseur(c.diffuseur);
  const items = (c.grille ?? []).map(
    (g) =>
      `${JOURS[g.jour]} ×${g.n}${g.type === 'premium' ? ` (${d.chainePremium ?? d.chaine})` : g.type === 'streaming' ? ` (${d.chaineStreaming ?? d.chaine})` : ''}`,
  );
  if (c.noel) items.push('Noël 🎄');
  if (c.playin) items.push('Play-in');
  if (c.playoffs) items.push('Playoffs (1er et 2e tours)');
  if (c.finaleConf) items.push('Une finale de conférence');
  if (c.finales) items.push(`Finales ${LIGUE} 🏆`);
  return <span>{items.join(' · ') || '—'}</span>;
}

function BoutonAppel({ marche, contrat }: { marche: ContratTV['marche']; contrat?: ContratTV }) {
  const { ligue, actualiser, aller } = useJeu();
  const [msg, setMsg] = useState<string | null>(null);
  const reste = contrat ? contrat.fin - ligue.saison : 0;
  if (contrat?.suivant) return null;
  if (contrat && reste > 1) return null;
  return (
    <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
      <button
        className="btn btn-principal"
        onClick={async () => {
          const err = lancerAppelOffres(ligue, marche, contrat?.id);
          setMsg(err);
          await actualiser();
          if (!err) aller({ page: 'dossiers' });
        }}
      >
        📣 Lancer un appel d’offres
      </button>
      {msg && <span className="sous-titre">{msg}</span>}
    </span>
  );
}

/** Droits TV : les contrats, les diffuseurs, les appels d'offres. */
export function DroitsTV() {
  const { ligue } = useJeu();
  const tv = tvDe(ligue);
  const siege = siegeDe(ligue);
  const us = tv.contrats.filter((c) => c.marche === 'us');
  const inter = tv.contrats.filter((c) => c.marche !== 'us').sort((a, b) => b.montant - a.montant);
  const total = totalTV(ligue);
  const totalUS = us.reduce((s, c) => s + c.montant, 0);
  const libres = ORDRE_MARCHES.filter((m) => m !== 'us' && !tv.contrats.some((c) => c.marche === m));
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="siege-indicateurs">
        <div className="siege-indicateur">
          <div className="sous-titre">💰 Droits TV par an</div>
          <div className="siege-valeur">{(total / 1000).toFixed(2).replace('.', ',')} G$</div>
          <div className="sous-titre">{Math.round((total / siege.revenus) * 100)} % des revenus de la ligue</div>
        </div>
        <div className="siege-indicateur">
          <div className="sous-titre">🇺🇸 Contrats nationaux</div>
          <div className="siege-valeur">{(totalUS / 1000).toFixed(2).replace('.', ',')} G$</div>
          <div className="sous-titre">{us.length} diffuseurs</div>
        </div>
        <div className="siege-indicateur">
          <div className="sous-titre">🌍 International</div>
          <div className="siege-valeur">{ms(total - totalUS)}</div>
          <div className="sous-titre">couverture des marchés : {Math.round(couverture(ligue) * 100)} %</div>
        </div>
      </div>
      <p className="sous-titre" style={{ margin: 0 }}>
        Chaque diffuseur juge ses audiences par rapport à ce qu’il attendait de ses soirées. Ravi, il propose de prolonger plus cher ; furieux, il réclame une
        baisse, et aux États-Unis il peut même activer sa clause de sortie. Les contrats se renégocient pendant leur dernière saison (ou un an avant, à ta
        demande) : ton département des médias t’apporte alors les offres.
      </p>
      <h3 style={{ margin: '4px 0 0' }}>🇺🇸 Les diffuseurs nationaux</h3>
      <div className="grille">
        {us.map((c) => {
          const d = diffuseur(c.diffuseur);
          return (
            <Carte key={c.id} titre={`${d.icone} ${d.nom}`}>
              <div className="sous-titre">{c.lot}</div>
              <div style={{ fontSize: 22, fontWeight: 700, margin: '4px 0' }}>
                {ms(c.montant)} <small className="sous-titre">par an, jusqu’en {c.fin}</small>
              </div>
              <div className="sous-titre" style={{ marginBottom: 6 }}>
                <Grille c={c} />
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <span>
                  Satisfaction : <strong style={{ color: couleur(c.satisfaction) }}>{Math.round(c.satisfaction)}</strong> ({libelleSatisfaction(c.satisfaction)}
                  )
                </span>
                <Jauge valeur={c.satisfaction} />
              </div>
              {c.matchs > 0 && tv.saison === ligue.saison && (
                <div className="sous-titre">
                  Cette saison : {millions(moyenneContrat(c))} en moyenne sur {c.matchs} matchs, {Math.round(ratioContrat(c) * 100)} % de l’objectif.
                </div>
              )}
              {c.sortie && <div style={{ color: 'var(--rouge)' }}>⚠️ Clause de sortie activée : il part après la saison {c.fin}.</div>}
              {c.suivant && (
                <div style={{ color: 'var(--vert)' }}>
                  ✅ Déjà signé : {diffuseur(c.suivant.diffuseur).nom}, {ms(c.suivant.montant)} par an jusqu’en {c.suivant.fin}.
                </div>
              )}
              <div style={{ marginTop: 6 }}>
                <BoutonAppel marche="us" contrat={c} />
              </div>
            </Carte>
          );
        })}
      </div>
      <Carte titre="🌍 Les contrats internationaux">
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Marché</th>
                <th className="gauche">Diffuseur</th>
                <th>Montant</th>
                <th>Fin</th>
                <th>Satisfaction</th>
                <th className="gauche">Suite</th>
              </tr>
            </thead>
            <tbody>
              {inter.map((c) => {
                const d = diffuseur(c.diffuseur);
                return (
                  <tr key={c.id}>
                    <td className="gauche">
                      {MARCHES[c.marche].drapeau} {MARCHES[c.marche].nom}
                    </td>
                    <td className="gauche">
                      {d.icone} {d.nom}
                      {c.exclusif ? ' (exclusif)' : ''}
                    </td>
                    <td>{ms(c.montant)}</td>
                    <td>{c.fin}</td>
                    <td style={{ color: couleur(c.satisfaction) }}>
                      {Math.round(c.satisfaction)} <span className="sous-titre">{libelleSatisfaction(c.satisfaction)}</span>
                    </td>
                    <td className="gauche">
                      {c.suivant ? (
                        <span style={{ color: 'var(--vert)' }}>
                          {diffuseur(c.suivant.diffuseur).nom} : {ms(c.suivant.montant)} jusqu’en {c.suivant.fin}
                        </span>
                      ) : (
                        <BoutonAppel marche={c.marche} contrat={c} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Carte>
      {libres.length > 0 && (
        <Carte titre="🗺️ Marchés sans diffuseur (League Pass seulement)">
          <p className="sous-titre" style={{ marginTop: 0 }}>
            Ces pays ne voient la {LIGUE} que sur le League Pass. Un contrat rapporte de l’argent tout de suite et fait grimper la popularité mondiale.
          </p>
          {libres.map((m) => (
            <div key={m} className="siege-ligne" style={{ cursor: 'default' }}>
              <span>
                {MARCHES[m].drapeau} <strong>{MARCHES[m].nom}</strong>{' '}
                <span className="sous-titre">
                  · valeur estimée ~{ms(MARCHES[m].valeur)} par an · candidats possibles :{' '}
                  {DIFFUSEURS.filter((d) => d.marches.includes(m))
                    .map((d) => d.nom)
                    .join(', ')}
                </span>
              </span>
              <BoutonAppel marche={m} />
            </div>
          ))}
        </Carte>
      )}
      {tv.archives.length > 0 && (
        <Carte titre="🗄️ Contrats terminés">
          <ul className="liste-simple">
            {[...tv.archives].reverse().map((x, i) => (
              <li key={i}>
                {MARCHES[x.marche].drapeau} {x.lot} : {diffuseur(x.diffuseur).nom}, {ms(x.montant)} par an ({x.debut}-{x.fin})
              </li>
            ))}
          </ul>
        </Carte>
      )}
    </div>
  );
}
