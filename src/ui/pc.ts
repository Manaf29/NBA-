// Version PC (dossier pc/) : le jeu tourne dans sa propre fenêtre et parle à l'appli par `window.fo27pc`.
import { langueActuelle } from '../i18n/langue';

export type EtatMajPC = { etape: 'ajour' } | { etape: 'prete'; id: string; version: string } | { etape: 'erreur'; message: string };

interface PontPC {
  verifierMaj(): Promise<EtatMajPC>;
  installerMaj(): void;
  pret(): void;
  quitter(): void;
  demander(message: string, choix: string[]): boolean;
}

/** Présent seulement dans l'appli PC. */
export const pc: PontPC | undefined = (globalThis as { fo27pc?: PontPC }).fo27pc;

/** À appeler avant la langue : les messages passent ensuite par la traduction. */
export function preparerPC(): void {
  if (!pc) return;
  window.confirm = (m) => pc.demander(m ?? '', ['OK', langueActuelle() === 'en' ? 'Cancel' : 'Annuler']);
  window.alert = (m) => void pc.demander(String(m ?? ''), ['OK']);
}
