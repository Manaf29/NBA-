// Version PC (Windows) : le jeu dans sa propre fenêtre, sans navigateur et sans internet.
// Le jeu est servi à une adresse fixe (jeu://app/) : les sauvegardes restent en place d'une version à l'autre,
// dans le dossier de l'application (%APPDATA%\Front Office 27), même si on réinstalle.
// Mise à jour : comme sur Android, l'appli compare sa version à celle du site et télécharge le nouveau paquet du jeu.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, session, shell } = require('electron');
const { unzipSync } = require('fflate');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const SITE = 'https://manaf29.github.io/NBA-/';
const ORIGINE = 'jeu://app';
const DOSSIER_JEU = path.join(__dirname, 'jeu');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

protocol.registerSchemesAsPrivileged([{ scheme: 'jeu', privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true } }]);

// Le jeu est déjà ouvert : on ramène sa fenêtre devant (voir « second-instance ») au lieu d'en ouvrir une deuxième.
const seul = app.requestSingleInstanceLock();
if (!seul) app.exit(0);

/** @type {BrowserWindow | null} */
let fenetre = null;
/** Paquet téléchargé en cours d'utilisation (sinon le jeu livré avec l'appli). @type {Record<string, Uint8Array> | null} */
let paquet = null;
let version = { version: 'dev', date: 0 };

const dossierMaj = () => path.join(app.getPath('userData'), 'maj');
const lireJson = (f) => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {
    return null;
  }
};
const ecrireJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v));
const empreinte = (octets) => crypto.createHash('sha256').update(octets).digest('hex');
const oublierMaj = () => fs.rmSync(dossierMaj(), { recursive: true, force: true });

/** Choisit le jeu à lancer : la mise à jour téléchargée si elle est plus récente et en bon état, sinon celui livré. */
function choisirJeu() {
  paquet = null;
  version = lireJson(path.join(DOSSIER_JEU, 'version.json')) ?? version;
  const info = lireJson(path.join(dossierMaj(), 'maj.json'));
  if (!info) return;
  // Déjà essayée sans jamais avoir démarré correctement : on revient au jeu livré.
  if (!(info.date > (version.date ?? 0)) || info.essais >= 2) return oublierMaj();
  try {
    const zip = fs.readFileSync(path.join(dossierMaj(), 'jeu.zip'));
    if (empreinte(zip) !== info.checksum) throw new Error('paquet abîmé');
    const fichiers = unzipSync(zip);
    if (!fichiers['index.html']) throw new Error('paquet incomplet');
    ecrireJson(path.join(dossierMaj(), 'maj.json'), { ...info, essais: (info.essais ?? 0) + 1 });
    paquet = fichiers;
    version = { version: info.version, date: info.date };
  } catch {
    oublierMaj();
  }
}

function servir(requete) {
  const url = new URL(requete.url);
  const nom = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
  let corps = null;
  if (paquet) corps = paquet[nom] ?? null;
  else {
    const f = path.resolve(DOSSIER_JEU, nom);
    if (f.startsWith(DOSSIER_JEU + path.sep) && fs.existsSync(f)) corps = fs.readFileSync(f);
  }
  if (!corps) return new Response('Introuvable', { status: 404 });
  return new Response(corps, { headers: { 'Content-Type': TYPES[path.extname(nom)] ?? 'application/octet-stream' } });
}

