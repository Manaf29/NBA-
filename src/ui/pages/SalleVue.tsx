import { LIGUE } from '../../moteur/marque';
import { useState } from 'react';
import { formaterMillions, masseSalariale, seuilsCap, taxeDeLuxe } from '../../moteur/contrats';
import { finances } from '../../moteur/proprio';
import { hacher } from '../../moteur/rng';
import {
  LIBELLE_PRIX,
  LIBELLE_STANDING,
  VILLES_CANDIDATES,
  annulerProjet,
  avisProprio,
  billetterieSaison,
  prixMoyen,
  changerPrix,
  chanceDemenagement,
  coutNouvelleSalle,
  coutRenovation,
  demanderDemenagement,
  lancerNouvelleSalle,
  lancerRenovation,
  offresNaming,
  projetEnCours,
  refuserNaming,
  legendesPourSalle,
  nommerSalleLegende,
  renommagePossible,
  rouvrirAuxSponsors,
  signerNaming,
  salleDe,
  soutienPopulaire,
  type PolitiquePrix,
  type ProjetSalle,
} from '../../moteur/salles';
import { effectif, equipeParId, nomSaison } from '../../moteur/saison';
import { LIBELLE_PERSONNALITE, libelleObjectif } from '../../moteur/proprio';
import { Avatar } from '../commun';
import { Jauge, Ligne, Panneau } from '../panneau';
import { Carte, Logo, nomComplet, useJeu } from '../commun';
import { PhotoSalle } from '../PhotoSalle';

const nb = (x: number) => Math.round(x).toLocaleString('fr-FR');
const pc = (x: number) => `${Math.round(x * 100)} %`;
const milliards = (x: number) => (x >= 1e9 ? `${(x / 1e9).toFixed(2).replace('.', ',')} Md$` : formaterMillions(x));

const LIBELLE_TYPE: Record<ProjetSalle['type'], string> = {
  renovation: 'Rénovation légère',
  renovationLourde: 'Grands travaux',
  nouvelle: 'Nouvelle salle',
  demenagement: 'Déménagement',
};
const LIBELLE_STATUT: Record<ProjetSalle['statut'], string> = {
  vote: 'Vote des habitants à venir',
  demande: `En attente du vote de la ${LIGUE} (fin de saison)`,
  chantier: 'Chantier en cours',
  livre: 'Terminé',
  refuse: 'Refusé / abandonné',
};

const SPONSORS = ['Nova Bank', 'Apex Mobile', 'Summit Energy', 'Pulse Airlines', 'Orbit Tech', 'Atlas Assurances', 'Horizon Motors', 'Crest Health'];

