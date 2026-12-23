// Plan Pro : 4 saisons gratuites en Carrière GM ; le reste (saisons illimitées, Commissaire, Expansion,
// les futurs modes) se débloque une fois pour toutes, avec un code acheté sur Lemon Squeezy.
import { useState } from 'react';
import { Fenetre } from './panneau';

/** Prix affiché (le prix réel est celui du produit sur Lemon Squeezy). */
export const PRIX_PRO = '3,99 €';
/** Saisons jouables gratuitement en Carrière GM. */
export const SAISONS_GRATUITES = 4;

/**
 * Boutique Lemon Squeezy (à remplir une fois le compte et le produit créés) :
 * - lienAchat : le lien de paiement du produit (Share → « Checkout URL »), ex. https://xxx.lemonsqueezy.com/buy/…
 * - storeId / productId : identifiants de la boutique et du produit, pour refuser les codes d'une autre boutique.
 * Le produit doit avoir les « License keys » activées : Lemon Squeezy envoie le code par e-mail après l'achat.
 */
export const LEMON = { lienAchat: '', storeId: 0, productId: 0 };

const API = 'https://api.lemonsqueezy.com/v1/licenses';
const CLE_LICENCE = 'fo27-licence';
const CLE_CREATEUR = 'fo27-createur';
/** Empreinte SHA-256 du code créateur (le code lui-même n'est pas dans le jeu). */
const EMPREINTE_CREATEUR = 'c7ba809926ec73d81d4bafb6b97b29369d89f578e1efb009bfab151c6ccd7851';

interface Licence {
  cle: string;
  instance: string;
  /** dernière vérification en ligne (ms) */
  verifiee: number;
}