/** Télécharge la version du site si elle est plus récente. Renvoie l'état à afficher dans le jeu. */
let verification = null;
function verifierMaj() {
  verification ??= (async () => {
    const r = await net.fetch(`${SITE}version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`le site répond ${r.status}`);
    const site = await r.json();
    if (!site.checksum || !(site.date > (version.date ?? 0))) return { etape: 'ajour' };
    const dejaLa = lireJson(path.join(dossierMaj(), 'maj.json'));
    if (dejaLa?.version !== site.version) {
      const z = await net.fetch(`${SITE}app.zip?v=${site.version}`);
      if (!z.ok) throw new Error(`le site répond ${z.status}`);
      const octets = Buffer.from(await z.arrayBuffer());
      if (empreinte(octets) !== site.checksum) throw new Error('téléchargement incomplet, réessaie dans quelques minutes');
      fs.mkdirSync(dossierMaj(), { recursive: true });
      fs.rmSync(path.join(dossierMaj(), 'maj.json'), { force: true });
      fs.writeFileSync(path.join(dossierMaj(), 'jeu.zip'), octets);
      ecrireJson(path.join(dossierMaj(), 'maj.json'), { version: site.version, date: site.date, checksum: site.checksum, essais: 0 });
    }
    return { etape: 'prete', id: site.version, version: site.version };
  })()
    .catch((e) => ({ etape: 'erreur', message: e.message.startsWith('net::') ? 'pas de connexion internet' : e.message }))
    .finally(() => (verification = null));
  return verification;
}

const duJeu = (e) => e.senderFrame?.url.startsWith(`${ORIGINE}/`);

ipcMain.handle('verifier-maj', (e) => (duJeu(e) ? verifierMaj() : null));
ipcMain.on('installer-maj', (e) => {
  if (!duJeu(e)) return;
  choisirJeu();
  fenetre?.loadURL(`${ORIGINE}/index.html`);
});
// Le jeu s'est affiché : cette version est bonne.
ipcMain.on('pret', (e) => {
  if (!duJeu(e) || !paquet) return;
  const f = path.join(dossierMaj(), 'maj.json');
  const info = lireJson(f);
  if (info?.version === version.version) ecrireJson(f, { ...info, essais: 0 });
});
ipcMain.on('quitter', (e) => duJeu(e) && app.quit());
// Les fenêtres « confirm » de Windows bloquent ensuite les champs de texte dans Electron : on passe par une vraie boîte de dialogue.
ipcMain.on('demander', (e, { message, choix }) => {
  // La réponse part dès qu'on écrit returnValue : ne l'écrire qu'une fois.
  if (!duJeu(e) || !fenetre) return void (e.returnValue = false);
  const boutons = Array.isArray(choix) ? choix.map(String) : ['OK'];
  const r = dialog.showMessageBoxSync(fenetre, {
    type: boutons.length > 1 ? 'question' : 'info',
    title: 'Front Office 27',
    message: String(message),
    buttons: boutons,
    defaultId: 0,
    cancelId: boutons.length - 1,
    noLink: true,
  });
  e.returnValue = r === 0;
});

function ouvrirFenetre() {
  fenetre = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    title: 'Front Office 27',
    icon: path.join(__dirname, 'icone.png'),
    backgroundColor: '#0b0e13',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  fenetre.once('ready-to-show', () => {
    fenetre?.maximize();
    fenetre?.show();
  });
  fenetre.on('closed', () => (fenetre = null));
  // F11 : plein écran.
  fenetre.webContents.on('before-input-event', (e, touche) => {
    if (touche.type !== 'keyDown' || touche.key !== 'F11') return;
    e.preventDefault();
    fenetre?.setFullScreen(!fenetre.isFullScreen());
  });
  // Les liens (achat du plan Pro, communauté) s'ouvrent dans le navigateur ; la fenêtre du jeu ne quitte jamais le jeu.
  fenetre.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  fenetre.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(`${ORIGINE}/`)) e.preventDefault();
  });
  void fenetre.loadURL(`${ORIGINE}/index.html`);
}

app.on('second-instance', () => {
  if (fenetre?.isMinimized()) fenetre.restore();
  fenetre?.focus();
});

app.whenReady().then(() => {
  if (!seul) return;
  Menu.setApplicationMenu(null);
  choisirJeu();
  protocol.handle('jeu', servir);
  session.defaultSession.setPermissionRequestHandler((_c, _p, repondre) => repondre(false));
  // Export d'une partie : directement dans Téléchargements, sans écraser un fichier existant.
  session.defaultSession.on('will-download', (_e, element) => {
    const { name, ext } = path.parse(path.basename(element.getFilename()));
    let cible = path.join(app.getPath('downloads'), name + ext);
    for (let i = 1; fs.existsSync(cible); i++) cible = path.join(app.getPath('downloads'), `${name} (${i})${ext}`);
    element.setSavePath(cible);
  });
  ouvrirFenetre();
});
app.on('window-all-closed', () => app.quit());
