// Plan Pro : 4 saisons gratuites en Carrière GM ; le reste (saisons illimitées, Commissaire, Expansion,
// les futurs modes) se débloque une fois pour toutes, avec un code de licence acheté sur Gumroad.
import { useState } from 'react';
import { Fenetre } from './panneau';

/** Prix affiché (le prix réel est celui du produit sur Gumroad). */
export const PRIX_PRO = '5 $';
/** Saisons jouables gratuitement en Carrière GM. */
export const SAISONS_GRATUITES = 4;
/** Appareils sur lesquels un même code peut être activé. */
const APPAREILS_MAX = 3;

/**
 * Boutique Gumroad (à remplir une fois le produit créé) :
 * - lienAchat : le lien de la page du produit, ex. https://xxx.gumroad.com/l/front-office-27-pro
 * - productId : l'identifiant du produit (page du produit → Content → « License key » → product_id).
 * Le produit doit avoir « Generate a unique license key per sale » coché : Gumroad envoie le code par e-mail.
 */
export const GUMROAD = { lienAchat: 'https://frontoffice.gumroad.com/l/olnstw', productId: 'Ra1-H8FwC0HxAoBc4CMtUw==' };

const API = 'https://api.gumroad.com/v2/licenses/verify';
const CLE_LICENCE = 'fo27-licence';
const CLE_CREATEUR = 'fo27-createur';
/** Empreinte SHA-256 du code créateur (le code lui-même n'est pas dans le jeu). */
const EMPREINTE_CREATEUR = 'c7ba809926ec73d81d4bafb6b97b29369d89f578e1efb009bfab151c6ccd7851';

interface Licence {
  cle: string;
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

export const paiementPret = () => !!GUMROAD.lienAchat && !!GUMROAD.productId;

async function empreinte(texte: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

interface ReponseGumroad {
  success?: boolean;
  uses?: number;
  message?: string;
  purchase?: { product_id?: string; refunded?: boolean; chargebacked?: boolean; disputed?: boolean };
}

/** Vérifie un code auprès de Gumroad ; `compter` ajoute une activation (un appareil de plus). */
async function verifier(cle: string, compter: boolean): Promise<ReponseGumroad> {
  const r = await fetch(API, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ product_id: GUMROAD.productId, license_key: cle, increment_uses_count: String(compter) }).toString(),
  });
  return (await r.json()) as ReponseGumroad;
}

const annule = (r: ReponseGumroad) => !!(r.purchase?.refunded || r.purchase?.chargebacked || r.purchase?.disputed);

/** Active un code : code créateur, ou licence Gumroad. Renvoie un message d'erreur, ou null si c'est bon. */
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
  if (!GUMROAD.productId) return 'Le paiement n’est pas encore ouvert : les codes Pro arrivent très bientôt.';
  try {
    const r = await verifier(c, true);
    if (!r.success) return 'Code inconnu. Vérifie qu’il est bien copié (il est dans l’e-mail de Gumroad après l’achat).';
    if (annule(r)) return 'Cet achat a été remboursé ou annulé : le code n’est plus valable.';
    if ((r.uses ?? 1) > APPAREILS_MAX) return `Ce code a déjà été activé sur ${APPAREILS_MAX} appareils, le maximum.`;
    localStorage.setItem(CLE_LICENCE, JSON.stringify({ cle: c, verifiee: Date.now() } satisfies Licence));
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
    const r = await verifier(l.cle, false);
    if (r.success === false || annule(r)) localStorage.removeItem(CLE_LICENCE);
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
              <span>une seule fois · débloqué pour toujours · TVA ajoutée au paiement selon ton pays</span>
            </div>
            {paiementPret() ? (
              <button className="btn btn-principal pro-acheter" onClick={() => window.open(GUMROAD.lienAchat, '_blank', 'noopener')}>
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
