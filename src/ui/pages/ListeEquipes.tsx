import { useMemo } from 'react';
import { classementLigue } from '../../moteur/classement';
import { EFFECTIF_MAX, LIBELLE_STATUT_CAP, formaterMillions, masseCoupes, masseSalariale, seuilsCap, statutCap } from '../../moteur/contrats';
import { franchisePlayer, forcesEquipes, statutEquipe, type StatutEquipe } from '../../moteur/trades';
import type { Joueur } from '../../moteur/types';
import { Carte, NomEquipe, NomJoueur, NoteEquipe, useEtatVue, useJeu } from '../commun';

type Tri = 'note' | 'bilan' | 'masse' | 'marge' | 'age';

/** Les groupes, dans l'ordre : la même lecture que celle des GM de l'IA pour les échanges. */
const GROUPES: { statut: StatutEquipe; titre: string; texte: string }[] = [
  { statut: 'contender', titre: 'Contenders', texte: 'Prétendants au titre : ils veulent gagner tout de suite.' },
  { statut: 'playoffs', titre: 'Challengers', texte: 'Équipes de playoffs, qui visent à grimper.' },
  { statut: 'milieu', titre: 'Entre-deux', texte: 'Milieu de tableau : ni vraiment candidats, ni en reconstruction.' },
  { statut: 'reconstruction', titre: 'En reconstruction', texte: 'Elles préfèrent les jeunes et les choix de draft.' },
];

interface Ligne {
  id: string;
  note: number;
  statut: StatutEquipe;
  v: number;
  d: number;
  masse: number;
  marge: number;
  contrats: number;
  ageMoyen: number;
  franchise: Joueur | null;
  meilleur: Joueur | undefined;
}

/** Toutes les franchises, rangées par statut (contenders, challengers, entre-deux, reconstruction) avec note, bilan et cap. */
export function ListeEquipes() {
  const { ligue, version } = useJeu();
  const moi = ligue.equipeJoueur;
  const [tri, setTri] = useEtatVue<Tri>('tri', 'note');
  const [groupes, setGroupes] = useEtatVue('groupes', true);
  const s = seuilsCap(ligue.saison);

  const lignes = useMemo<Ligne[]>(() => {
    const forces = forcesEquipes(ligue);
    const bilans = new Map(classementLigue(ligue.equipes, Object.values(ligue.resultats)).map((l) => [l.equipeId, l]));
    return forces.map((f) => {
      const eff = Object.values(ligue.joueurs).filter((j) => j.equipeId === f.id);
      const standard = eff.filter((j) => j.contrat?.type !== 'twoWay');
      const masse = masseSalariale(eff) + masseCoupes(ligue, f.id);
      const top8 = [...eff].sort((a, b) => b.general - a.general).slice(0, 8);
      const b = bilans.get(f.id);
      return {
        id: f.id,
        note: f.r,
        statut: statutEquipe(ligue, f.id, forces),
        v: b?.v ?? 0,
        d: b?.d ?? 0,
        masse,
        marge: s.cap - masse,
        contrats: standard.length,
        ageMoyen: top8.reduce((t, j) => t + j.age, 0) / Math.max(1, top8.length),
        franchise: franchisePlayer(ligue, f.id),
        meilleur: top8[0],
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ligue, version]);

  const valeur = (l: Ligne) => {
    switch (tri) {
      case 'note':
        return l.note;
      case 'bilan':
        return l.v + l.d ? l.v / (l.v + l.d) : 0;
      case 'masse':
        return l.masse;
      case 'marge':
        return l.marge;
      case 'age':
        return -l.ageMoyen;
    }
  };
  const triees = [...lignes].sort((a, b) => valeur(b) - valeur(a));

  const table = (liste: Ligne[]) => (
    <div className="table-defile">
      <table>
        <thead>
          <tr>
            <th className="gauche">Équipe</th>
            <th title="Note de l'équipe (effectif actuel)">Note</th>
            <th title="Bilan de la saison">Bilan</th>
            <th className="gauche masque-mobile">Meilleur joueur</th>
            <th className="masque-mobile" title="Âge moyen des 8 meilleurs">
              Âge
            </th>
            <th>Masse salariale</th>
            <th title="Place sous le salary cap (négatif : au-dessus)">Sous le cap</th>
            <th className="masque-mobile">Situation</th>
            <th className="masque-mobile" title={`Contrats standard (${EFFECTIF_MAX} au maximum)`}>
              Contrats
            </th>
          </tr>
        </thead>
        <tbody>
          {liste.map((l) => {
            const sc = statutCap(l.masse, ligue.saison);
            return (
              <tr key={l.id} className={l.id === moi ? 'moi' : ''}>
                <td className="gauche">
                  <NomEquipe id={l.id} />
                </td>
                <td>
                  <NoteEquipe id={l.id} />
                </td>
                <td>
                  {l.v}-{l.d}
                </td>
                <td className="gauche masque-mobile">
                  {l.meilleur ? <NomJoueur id={l.meilleur.id} /> : '—'}
                  {l.franchise && <div className="sous-titre">Franchise : {l.franchise.nom}</div>}
                </td>
                <td className="masque-mobile">{l.ageMoyen.toFixed(1).replace('.', ',')}</td>
                <td>{formaterMillions(l.masse)}</td>
                <td style={{ color: l.marge >= 0 ? 'var(--vert, #7bd88f)' : undefined }}>
                  {l.marge >= 0 ? '+' : '−'}
                  {formaterMillions(Math.abs(l.marge))}
                </td>
                <td className="masque-mobile">
                  <span className={`badge ${sc === 'apron2' || sc === 'apron1' ? 'rouge' : ''}`}>{LIBELLE_STATUT_CAP[sc]}</span>
                </td>
                <td className="masque-mobile">
                  {l.contrats}/{EFFECTIF_MAX}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre="Équipes de la ligue">
        <div className="ligne-actions">
          <div className="onglets">
            <button className={`btn ${groupes ? 'actif' : ''}`} onClick={() => setGroupes(true)}>
              Par statut
            </button>
            <button className={`btn ${!groupes ? 'actif' : ''}`} onClick={() => setGroupes(false)}>
              Toutes
            </button>
          </div>
          <select className="btn" value={tri} onChange={(e) => setTri(e.target.value as Tri)}>
            <option value="note">Trier par note</option>
            <option value="bilan">Trier par bilan</option>
            <option value="masse">Trier par masse salariale</option>
            <option value="marge">Trier par place sous le cap</option>
            <option value="age">Trier par jeunesse</option>
          </select>
        </div>
        <p className="sous-titre">
          Salary cap {formaterMillions(s.cap)} · taxe de luxe {formaterMillions(s.taxe)} · 1er apron {formaterMillions(s.apron1)} · 2e apron{' '}
          {formaterMillions(s.apron2)}. Le statut est celui que les GM utilisent pour juger un échange.
        </p>
        {!groupes && table(triees)}
      </Carte>
      {groupes &&
        GROUPES.map((g) => {
          const liste = triees.filter((l) => l.statut === g.statut);
          if (!liste.length) return null;
          return (
            <Carte key={g.statut} titre={`${g.titre} (${liste.length})`}>
              <p className="sous-titre">{g.texte}</p>
              {table(liste)}
            </Carte>
          );
        })}
    </div>
  );
}
