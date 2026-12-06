// Appli Android : mise à jour automatique du jeu, sans réinstaller l'APK.
// Au lancement (et au retour dans l'appli), on regarde la version publiée sur le site. Si elle est plus récente,
// l'appli la télécharge en arrière-plan ; elle s'installe au prochain lancement, ou tout de suite avec le bouton.
// La partie est gardée : le jeu reste à la même adresse dans l'appli, donc la sauvegarde ne bouge pas.

import { useEffect, useState } from 'react';

const SITE = 'https://manaf29.github.io/NBA-/';

export function MiseAJour() {
  const [prete, setPrete] = useState<{ id: string } | null>(null);
  const [ferme, setFerme] = useState(false);

  useEffect(() => {
    let enCours = false;
    let enlever: (() => void) | undefined;
    void import('@capacitor/core').then(async ({ Capacitor }) => {
      if (!Capacitor.isNativePlatform()) return;
      const { CapacitorUpdater } = await import('@capgo/capacitor-updater');
      // Indique que cette version démarre bien (sinon l'appli reviendrait à la précédente).
      await CapacitorUpdater.notifyAppReady().catch(() => {});
      const verifier = async () => {
        if (enCours) return;
        enCours = true;
        try {
          const r = await fetch(`${SITE}version.json?t=${Date.now()}`, { cache: 'no-store' });
          if (!r.ok) return;
          const { version } = (await r.json()) as { version?: string };
          if (!version || version === 'dev' || version === __VERSION_JEU__) return;
          const { bundles } = await CapacitorUpdater.list();
          let b = bundles.find((x) => x.version === version && x.status === 'success');
          if (!b) b = await CapacitorUpdater.download({ url: `${SITE}app.zip?v=${version}`, version });
          await CapacitorUpdater.next({ id: b.id });
          setPrete({ id: b.id });
        } catch {
          // Pas de réseau ou téléchargement raté : on réessaiera au prochain lancement.
        } finally {
          enCours = false;
        }
      };
      void verifier();
      const { App: AppNative } = await import('@capacitor/app');
      const h = await AppNative.addListener('resume', () => void verifier());
      enlever = () => void h.remove();
    });
    return () => enlever?.();
  }, []);

  if (!prete || ferme) return null;
  return (
    <div className="mise-a-jour">
      <span>🔄 Nouvelle version du jeu téléchargée. Ta partie est gardée.</span>
      <button
        className="btn btn-principal"
        onClick={() => void import('@capgo/capacitor-updater').then(({ CapacitorUpdater }) => CapacitorUpdater.set({ id: prete.id }))}
      >
        Mettre à jour
      </button>
      <button className="btn" onClick={() => setFerme(true)}>
        Plus tard
      </button>
    </div>
  );
}
