import { ChoixLangue } from '../ChoixLangue';
import { VersionJeu } from '../MiseAJour';
import { useEffect, useState } from 'react';
import { COPIES_MAX, creerCopie, exporterFichier, listerCopies, restaurerCopie, supprimerCopie, type ResumeCopie } from '../../sauvegarde/db';
import { formaterDate, nomSaison } from '../../moteur/saison';
import { Carte, useJeu } from '../commun';
import { enregistrerFichier, partagerFichier, type FichierEnregistre } from '../fichier';

const PHASES: Record<string, string> = {
  saison: 'saison régulière',
  playin: 'play-in',
  playoffs: 'playoffs',
  terminee: 'fin de saison',
  intersaison: 'été',
};

/** Sauvegardes manuelles : garder la partie à un moment donné, y revenir, l'exporter en fichier. */
export function Sauvegardes() {
  const { ligue, remplacer, quitter } = useJeu();
  const [copies, setCopies] = useState<ResumeCopie[]>([]);
  const [nom, setNom] = useState('');
  const [message, setMessage] = useState<{ texte: string; ok: boolean } | null>(null);
  const [fichier, setFichier] = useState<(FichierEnregistre & { nom: string }) | null>(null);
  const [occupe, setOccupe] = useState(false);

  const moment = `${nomSaison(ligue.saison)} · ${ligue.phase === 'saison' || ligue.phase === 'playoffs' || ligue.phase === 'playin' ? formaterDate(ligue, ligue.jour) : PHASES[ligue.phase]}`;
  const rafraichir = () =>
    listerCopies(ligue.id)
      .then(setCopies)
      .catch((e) => setMessage({ texte: String(e.message ?? e), ok: false }));
  useEffect(() => {
    rafraichir();
  }, [ligue.id]);

  const enregistrer = async () => {
    setOccupe(true);
    const erreur = await creerCopie(ligue, nom || moment).catch((e) => String(e.message ?? e));
    setOccupe(false);
    if (erreur) return setMessage({ texte: erreur, ok: false });
    setNom('');
    setMessage({ texte: 'Partie sauvegardée.', ok: true });
    rafraichir();
  };

  const revenir = async (c: ResumeCopie) => {
    if (!confirm(`Revenir à « ${c.nom} » ? Tout ce qui s'est passé depuis sera perdu (sauf si tu l'as sauvegardé aussi).`)) return;
    try {
      const l = await restaurerCopie(c.id);
      if (l) remplacer(l);
    } catch (e) {
      setMessage({ texte: (e as Error).message, ok: false });
    }
  };

  const effacer = async (c: ResumeCopie) => {
    if (!confirm(`Supprimer la sauvegarde « ${c.nom} » ?`)) return;
    await supprimerCopie(c.id);
    rafraichir();
  };

  const exporter = async () => {
    const f = exporterFichier(ligue);
    try {
      setFichier({
        ...(await enregistrerFichier(f.nom, f.contenu)),
        nom: f.nom,
      });
    } catch (e) {
      setFichier({
        message: `Export impossible : ${(e as Error)?.message ?? e}`,
        ok: false,
        nom: f.nom,
      });
    }
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <VersionJeu />
      <Carte titre="Langue">
        <ChoixLangue />
      </Carte>
      <Carte titre="Quitter la partie">
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Revenir à l’écran d’accueil pour changer de partie ou en commencer une nouvelle. Ta partie est déjà sauvegardée : tu la retrouveras telle quelle.
        </p>
        <button className="btn btn-principal" onClick={quitter}>
          Retour à l’accueil
        </button>
      </Carte>
      <Carte titre="Sauvegarder maintenant">
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Le jeu sauvegarde tout seul après chaque action. Ici, tu gardes en plus une copie de la partie à ce moment précis ({moment}) : tu pourras y revenir
          plus tard, par exemple avant la deadline ou avant un match important. {COPIES_MAX} sauvegardes au maximum par partie.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            className="saisie"
            style={{ flex: 1, minWidth: 200 }}
            placeholder={moment}
            value={nom}
            maxLength={60}
            onChange={(e) => setNom(e.target.value)}
          />
          <button className="btn btn-principal" disabled={occupe} onClick={enregistrer}>
            Sauvegarder
          </button>
        </div>
        {message && (
          <p className={message.ok ? '' : 'erreur'} style={message.ok ? { color: 'var(--vert)' } : undefined}>
            {message.texte}
          </p>
        )}
      </Carte>

      <Carte titre={`Mes sauvegardes (${copies.length}/${COPIES_MAX})`}>
        {copies.length === 0 && <p className="sous-titre">Aucune sauvegarde manuelle pour cette partie.</p>}
        {copies.map((c) => (
          <div key={c.id} className="score-match">
            <div style={{ flex: 1 }}>
              <strong>{c.nom}</strong>
              <div className="sous-titre">
                Saison {nomSaison(c.saison)} · {PHASES[c.phase]} · faite le {new Date(c.creeLe).toLocaleString('fr-FR')}
              </div>
            </div>
            <button className="btn btn-principal" onClick={() => revenir(c)}>
              Revenir ici
            </button>
            <button className="btn" onClick={() => effacer(c)} title="Supprimer">
              ✕
            </button>
          </div>
        ))}
      </Carte>

      <Carte titre="Fichier">
        <p className="sous-titre" style={{ marginTop: 0 }}>
          Télécharge ta partie dans un fichier pour la garder à l'abri (si le navigateur est vidé) ou la reprendre sur un autre appareil. Pour la recharger :
          écran d'accueil, « Importer une partie ».
        </p>
        <button className="btn" onClick={exporter}>
          ⬇ Exporter la partie
        </button>
        {fichier && (
          <>
            <p className={fichier.ok ? '' : 'erreur'} style={fichier.ok ? { color: 'var(--vert)' } : undefined}>
              {fichier.message}
            </p>
            {fichier.partage && (
              <button className="btn btn-principal" onClick={() => partagerFichier(fichier.partage!, fichier.nom).catch(() => undefined)}>
                Partager le fichier (Drive, WhatsApp, Fichiers…)
              </button>
            )}
          </>
        )}
      </Carte>
    </div>
  );
}