export function SalleVue({ id: idInitial }: { id?: string }) {
  const { ligue, actualiser } = useJeu();
  const moi = ligue.equipeJoueur;
  const [id, setId] = useState(idInitial ?? moi);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const equipe = equipeParId(ligue, id);
  const s = salleDe(ligue, id);
  const b = billetterieSaison(ligue, id);
  const c = s.courante.saison === ligue.saison ? s.courante : null;
  const chezMoi = id === moi;
  const resultat = (r: { ok: boolean; message: string }) => {
    setMessage({ ok: r.ok, texte: r.message });
    return actualiser();
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <select value={id} onChange={(e) => setId(e.target.value)}>
          {[...ligue.equipes]
            .sort((a, b) => a.ville.localeCompare(b.ville))
            .map((e) => (
              <option key={e.id} value={e.id}>
                {e.ville} {e.nom} — {salleDe(ligue, e.id).nom}
              </option>
            ))}
        </select>
        {!chezMoi && (
          <button className="btn" onClick={() => setId(moi)}>
            Ma salle
          </button>
        )}
      </div>

      {chezMoi && <ClubResume />}

      {!chezMoi && (
        <>
          <div className="salle-hero">
            <PhotoSalle wiki={s.wiki} nom={s.nom} couleurs={equipe.couleurs} hauteur={260} />
            <div className="salle-hero-texte">
              <Logo equipe={equipe} taille={46} />
              <div>
                <h1 style={{ margin: 0 }}>{s.nom}</h1>
                <div className="sous-titre" style={{ color: '#e8ecf5' }}>
                  {s.ville} · domicile des {nomComplet(equipe)} · ouverte en {s.ouverture}
                </div>
              </div>
            </div>
          </div>

          <div className="deux-colonnes">
            <Carte titre="La salle">
              <div className="stat-cle">
                <div>
                  <strong>{nb(s.capacite)}</strong>
                  <span>Places</span>
                </div>
                <div>
                  <strong>{'★'.repeat(s.standing)}</strong>
                  <span>{LIBELLE_STANDING[s.standing]}</span>
                </div>
                <div>
                  <strong>{ligue.saison - s.ouverture} ans</strong>
                  <span>Âge</span>
                </div>
                <div>
                  <strong>{s.naming ? formaterMillions(s.naming * 1e6) : '–'}</strong>
                  <span>Droits de nom / an</span>
                </div>
              </div>
              <div className="sous-titre">État général : {s.etat}/100</div>
              <div className="jauge-avis">
                <div style={{ width: `${s.etat}%`, background: s.etat >= 70 ? 'var(--vert)' : s.etat >= 45 ? 'var(--accent)' : 'var(--rouge)' }} />
              </div>
              <p className="sous-titre">
                Le confort (loges, écrans, sièges) et l’état de la salle attirent le public et font monter le prix moyen payé. Une vieille salle coûte plus cher
                à entretenir.
              </p>
            </Carte>

            <Carte titre={`Affluence ${nomSaison(ligue.saison)}`}>
              <div className="stat-cle">
                <div>
                  <strong>{c?.matchs ?? 0}</strong>
                  <span>Matchs à domicile</span>
                </div>
                <div>
                  <strong>{c && c.matchs ? nb(c.spectateurs / c.matchs) : '–'}</strong>
                  <span>Spectateurs / match</span>
                </div>
                <div>
                  <strong>{pc(b.remplissage)}</strong>
                  <span>Remplissage{c?.matchs ? '' : ' (prévu)'}</span>
                </div>
                <div>
                  <strong>{c?.complets ?? 0}</strong>
                  <span>Guichets fermés</span>
                </div>
              </div>
              <div className="jauge-avis">
                <div
                  style={{
                    width: `${Math.round(b.remplissage * 100)}%`,
                    background: b.remplissage >= 0.95 ? 'var(--vert)' : b.remplissage >= 0.85 ? 'var(--accent)' : 'var(--rouge)',
                  }}
                />
              </div>
              <div className="sous-titre">
                Billetterie encaissée : <strong>{formaterMillions(b.encaisse)}</strong> · prévue sur la saison : <strong>{formaterMillions(b.prevue)}</strong>
              </div>
              <p className="sous-titre">
                Le public vient quand l’équipe gagne, quand il y a des stars, et si les billets ne sont pas trop chers. Les playoffs remplissent tout.
              </p>
            </Carte>
          </div>
        </>
      )}

      {chezMoi && (
        <div id="droits-nom">
          <DroitsDeNom />
        </div>
      )}

      {chezMoi && <FinancesClub />}

      <div id="projets-salle" />
      {chezMoi && <Projets onResultat={resultat} message={message} />}

      {(ligue.salles?.projets ?? []).filter((p) => p.equipeId === id).length > 0 && (
        <Carte titre="Projets de la salle">
          {(ligue.salles?.projets ?? [])
            .filter((p) => p.equipeId === id)
            .reverse()
            .map((p) => (
              <div key={p.id} className="projet-ligne">
                <div>
                  <strong>{LIBELLE_TYPE[p.type]}</strong>
                  {p.type === 'demenagement' ? ` vers ${p.ville}` : ` · ${p.nom}`}{' '}
                  <span className={`badge ${p.statut === 'refuse' ? 'rouge' : ''}`}>{LIBELLE_STATUT[p.statut]}</span>
                </div>
                <div className="sous-titre">
                  Lancé en {nomSaison(p.lance)}
                  {p.statut === 'chantier' && ` · livraison pour ${nomSaison(p.livraison)}`}
                  {p.cout > 0 && ` · coût ${milliards(p.cout)}`}
                  {p.partPublique > 0 && ` · ${Math.round(p.partPublique * 100)} % payés par la ville`}
                  {p.vote?.pour !== undefined && ` · vote : ${Math.round(p.vote.pour * 100)} % de oui`}
                </div>
                {p.journal.map((t, i) => (
                  <div key={i} className="sous-titre">
                    — {t}
                  </div>
                ))}
              </div>
            ))}
        </Carte>
      )}

      {(s.historique.length > 0 || s.anciennes.length > 0) && (
        <Carte titre="Historique">
          {s.historique.length > 0 && (
            <div className="table-defile">
              <table>
                <thead>
                  <tr>
                    <th className="gauche">Saison</th>
                    <th>Matchs</th>
                    <th>Spectateurs / match</th>
                    <th>Remplissage</th>
                    <th>Guichets fermés</th>
                    <th>Billetterie</th>
                  </tr>
                </thead>
                <tbody>
                  {[...s.historique].reverse().map((h) => (
                    <tr key={h.saison}>
                      <td className="gauche">{nomSaison(h.saison)}</td>
                      <td>{h.matchs}</td>
                      <td>{nb(h.spectateurs / h.matchs)}</td>
                      <td>{pc(h.spectateurs / h.matchs / s.capacite)}</td>
                      <td>{h.complets}</td>
                      <td>{formaterMillions(h.recette)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {s.anciennes.map((a) => (
            <div key={a.nom + a.a} className="sous-titre">
              Ancienne salle : <strong>{a.nom}</strong> ({a.ville}, {a.de}–{a.a + 1})
            </div>
          ))}
        </Carte>
      )}

      <SallesLigue onChoisir={setId} />
    </div>
  );
}

function FinancesClub() {
  const { ligue } = useJeu();
  const f = finances(ligue, 0, 0);
  const lignes: [string, number][] = [
    ['Billetterie', f.billetterie],
    ['Sponsors et droits de nom', f.sponsors],
    ['Droits TV', f.tv],
    ['Boutique et maillots', f.boutique],
  ];
  const depenses: [string, number][] = [
    ['Salaires des joueurs', f.salaires],
    ['Taxe de luxe', f.taxe],
    ['Staff', f.staff],
    ['Salle (entretien, travaux)', f.salle],
  ];
  const max = Math.max(...lignes.map((x) => x[1]), ...depenses.map((x) => x[1]));
  const barre = (n: string, v: number, couleur: string) => (
    <div key={n} className="fin-ligne">
      <span>{n}</span>
      <div className="fin-barre">
        <div style={{ width: `${(v / max) * 100}%`, background: couleur }} />
      </div>
      <strong>{formaterMillions(v)}</strong>
    </div>
  );
  return (
    <Carte titre="Finances du club (estimation de la saison)">
      <div className="deux-colonnes">
        <div>
          <h3 className="fin-titre">Revenus · {formaterMillions(f.revenus)}</h3>
          {lignes.map(([n, v]) => barre(n, v, 'var(--vert)'))}
        </div>
        <div>
          <h3 className="fin-titre">Dépenses · {formaterMillions(f.salaires + f.taxe + f.staff + f.salle)}</h3>
          {depenses.map(([n, v]) => barre(n, v, 'var(--rouge)'))}
        </div>
      </div>
      <p style={{ fontSize: 18, margin: '10px 0 4px' }}>
        Résultat prévu : <strong style={{ color: f.resultat >= 0 ? 'var(--vert)' : 'var(--rouge)' }}>{formaterMillions(f.resultat)}</strong>
      </p>
      <p className="sous-titre">
        Le directeur marketing fait monter les sponsors et la billetterie ; le directeur financier gère le budget et l’avis du proprio sur tes projets.
        Donne-leur des consignes depuis la page Staff.
      </p>
    </Carte>
  );
}

function Projets({
  onResultat,
  message,
}: {
  onResultat: (r: { ok: boolean; message: string }) => Promise<void>;
  message: { ok: boolean; texte: string } | null;
}) {
  const { ligue, actualiser } = useJeu();
  const moi = ligue.equipeJoueur;
  const equipe = equipeParId(ligue, moi);
  const s = salleDe(ligue, moi);
  const enCours = projetEnCours(ligue);
  const [mode, setMode] = useState<'renovation' | 'nouvelle' | 'demenagement' | null>(null);
  const [capacite, setCapacite] = useState(18500);
  const [emplacement, setEmplacement] = useState<'centre' | 'peripherie'>('centre');
  const [partPublique, setPartPublique] = useState(0.25);
  const offres = SPONSORS.map((n, i) => ({ n, i }))
    .sort((a, b) => (hacher(a.n + moi + ligue.saison) % 97) - (hacher(b.n + moi + ligue.saison) % 97))
    .slice(0, 3)
    .map(({ n }, k) => ({ nom: `${n} ${k === 1 ? 'Center' : 'Arena'}`, montant: Math.round([0, 5, 8, 12, 20][s.marche] * (0.8 + k * 0.2)) }));
  const [naming, setNaming] = useState<number | null>(null);
  const [nomLibre, setNomLibre] = useState(`${equipe.ville} Arena`);
  const [ville, setVille] = useState('');
  const [garderNom, setGarderNom] = useState(true);
  const [nouveauNom, setNouveauNom] = useState('');
  const villes = VILLES_CANDIDATES.filter((v) => !ligue.equipes.some((e) => e.ville === v.ville));
  const cout = coutNouvelleSalle(ligue, capacite, emplacement);
  const avisNouvelle = avisProprio(ligue, cout, partPublique);
  const soutien = soutienPopulaire(ligue, { partPublique, emplacement });
  const nomChoisi = naming === null ? nomLibre : offres[naming].nom;

  return (
    <Carte titre="Projets : rénover, construire, déménager">
      {enCours ? (
        <div>
          <p>
            Projet en cours : <strong>{LIBELLE_TYPE[enCours.type]}</strong> {enCours.type === 'demenagement' ? `vers ${enCours.ville}` : `(${enCours.nom})`} —{' '}
            {LIBELLE_STATUT[enCours.statut]}
            {enCours.statut === 'chantier' && `, livraison pour ${nomSaison(enCours.livraison)}`}.
          </p>
          {enCours.statut !== 'chantier' && (
            <button
              className="btn"
              onClick={async () => {
                annulerProjet(ligue);
                await actualiser();
              }}
            >
              Retirer le projet
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="sous-titre">
            Le proprio paie : il faut son accord. Pour une nouvelle salle payée en partie par la ville, les habitants votent. Pour déménager, la {LIGUE} vote à
            la fin de la saison (il faut les 3/4 des propriétaires).
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <button className={`btn ${mode === 'renovation' ? 'btn-principal' : ''}`} onClick={() => setMode(mode === 'renovation' ? null : 'renovation')}>
              Rénover
            </button>
            <button className={`btn ${mode === 'nouvelle' ? 'btn-principal' : ''}`} onClick={() => setMode(mode === 'nouvelle' ? null : 'nouvelle')}>
              Nouvelle salle
            </button>
            <button
              className={`btn ${mode === 'demenagement' ? 'btn-principal' : ''}`}
              onClick={() => setMode(mode === 'demenagement' ? null : 'demenagement')}
            >
              Déménager la franchise
            </button>
          </div>

          {mode === 'renovation' && (
            <div className="projet-formulaire">
              {([false, true] as const).map((lourde) => {
                const cout = coutRenovation(ligue, lourde);
                const avis = avisProprio(ligue, cout);
                return (
                  <div key={String(lourde)} className="projet-option">
                    <strong>{lourde ? 'Grands travaux' : 'Coup de neuf'}</strong> · {formaterMillions(cout)}
                    <div className="sous-titre">
                      {lourde ? 'Loges, écrans, sièges : état à 100 et un cran de confort en plus.' : 'Peinture, sièges, sono : +40 d’état.'} Travaux pendant
                      l’été.
                    </div>
                    <div className="sous-titre">Avis du proprio : {avis.accord ? 'favorable' : 'réticent'}</div>
                    <button className="btn btn-principal" onClick={() => onResultat(lancerRenovation(ligue, lourde))}>
                      Proposer au proprio
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {mode === 'nouvelle' && (
            <div className="projet-formulaire">
              <div className="projet-option">
                <strong>Nom de la salle</strong>
                <div className="sous-titre">Ton directeur marketing a trouvé des sponsors prêts à payer pour donner leur nom :</div>
                {offres.map((o, i) => (
                  <label key={o.nom} className="choix-radio">
                    <input type="radio" checked={naming === i} onChange={() => setNaming(i)} /> {o.nom} — {o.montant} M$ par an
                  </label>
                ))}
                <label className="choix-radio">
                  <input type="radio" checked={naming === null} onChange={() => setNaming(null)} /> Mon nom (pas de sponsor) :
                  <input value={nomLibre} onChange={(e) => setNomLibre(e.target.value)} style={{ marginLeft: 6 }} />
                </label>
              </div>
              <div className="projet-option">
                <strong>Capacité : {nb(capacite)} places</strong>
                <input
                  type="range"
                  min={16000}
                  max={21000}
                  step={250}
                  value={capacite}
                  onChange={(e) => setCapacite(+e.target.value)}
                  style={{ width: '100%' }}
                />
                <strong>Emplacement</strong>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button className={`btn ${emplacement === 'centre' ? 'btn-principal' : ''}`} onClick={() => setEmplacement('centre')}>
                    Centre-ville (plus cher)
                  </button>
                  <button className={`btn ${emplacement === 'peripherie' ? 'btn-principal' : ''}`} onClick={() => setEmplacement('peripherie')}>
                    Périphérie
                  </button>
                </div>
                <strong>Argent public demandé à la ville</strong>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {[0, 0.25, 0.5].map((x) => (
                    <button key={x} className={`btn ${partPublique === x ? 'btn-principal' : ''}`} onClick={() => setPartPublique(x)}>
                      {x === 0 ? 'Aucun (100 % privé)' : `${x * 100} %`}
                    </button>
                  ))}
                </div>
              </div>
              <div className="projet-option">
                <div>
                  Coût : <strong>{milliards(cout)}</strong> · payé par le proprio : {milliards(cout * (1 - partPublique))}
                </div>
                <div className="sous-titre">
                  Chantier : 3 saisons. Remboursement pour le club : {formaterMillions((cout * (1 - partPublique) * 0.5) / 30)} par an.
                </div>
                <div className="sous-titre">Avis du proprio : {avisNouvelle.accord ? 'favorable' : 'réticent'}</div>
                {partPublique > 0 && (
                  <div className="sous-titre">
                    Sondage auprès des habitants : {pc(soutien)} de oui {soutien >= 0.55 ? '(ça devrait passer)' : soutien >= 0.47 ? '(serré)' : '(mal parti)'}
                  </div>
                )}
                <button
                  className="btn btn-principal"
                  onClick={() =>
                    onResultat(
                      lancerNouvelleSalle(ligue, { nom: nomChoisi, capacite, emplacement, partPublique, naming: naming === null ? 0 : offres[naming].montant }),
                    )
                  }
                >
                  Lancer le projet « {nomChoisi} »
                </button>
              </div>
            </div>
          )}

          {mode === 'demenagement' && (
            <div className="projet-formulaire">
              <div className="projet-option">
                <strong>Ville de destination</strong>
                <select value={ville} onChange={(e) => setVille(e.target.value)}>
                  <option value="">Choisir une ville…</option>
                  {villes.map((v) => (
                    <option key={v.ville} value={v.ville}>
                      {v.ville} ({v.etat}) · marché {['', 'petit', 'moyen', 'grand', 'géant'][v.marche]} · {v.salle.nom}
                    </option>
                  ))}
                </select>
                {ville && (
                  <>
                    <PhotoSalle
                      wiki={villes.find((v) => v.ville === ville)?.salle.wiki}
                      nom={villes.find((v) => v.ville === ville)!.salle.nom}
                      couleurs={equipe.couleurs}
                      hauteur={160}
                    />
                    <label className="choix-radio">
                      <input type="radio" checked={garderNom} onChange={() => setGarderNom(true)} /> Garder le nom : {ville} {equipe.nom}
                    </label>
                    <label className="choix-radio">
                      <input type="radio" checked={!garderNom} onChange={() => setGarderNom(false)} /> Nouveau nom :
                      <input value={nouveauNom} placeholder="ex. Monarchs" onChange={(e) => setNouveauNom(e.target.value)} style={{ marginLeft: 6 }} />
                    </label>
                    <div className="sous-titre">
                      Avis de la ligue :{' '}
                      {(() => {
                        const ch = chanceDemenagement(ligue, {
                          id: '',
                          equipeId: moi,
                          ville,
                          marche: villes.find((v) => v.ville === ville)!.marche,
                        } as ProjetSalle);
                        return ch >= 0.6 ? 'plutôt favorable' : ch >= 0.35 ? 'partagé' : 'très réticent';
                      })()}
                      . Les fans de {s.ville} vont mal le prendre (popularité en baisse).
                    </div>
                    <button className="btn btn-principal" onClick={() => onResultat(demanderDemenagement(ligue, ville, garderNom, nouveauNom))}>
                      Envoyer la demande à la {LIGUE}
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
      {message && <div className={message.ok ? 'succes' : 'erreur'}>{message.texte}</div>}
    </Carte>
  );
}

function SallesLigue({ onChoisir }: { onChoisir: (id: string) => void }) {
  const { ligue } = useJeu();
  const lignes = ligue.equipes
    .map((e) => {
      const s = salleDe(ligue, e.id);
      const c = s.courante.saison === ligue.saison && s.courante.matchs ? s.courante : null;
      return { e, s, taux: c ? c.spectateurs / c.matchs / s.capacite : null, moy: c ? c.spectateurs / c.matchs : null };
    })
    .sort((a, b) => (b.moy ?? 0) - (a.moy ?? 0) || b.s.capacite - a.s.capacite);
  return (
    <Carte titre={`Les salles de la ${LIGUE}`}>
      <div className="table-defile">
        <table>
          <thead>
            <tr>
              <th className="gauche">Équipe</th>
              <th className="gauche">Salle</th>
              <th>Places</th>
              <th>Spectateurs / match</th>
              <th>Remplissage</th>
              <th className="masque-mobile">Ouverture</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map(({ e, s, taux, moy }) => (
              <tr key={e.id} className="cliquable-ligne" onClick={() => onChoisir(e.id)} style={{ cursor: 'pointer' }}>
                <td className="gauche">
                  <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                    <Logo equipe={e} taille={20} /> {e.ville}
                  </span>
                </td>
                <td className="gauche">{s.nom}</td>
                <td>{nb(s.capacite)}</td>
                <td>{moy ? nb(moy) : '–'}</td>
                <td>{taux !== null ? pc(taux) : '–'}</td>
                <td className="masque-mobile">{s.ouverture}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Carte>
  );
}

/** Donner à la salle le nom d'une légende du club (maillot retiré, Hall of Fame). */
function HommageLegende({ legendes, possible }: { legendes: string[]; possible: boolean }) {
  const { ligue, actualiser } = useJeu();
  const [nom, setNom] = useState(legendes[0]);
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <div className="question-presse" style={{ marginTop: 12 }}>
      <strong>Rendre hommage à une légende</strong>
      <p className="sous-titre" style={{ margin: '4px 0 8px' }}>
        La salle prend le nom d’une légende du club (maillot retiré ou Hall of Fame). Les fans adorent, mais tu renonces aux droits de nom.
        {!possible && ' Possible seulement pendant la dernière saison du contrat de sponsor.'}
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <select className="btn" value={nom} onChange={(e) => setNom(e.target.value)}>
          {legendes.map((n) => (
            <option key={n} value={n}>
              {n} Arena
            </option>
          ))}
        </select>
        <button
          className="btn btn-principal"
          disabled={!possible}
          onClick={async () => {
            setErreur(nommerSalleLegende(ligue, nom));
            await actualiser();
          }}
        >
          Donner ce nom à la salle
        </button>
      </div>
      {erreur && <div className="erreur">{erreur}</div>}
    </div>
  );
}

/** Droits de nom : le marketing apporte des offres de sponsors au début de la saison et à la fin de chaque contrat. */
function DroitsDeNom() {
  const { ligue, actualiser } = useJeu();
  const s = salleDe(ligue, ligue.equipeJoueur);
  const c = s.contratNaming;
  const offres = offresNaming(ligue);
  const marketing = ligue.staff.find((m) => m.role === 'marketing');
  const legendes = legendesPourSalle(ligue);
  return (
    <Carte titre="Nom de la salle et sponsor">
      {s.hommage ? (
        <>
          <p>
            La salle porte le nom de <strong>{s.hommage.nom}</strong>, légende du club, depuis {nomSaison(s.hommage.depuis)}. Pas de revenus de droits de nom
            tant que l’hommage dure.
          </p>
          <button
            className="btn"
            onClick={async () => {
              rouvrirAuxSponsors(ligue);
              await actualiser();
            }}
          >
            Rouvrir aux sponsors (le nom reste jusqu’à la signature d’un contrat)
          </button>
        </>
      ) : c ? (
        <p>
          Contrat avec <strong>{c.sponsor}</strong> : « {c.nom} », <strong>{c.montant} M$ par an</strong> jusqu’en {nomSaison(c.jusqua)}
          {ligue.saison >= c.jusqua ? ' (dernière saison)' : ` (encore ${c.jusqua - ligue.saison + 1} saisons)`}.
        </p>
      ) : (
        <p>Pas de sponsor pour l’instant : la salle s’appelle « {s.nom} » et ne rapporte rien en droits de nom.</p>
      )}
      {offres.length > 0 ? (
        <>
          <div className="sous-titre" style={{ marginBottom: 6 }}>
            {marketing ? `${marketing.nom}, ton directeur marketing,` : 'Le club (pas de directeur marketing)'} a reçu ces propositions :
          </div>
          <div className="projet-formulaire">
            {offres.map((o) => (
              <div key={o.sponsor + o.nom} className="projet-option">
                <strong>{o.nom}</strong>
                <div className="sous-titre">
                  {o.renouvellement
                    ? 'Prolongation du sponsor actuel'
                    : o.nom.includes(' by ')
                      ? 'Le nom reste, le sponsor s’ajoute'
                      : `Nouveau nom (${o.sponsor})`}
                </div>
                <div>
                  <strong>{o.montant} M$</strong> par an · {o.annees} saisons · total {Math.round(o.montant * o.annees)} M$
                </div>
                <button
                  className="btn btn-principal"
                  onClick={async () => {
                    signerNaming(ligue, o);
                    await actualiser();
                  }}
                >
                  Signer
                </button>
              </div>
            ))}
          </div>
          <button
            className="btn"
            style={{ marginTop: 8 }}
            onClick={async () => {
              refuserNaming(ligue);
              await actualiser();
            }}
          >
            {c ? 'Refuser (le contrat actuel va jusqu’à son terme)' : 'Tout refuser et garder notre nom'}
          </button>
          <p className="sous-titre">Si tu refuses, les sponsors reviendront dans deux saisons.</p>
        </>
      ) : (
        !s.hommage && (
          <p className="sous-titre">
            {c && ligue.saison < c.jusqua
              ? 'De nouvelles propositions arriveront pendant la dernière saison du contrat.'
              : 'Les sponsors reviendront avec de nouvelles offres dans une ou deux saisons.'}
          </p>
        )
      )}
      {!s.hommage && legendes.length > 0 && <HommageLegende legendes={legendes} possible={renommagePossible(ligue)} />}
    </Carte>
  );
}

/** Club « Salle et finances » façon maquette : masse salariale, salle, revenus et propriétaire d'un coup d'œil. */
function ClubResume() {
  const { ligue, actualiser, aller } = useJeu();
  const moi = ligue.equipeJoueur;
  const equipe = equipeParId(ligue, moi);
  const s = salleDe(ligue, moi);
  const b = billetterieSaison(ligue, moi);
  const c = s.courante.saison === ligue.saison ? s.courante : null;
  const f = finances(ligue, 0, 0);
  const joueurs = effectif(ligue, moi);
  const masse = masseSalariale(joueurs);
  const seuils = seuilsCap(ligue.saison);
  const max = seuils.apron2 * 1.08;
  const pos = (x: number) => `${Math.min(100, (x / max) * 100)}%`;
  const finissent = joueurs.filter((j) => j.contrat && j.contrat.annees <= 1).length;
  const margeTaxe = seuils.taxe - masse;
  const p = ligue.proprio;
  const parMatch = c?.matchs ? c.recette / c.matchs : b.prevue / 41;
  const spectateurs = c?.matchs ? c.spectateurs / c.matchs : b.remplissage * s.capacite;
  const etat: [string, string] =
    s.etat >= 80 ? ['Très bon', 'var(--vert)'] : s.etat >= 60 ? ['Bon', 'var(--vert)'] : s.etat >= 40 ? ['Moyen', 'var(--jaune)'] : ['Mauvais', 'var(--rouge)'];
  const revenus: [string, number][] = [
    ['Billetterie', f.billetterie],
    ['Droits TV (part de la ligue)', f.tv],
    ['Sponsors et naming', f.sponsors],
    ['Boutique et maillots', f.boutique],
  ];
  if (f.primePlayoffs) revenus.push(['Prime playoffs', f.primePlayoffs]);
  return (
    <div className="club-grille">
      <Panneau
        titre={`Masse salariale ${nomSaison(ligue.saison)}`}
        droite={<span className="club-masse">{formaterMillions(masse)}</span>}
        classe="club-masse-pn"
      >
        <div className="club-barre">
          <div className="club-barre-fond" />
          <div className="club-barre-rempli" style={{ width: pos(masse) }} />
          <i style={{ left: pos(seuils.cap), background: '#c5ccd6' }} />
          <small style={{ left: pos(seuils.cap), top: -18, color: '#c5ccd6' }}>Plafond {(seuils.cap / 1e6).toFixed(1).replace('.', ',')}</small>
          <i style={{ left: pos(seuils.taxe), background: 'var(--jaune)' }} />
          <small style={{ left: pos(seuils.taxe), top: -18, color: 'var(--jaune)' }}>Taxe {(seuils.taxe / 1e6).toFixed(1).replace('.', ',')}</small>
          <i style={{ left: pos(seuils.apron1), background: 'var(--rouge)' }} />
          <small style={{ left: pos(seuils.apron1), top: 32, color: 'var(--rouge)' }}>1er tablier {(seuils.apron1 / 1e6).toFixed(1).replace('.', ',')}</small>
        </div>
        <div className="club-mini">
          <div>
            <span>Marge sous la taxe</span>
            <b style={{ color: margeTaxe < 0 ? 'var(--rouge)' : margeTaxe < 10e6 ? 'var(--jaune)' : 'var(--vert)' }}>{formaterMillions(margeTaxe)}</b>
          </div>
          <div>
            <span>{masse > seuils.cap ? 'Au-dessus du plafond' : 'Place sous le plafond'}</span>
            <b>{formaterMillions(Math.abs(seuils.cap - masse))}</b>
          </div>
          <div>
            <span>Taxe à payer</span>
            <b style={{ color: taxeDeLuxe(masse, ligue.saison) > 0 ? 'var(--rouge)' : undefined }}>{formaterMillions(taxeDeLuxe(masse, ligue.saison))}</b>
          </div>
          <div>
            <span>Contrats qui finissent</span>
            <b>{finissent}</b>
          </div>
        </div>
      </Panneau>

      <section className="pn pn-plein club-salle">
        <div className="club-salle-photo">
          <PhotoSalle wiki={s.wiki} nom={s.nom} couleurs={equipe.couleurs} hauteur={150} />
          <div className="club-salle-nom">
            <div>{s.nom}</div>
            <small>
              {s.ville} · {nb(s.capacite)} places
            </small>
          </div>
        </div>
        <div style={{ padding: '10px 22px', display: 'flex', flexDirection: 'column' }}>
          <Ligne l="Affluence moyenne">
            {nb(spectateurs)} ({pc(b.remplissage)})
          </Ligne>
          <Ligne l="Prix moyen du billet">{nb(prixMoyen(ligue, s))} $</Ligne>
          <Ligne l="Recette par match">{formaterMillions(parMatch)}</Ligne>
          <Ligne l="État de la salle" couleur={etat[1]}>
            {etat[0]}
          </Ligne>
          <Ligne l="Ouverte en">
            {s.ouverture} · {LIBELLE_STANDING[s.standing]}
          </Ligne>
        </div>
        <div style={{ padding: '0 22px 22px', marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="sous-titre" style={{ fontSize: 12 }}>
            Prix des billets
          </div>
          <div className="club-prix">
            {(Object.keys(LIBELLE_PRIX) as PolitiquePrix[]).map((x) => (
              <button
                key={x}
                className={s.prix === x ? 'actif' : ''}
                title={LIBELLE_PRIX[x].effet}
                onClick={async () => {
                  changerPrix(ligue, x);
                  await actualiser();
                }}
              >
                {x === 'bas' ? 'Bas' : x === 'normal' ? 'Marché' : 'Élevé'}
              </button>
            ))}
          </div>
          <button className="btn moi-bouton" onClick={() => document.getElementById('projets-salle')?.scrollIntoView({ behavior: 'smooth' })}>
            Projets de la salle
          </button>
        </div>
      </section>

      <Panneau titre="Revenus de la saison">
        <div className="pn-serre">
          {revenus.map(([n, v]) => (
            <Ligne key={n} l={<span style={{ color: 'var(--texte)' }}>{n}</span>}>
              {formaterMillions(v)}
            </Ligne>
          ))}
        </div>
        <div className="club-total">
          <span>Total</span>
          <b>{formaterMillions(f.revenus)}</b>
        </div>
        <div className="sous-titre" style={{ fontSize: 12 }}>
          Résultat prévu après salaires et dépenses : <b style={{ color: f.resultat >= 0 ? 'var(--vert)' : 'var(--rouge)' }}>{formaterMillions(f.resultat)}</b>
        </div>
      </Panneau>

      {p ? (
        <Panneau titre="Le propriétaire">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Avatar nom={p.nom} taille={44} />
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{p.nom}</div>
              <div className="sous-titre" style={{ fontSize: 12 }}>
                {LIBELLE_PERSONNALITE[p.personnalite].nom}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="sous-titre">Confiance</span>
              <b style={{ color: p.confiance >= 45 ? 'var(--vert)' : p.confiance >= 25 ? 'var(--jaune)' : 'var(--rouge)' }}>{p.confiance} / 100</b>
            </div>
            <Jauge pct={p.confiance} couleur={p.confiance >= 45 ? 'var(--vert)' : p.confiance >= 25 ? 'var(--jaune)' : 'var(--rouge)'} />
          </div>
          <div style={{ fontSize: 13, lineHeight: 1.5, color: '#c5ccd6' }}>« Objectif de la saison : {libelleObjectif(p).toLowerCase()}. »</div>
          <button className="btn-lien moi-lien" style={{ marginTop: 'auto' }} onClick={() => aller({ page: 'proprio' })}>
            Demander un rendez-vous →
          </button>
        </Panneau>
      ) : (
        <span />
      )}
    </div>
  );
}
