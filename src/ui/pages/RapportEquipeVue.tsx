// Rapport d'équipe : points forts, points faibles, meilleurs joueurs par domaine, stats en match, tactiques conseillées.

import { rapportEquipe, type LigneDomaine } from "../../moteur/rapportEquipe";
import { LIBELLES } from "../../moteur/tactiques";
import { Carte, NomJoueur, useJeu } from "../commun";

const ordinal = (n: number) => (n === 1 ? "1er" : `${n}e`);

function couleurRang(rang: number, n: number): string {
  if (rang <= Math.ceil(n * 0.27)) return "#3ecf8e";
  if (rang > n - Math.ceil(n * 0.27)) return "#ff6b6b";
  return "#e2c44d";
}

function Barre({ l, n }: { l: LigneDomaine; n: number }) {
  const c = couleurRang(l.rang, n);
  const pct = Math.max(4, Math.min(100, ((l.valeur - 40) / 45) * 100));
  return (
    <div className="rapport-barre">
      <div className="rapport-barre-fond">
        <div style={{ width: `${pct}%`, background: c }} />
      </div>
    </div>
  );
}

export function RapportEquipeVue() {
  const { ligue } = useJeu();
  const r = rapportEquipe(ligue, ligue.equipeJoueur);
  const n = r.nbEquipes;
  const t = r.tactiqueStaff;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="deux-colonnes">
        <Carte titre="✅ Points forts">
          <ul className="rapport-liste">
            {r.forces.map((l) => (
              <li key={l.domaine.cle}>
                <strong>{l.domaine.nom}</strong>{" "}
                <span className="sous-titre">
                  · {ordinal(l.rang)} de la ligue
                </span>
                <div className="sous-titre">
                  {l.meilleurs.slice(0, 2).map((m, i) => (
                    <span key={m.id}>
                      {i > 0 && ", "}
                      <NomJoueur id={m.id} /> ({m.valeur})
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </Carte>
        <Carte titre="❌ Points faibles">
          <ul className="rapport-liste">
            {r.faiblesses.map((l) => (
              <li key={l.domaine.cle}>
                <strong>{l.domaine.nom}</strong>{" "}
                <span className="sous-titre">
                  · {ordinal(l.rang)} de la ligue
                </span>
              </li>
            ))}
          </ul>
          <p className="sous-titre" style={{ marginBottom: 0 }}>
            Banc (6e à 9e joueurs) : note moyenne {r.banc.valeur},{" "}
            {ordinal(r.banc.rang)} de la ligue.
          </p>
        </Carte>
      </div>

      <Carte titre="🧠 Tactiques conseillées">
        <ul className="rapport-liste">
          {r.conseils.map((c) => (
            <li key={c}>👉 {c}</li>
          ))}
        </ul>
        <p className="sous-titre" style={{ marginBottom: 0 }}>
          Ce que ton staff choisirait : rythme{" "}
          {LIBELLES.rythme[t.rythme].toLowerCase()}, attaque{" "}
          {LIBELLES.attaque[t.attaque].toLowerCase()}, volume à 3 pts{" "}
          {LIBELLES.volume3[t.volume3].toLowerCase()}, défense{" "}
          {LIBELLES.defense[t.defense].toLowerCase()}. À régler dans « Tactique
          et minutes ».
        </p>
      </Carte>

      <Carte titre="📊 Profil de l’équipe">
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Moyenne des attributs de ta rotation (les 9 meilleurs joueurs valides,
          le cinq compte plus), comparée aux {n} équipes. Vert : dans le haut du
          classement ; rouge : dans le bas.
        </p>
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche">Domaine</th>
                <th>Note</th>
                <th>Rang</th>
                <th
                  className="gauche masque-mobile"
                  style={{ width: "22%" }}
                ></th>
                <th className="gauche">Meilleurs joueurs</th>
              </tr>
            </thead>
            <tbody>
              {r.domaines.map((l) => (
                <tr key={l.domaine.cle}>
                  <td className="gauche">{l.domaine.nom}</td>
                  <td>
                    <strong>{l.valeur}</strong>
                  </td>
                  <td
                    style={{ color: couleurRang(l.rang, n), fontWeight: 700 }}
                  >
                    {ordinal(l.rang)}
                  </td>
                  <td className="gauche masque-mobile">
                    <Barre l={l} n={n} />
                  </td>
                  <td className="gauche">
                    {l.meilleurs.map((m, i) => (
                      <span key={m.id}>
                        {i > 0 && " · "}
                        <NomJoueur id={m.id} />{" "}
                        <span className="sous-titre">{m.valeur}</span>
                      </span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Carte>

      <Carte titre="🏀 En match cette saison">
        {r.stats.length ? (
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Par match</th>
                  <th>Valeur</th>
                  <th>Rang</th>
                </tr>
              </thead>
              <tbody>
                {r.stats.map((s) => (
                  <tr key={s.libelle}>
                    <td className="gauche">{s.libelle}</td>
                    <td>{s.valeur}</td>
                    <td
                      style={{ color: couleurRang(s.rang, n), fontWeight: 700 }}
                    >
                      {ordinal(s.rang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="sous-titre">
            Les stats en match apparaissent après quelques matchs de saison
            régulière.
          </p>
        )}
      </Carte>
    </div>
  );
}
