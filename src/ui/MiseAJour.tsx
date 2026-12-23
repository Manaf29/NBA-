// Applis Android et PC : mise à jour automatique du jeu, sans réinstaller l'APK.
// Au lancement (et au retour dans l'appli), on regarde la version publiée sur le site. Si elle est plus récente,
// l'appli la télécharge en arrière-plan ; elle s'installe au prochain lancement, ou tout de suite avec le bouton.
// La partie est gardée : le jeu reste à la même adresse dans l'appli, donc la sauvegarde ne bouge pas.
// La carte « Version du jeu » (page Partie et accueil) affiche la version et permet de vérifier à la main.

import { useEffect, useState } from 'react';
import { pc } from './pc';

const SITE = 'https://manaf29.github.io/NBA-/';

/** Version du jeu affichée (le début du numéro de commit publié). */
export const VERSION_COURTE = __VERSION_JEU__ === 'dev' ? 'dev' : __VERSION_JEU__.slice(0, 7);

type Etat =
  | { etape: 'inactif' }
  | { etape: 'verification' }
  | { etape: 'ajour' }
  | { etape: 'telechargement'; version: string }
  | { etape: 'prete'; id: string; version: string }
  | { etape: 'erreur'; message: string };

let etat: Etat = { etape: 'inactif' };
const abonnes = new Set<(e: Etat) => void>();
const changer = (e: Etat) => {
  etat = e;
  abonnes.forEach((f) => f(e));
};

function useEtat(): Etat {
  const [e, setE] = useState(etat);
  useEffect(() => {
    abonnes.add(setE);
    return () => void abonnes.delete(setE);
  }, []);
  return e;
}

/** Dans l'appli (Android ou PC), pas dans un navigateur. */
async function estAppli(): Promise<boolean> {
  return !!pc || (await estNatif());
}

async function estNatif(): Promise<boolean> {
  const { Capacitor } = await import('@capacitor/core');
  return Capacitor.isNativePlatform();
}

/** Regarde la version publiée et télécharge la nouvelle si besoin. */
export async function verifierMiseAJour(): Promise<void> {
  if (etat.etape === 'verification' || etat.etape === 'telechargement') return;
  if (!(await estAppli())) return;
  if (etat.etape === 'prete') return changer(etat);
  changer({ etape: 'verification' });
  if (pc) return changer(await pc.verifierMaj());
  try {
    const { CapacitorUpdater } = await import('@capgo/capacitor-updater');
    const r = await fetch(`${SITE}version.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!r.ok) throw new Error(`le site répond ${r.status}`);
    const { version, checksum } = (await r.json()) as {
      version?: string;
      checksum?: string;
    };
    if (!version || version === 'dev' || version === __VERSION_JEU__) return changer({ etape: 'ajour' });
    changer({ etape: 'telechargement', version });
    const { bundles } = await CapacitorUpdater.list();
    let b = bundles.find((x) => x.version === version && x.status === 'success');
    if (!b) {
      if (!checksum) throw new Error('la nouvelle version est encore en cours de publication, réessaie dans quelques minutes');
      b = await CapacitorUpdater.download({
        url: `${SITE}app.zip?v=${version}`,
        version,
        checksum,
      });
    }
    await CapacitorUpdater.next({ id: b.id });
    changer({ etape: 'prete', id: b.id, version });
  } catch (e) {
    changer({ etape: 'erreur', message: (e as Error)?.message ?? String(e) });
  }
}

async function installer(id: string): Promise<void> {
  if (pc) return pc.installerMaj();
  const { CapacitorUpdater } = await import('@capgo/capacitor-updater');
  await CapacitorUpdater.set({ id });
}

/** Vérification au lancement et au retour dans l'appli, et bandeau quand la nouvelle version est prête. */
export function MiseAJour() {
  const e = useEtat();
  const [ferme, setFerme] = useState(false);

  useEffect(() => {
    let enlever: (() => void) | undefined;
    void (async () => {
      if (pc) return void verifierMiseAJour();
      if (!(await estNatif())) return;
      const { CapacitorUpdater } = await import('@capgo/capacitor-updater');
      // Indique que cette version démarre bien (sinon l'appli reviendrait à la précédente).
      await CapacitorUpdater.notifyAppReady().catch(() => {});
      void verifierMiseAJour();
      const { App: AppNative } = await import('@capacitor/app');
      const h = await AppNative.addListener('resume', () => void verifierMiseAJour());
      enlever = () => void h.remove();
    })();
    return () => enlever?.();
  }, []);

  if (e.etape !== 'prete' || ferme) return null;
  return (
    <div className="mise-a-jour">
      <span>Nouvelle version du jeu téléchargée. Ta partie est gardée.</span>
      <button className="btn btn-principal" onClick={() => void installer(e.id)}>
        Mettre à jour
      </button>
      <button className="btn" onClick={() => setFerme(true)}>
        Plus tard
      </button>
    </div>
  );
}

/** Version du jeu, et dans l'appli : bouton pour vérifier les mises à jour (avec le détail en cas de souci). */
export function VersionJeu() {
  const e = useEtat();
  const [natif, setNatif] = useState(false);
  useEffect(() => void estAppli().then(setNatif), []);
  const texte: Record<Etat['etape'], string> = {
    inactif: '',
    verification: 'Vérification…',
    ajour: 'Tu as la dernière version.',
    telechargement: 'Téléchargement de la nouvelle version…',
    prete: 'Nouvelle version prête.',
    erreur: `Mise à jour impossible : ${e.etape === 'erreur' ? e.message : ''}`,
  };
  return (
    <p className="sous-titre" style={{ textAlign: 'center' }}>
      Version du jeu : {VERSION_COURTE}
      {natif && (
        <>
          {' · '}
          {e.etape === 'prete' ? (
            <button className="btn-lien" onClick={() => void installer(e.id)}>
              Installer maintenant
            </button>
          ) : (
            <button className="btn-lien" onClick={() => void verifierMiseAJour()}>
              Rechercher une mise à jour
            </button>
          )}
          {texte[e.etape] && (
            <>
              <br />
              {texte[e.etape]}
            </>
          )}
        </>
      )}
    </p>
  );
}