function lire<T>(cle: string): T | null {
  try {
    const v = localStorage.getItem(cle);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}

export function estCreateur(): boolean {
  try {
    return localStorage.getItem(CLE_CREATEUR) === '1';
  } catch {
    return false;
  }
}

export function quitterModeCreateur(): void {
  try {
    localStorage.removeItem(CLE_CREATEUR);
  } catch {
    /* rien */
  }
}

/** Pro débloqué sur cet appareil (une licence activée, ou le mode créateur pour les tests). */
export function estPro(): boolean {
  return estCreateur() || !!lire<Licence>(CLE_LICENCE);
}

/** Une saison de Carrière GM au-delà des saisons gratuites demande le plan Pro. */
export function saisonVerrouillee(saison: number, saisonInitiale: number | undefined): boolean {
  return !estPro() && saison - (saisonInitiale ?? saison) >= SAISONS_GRATUITES;
}

export const paiementPret = () => !!LEMON.lienAchat;

async function empreinte(texte: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

interface ReponseLemon {
  activated?: boolean;
  valid?: boolean;
  error?: string | null;
  license_key?: { status?: string };
  instance?: { id?: string } | null;
  meta?: { store_id?: number; product_id?: number };
}

async function appeler(action: 'activate' | 'validate', corps: Record<string, string>): Promise<ReponseLemon> {
  const r = await fetch(`${API}/${action}`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(corps).toString(),
  });
  return (await r.json()) as ReponseLemon;
}

/** Le code vient bien de notre boutique et de notre produit. */
function bonProduit(r: ReponseLemon): boolean {
  if (LEMON.storeId && r.meta?.store_id !== LEMON.storeId) return false;
  if (LEMON.productId && r.meta?.product_id !== LEMON.productId) return false;
  return true;
}

/** Active un code : code créateur, ou licence Lemon Squeezy. Renvoie un message d'erreur, ou null si c'est bon. */
export async function activerCode(code: string): Promise<string | null> {
  const c = code.trim();
  if (!c) return 'Entre ton code.';
  try {
    if ((await empreinte(c.toUpperCase())) === EMPREINTE_CREATEUR) {
      localStorage.setItem(CLE_CREATEUR, '1');
      return null;
    }
  } catch {
    /* empreinte indisponible : on tente la licence */
  }
  try {
    const r = await appeler('activate', { license_key: c, instance_name: `Front Office 27 · ${navigator.platform || 'appareil'}` });
    if (!r.activated || !r.instance?.id) {
      if (r.error && /limit/i.test(r.error)) return 'Ce code a déjà été activé sur le nombre maximum d’appareils.';
      return 'Code inconnu ou désactivé. Vérifie qu’il est bien copié (il est dans l’e-mail de Lemon Squeezy).';
    }
    if (!bonProduit(r)) return 'Ce code ne correspond pas à Front Office 27 Pro.';
    localStorage.setItem(CLE_LICENCE, JSON.stringify({ cle: c, instance: r.instance.id, verifiee: Date.now() } satisfies Licence));
    return null;
  } catch {
    return 'Impossible de joindre le serveur de paiement : vérifie ta connexion internet et réessaie.';
  }
}

/**
 * Vérification discrète au lancement (au plus une fois par semaine, seulement si internet répond) :
 * un code remboursé ou désactivé retire le Pro. Hors ligne, le Pro reste.
 */
export async function verifierLicence(): Promise<void> {
  const l = lire<Licence>(CLE_LICENCE);
  if (!l || Date.now() - l.verifiee < 7 * 86400000) return;
  try {
    const r = await appeler('validate', { license_key: l.cle, instance_id: l.instance });
    if (r.valid === false || (r.license_key?.status && ['disabled', 'expired'].includes(r.license_key.status))) localStorage.removeItem(CLE_LICENCE);
    else localStorage.setItem(CLE_LICENCE, JSON.stringify({ ...l, verifiee: Date.now() }));
  } catch {
    /* hors ligne : on garde le Pro */
  }
}

export const AVANTAGES_PRO = [
  'Carrière GM sans limite de saisons',
  'Mode Commissaire de la ligue',
  'Mode Expansion : crée ta franchise et monte-la par la draft d’expansion',
  'Les prochains modes (Collège…) dès leur sortie',
];

/** Fenêtre « Passer au plan Pro » : acheter, puis entrer le code reçu par e-mail. */
export function FenetrePro({ fermer, raison, debloque }: { fermer: () => void; raison?: string; debloque?: () => void }) {
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [attente, setAttente] = useState(false);
  const [ok, setOk] = useState(false);
  const activer = async () => {
    setAttente(true);
    setErreur(null);
    const e = await activerCode(code);
    setAttente(false);
    if (e) setErreur(e);
    else {
      setOk(true);
      debloque?.();
    }
  };
  return (
    <Fenetre fermer={fermer}>
      <div className="carte pro-carte">
        <div className="surtitre">Front Office 27 · Plan Pro</div>
        <h2 className="pro-titre">{ok ? 'Merci, tout est débloqué' : 'Débloque tout le jeu'}</h2>
        {ok ? (
          <>
            <p>{estCreateur() ? 'Mode créateur activé sur cet appareil.' : 'Ton plan Pro est activé sur cet appareil, pour toujours.'}</p>
            <div className="ligne-actions" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-principal" onClick={fermer}>
                Continuer
              </button>
            </div>
          </>
        ) : (
          <>
            {raison && <p>{raison}</p>}
            <ul className="pro-liste">
              {AVANTAGES_PRO.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
            <div className="pro-prix">
              <strong>{PRIX_PRO}</strong>
              <span>une seule fois · débloqué pour toujours · TVA comprise</span>
            </div>
            {paiementPret() ? (
              <button className="btn btn-principal pro-acheter" onClick={() => window.open(LEMON.lienAchat, '_blank', 'noopener')}>
                Acheter le plan Pro
              </button>
            ) : (
              <p className="sous-titre">Le paiement ouvre très bientôt. Tes parties en cours seront gardées telles quelles.</p>
            )}
            <div className="pro-code">
              <label className="sous-titre" htmlFor="code-pro">
                Tu as déjà un code ? Il est dans l’e-mail reçu après l’achat.
              </label>
              <div className="ligne-actions">
                <input
                  id="code-pro"
                  value={code}
                  placeholder="Ton code Pro"
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !attente && activer()}
                />
                <button className="btn" disabled={attente || !code.trim()} onClick={activer}>
                  {attente ? 'Vérification…' : 'Activer'}
                </button>
              </div>
              {erreur && <p style={{ color: 'var(--rouge)', margin: '6px 0 0' }}>{erreur}</p>}
            </div>
            <div className="ligne-actions" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
              <button className="btn" onClick={fermer}>
                Plus tard
              </button>
            </div>
          </>
        )}
      </div>
    </Fenetre>
  );
}
