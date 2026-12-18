// IT-0036. Export of the Manage grid exactly as the original does it, without libraries:
// Excel = a real .xlsx built by hand (Office Open XML files in a "stored" zip, header row bold
// on a light-green fill, frozen and auto-filtered), PDF = a print window ("Save as PDF"), and CSV.
import { localStamp } from '../../shared/time';
import { activeLanguage } from '@iotify/ui';
import { t } from '../locales';

interface Col<R> {
  label: string;
  value: (r: R) => string;
}

const colName = (i: number) => {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26))
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};
const xml = (s: string) =>
  s
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
    .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const sheetName = (s: string) =>
  s
    .replace(/[:\\/?*[\]]/g, ' ')
    .trim()
    .slice(0, 31) || 'Sheet1';

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();
function crc32(data: Uint8Array) {
  let c = 0xffffffff;
  for (const b of data) c = CRC[(c ^ b) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A zip without compression ("stored"), enough for an .xlsx. */
function zip(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const enc = new TextEncoder();
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(6, 0x0800, true);
    h.setUint16(8, 0, true);
    h.setUint16(10, time, true);
    h.setUint16(12, date, true);
    h.setUint32(14, crc, true);
    h.setUint32(18, f.data.length, true);
    h.setUint32(22, f.data.length, true);
    h.setUint16(26, name.length, true);
    h.setUint16(28, 0, true);
    local.push(new Uint8Array(h.buffer), name, f.data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true);
    c.setUint16(12, time, true);
    c.setUint16(14, date, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, f.data.length, true);
    c.setUint32(24, f.data.length, true);
    c.setUint16(28, name.length, true);
    c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + f.data.length;
  }
  const size = central.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  const parts = [...local, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** The EIT logo picture placed in the Excel export's brand row (bug #35): PNG bytes and size in px. */
export interface XlsxLogo {
  png: Uint8Array;
  width: number;
  height: number;
}
const EMU = 9525; // English Metric Units per pixel

/** `tab`: the sheet tab's name (default: the title). */
export function buildXlsx(
  title: string,
  header: string[],
  rows: string[][],
  logo: XlsxLogo | null = null,
  tab = title,
): Uint8Array {
  // 2 branding rows above the data: row 1 = EIT Smart Track, row 2 = title + date.
  const BRAND_ROW = 1; // 1-based row of "EIT Smart Track"
  const META_ROW = 2; // 1-based row of title + date
  const DATA_START = 3; // 1-based row of data header
  const all = [header, ...rows];
  const n = header.length;
  const widths = Array.from({ length: n }, (_, i) =>
    Math.min(60, Math.max(8, ...all.map((r) => (r[i] ?? '').length + 2))),
  );
  // Bug #35 (Jameel, 12 Dec 2026): with a logo, column A is at least wide enough for it and the
  // brand text moves to B; the blue band spans every column.
  if (logo && n) widths[0] = Math.max(widths[0]!, Math.ceil((logo.width + 16) / 7));
  const bandCols = Math.max(n, logo ? 2 : 1);
  const cell = (v: string, ref: string, style: number) =>
    `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  // Branding rows (style 2 = EIT blue bold white, style 3 = meta italic)
  const brandText = logo ? 1 : 0;
  const brandRow = `<row r="${BRAND_ROW}"${logo ? ' ht="30" customHeight="1"' : ''}>${Array.from({ length: bandCols }, (_, ci) => cell(ci === brandText ? 'EIT Smart Track' : '', `${colName(ci)}${BRAND_ROW}`, 2)).join('')}</row>`;
  // Bug #35: the export's date AND time, and the number of records, beside the report title.
  const meta = `${t('grid.generated', { date: localStamp() })} · ${rows.length === 1 ? t('grid.record', { n: 1 }) : t('grid.records', { n: rows.length.toLocaleString() })}`;
  const metaRow = `<row r="${META_ROW}">${cell(title, `A${META_ROW}`, 3)}${cell(meta, `${colName(Math.max(n - 1, 1))}${META_ROW}`, 3)}</row>`;
  const data = all
    .map((r, ri) => {
      const rowNum = ri + DATA_START;
      return `<row r="${rowNum}">${r.map((v, ci) => cell(v, `${colName(ci)}${rowNum}`, ri === 0 ? 1 : 0)).join('')}</row>`;
    })
    .join('');
  const headerRef = `A${DATA_START}:${colName(Math.max(n - 1, 0))}${all.length + DATA_START - 1}`;
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="${DATA_START}" topLeftCell="A${DATA_START + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${brandRow}${metaRow}${data}</sheetData>
${n ? `<autoFilter ref="${headerRef}"/>` : ''}
${logo ? '<drawing r:id="rId1"/>' : ''}
</worksheet>`;
  const name = xml(sheetName(tab));
  const files: [string, string | Uint8Array][] = [
    [
      '[Content_Types].xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
${logo ? '<Default Extension="png" ContentType="image/png"/>' : ''}
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${logo ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ''}
</Types>`,
    ],
    [
      '_rels/.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    ],
    [
      'xl/workbook.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets>
${n ? `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${name.replace(/'/g, "''")}'!$A$${DATA_START}:$${colName(n - 1)}$${all.length + DATA_START - 1}</definedName></definedNames>` : ''}
</workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    ],
    [
      'xl/styles.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="4">
<font><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="13"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>
<font><i/><sz val="10"/><name val="Calibri"/><color rgb="FF748093"/></font>
</fonts>
<fills count="5">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE9F7F0"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF0B4BB7"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF5F7FA"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4">
<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>
<xf numFmtId="49" fontId="2" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>
<xf numFmtId="49" fontId="3" fillId="4" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`,
    ],
    ['xl/worksheets/sheet1.xml', sheet],
  ];
  if (logo) {
    const cx = logo.width * EMU;
    const cy = logo.height * EMU;
    files.push(
      [
        'xl/worksheets/_rels/sheet1.xml.rels',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`,
      ],
      [
        'xl/drawings/drawing1.xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${6 * EMU}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${3 * EMU}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/>
<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="EIT logo" descr="EIT"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>
<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>
<xdr:clientData/></xdr:oneCellAnchor>
</xdr:wsDr>`,
      ],
      [
        'xl/drawings/_rels/drawing1.xml.rels',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>
</Relationships>`,
      ],
      ['xl/media/image1.png', logo.png],
    );
  }
  const enc = new TextEncoder();
  return zip(
    files.map(([name, data]) => ({ name, data: typeof data === 'string' ? enc.encode(data) : data })),
  );
}

function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const slug = (s: string) => s.toLowerCase().replace(/\s+/g, '-');
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Bug #35: the EIT logo (the PDF export's) as a PNG for the Excel brand row, on a white badge so it
 * reads on the blue band. Null if the browser cannot draw it; the export then has no picture.
 */
async function logoPng(): Promise<XlsxLogo | null> {
  try {
    const h = 26;
    const w = Math.round((h * 319) / 166);
    const pad = 4;
    const width = w + pad * 2;
    const height = h + pad * 2;
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(EIT_LOGO_SVG)}`;
    await img.decode();
    const scale = 3; // sharp when Excel zooms in
    const c = document.createElement('canvas');
    c.width = width * scale;
    c.height = height * scale;
    const g = c.getContext('2d');
    if (!g) return null;
    g.scale(scale, scale);
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.roundRect(0, 0, width, height, 4);
    g.fill();
    g.drawImage(img, pad, pad, w, h);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
    return blob ? { png: new Uint8Array(await blob.arrayBuffer()), width, height } : null;
  } catch {
    return null;
  }
}

/** `file`: the download's name without the extension (default: the title + today's date). */
export function exportExcel<R>(
  title: string,
  cols: Col<R>[],
  rows: R[],
  file?: string,
  sheet?: string,
) {
  const header = cols.map((c) => c.label);
  const data = rows.map((r) => cols.map((c) => c.value(r)));
  void logoPng().then((logo) => {
    const bytes = buildXlsx(title, header, data, logo, sheet);
    download(
    new Blob([bytes as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `${file ?? `${slug(title)}-${today()}`}.xlsx`,
    );
  });
}

export function exportCsv<R>(title: string, cols: Col<R>[], rows: R[]) {
  const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = [
    cols.map((c) => q(c.label)).join(','),
    ...rows.map((r) => cols.map((c) => q(c.value(r))).join(',')),
  ];
  download(
    new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
    `${slug(title)}-${today()}.csv`,
  );
}

const EIT_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 319 166" height="32" aria-label="EIT"><rect x="0" y="0" width="115" height="166" fill="#0B4BB7"/><path fill="#FFF" d="M14 14h84v25H44v30h53v25H44v34h56v24H14z"/><rect x="127" y="0" width="53" height="166" fill="#C43235"/><rect x="138" y="14" width="30" height="138" fill="#FFF"/><rect x="192" y="0" width="127" height="166" fill="#14176C"/><path fill="#FFF" d="M203 14h105v25h-38v113h-29V39h-38z"/></svg>`;

/** "PDF": opens a print window of the rows (the browser's "Save as PDF"). */
export function exportPdf<R>(title: string, cols: Col<R>[], rows: R[]) {
  const w = window.open('', '_blank', 'width=1100,height=800');
  if (!w) return;
  const h = (s: string) =>
    s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  // Arabic: the printout reads right to left too.
  const ar = activeLanguage() === 'ar';
  const html = ar ? '<html lang="ar" dir="rtl">' : '<html>';
  w.document.write(`<!doctype html>${html}<head><meta charset="utf-8"><title>${h(title)}</title>
    <style>
    @page{margin:0}
    body{font:12px 'Instrument Sans',system-ui,sans-serif;margin:0;color:#011D32}
    .hdr{display:flex;align-items:center;gap:12px;background:#0B4BB7;padding:14px 24px;color:#fff}
    .hdr-brand{font-size:15px;font-weight:700;letter-spacing:.3px}
    .hdr-title{font-size:13px;opacity:.85}
    .body{padding:16px 24px 8px}
    table{border-collapse:collapse;width:100%}
    th,td{border:1px solid #E9ECEF;padding:6px 8px;text-align:${ar ? 'right' : 'left'};font-size:11px}${ar ? "\n    body{font-family:'Instrument Sans','Noto Sans Arabic',system-ui,sans-serif}" : ''}
    th{background:#E9F7F0;font-weight:700;color:#011D32}
    .foot{padding:8px 24px 16px;color:#748093;font-size:11px}
    @media print{.hdr{-webkit-print-color-adjust:exact;print-color-adjust:exact}th{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
    </style></head>
    <body>
    <div class="hdr">${EIT_LOGO_SVG}<div><div class="hdr-brand">EIT Smart Track</div><div class="hdr-title">${h(title)}</div></div></div>
    <div class="body">
    <table><thead><tr>${cols.map((c) => `<th>${h(c.label)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${cols.map((c) => `<td>${h(c.value(r))}</td>`).join('')}</tr>`).join('')}</tbody></table>
    </div>
    <div class="foot">${h(t(rows.length !== 1 ? 'grid.records' : 'grid.record', { n: rows.length }))} &nbsp;·&nbsp; ${h(t('grid.printed', { stamp: localStamp() }))}</div>
    </body></html>`);
  w.document.close();
  w.focus();
  w.print();
}
