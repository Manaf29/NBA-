import { useMemo, useState } from 'react';
import { libelleRecompense, mediaParId, type Ladder, type Recompense, type TypeRecompense } from '../../moteur/recompenses';
import { nomSaison } from '../../moteur/saison';
import { Carte, NomEquipe, NomJoueur, dateSaison, f1, pct, useJeu } from '../commun';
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
  return (
    <>
      <EnteteMedia ladder={ladder} />
      <h3 style={{ margin: '4px 0' }}>{ladder.titre}</h3>
      <p className="sous-titre" style={{ marginTop: 0 }}>
        {ladder.intro}
      </p>
      <div>
        {ladder.entrees.map((e) => (
          <div key={e.joueurId} className="ladder-entree">
            <div className="ladder-rang">{e.rang}</div>
            <div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <strong>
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
              <div style={{ marginTop: 3 }}>{e.commentaire}</div>
            </div>
            {ladder.numero > 1 ? <Evolution e={e.evolution} /> : <span />}
          </div>
        ))}
      </div>
      <p className="sous-titre">
        Le MVP ladder est l'avis d'un journaliste, publié chaque mois : ce n'est pas le vote officiel du MVP, qui a lieu après la saison
        régulière.
      </p>
    </>
  );
}

function ListeRecompenses({ liste, saison }: { liste: Recompense[]; saison: number }) {
  const { ligue } = useJeu();
  if (!liste.length) return <div className="vide">Rien pour l'instant.</div>;
  return (
    <div>
      {[...liste].reverse().map((r) => (
        <div key={`${r.type}-${r.conference}-${r.jour}`} className="recompense">
          <div>
            <div className="sous-titre">
              {r.type === 'semaine'
                ? `Semaine du ${dateSaison(ligue, saison, r.debut, true)} au ${dateSaison(ligue, saison, r.fin, true)}`
                : `${dateSaison(ligue, saison, r.debut, true)} – ${dateSaison(ligue, saison, r.fin, true)}`}{' '}
              · {r.conference}
            </div>
            <strong>
              <NomJoueur id={r.joueurId} />
            </strong>{' '}
            <NomEquipe id={r.equipeId} court />
          </div>
          <div className="sous-titre" style={{ textAlign: 'right' }}>
            {f1(r.ligne.pts)} pts · {f1(r.ligne.reb)} rbd · {f1(r.ligne.ast)} pd
            <br />
            {r.ligne.mj} matchs · {pct(r.ligne.fgPct)} % aux tirs · équipe {r.ligne.v}-{r.ligne.d}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Recompenses() {
  const { ligue, version } = useJeu();
  const saisons = useMemo(
    () => [...new Set([ligue.saison, ...ligue.recompenses.map((r) => r.saison), ...ligue.ladders.map((l) => l.saison)])].sort((a, b) => b - a),
    [ligue, version],
  );
  const [saison, setSaison] = useState(ligue.saison);
  const ladders = ligue.ladders.filter((l) => l.saison === saison);
  const [choixLadder, setChoixLadder] = useState<number | null>(null);
  const ladder = ladders.find((l) => l.numero === choixLadder) ?? ladders[ladders.length - 1];
  const [type, setType] = useState<TypeRecompense>('semaine');
  const [conf, setConf] = useState<'Est' | 'Ouest' | 'toutes'>('toutes');
  const previsions = ligue.previsions.find((p) => p.saison === saison);
  const prix = ligue.recompenses.filter((r) => r.saison === saison && r.type === type && (conf === 'toutes' || r.conference === conf));

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {saisons.length > 1 && (
        <div className="ligne-actions">
          <select className="btn" value={saison} onChange={(e) => { setSaison(Number(e.target.value)); setChoixLadder(null); }}>
            {saisons.map((s) => (
              <option key={s} value={s}>
                Saison {nomSaison(s)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grille">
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
        <Carte titre="Récompenses de la NBA">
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
            Joueur de la semaine : chaque lundi. Joueur et rookie du mois : au début de chaque mois. Un lauréat par conférence, choisi
            sur les stats de la période et les victoires de son équipe.
          </p>
          <ListeRecompenses liste={prix} saison={saison} />
        </Carte>
      </div>
      {previsions && (
        <Carte titre="📰 Prévisions de début de saison">
          <PrevisionsVue previsions={previsions} />
        </Carte>
      )}
    </div>
  );
}
