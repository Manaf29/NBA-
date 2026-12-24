import {
  coupEnvoi,
  etapesPreparation,
  formaterDate,
  rencontrerProprio,
  planifierPresaison,
  nomSaison,
  passerEtape,
  prochaineEtape,
  type EtapePreparation,
} from '../moteur/saison';
import { LIBELLE_FORMAT, type FormatSaison } from '../moteur/calendrier';
import { Carte, useJeu, type Vue } from './commun';

/** Ce que fait le bouton d'une étape : ouvrir la bonne page, ou jouer l'étape. */
export function useEtapes() {
  const { ligue, aller, actualiser } = useJeu();
  const agir = async (e: EtapePreparation) => {
    const pages: Partial<Record<EtapePreparation['id'], Vue>> = {
      expansion: { page: 'expansion' },
      camp: { page: 'trainingcamp', ancre: '~training camp' },
      reunion: { page: 'vestiaire', ancre: '~reunion de debut' },
    };
    if (e.id === 'proprio') {
      rencontrerProprio(ligue);
      await actualiser();
      return aller({ page: 'proprio', ancre: '~objectif de la saison' });
    }
    if (pages[e.id]) return aller(pages[e.id]!);
    if (e.id === 'presaison') {
      planifierPresaison(ligue);
      await actualiser();
      return aller({ page: 'mesmatchs', ancre: '~matchs de presaison' });
    }
    if (e.id === 'effectif') return aller({ page: 'equipe', ancre: 'actions-requises' });
    coupEnvoi(ligue);
    await actualiser();
    aller({ page: 'tableau' });
  };
  const passer = async (e: EtapePreparation) => {
    if (e.id === 'camp' || e.id === 'reunion') passerEtape(ligue, e.id);
    await actualiser();
  };
  return { agir, passer };
}

export function libelleEtape(e: EtapePreparation): string {
  if (e.id === 'presaison') return 'Matchs de présaison';
  if (e.id === 'coupEnvoi') return 'Coup d’envoi de la saison';
  if (e.id === 'effectif') return 'Valider l’effectif';
  if (e.id === 'expansion') return 'Draft d’expansion';
  if (e.id === 'proprio') return 'Voir le proprio';
  return e.titre;
}

/** Bouton du bandeau pendant la préparation : l'étape suivante, et « Passer » si elle est facultative. */
export function BoutonsPreparation() {
  const { ligue } = useJeu();
  const { agir, passer } = useEtapes();
  const e = prochaineEtape(ligue);
  if (!e) return null;
  return (
    <>
      {e.facultative && (
        <button className="btn" onClick={() => passer(e)} title="Sauter cette étape">
          Passer
        </button>
      )}
      <button className="btn btn-principal btn-continuer" onClick={() => agir(e)}>
        {libelleEtape(e)} ▸
      </button>
    </>
  );
}

/** Feuille de route avant le coup d'envoi, en tête du tableau de bord. */
export function CartePreparation() {
  const { ligue } = useJeu();
  const { agir, passer } = useEtapes();
  const etapes = etapesPreparation(ligue);
  if (!etapes.length) return null;
  const suivante = etapes.find((e) => !e.faite);
  const format = ligue.reglages?.format ?? 'nba';
  const matchs = Math.round((ligue.calendrier.filter((m) => m.phase === 'saison').length * 2) / ligue.equipes.length);
  return (
    <Carte titre={`Avant le coup d’envoi de la saison ${nomSaison(ligue.saison)}`}>
      <p className="sous-titre">
        {ligue.equipes.length} équipes · {LIBELLE_FORMAT[format as FormatSaison]} : {matchs} matchs chacune, de fin octobre à mi-avril. Suis les étapes dans
        l’ordre ; le gros bouton orange en bas à gauche (ou la touche Espace) mène toujours à la suivante.
      </p>
      <ol className="prep-etapes">
        {etapes.map((e, i) => {
          const courante = e === suivante;
          return (
            <li key={e.id} className={`prep-etape ${e.faite ? 'faite' : ''} ${courante ? 'courante' : ''}`}>
              <span className="prep-num">{e.faite ? '✓' : i + 1}</span>
              <div style={{ flex: 1 }}>
                <strong>{e.titre}</strong>
                <span className="sous-titre" style={{ marginLeft: 8 }}>
                  {formaterDate(ligue, e.jour, true)}
                </span>
                {e.facultative && (
                  <span className="badge" style={{ marginLeft: 6 }}>
                    facultatif
                  </span>
                )}
                <div className="sous-titre">{e.texte}</div>
              </div>
              {courante && (
                <div style={{ display: 'flex', gap: 6 }}>
                  {e.facultative && (
                    <button className="btn" onClick={() => passer(e)}>
                      Passer
                    </button>
                  )}
                  <button className="btn btn-principal" onClick={() => agir(e)}>
                    {libelleEtape(e)}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </Carte>
  );
}
