/**
 * Repère les textes français du jeu (moteur et écrans) qui n'ont pas encore de traduction dans src/i18n/en.json.
 * Usage : node scripts/extraire-textes.cjs
 * Les parties variables des textes sont notées {0}, {1}… Ajouter ensuite les paires [français, anglais] dans en.json.
 */
const ts = require('typescript'),
  fs = require('fs'),
  path = require('path');
const files = [];
(function w(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) {
      if (!/data|scripts|i18n/.test(p)) w(p);
    } else if (/\.tsx?$/.test(f) && !/test\.ts/.test(f)) files.push(p);
  }
})('src');
const out = new Map();
const add = (s, k, f) => {
  s = s.replace(/\s+/g, ' ').trim();
  if (!/[A-Za-zÀ-ÿ]{2}/.test(s)) return;
  if (!out.has(s)) out.set(s, { k, f });
};
for (const f of files) {
  const src = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  (function v(n) {
    if (
      ts.isJsxAttribute(n) &&
      /^(className|classe|style|key|id|d|viewBox|type|name|href|src|role|points|transform|fill|stroke|couleur|ancre|page|htmlFor|value|inputMode)$/.test(
        n.name.getText(),
      )
    )
      return;
    if (
      ts.isCallExpression(n) &&
      /^(aller|document\.|window\.|localStorage|sessionStorage|console|useEtatVue|trouver|repere|nouvelId|dispatch)/.test(
        n.expression.getText().slice(0, 40),
      ) &&
      !/dispatch.*Error/.test(n.expression.getText())
    )
      return;
    if (
      ts.isCallExpression(n) &&
      /\.(includes|startsWith|endsWith|indexOf|replace|split|join|padStart|toLocale\w+|querySelector\w*|addEventListener|setAttribute)$/.test(
        n.expression.getText().split('\n').pop(),
      )
    ) {
      ts.forEachChild(n.expression, v);
      if (/\.(replace|join)$/.test(n.expression.getText().split('\n').pop())) n.arguments.slice(1).forEach(v);
      return;
    }
    if (ts.isImportDeclaration(n) || (ts.isTypeNode(n) && !ts.isExpressionWithTypeArguments(n))) return;
    if (ts.isJsxText(n)) add(n.text, 'jsx', f);
    else if (ts.isTemplateExpression(n)) {
      let s = n.head.text;
      n.templateSpans.forEach((t, i) => (s += `{${i}}` + t.literal.text));
      add(s, 'tpl', f);
    } else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const p = n.parent;
      if (
        ts.isJsxAttribute(p) &&
        !['title', 'placeholder', 'aria-label', 'alt', 'titre', 'sous', 'libelle', 'label', 'droite', 'texte', 'nom', 'valeur', 'detail', 'unite'].includes(
          p.name.getText(),
        )
      )
        return;
      if (ts.isPropertyAssignment(p) && p.name === n) {
      }
      if (ts.isBinaryExpression(p) && ['===', '!=='].includes(p.operatorToken.getText())) return;
      if (ts.isCaseClause(p) || ts.isLiteralTypeNode(p) || ts.isElementAccessExpression(p)) return;
      if (/^[a-z0-9_:.\-/#]+$/.test(n.text) && !/ /.test(n.text)) return;
      if (/^[a-z][a-z0-9]*[A-Z]\w*$/.test(n.text)) return;
      add(n.text, 'str', f);
    }
    ts.forEachChild(n, v);
  })(src);
}

const connus = new Set(JSON.parse(fs.readFileSync('src/i18n/en.json', 'utf8')).map(([f]) => f));
const technique =
  /^(#[0-9A-Fa-f]{3,8}$|@|~|SHA|Content-|M\d|var\(|https:|Ra1-|[A-Z]{2,4}$|[A-Z][a-z]+system|\{0\}(version|app)|[a-z0-9-]+-?\{0\}|\{0\}-|[a-z]+-[a-z-]*\{|nba-gm)/;
const manquants = [...out].filter(([s, o]) => !connus.has(s) && !technique.test(s) && !/noms\.ts$/.test(o.f));
for (const [s, o] of manquants) console.log(`${o.f} : ${s}`);
console.log(`${manquants.length} textes sans traduction sur ${out.size}.`);
