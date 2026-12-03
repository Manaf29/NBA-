import { joueursDisponibles } from '../../moteur/saison';
import {
  EXPLICATIONS,
  LIBELLES,
  TACTIQUE_DEFAUT,
  sommeMinutes,
  tactiqueAuto,
  type Rythme,
  type SystemeAttaque,
  type SystemeDefense,
  type Tactique,
  type Volume3,
} from '../../moteur/tactiques';
import { choisirCinq } from '../../moteur/match';
import { Carte, NomJoueur, Note, useJeu } from '../commun';

export function TactiqueVue() {
  const { ligue, actualiser } = useJeu();
  const moi = ligue.equipeJoueur;
  const joueurs = Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === moi)
    .sort((a, b) => b.general - a.general);
  const dispo = joueursDisponibles(ligue, moi);
  const conseil = tactiqueAuto(dispo);
  const t: Tactique = ligue.tactiques?.[moi] ?? { ...conseil };
  const perso = !!ligue.tactiques?.[moi];

  const enregistrer = async (n: Tactique | null) => {
    ligue.tactiques ??= {};
    if (n) ligue.tactiques[moi] = n;
    else delete ligue.tactiques[moi];
    await actualiser();
  };
  const changer = (p: Partial<Tactique>) => enregistrer({ ...t, ...p });

  const cinq = t.cinq ?? choisirCinq(dispo).map((j) => j.id);
  const minutes = t.minutes ?? {};
  const totalMinutes = sommeMinutes(t.minutes);
  const fin = t.finDeMatch ?? [];

  const basculer = (liste: string[], id: string, max: number) => (liste.includes(id) ? liste.filter((x) => x !== id) : liste.length < max ? [...liste, id] : liste);

  const Choix = <K extends string>({ titre, valeur, options, onChange }: { titre: string; valeur: K; options: Record<K, string>; onChange: (v: K) => void }) => (
    <label className="champ-tactique">
      <span>{titre}</span>
      <select className="btn" value={valeur} onChange={(e) => onChange(e.target.value as K)}>
        {(Object.keys(options) as K[]).map((k) => (
          <option key={k} value={k}>
            {options[k]}
          </option>
        ))}
      </select>
      {EXPLICATIONS[valeur] && <small className="sous-titre">{EXPLICATIONS[valeur]}</small>}
    </label>
  );

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre="Tactique de l'équipe">
        <p className="sous-titre">
          {perso
            ? 'Ta tactique est appliquée à chaque match.'
            : 'Mode automatique : ton staff applique la tactique conseillée ci-dessous. Modifie un réglage pour prendre la main.'}{' '}
          Les tactiques pèsent sur chaque possession et ont des contres : l'IA adapte aussi sa défense à ton équipe.
        </p>
        <div className="grille-tactique">
          <Choix<Rythme> titre="Rythme" valeur={t.rythme} options={LIBELLES.rythme} onChange={(v) => changer({ rythme: v })} />
          <Choix<SystemeAttaque> titre="Attaque" valeur={t.attaque} options={LIBELLES.attaque} onChange={(v) => changer({ attaque: v })} />
          <Choix<Volume3> titre="Volume de tirs à 3 pts" valeur={t.volume3} options={LIBELLES.volume3} onChange={(v) => changer({ volume3: v })} />
          <Choix<SystemeDefense> titre="Défense" valeur={t.defense} options={LIBELLES.defense} onChange={(v) => changer({ defense: v })} />
          <label className="champ-tactique">
            <span>Prise à deux sur la star adverse</span>
            <select className="btn" value={t.priseADeux ? 'oui' : 'non'} onChange={(e) => changer({ priseADeux: e.target.value === 'oui' })}>
              <option value="non">Non</option>
              <option value="oui">Oui</option>
            </select>
            <small className="sous-titre">{EXPLICATIONS.priseADeux}</small>
          </label>
        </div>
        <p className="sous-titre">
          Conseil du staff : rythme {LIBELLES.rythme[conseil.rythme].toLowerCase()}, attaque {LIBELLES.attaque[conseil.attaque].toLowerCase()}, volume à 3 pts{' '}
          {LIBELLES.volume3[conseil.volume3].toLowerCase()}.
        </p>
        <div className="ligne-actions">
          <button className="btn" onClick={() => enregistrer({ ...TACTIQUE_DEFAUT, ...conseil, cinq: t.cinq, minutes: t.minutes, finDeMatch: t.finDeMatch })}>
            Appliquer le conseil du staff
          </button>
          {perso && (
            <button className="btn" onClick={() => enregistrer(null)}>
              Tout repasser en automatique
            </button>
          )}
        </div>
      </Carte>

      <Carte titre="Rotation">
        <p className="sous-titre">
          Coche ton cinq de départ (5 joueurs) et tes joueurs de fin de match serrée (5 joueurs). Les minutes sont optionnelles : vide = automatique ;
          le total est ramené à 240 minutes. Un joueur blessé est remplacé automatiquement.
        </p>
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Joueur</th>
                <th>Poste</th>
                <th>Note</th>
                <th>Titulaire</th>
                <th>Minutes</th>
                <th>Fin de match</th>
              </tr>
            </thead>
            <tbody>
              {joueurs.map((j) => (
                <tr key={j.id}>
                  <td className="gauche">
                    <NomJoueur id={j.id} /> {j.blessure && <span className="badge rouge">Blessé</span>}
                  </td>
                  <td>{j.poste}</td>
                  <td>
                    <Note valeur={j.general} />
                  </td>
                  <td>
                    <input type="checkbox" checked={cinq.includes(j.id)} onChange={() => changer({ cinq: basculer(cinq, j.id, 5) })} />
                  </td>
                  <td>
                    <input
                      className="saisie"
                      type="number"
                      min={0}
                      max={48}
                      style={{ width: 64 }}
                      value={minutes[j.id] ?? ''}
                      placeholder="auto"
                      onChange={(e) => {
                        const m = { ...minutes };
                        const v = e.target.value === '' ? NaN : Math.max(0, Math.min(48, Number(e.target.value)));
                        if (Number.isNaN(v)) delete m[j.id];
                        else m[j.id] = v;
                        changer({ minutes: Object.keys(m).length ? m : undefined });
                      }}
                    />
                  </td>
                  <td>
                    <input type="checkbox" checked={fin.includes(j.id)} onChange={() => changer({ finDeMatch: basculer(fin, j.id, 5) })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="sous-titre">
          Titulaires : {cinq.length}/5 · Fin de match : {fin.length}/5{t.minutes ? ` · Minutes saisies : ${totalMinutes} (ramenées à 240)` : ''}
        </p>
        {t.minutes && (
          <button className="btn" onClick={() => changer({ minutes: undefined })}>
            Minutes automatiques
          </button>
        )}
      </Carte>
    </div>
  );
}
