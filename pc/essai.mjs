// Essai de l'appli PC construite : la lancer, commencer une carrière, fermer, relancer, retrouver la partie.
// Usage : node pc/essai.mjs <chemin de l'exécutable> [dossier des captures] [arguments en plus…]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [exe, captures = 'pc/sortie/captures', ...plus] = process.argv.slice(2);
const PORT = 9333;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(captures, { recursive: true });

async function lancer() {
  const proc = spawn(exe, [`--remote-debugging-port=${PORT}`, ...plus], { stdio: 'inherit' });
  let cible;
  let vues = 'rien';
  proc.once('exit', (code) => console.log('Appli fermée, code', code));
  for (let i = 0; i < 60 && !cible; i++) {
    await pause(500);
    cible = await fetch(`http://127.0.0.1:${PORT}/json`)
      .then((r) => r.json())
      .then((l) => ((vues = JSON.stringify(l.map((x) => [x.type, x.url]))), l).find((x) => x.url.startsWith('jeu://app/')))
      .catch(() => undefined);
  }
  if (!cible) throw new Error(`l'appli ne s'est pas ouverte (fenêtres vues : ${vues})`);
  const ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((ok, non) => ((ws.onopen = ok), (ws.onerror = non)));
  const attentes = new Map();
  let n = 0;
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    attentes.get(d.id)?.(d);
    if (d.method === 'Runtime.exceptionThrown') throw new Error(`erreur dans le jeu : ${JSON.stringify(d.params.exceptionDetails)}`);
  };
  const cdp = (method, params = {}) =>
    new Promise((ok) => {
      attentes.set(++n, ok);
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  await cdp('Runtime.enable');
  const js = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(`${expression} : ${r.result.exceptionDetails.exception?.description}`);
    return r.result.result.value;
  };
  const attendre = async (condition, quoi) => {
    for (let i = 0; i < 150; i++) {
      if (await js(`!!(${condition})`)) return;
      await pause(200);
    }
    await capture('echec');
    throw new Error(`pas vu : ${quoi}`);
  };
  const capture = async (nom) => {
    const r = await cdp('Page.captureScreenshot', { format: 'png' });
    writeFileSync(path.join(captures, `${nom}.png`), Buffer.from(r.result.data, 'base64'));
  };
  const fermer = async () => {
    const fini = new Promise((ok) => proc.once('exit', ok));
    await js('window.fo27pc.quitter()').catch(() => {});
    await Promise.race([fini, pause(8000).then(() => Promise.reject(new Error("l'appli ne se ferme pas")))]);
  };
  return { js, attendre, capture, fermer };
}

let a = await lancer();
await a.attendre(`document.querySelector('.fo-menu')`, 'le menu (ouvert tout seul)');
console.log('Langue :', await a.js('document.documentElement.lang'), '· version :', await a.js(`fetch('version.json').then((r) => r.text())`));
await a.capture('menu');
await a.js(`document.querySelectorAll('.fo-mode')[0].click()`);
await a.attendre(`document.querySelector('.fo-eq')`, 'le choix du club');
await a.js(`[...document.querySelectorAll('.fo-eq')].find((x) => x.textContent.includes('Lakerz')).click()`);
await pause(300);
await a.js(`[...document.querySelectorAll('.btn-principal')].at(-1).click()`);
await a.attendre(`document.querySelector('input')`, 'le nom du manager');
await a.js(
  `(() => { const c = document.querySelector('input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(c, 'Alex'); c.dispatchEvent(new Event('input', { bubbles: true })); })()`,
);
await pause(300);
await a.js(`[...document.querySelectorAll('.btn-principal')].at(-1).click()`);
await a.attendre(`document.querySelector('.menu-lateral') && !document.querySelector('.pf')`, 'le bureau du manager');
await pause(1500);
await a.capture('partie');
console.log('Mise à jour :', JSON.stringify(await a.js('window.fo27pc.verifierMaj()')));
await a.fermer();

a = await lancer();
await a.attendre(`document.querySelector('.fo-reprendre')`, 'la partie sauvegardée après relance');
await a.capture('relance');
await a.js(`document.querySelector('.fo-reprendre .btn-principal').click()`);
await a.attendre(`document.querySelector('.menu-lateral')`, 'la partie reprise');
await a.fermer();
console.log('Essai réussi : la partie est retrouvée après fermeture.');
process.exit(0);
