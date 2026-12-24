#!/usr/bin/env node
/* Primary theme colour for hand-written GPS Vehicle Tracking files (Heeba, 24 Dec 2026).
   Wraps the EIT brand greens in accent-only variables, e.g. #03AD86 → var(--st-a-mint, #03AD86).
   The --st-a-* variables are defined only while an accent is chosen (<html data-accent>,
   screens/smart-track/accent-theme.css), so the green look is unchanged without one.

   Which variable: any green-to-teal colour (hue 135–178°) by its lightness:
     text (color, fill, stroke, caret) → --st-a-link (the theme's readable text tone);
     otherwise ≥ 90% → --st-a-sel (selection fill), ≥ 68% → --st-a-ring, ≥ 40% → --st-a-mint,
     ≥ 22% → --st-a-green, darker → --st-a-teal. Alpha colours become color-mix(…).
   Left alone: rules / lines about a status or a measured value (Running, moving, online, success,
   resolved, ignition, fuel, signal…): semantic colours keep their green. Already wrapped values
   are protected, so it is safe to re-run. Generated page stylesheets (scope-css) and the status
   colour tables are never passed to this tool.

   Usage: node tools/design-import/accent-vars.cjs [--dry] [--list] <file.css|.ts|.tsx> … */
const fs = require('fs');

const SKIP = /run|moving|online|success|ignit|\bign\b|refuel|filling|\bok\b|is-ok|--ok|positive|gain|resolv|done|complete|is-sent|state|immob|im[56]-|grade|fuel|good|safe|valid|pass|signal|strong|connected|fastened|battery|power|gsm|gps|stop|idle|towed|overspeed|notrans|ytt|severity|sev-|priority|level|temp|humid|load/i;
const SKIP_PROP = /^\s*--(green|vs-|ok|success)/i;
const TEXT_PROP = /^\s*(color|fill|stroke|caret-color|-webkit-text-fill-color)\s*$/i;

const args = process.argv.slice(2);
const dry = args.includes('--dry'), list = args.includes('--list');
const files = args.filter((a) => !a.startsWith('--'));

function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d < 0.04 || mx !== g) return null;
  const sat = d / (1 - Math.abs(2 * l - 1));
  const h = 60 * ((b - r) / d + 2);
  if (h < 135 || h > 178 || sat < 0.25) return null;
  return l;
}
function role(r, g, b, text) {
  const l = hsl(r, g, b);
  if (l == null) return null;
  if (text && l < 0.68) return 'link';
  if (l >= 0.9) return 'sel';
  if (l >= 0.68) return 'ring';
  if (l >= 0.4) return 'mint';
  if (l >= 0.22) return 'green';
  return 'teal';
}
const pct = (a) => `${Math.round(parseFloat(a) * 1000) / 10}%`;
const rgbOf = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));

// keep var(--st-a-…) segments (and their nested fallback) out of reach while wrapping
function mask(v, t = '\u0000') {
  const keep = [];
  let out = '', i = 0;
  while (i < v.length) {
    const j = v.indexOf('var(--st-a-', i);
    if (j < 0) { out += v.slice(i); break; }
    out += v.slice(i, j);
    let k = j + 4, d = 1;
    while (k < v.length && d) { if (v[k] === '(') d++; if (v[k] === ')') d--; k++; }
    keep.push(v.slice(j, k)); out += `${t}${keep.length - 1}${t}`; i = k;
  }
  return [out, (s) => s.replace(new RegExp(t + '(\\d+)' + t, 'g'), (_, n) => keep[+n])];
}

function wrapValue(v, text) {
  const [m, unmask] = mask(v);
  let s = m;
  // a --stx-* dark variable around a green: the accent goes outside it
  s = s.replace(/var\((--stx-[a-z]+-[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/gi, (all, name, hex) => {
    const r = role(...rgbOf(hex.slice(1)), text);
    return r ? `var(--st-a-${r}, ${all})` : all;
  });
  const [m2, unmask2] = mask(s, '\u0001');
  s = m2;
  s = s.replace(/#([0-9a-f]{6})([0-9a-f]{2})\b/gi, (all, hex, al) => {
    const r = role(...rgbOf(hex), text);
    return r ? `color-mix(in srgb, var(--st-a-${r}, #${hex}) ${pct(parseInt(al, 16) / 255)}, transparent)` : all;
  });
  s = s.replace(/#([0-9a-f]{6})\b(?![0-9a-f])/gi, (all, hex) => {
    const r = role(...rgbOf(hex), text);
    return r ? `var(--st-a-${r}, ${all})` : all;
  });
  s = s.replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/gi, (all, r, g, b, a) => {
    const ro = role(+r, +g, +b, text);
    if (!ro) return all;
    const hex = '#' + [r, g, b].map((x) => (+x).toString(16).padStart(2, '0')).join('');
    return a == null || +a === 1 ? `var(--st-a-${ro}, ${hex})` : `color-mix(in srgb, var(--st-a-${ro}, ${hex}) ${pct(a)}, transparent)`;
  });
  return unmask(unmask2(s));
}

let total = 0;
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  let n = 0, out;
  if (/\.css$/.test(file)) {
    out = src.replace(/([^{}]*)\{([^{}]*)\}/g, (whole, sel, body) => {
      if (SKIP.test(sel.replace(/\/\*[\s\S]*?\*\//g, ''))) return whole;
      const nb = body.replace(/([^;]*)(;|$)/g, (decl, d, end) => {
        const prop = d.split(':')[0];
        if (!d.trim() || !d.includes(':') || SKIP.test(prop) || SKIP_PROP.test(d)) return decl;
        const w = wrapValue(d, TEXT_PROP.test(prop.replace(/\/\*[\s\S]*?\*\//g, '')));
        if (w !== d) { n++; if (list) console.log(`  ${file}: ${sel.trim().slice(-60)} { ${w.trim().slice(0, 120)} }`); }
        return w + end;
      });
      return sel + '{' + nb + '}';
    });
  } else {
    // React / TS: line by line, only quoted style values; the key before the value decides text or not
    out = src.split('\n').map((line, i) => {
      if (SKIP.test(line) || /^\s*(\/\/|\*|import)/.test(line)) return line;
      const w = line.replace(/(\b[\w-]+\b)?(\s*[:=]\s*|\s*\?\s*|\s*,\s*)?(['`])((?:(?!\3).)*?#[0-9a-fA-F]{6}(?:(?!\3).)*?|(?:(?!\3).)*?rgba?\((?:(?!\3).)*?)\3/g, (all, key, sep, q, val) => {
        const text = /^(color|fill|stroke|fg|ink|icon|iconColor|textColor)$/i.test(key || '') || (/\b(color|fg|icon)\s*:/.test(line) && !/background|boxShadow|border|\bbg\s*:|shadow/.test(line));
        const nv = wrapValue(val, text);
        return nv === val ? all : `${key || ''}${sep || ''}${q}${nv}${q}`;
      });
      if (w !== line) { n++; if (list) console.log(`  ${file}:${i + 1}: ${w.trim().slice(0, 150)}`); }
      return w;
    }).join('\n');
  }
  total += n;
  if (!list) console.log(`${String(n).padStart(4)}  ${file}`);
  if (!dry && !list && out !== src) fs.writeFileSync(file, out);
}
console.log(`${total} ${dry || list ? 'would be' : ''} wrapped`);
