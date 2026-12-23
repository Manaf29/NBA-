import { LIGUE } from '../moteur/marque';
// Enregistrer un fichier (sauvegarde exportée, notes modifiées…).
// Navigateur : téléchargement classique. Appli Android : le lien « télécharger » ne fait rien dans l'appli,
// donc on écrit le fichier dans Documents/NBA-GM du téléphone, et on peut aussi le partager (Drive, WhatsApp, Fichiers…).

import { Capacitor } from '@capacitor/core';

export interface FichierEnregistre {
  message: string;
  ok: boolean;
  /** dans l'appli : adresse d'une copie du fichier, pour le partager */
  partage?: string;
}

const DOSSIER = `${LIGUE}-GM`;
const TAILLE_MORCEAU = 256 * 1024;

export async function enregistrerFichier(nom: string, contenu: string): Promise<FichierEnregistre> {
  if (!Capacitor.isNativePlatform()) {
    const url = URL.createObjectURL(new Blob([contenu], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nom;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return {
      message: `Fichier « ${nom} » téléchargé (dossier Téléchargements).`,
      ok: true,
    };
  }
  if (!Capacitor.isPluginAvailable('Filesystem'))
    return {
      message: 'Cette version de l’appli ne sait pas encore enregistrer de fichier : installe le dernier APK (par-dessus, sans désinstaller).',
      ok: false,
    };
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
  // Une sauvegarde pèse ~10 Mo : envoyée d'un coup au téléphone, elle dépassait la mémoire de l'appli (fermeture
  // brutale). On l'écrit par morceaux de 256 Ko, une seule fois, puis le téléphone la copie lui-même.
  const ecrire = async (path: string, directory: (typeof Directory)[keyof typeof Directory], recursive = false) => {
    let debut = 0;
    let premier = true;
    while (premier || debut < contenu.length) {
      let fin = Math.min(contenu.length, debut + TAILLE_MORCEAU);
      // Ne jamais couper un caractère en deux (emoji, lettres hors du plan de base).
      const code = contenu.charCodeAt(fin - 1);
      if (fin < contenu.length && code >= 0xd800 && code <= 0xdbff) fin--;
      const data = contenu.slice(debut, fin);
      if (premier) await Filesystem.writeFile({ path, data, directory, encoding: Encoding.UTF8, recursive });
      else await Filesystem.appendFile({ path, data, directory, encoding: Encoding.UTF8 });
      premier = false;
      debut = fin;
    }
  };
  // Copie dans le cache de l'appli : sert au partage.
  await ecrire(nom, Directory.Cache);
  const copie = await Filesystem.getUri({ path: nom, directory: Directory.Cache });
  try {
    try {
      const p = await Filesystem.checkPermissions();
      if (p.publicStorage !== 'granted') await Filesystem.requestPermissions();
    } catch {
      // Android récent : pas de permission à demander pour ses propres fichiers.
    }
    try {
      await Filesystem.mkdir({ path: DOSSIER, directory: Directory.Documents, recursive: true });
    } catch {
      // le dossier existe déjà
    }
    try {
      await Filesystem.copy({ from: nom, directory: Directory.Cache, to: `${DOSSIER}/${nom}`, toDirectory: Directory.Documents });
    } catch {
      await ecrire(`${DOSSIER}/${nom}`, Directory.Documents, true);
    }
    return {
      message: `Fichier « ${nom} » enregistré dans le dossier Documents › ${DOSSIER} du téléphone (appli Fichiers).`,
      ok: true,
      partage: copie.uri,
    };
  } catch {
    return {
      message: `Le dossier Documents n’est pas accessible : utilise « Partager » pour l’envoyer sur Drive, WhatsApp ou dans Fichiers.`,
      ok: false,
      partage: copie.uri,
    };
  }
}

/** Ouvre le menu de partage du téléphone avec le fichier. */
export async function partagerFichier(uri: string, nom: string): Promise<void> {
  const { Share } = await import('@capacitor/share');
  await Share.share({
    title: nom,
    files: [uri],
    dialogTitle: 'Envoyer la sauvegarde',
  });
}
