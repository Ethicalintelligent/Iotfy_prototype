#!/usr/bin/env node
// Partner Portal redesign (IT-0083): applies the redesign's type scale and colours to the MVTS
// stylesheet generated from the design (apps/partner-portal/src/pages/mvts/mvts.css), so every
// MVTS screen reads like the rest of the portal: IoTIFY font, 13-14 px text, the redesign's greys.
// Run after regenerating mvts.css:  node tools/design-import/mvts-restyle.cjs <mvts.css>
// Runs once per file (a marker comment is added; a second run does nothing).
const fs = require('fs');

const file = process.argv[2];
if (!file) {
  console.error('usage: node tools/design-import/mvts-restyle.cjs <mvts.css>');
  process.exit(1);
}
const MARK = '/* restyled: Partner Portal redesign (tools/design-import/mvts-restyle.cjs) */';
let css = fs.readFileSync(file, 'utf8');
if (css.includes(MARK)) {
  console.log('already restyled:', file);
  process.exit(0);
}

// The design's 9.5-13.5 px text (shown at zoom 0.9) becomes 12 / 13 / 14 px at full size.
const SIZE = {
  9.5: 12,
  10: 12,
  10.5: 12,
  11: 13,
  11.5: 13,
  12: 13,
  12.5: 14,
  13: 14,
  13.5: 14,
};
css = css.replace(/font-size:\s*([\d.]+)px/g, (m, v) =>
  SIZE[v] !== undefined ? 'font-size: ' + SIZE[v] + 'px' : m,
);

// The redesign's ink, muted text and border greys.
const COLOUR = {
  '#011d32': '#0b1b2b',
  '#748093': '#5b6572',
  '#6b7785': '#5b6572',
  '#6b7685': '#5b6572',
  '#4a5866': '#5b6572',
  '#d7d8db': '#d7dae0',
  '#e9ecef': '#e3e8ec',
  '#f9f9fb': '#f7f8fa',
};
css = css.replace(/#[0-9a-fA-F]{6}\b/g, (c) => COLOUR[c.toLowerCase()] || c);

// One font for the whole portal: the IoTIFY font token.
css = css.replace(/font-family:\s*'Instrument Sans'[^;]*;/g, 'font-family: var(--font);');

fs.writeFileSync(file, css.replace(/^(\/\*[^]*?\*\/\n)/, '$1' + MARK + '\n'));
console.log('restyled:', file);
