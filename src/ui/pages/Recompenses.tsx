import { LIGUE } from '../../moteur/marque';
import { useMemo, useState } from 'react';
import { libelleRecompense, mediaParId, type Ladder, type Recompense, type TypeRecompense } from '../../moteur/recompenses';
import { nomSaison } from '../../moteur/saison';
import { Carte, Logo, NomEquipe, NomJoueur, dateSaison, f1, pct, useJeu } from '../commun';
import { PrevisionsVue } from './PrevisionsVue';

export const COULEUR_MEDIA: Record<string, string> = {
  espn: '#d00',
  athletic: '#1a1a1a',
  bleacher: '#333',
  nbacom: '#1d428a',
  si: '#c8102e',
  lequipe: '#e2001a',
  basketusa: '#f28c28',
};

function initiales(nom: string): string {
  return nom
    .split(' ')
    .map((m) => m[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function Evolution({ e }: { e: number | null }) {
  if (e === null) return <span className="ladder-evol nouveau">NOUVEAU</span>;
  if (e > 0) return <span className="ladder-evol monte">▲ {e}</span>;
  if (e < 0) return <span className="ladder-evol baisse">▼ {-e}</span>;
  return <span className="ladder-evol sous-titre">=</span>;
}

export function EnteteMedia({ ladder }: { ladder: Ladder }) {
  const { ligue } = useJeu();
  const m = mediaParId(ladder.mediaId);
  return (
    <div className="journaliste">
      <div className="initiales" style={{ background: COULEUR_MEDIA[m.id] ?? '#555' }}>
        {initiales(m.journaliste)}
      </div>
      <div>
        <div>
          <strong>{m.journaliste}</strong>, {m.role} · <strong>{m.media}</strong>
        </div>
        <div className="sous-titre">Publié le {dateSaison(ligue, ladder.saison, ladder.jour)}</div>
      </div>
    </div>
  );
}

function VueLadder({ ladder }: { ladder: Ladder }) {
  const m = mediaParId(ladder.mediaId);
  return (
    <>
      <div className="ladder-couverture" style={{ background: `linear-gradient(135deg, ${COULEUR_MEDIA[m.id] ?? '#333'} 0%, #111 100%)` }}>
        <div className="mag-bandeau">
          <span className="mag-titre-journal">{m.media.toUpperCase()}</span>
          <span>{ladder.final ? 'Ladder final' : `MVP ladder n°${ladder.numero}`}</span>
        </div>
        <h3 className="ladder-titre">{ladder.titre}</h3>
        <p className="ladder-intro">{ladder.intro}</p>
      </div>
      <EnteteMedia ladder={ladder} />
      <div>
        {ladder.entrees.map((e) => (
          <div key={e.joueurId} className="ladder-entree">
            <div className="ladder-rang">{e.rang}</div>
            <div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <strong className="ladder-nom">
                  <NomJoueur id={e.joueurId} />
                </strong>
                <NomEquipe id={e.equipeId} court />
                <span className="sous-titre">
                  ({e.v}-{e.d})
                </span>
              </div>
              <div className="sous-titre">
                {f1(e.pts)} pts · {f1(e.reb)} rbd · {f1(e.ast)} pd · TS {pct(e.tsPct)} % · {e.mj} matchs
              </div>
              <div className="ladder-commentaire">« {e.commentaire} »</div>
            </div>
            {ladder.numero > 1 ? <Evolution e={e.evolution} /> : <span />}
          </div>
        ))}
      </div>
      <p className="sous-titre">
        Le MVP ladder est l'avis d'un journaliste, publié chaque mois : ce n'est pas le vote officiel du MVP, qui a lieu après la saison régulière.
      </p>
    </>
  );
}

function ListeRecompenses({ liste, saison }: { liste: Recompense[]; saison: number }) {
  const { ligue } = useJeu();
  if (!liste.length) return <div className="vide">Rien pour l'instant.</div>;
  return (
    <div className="prix-cartes">
      {[...liste].reverse().map((r) => {
        const eq = ligue.equipes.find((e) => e.id === r.equipeId);
        return (
          <div key={`${r.type}-${r.conference}-${r.jour}`} className="prix-carte" style={{ borderTopColor: eq?.couleurs[0] }}>
            <div className="surtitre">
              {libelleRecompense(r.type)} · {r.conference}
            </div>
            <div className="sous-titre">
              {r.type === 'semaine'
                ? `Du ${dateSaison(ligue, saison, r.debut, true)} au ${dateSaison(ligue, saison, r.fin, true)}`
                : `${dateSaison(ligue, saison, r.debut, true)} – ${dateSaison(ligue, saison, r.fin, true)}`}
            </div>
            <div className="prix-carte-joueur">
              {eq && <Logo equipe={eq} taille={36} />}
              <div>
                <strong className="ladder-nom">
                  <NomJoueur id={r.joueurId} />
                </strong>
                <div className="sous-titre">
                  <NomEquipe id={r.equipeId} court /> · équipe {r.ligne.v}-{r.ligne.d}
                </div>
              </div>
            </div>
            <div className="prix-carte-stats">
              <span>
                <strong>{f1(r.ligne.pts)}</strong> pts
              </span>
              <span>
                <strong>{f1(r.ligne.reb)}</strong> rbd
              </span>
              <span>
                <strong>{f1(r.ligne.ast)}</strong> pd
              </span>
              <span className="sous-titre">
                {r.ligne.mj} m · {pct(r.ligne.fgPct)} %
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Recompenses({ type: typeDemande }: { type?: string } = {}) {
  const { ligue, version } = useJeu();
  const saisons = useMemo(
    () => [...new Set([ligue.saison, ...ligue.recompenses.map((r) => r.saison), ...ligue.ladders.map((l) => l.saison)])].sort((a, b) => b - a),
    [ligue, version],
  );
  const [saison, setSaison] = useState(ligue.saison);
  const ladders = ligue.ladders.filter((l) => l.saison === saison);
  const [choixLadder, setChoixLadder] = useState<number | null>(null);
  const ladder = ladders.find((l) => l.numero === choixLadder) ?? ladders[ladders.length - 1];
  const [type, setType] = useState<TypeRecompense>(typeDemande === 'mois' || typeDemande === 'rookieMois' ? typeDemande : 'semaine');
  const [conf, setConf] = useState<'Est' | 'Ouest' | 'toutes'>('toutes');
  const previsions = ligue.previsions.find((p) => p.saison === saison);
  const prix = ligue.recompenses.filter((r) => r.saison === saison && r.type === type && (conf === 'toutes' || r.conference === conf));

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {saisons.length > 1 && (
        <div className="ligne-actions">
          <select
            className="btn"
            value={saison}
            onChange={(e) => {
              setSaison(Number(e.target.value));
              setChoixLadder(null);
            }}
          >
            {saisons.map((s) => (
              <option key={s} value={s}>
                Saison {nomSaison(s)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grille-medias">
        <Carte
          titre="MVP ladder"
          actions={
            ladders.length > 1 && (
              <select className="btn" value={ladder?.numero} onChange={(e) => setChoixLadder(Number(e.target.value))}>
                {ladders.map((l) => (
                  <option key={l.numero} value={l.numero}>
                    {l.final ? 'Ladder final' : `N°${l.numero} · ${dateSaison(ligue, l.saison, l.jour, true)}`}
                  </option>
                ))}
              </select>
            )
          }
        >
          {ladder ? (
            <VueLadder ladder={ladder} />
          ) : (
            <div className="vide">Le premier MVP ladder sort le 1er décembre, quand assez de matchs auront été joués.</div>
          )}
        </Carte>
        <Carte titre={`Récompenses de la ${LIGUE}`}>
          <div className="onglets" style={{ marginBottom: 8 }}>
            {(['semaine', 'mois', 'rookieMois'] as TypeRecompense[]).map((t) => (
              <button key={t} className={`btn ${type === t ? 'actif' : ''}`} onClick={() => setType(t)}>
                {libelleRecompense(t)}
              </button>
            ))}
          </div>
          <div className="onglets" style={{ marginBottom: 8 }}>
            {(['toutes', 'Est', 'Ouest'] as const).map((c) => (
              <button key={c} className={`btn ${conf === c ? 'actif' : ''}`} onClick={() => setConf(c)}>
                {c === 'toutes' ? 'Les deux conférences' : `Conférence ${c}`}
              </button>
            ))}
          </div>
          <p className="sous-titre" style={{ marginTop: 0 }}>
            Joueur de la semaine : chaque lundi. Joueur et rookie du mois : au début de chaque mois. Un lauréat par conférence, choisi sur les stats de la
            période et les victoires de son équipe.
          </p>
          <ListeRecompenses liste={prix} saison={saison} />
        </Carte>
      </div>
      {previsions && (
        <Carte titre="Prévisions de début de saison">
          <PrevisionsVue previsions={previsions} />
        </Carte>
      )}
    </div>
  );
}
