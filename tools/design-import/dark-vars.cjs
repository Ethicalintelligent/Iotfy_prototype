// Dark theme for hand-written design stylesheets (GPS Vehicle Tracking, 10 Dec 2026).
// Usage: node tools/design-import/dark-vars.cjs --out <dark.css> <file.css>...
//
// Rewrites each file in place: every light background / line colour and every dark text colour
// becomes var(--stx-<role>-<hex>, <original colour>). The fallback is the original, so the light
// theme is unchanged. <dark.css> gets one :root[data-theme='dark'] block giving each variable a
// dark value: neutrals take the app's dark tokens (--st-app-*, see the product's dark-theme.css),
// pastel tints keep their hue at a dark lightness, dark coloured text keeps its hue at a light one.
// Saturated (status) colours, white text on fills and faint shadows are left as they are.
// Safe to re-run: it unwraps its own earlier output first, so <dark.css> always lists every variable.
const fs = require('fs');

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
if (outIdx < 0 || !args[outIdx + 1]) {
  console.error('Usage: node dark-vars.cjs --out <dark.css> <file.css>...');
  process.exit(1);
}
const out = args[outIdx + 1];
const files = args.filter((_, i) => i !== outIdx && i !== outIdx + 1);

const COLOR =
  /#[0-9a-fA-F]{3,8}\b|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(?:,\s*[\d.]+\s*)?\)|\bwhite\b/g;
