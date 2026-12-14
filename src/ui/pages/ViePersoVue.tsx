import { useState } from 'react';
import type { Intensite } from '../../moteur/entrainement';
import { formaterDate, nomSaison } from '../../moteur/saison';
import {
  CATALOGUE,
  DESTINATIONS,
  PLAISIRS,
  PLACEMENTS,
  faireDon,
  sOffrir,
  vacancesEte,
  acheter,
  bonusBienEtre,
  cibleBienEtre,
  enVacances,
  investir,
  partirEnVacances,
  patrimoine,
  retirer,
  salaireAnnuel,
  vendre,
  viePerso,
  type TypePlacement,
} from '../../moteur/vieperso';
import { valeurPart } from '../../moteur/rachat';
import { Carte, useJeu } from '../commun';

const M = (x: number) => `${x < 0 ? '−' : ''}${(Math.abs(x) / 1e6).toFixed(2).replace('.', ',')} M$`;

export function ViePersoVue() {
  const { ligue, actualiser } = useJeu();
  const v = viePerso(ligue);
  const [erreur, setErreur] = useState<string | null>(null);
  const [montants, setMontants] = useState<Record<string, string>>({});
  const [jours, setJours] = useState<4 | 7>(4);
  const [consigne, setConsigne] = useState<Intensite>('legere');
  const [destination, setDestination] = useState('maison');
  const [don, setDon] = useState('');
  const agir = async (f: () => string | null) => {
    setErreur(f());
    await actualiser();
  };
  const bonus = bonusBienEtre(ligue);
  const comm = ligue.mode === 'commissaire';

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="deux-colonnes">
        <Carte titre="💰 Finances">
          <div className="stat-cle">
            <div>
              <strong>{M(v.argent)}</strong>
              <span>Sur ton compte</span>
            </div>
            <div>
              <strong>{M(patrimoine(v) + valeurPart(ligue))}</strong>
              <span>Patrimoine</span>
            </div>
            <div>
              <strong>{M(salaireAnnuel(ligue))}</strong>
              <span>Salaire annuel</span>
            </div>
          </div>
          <p className="sous-titre">
            {comm
              ? 'Ton salaire de commissaire (+1 M$ à chaque renouvellement de mandat) est versé en fin de saison, avec une prime du Board selon ta note : +10 % pour une bonne saison, +25 % pour une excellente.'
              : 'Ton salaire dépend de ta réputation ; il est versé en fin de saison avec les primes : objectif du proprio (+15 %), playoffs, titre, Coach ou GM de l’année.'}
          </p>
        </Carte>
        <Carte titre="🧘 Bien-être">
          <div className="jauge" style={{ width: '100%', height: 12 }}>
            <div style={{ width: `${v.bienEtre}%`, background: v.bienEtre >= 60 ? 'var(--vert)' : v.bienEtre >= 40 ? 'var(--accent)' : 'var(--rouge)' }} />
          </div>
          <p>
            <strong>{Math.round(v.bienEtre)}/100</strong>
            {!comm && (
              <>
                {' '}
                · effet sur ta motivation : <strong>{bonus > 0 ? `+${bonus}` : bonus}</strong>
              </>
            )}
          </p>
          <p className="sous-titre">
            {comm
              ? 'Les dossiers qui s’empilent et un Board mécontent t’usent ; un commissaire en forme gère mieux les crises (ton image en profite). Ton confort de vie'
              : 'Les défaites t’usent, les victoires te portent. Ton confort de vie'}{' '}
            (maison, voiture) relève le niveau vers lequel tu reviens ({Math.round(cibleBienEtre(v))}) ; les vacances te ressourcent.
          </p>
        </Carte>
      </div>

      {erreur && <div className="erreur">{erreur}</div>}

      <Carte titre="🏖️ Vacances">
        {enVacances(ligue) ? (
          <p>
            Tu es en vacances jusqu’au <strong>{formaterDate(ligue, v.vacances!.fin)}</strong>.{' '}
            {comm ? (
              'Ton chef de cabinet tient la maison : les dossiers en attente seront tranchés selon les recommandations de tes directeurs.'
            ) : (
              <>Ton staff dirige les matchs et l’entraînement (intensité {v.vacances!.entrainement === 'legere' ? 'légère' : v.vacances!.entrainement}).</>
            )}{' '}
            Simule les jours pour revenir.
          </p>
        ) : ligue.phase === 'saison' && v.vacancesPrises !== ligue.saison ? (
          <>
            <p className="sous-titre">
              {comm
                ? 'Une fois par saison, pars quelques jours : ton bien-être remonte, ton chef de cabinet tient la maison. Partir quand les propriétaires grondent ne plaira pas au Board.'
                : 'Une fois par saison, pars quelques jours : ton bien-être remonte, ton staff dirige les matchs à ta place selon tes consignes. Partir en pleine série de défaites ne plaira pas au proprio.'}
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select className="btn" value={jours} onChange={(e) => setJours(Number(e.target.value) as 4 | 7)}>
                <option value={4}>4 jours</option>
                <option value={7}>Une semaine</option>
              </select>
              <select className="btn" value={destination} onChange={(e) => setDestination(e.target.value)}>
                {DESTINATIONS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.emoji} {d.nom} {d.prix ? `(${M((d.prix * jours) / 7)})` : ''}
                  </option>
                ))}
              </select>
              {!comm && (
                <select className="btn" value={consigne} onChange={(e) => setConsigne(e.target.value as Intensite)}>
                  <option value="legere">Consigne : entraînements légers (ménager les corps)</option>
                  <option value="normale">Consigne : entraînements normaux</option>
                  <option value="intense">Consigne : entraînements intenses</option>
                </select>
              )}
              <button className="btn btn-principal" onClick={() => agir(() => partirEnVacances(ligue, jours, consigne, destination))}>
                Partir en vacances
              </button>
            </div>
          </>
        ) : ligue.phase === 'saison' ? (
          <p className="sous-titre">Tu as déjà pris tes vacances cette saison.</p>
        ) : (
          <>
            <p className="sous-titre">
              L’été, choisis où partir (deux semaines, une fois par été) : plus c’est loin et beau, plus tu reviens en forme.
              {v.vacancesEte === (ligue.phase === 'terminee' ? ligue.saison + 1 : ligue.saison) && ' Tu es déjà parti cet été.'}
            </p>
            <div className="grille-cartes" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
              {DESTINATIONS.map((d) => (
                <button
                  key={d.id}
                  className="btn"
                  style={{ textAlign: 'left', padding: 10 }}
                  disabled={v.argent < d.prix * 2 || v.vacancesEte === (ligue.phase === 'terminee' ? ligue.saison + 1 : ligue.saison)}
                  onClick={() => agir(() => vacancesEte(ligue, d.id))}
                >
                  <div style={{ fontSize: 22 }}>{d.emoji}</div>
                  <strong>{d.nom}</strong>
                  <div className="sous-titre">{d.description}</div>
                  <div className="sous-titre">
                    {d.prix ? M(d.prix * 2) : 'Gratuit'} · bien-être +{d.bienEtre}
                    {d.popularite ? ` · popularité +${d.popularite}` : ''}
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
        {(v.voyages?.length ?? 0) > 0 && (
          <p className="sous-titre">
            Derniers voyages :{' '}
            {v
              .voyages!.slice(-5)
              .reverse()
              .map(
                (x) =>
                  `${DESTINATIONS.find((d) => d.id === x.destination)?.emoji ?? ''} ${DESTINATIONS.find((d) => d.id === x.destination)?.nom ?? x.destination} (${nomSaison(x.saison)}${x.ete ? ', été' : ''})`,
              )
              .join(' · ')}
          </p>
        )}
      </Carte>

      <div className="deux-colonnes">
        <Carte titre="🎉 Petits plaisirs">
          <p className="sous-titre">Un peu de bien-être, une fois tous les 20 jours environ.</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {PLAISIRS.map((p) => (
              <button key={p.id} className="btn" onClick={() => agir(() => sOffrir(ligue, p.id))}>
                {p.emoji} {p.nom} ({(p.prix / 1000).toFixed(1).replace('.', ',')} k$, +{p.bienEtre})
              </button>
            ))}
          </div>
        </Carte>
        <Carte titre="💚 Ta fondation">
          <p className="sous-titre">
            Finance des terrains et des programmes pour les jeunes : +1 de popularité par 0,25 M$ donnés (au plus +5 par saison). Total donné : {M(v.dons ?? 0)}
            .
          </p>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input className="saisie" style={{ width: 90 }} inputMode="decimal" placeholder="0,25" value={don} onChange={(e) => setDon(e.target.value)} />
            <span>M$</span>
            <button className="btn btn-principal" onClick={() => agir(() => faireDon(ligue, Math.round(parseFloat(don.replace(',', '.')) * 1e6)))}>
              Donner
            </button>
          </div>
        </Carte>
      </div>

      <Carte titre="🛍️ Achats">
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Bien</th>
                <th>Prix</th>
                <th>Confort</th>
                <th className="masque-mobile">Popularité</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {CATALOGUE.map((b) => {
                const possede = v.biens.includes(b.id);
                return (
                  <tr key={b.id}>
                    <td className="gauche">
                      {b.emoji} {b.nom}
                    </td>
                    <td>{M(b.prix)}</td>
                    <td>+{b.confort}</td>
                    <td className="masque-mobile">{b.popularite ? `+${b.popularite}` : '–'}</td>
                    <td>
                      {possede ? (
                        <button className="btn" onClick={() => agir(() => vendre(ligue, b.id))}>
                          Revendre ({M(b.prix * 0.7)})
                        </button>
                      ) : (
                        <button className="btn" disabled={v.argent < b.prix} onClick={() => agir(() => acheter(ligue, b.id))}>
                          Acheter
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="sous-titre">Pour le confort comptent ta meilleure maison, ta meilleure voiture et tes loisirs (jusqu’à +6).</p>
      </Carte>

      <Carte titre="📈 Placements">
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Placement</th>
                <th>Investi</th>
                <th className="gauche">Montant (M$)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(Object.keys(PLACEMENTS) as TypePlacement[]).map((t) => {
                const p = v.placements.find((x) => x.type === t);
                return (
                  <tr key={t}>
                    <td className="gauche">
                      <strong>{PLACEMENTS[t].nom}</strong>
                      <div className="sous-titre">{PLACEMENTS[t].description}</div>
                    </td>
                    <td>{p ? M(p.montant) : '–'}</td>
                    <td className="gauche">
                      <input
                        className="saisie"
                        style={{ width: 80 }}
                        inputMode="decimal"
                        placeholder="0,5"
                        value={montants[t] ?? ''}
                        onChange={(e) => setMontants({ ...montants, [t]: e.target.value })}
                      />
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button
                        className="btn"
                        onClick={() => agir(() => investir(ligue, t, Math.round(parseFloat((montants[t] ?? '').replace(',', '.')) * 1e6)))}
                      >
                        Investir
                      </button>{' '}
                      {p && (
                        <button className="btn" onClick={() => agir(() => retirer(ligue, t))}>
                          Tout retirer
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="sous-titre">Les rendements tombent chaque été.</p>
      </Carte>

      {v.historique.length > 0 && (
        <Carte titre="🧾 Relevé">
          <ul className="liste-simple">
            {[...v.historique]
              .reverse()
              .slice(0, 20)
              .map((h, i) => (
                <li key={i}>
                  <span className="sous-titre">{nomSaison(h.saison)} · </span>
                  {h.libelle} : <strong style={{ color: h.montant >= 0 ? 'var(--vert)' : 'var(--rouge)' }}>{M(h.montant)}</strong>
                </li>
              ))}
          </ul>
        </Carte>
      )}
    </div>
  );
}
