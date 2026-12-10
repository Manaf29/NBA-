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

const DOSSIER = 'NBA-GM';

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
  // Copie dans le cache de l'appli : sert au partage.
  const copie = await Filesystem.writeFile({
    path: nom,
    data: contenu,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  try {
    try {
      const p = await Filesystem.checkPermissions();
      if (p.publicStorage !== 'granted') await Filesystem.requestPermissions();
    } catch {
      // Android récent : pas de permission à demander pour ses propres fichiers.
    }
    await Filesystem.writeFile({
      path: `${DOSSIER}/${nom}`,
      data: contenu,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    });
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