const WRAPPED = /var\((--stx-[a-z0-9-]+), (#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|white)\)/g;
const TEXT =
  /^(color|fill|stroke|caret-color|-webkit-text-fill-color|text-decoration-color|accent-color)$/;
const BG = /^(background|background-color|background-image|--[a-zA-Z0-9-]+)$/;
const LINE = /^(border|border-[a-z-]+|outline|outline-color|box-shadow|column-rule)$/;

const hex2 = (n) => Math.round(n).toString(16).padStart(2, '0');
function parse(v) {
  v = v.toLowerCase().replace(/\s+/g, '');
  if (v === 'white') return [255, 255, 255, 1];
  if (v[0] === '#') {
    let h = v.slice(1);
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
      a,
    ];
  }
  const m = v.match(/rgba?\(([\d.]+),([\d.]+),([\d.]+)(?:,([\d.]+))?\)/);
  return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null;
}
const lum = ([r, g, b]) => {
  const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const sat = ([r, g, b]) => {
  const mx = Math.max(r, g, b);
  return mx === 0 ? 0 : (mx - Math.min(r, g, b)) / mx;
};

/** [role, dark value] or null to leave the colour as it is. */
function roleOf(prop, c) {
  const [r, g, b, a] = c;
  const L = lum(c);
  const s = sat(c);
  const rgb = `rgb(${r} ${g} ${b})`;
  if (TEXT.test(prop)) {
    if (a < 0.5 || L > 0.6) return null; // light text sits on fills: keep
    // greys, slate greys included (#748093, #4E5A6B: saturation up to ~0.3)
    if (s < 0.35)
      return [
        'fg',
        L < 0.03 ? 'var(--st-app-ink)' : L < 0.12 ? 'var(--st-app-soft)' : 'var(--st-app-muted)',
      ];
    // coloured text that cannot reach 4.5:1 on the dark surfaces (they need L ≥ ~0.27): light,
    // same hue. Brighter colours (orange, amber, mint…) already pass and stay.
    if (L < 0.3) return ['fg', `oklch(from ${rgb} 0.8 c h)`];
    return null;
  }
  const isLine = LINE.test(prop);
  if (!isLine && !BG.test(prop)) return null;
  if (L < 0.6 || a < 0.35) return null; // fills, shadows, faint veils stay
  if (s < 0.12) {
    if (isLine) return ['ln', 'var(--st-app-line)'];
    if (a < 1)
      return [
        'bg',
        `color-mix(in srgb, var(--st-app-surface) ${Math.round(a * 100)}%, transparent)`,
      ];
    return [
      'bg',
      L > 0.97 ? 'var(--st-app-surface)' : L > 0.88 ? 'var(--st-app-sub)' : 'var(--st-app-line)',
    ];
  }
  return isLine
    ? ['ln', `oklch(from ${rgb} 0.42 calc(c * 1.4) h)`]
    : ['bg', `oklch(from ${rgb} 0.27 calc(c * 1.6) h)`]; // pastel tints: dark, same hue
}

const defs = new Map();
let wrapped = 0;
// A custom property's role comes from its name: --fg / --muted / --ink … are text colours,
// --line / --ring / --border … are lines, anything else is a background.
const customRole = (p) =>
  !p.startsWith('--')
    ? p
    : /fg|ink|text|muted|label|title|color/i.test(p)
      ? 'color'
      : /line|ring|border|edge|stroke/i.test(p)
        ? 'border'
        : 'background';

// already the fallback of another (hand-made) variable: leave it, e.g. var(--fm-card, #fff)
const ownVar = (before) => /var\(--(?!stx-|st-a-)[a-zA-Z0-9-]+,\s*$/.test(before); // theme-colour wrappers (--st-a-*, accent-vars.cjs) keep the dark value inside
const keyFor = (role, c) =>
  `--stx-${role}-${hex2(c[0])}${hex2(c[1])}${hex2(c[2])}${c[3] < 1 ? hex2(c[3] * 255) : ''}`;

// React files: only string values of style keys (style={{ background: '#fff' }}). Files that build
// Leaflet layers are skipped: layer options use the same keys (color, fillColor) as SVG attributes,
// which cannot read CSS variables. Canvas colours (ctx.fillStyle = …) are never style keys.
const STYLE_KEY = {
  background: 'background',
  backgroundColor: 'background',
  color: 'color',
  border: 'border',
  borderTop: 'border-top',
  borderRight: 'border-right',
  borderBottom: 'border-bottom',
  borderLeft: 'border-left',
  borderColor: 'border-color',
  boxShadow: 'box-shadow',
  outline: 'outline',
};
const jsFiles = files.filter((f) => /\.(tsx?|jsx?)$/.test(f));
for (const f of jsFiles) {
  const src = fs.readFileSync(f, 'utf8');
  // Files that build Leaflet layers: only their tables marked "dark-vars:" (an explicit opt-in).
  const leafletOnly =
    /from 'leaflet'|\bL\.(circleMarker|circle|polyline|polygon|marker|divIcon|tileLayer)\(/.test(
      src,
    );
  if (leafletOnly && !/dark-vars:/.test(src)) {
    console.log(`skipped (Leaflet layers): ${f}`);
    continue;
  }
  // Each style key's value runs to the next style key on the same line (or the line's end), so
  // code-chosen colours are covered too: background: on ? s.grad : '#fff'.
  // Also style-like keys of design colour tables (pillBg, tileRing, statInk…), recognised by their
  // ending. Check a new table before running: its colours must only reach CSS, never SVG attributes.
  // Short table keys too (bg, fg, ring, tint, text, ink: status-look tables).
  const KEY_AT = new RegExp(
    `\\b(${Object.keys(STYLE_KEY).join('|')}|bg|fg|ring|tint|text|ink|[a-z][a-zA-Z]*(?:Bg|Soft|Tint|Ring|Line|Border|Ink|Fg))\\s*:`,
    'g',
  );
  const propOf = (k) =>
    STYLE_KEY[k] ??
    (/^(bg|tint)$|(Bg|Soft|Tint)$/.test(k)
      ? 'background'
      : /^ring$|(Ring|Line|Border)$/.test(k)
        ? 'box-shadow'
        : 'color');
  const STR = /(['"`])((?:(?!\1)[^\\]|\\.)*)\1/g;
  const wrapStr = (prop) => (all, q, val) =>
    q +
    val.replace(COLOR, (lit, off) => {
      if (q === '`' && /\$\{[^}]*$/.test(val.slice(0, off))) return lit; // inside ${…}
      if (ownVar(val.slice(0, off))) return lit;
      const c = parse(lit);
      const role = c && roleOf(prop, c);
      if (!role) return lit;
      defs.set(keyFor(role[0], c), role[1]);
      wrapped++;
      return `var(${keyFor(role[0], c)}, ${lit})`;
    }) +
    q;
  // A value that prettier wrapped over several lines (a long gradient, a multi-line ternary) keeps
  // its key until a line ends the value (with "," "{" "}" ";" or a closing bracket of the object).
  let pending = null;
  const ends = (line) => /[,;{}]\s*$|^\s*[)\]}]/.test(line);
  // Colour arrays without key names: a comment "dark-vars: fg, bg" (roles in array order: fg, bg,
  // ring) marks the table below it, up to the first line ending with ";".
  let arrayRoles = null;
  const ROLE_PROP = { fg: 'color', bg: 'background', ring: 'box-shadow' };
  const res = src
    .replace(WRAPPED, '$2')
    .split('\n')
    .map((line) => {
      const marker = line.match(/dark-vars:\s*([a-z]+(?:\s*,\s*[a-z]+)*)/);
      if (marker) {
        arrayRoles = marker[1].split(/\s*,\s*/);
        return line;
      }
      if (arrayRoles) {
        const roles = arrayRoles;
        const outArr = line.replace(/\[([^[\]]*)\]/g, (m, inner) => {
          let i = 0;
          return `[${inner.replace(STR, (all, q, val) => {
            const prop = ROLE_PROP[roles[i++]];
            return prop ? wrapStr(prop)(all, q, val) : all;
          })}]`;
        });
        if (/;\s*$/.test(line)) arrayRoles = null;
        return outArr;
      }
      if (leafletOnly) return line; // outside marked tables, Leaflet files stay as they are
      const keys = [...line.matchAll(KEY_AT)];
      let outLine;
      if (!keys.length) {
        outLine = pending ? line.replace(STR, wrapStr(pending)) : line;
      } else {
        outLine = line.slice(0, keys[0].index);
        keys.forEach((k, i) => {
          const end = i + 1 < keys.length ? keys[i + 1].index : line.length;
          const seg = line.slice(k.index, end);
          const cut = k[0].length;
          outLine += seg.slice(0, cut) + seg.slice(cut).replace(STR, wrapStr(propOf(k[1])));
        });
        pending = propOf(keys[keys.length - 1][1]);
      }
      if (ends(line)) pending = null;
      return outLine;
    })
    .join('\n');
  fs.writeFileSync(f, res);
}

for (const f of files.filter((x) => !jsFiles.includes(x))) {
  let prop = null; // property carried over from an earlier line (multi-line declarations)
  const lines = fs
    .readFileSync(f, 'utf8')
    .split('\n')
    .map((raw) => {
      if (/^\s*(\/\*|\*)/.test(raw)) return raw;
      const line = raw.replace(WRAPPED, '$2'); // undo an earlier run
      const res = line.replace(COLOR, (lit, off) => {
        const own = line.slice(0, off).match(/(?:^|[;{])\s*(--[a-zA-Z0-9-]+|[a-z-]+)\s*:[^;{}]*$/);
        const p = own ? own[1] : prop;
        if (ownVar(line.slice(0, off))) return lit;
        const c = p && parse(lit);
        const role = c && roleOf(customRole(p), c);
        if (!role) return lit;
        const key = `--stx-${role[0]}-${hex2(c[0])}${hex2(c[1])}${hex2(c[2])}${c[3] < 1 ? hex2(c[3] * 255) : ''}`;
        defs.set(key, role[1]);
        wrapped++;
        return `var(${key}, ${lit})`;
      });
      // carry the property only while a declaration continues on the next line
      const last = line.match(/(?:^|[;{])\s*(--[a-zA-Z0-9-]+|[a-z-]+)\s*:[^;{}]*$/);
      if (last) prop = last[1];
      else if (/[;{}]\s*$/.test(line)) prop = null;
      return res;
    });
  fs.writeFileSync(f, lines.join('\n'));
}

const head = `/* GENERATED by tools/design-import/dark-vars.cjs (this product's CLAUDE.md, "Dark theme").
   Do not edit by hand: re-run the tool after changing a hand-written stylesheet.
   Each var(--stx-<role>-<hex>, <light colour>) falls back to the design's own light value, so the
   light theme is unchanged; here each variable gets its dark value. */
:root[data-theme='dark'] {
`;
const body = [...defs]
  .sort()
  .map(([k, v]) => `  ${k}: ${v};`)
  .join('\n');
fs.writeFileSync(out, `${head}${body}\n}\n`);
console.log(`wrapped ${wrapped} colours; ${defs.size} variables`);
