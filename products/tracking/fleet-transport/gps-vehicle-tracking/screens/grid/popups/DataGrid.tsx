// IT-0055. Vehicle Report data grid (prototype rgMount): search, Freeze Columns (sticky first
// column), Columns (show / hide, first column fixed), CSV download, drag a header to group rows
// (removable chip), ⋮ column menu (sort, clear, group, hide), header click sorts, filter row, rows per
// page 5 / 10 / 20 / 50 and First / Back / pages / Next / Last.
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { Dropdown } from '../../smart-track/kit';
import { I, IC, useToast } from './kit';
import { pt } from './locales';
import { exportExcel } from '../../manage/grid/export';

export interface GridRow {
  /** cell contents as shown */
  c: ReactNode[];
  /** cell text (search, filters, grouping, CSV) */
  t: string[];
  /** sort keys */
  k: (number | string)[];
}

export function DataGrid({
  title,
  cols,
  rows,
  exportTitle = title,
  exportFile,
}: {
  title: string;
  cols: string[];
  rows: GridRow[];
  /** Title written in the Excel file (report, vehicle and period; 16 Dec 2026). */
  exportTitle?: string;
  /** Download name without extension (default: the title). */
  exportFile?: string;
}) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [f, setF] = useState<string[]>(() => cols.map(() => ''));
  const [hide, setHide] = useState<Record<number, boolean>>({});
  const [freeze, setFreeze] = useState(false);
  const [sort, setSort] = useState<{ i: number; d: 1 | -1 } | null>(null);
  const [group, setGroup] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const [per, setPer] = useState(10);
  const [pop, setPop] = useState<'cols' | number | null>(null);
  const [over, setOver] = useState(false);

  // a click anywhere else closes the open menu
  useEffect(() => {
    if (pop == null) return;
    const off = () => setPop(null);
    document.addEventListener('click', off);
    return () => document.removeEventListener('click', off);
  }, [pop]);

  const vis = cols.map((_, i) => i).filter((i) => !hide[i]);
  const ql = q.trim().toLowerCase();
  let list = rows.filter((r) => {
    if (ql && !r.t.some((x) => x.toLowerCase().includes(ql))) return false;
    return f.every((fv, i) => !fv || r.t[i]!.toLowerCase().includes(fv.toLowerCase()));
  });
  if (sort) {
    const { i, d } = sort;
    list = list.slice().sort((a, b) => {
      const x = a.k[i]!;
      const y = b.k[i]!;
      return (x > y ? 1 : x < y ? -1 : 0) * d;
    });
  }
  const pages = Math.max(1, Math.ceil(list.length / per));
  const cur = Math.min(page, pages - 1);
  const slice = list.slice(cur * per, cur * per + per);
  const frz = (n: number) => (freeze && n === 0 ? 'rg-frz' : undefined);
  const rowEl = (r: GridRow, key: number) => (
    <tr key={key}>
      {vis.map((i, n) => (
        <td key={i} className={frz(n)}>
          {r.c[i]}
        </td>
      ))}
    </tr>
  );
  let body: ReactNode;
  if (group != null) {
    const groups = new Map<string, GridRow[]>();
    slice.forEach((r) => {
      const g = r.t[group]!;
      groups.set(g, [...(groups.get(g) ?? []), r]);
    });
    body = [...groups].map(([g, rs]) => (
      <Fragment key={g}>
        <tr className="rg-grp">
          <td colSpan={vis.length}>
            <I d={IC.chev} size={13} />
            <b>{cols[group]}:</b> {g} <span>({rs.length})</span>
          </td>
        </tr>
        {rs.map(rowEl)}
      </Fragment>
    ));
  } else body = slice.map(rowEl);

  const csv = () => {
    const cell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
    const text = [vis.map((i) => cols[i]!), ...list.map((r) => vis.map((i) => r.t[i]!))]
      .map((l) => l.map(cell).join(','))
      .join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    a.download = (exportFile ?? title.replace(/\s+/g, '-').toLowerCase()) + '.csv';
    a.click();
    URL.revokeObjectURL(a.href);
    toast(pt('grid.csvDone', { title, n: list.length }));
  };
  // 16 Dec 2026: Excel (.xlsx) beside CSV, the same rows and columns (search, filters, sort, hidden columns)
  const excel = () => {
    exportExcel(
      exportTitle,
      vis.map((i) => ({ label: cols[i]!, value: (r: GridRow) => r.t[i]! })),
      list,
      exportFile ?? title.replace(/\s+/g, '-').toLowerCase(),
      title,
    );
    toast(pt('grid.xlsxDone', { title, n: list.length }));
  };
  const go = (g: string | number) =>
    setPage(
      g === 'first'
        ? 0
        : g === 'back'
          ? cur - 1
          : g === 'next'
            ? cur + 1
            : g === 'last'
              ? pages - 1
              : +g,
    );

  return (
    <div className="rg-wrap">
      <div className="rg-bar">
        <label className="rg-search">
          <I d={IC.search} size={15} />
          <input
            type="search"
            placeholder={pt('grid.searchDays')}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <button
          type="button"
          className={'rg-tbtn rg-freeze' + (freeze ? ' on' : '')}
          onClick={() => setFreeze(!freeze)}
        >
          <I d={IC.freeze} size={15} />
          {pt('grid.freeze')}
        </button>
        <div className="rg-colwrap">
          <button
            type="button"
            className="rg-tbtn rg-cols"
            onClick={(e) => {
              e.stopPropagation();
              setPop(pop === 'cols' ? null : 'cols');
            }}
          >
            <I d={IC.sliders} size={15} />
            {pt('grid.columns')}
          </button>
          {pop === 'cols' && (
            <div className="rg-pop" onClick={(e) => e.stopPropagation()}>
              {cols.map((c, i) => (
                <label key={c}>
                  <input
                    type="checkbox"
                    checked={!hide[i]}
                    disabled={i === 0}
                    onChange={(e) => setHide({ ...hide, [i]: !e.target.checked })}
                  />
                  {c}
                </label>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          className="rg-tbtn rg-ico rg-dl"
          title={pt('grid.xlsx')}
          aria-label={pt('grid.xlsx')}
          onClick={excel}
        >
          <I d={IC.sheet} />
        </button>
        <button
          type="button"
          className="rg-tbtn rg-ico rg-dl"
          title={pt('grid.csv')}
          aria-label={pt('grid.csv')}
          onClick={csv}
        >
          <I d={IC.download} />
        </button>
      </div>
      <div className="pp-card rg-card">
        <div
          className={'rg-drop' + (group != null ? ' on' : '') + (over ? ' over' : '')}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            const i = parseInt(e.dataTransfer.getData('text/plain'), 10);
            if (!isNaN(i)) setGroup(i);
          }}
        >
          <I d={IC.stack} size={15} />
          {group != null ? (
            <span className="rg-gchip">
              {pt('grid.groupedBy')} <b>{cols[group]}</b>
              <button
                type="button"
                className="rg-ungroup"
                title={pt('grid.ungroup')}
                onClick={() => setGroup(null)}
              >
                <I d={IC.close} size={12} />
              </button>
            </span>
          ) : (
            <span>{pt('grid.dragHere')}</span>
          )}
        </div>
        <div className="rg-scroll">
          <table className="rg-tbl">
            <thead>
              <tr>
                {vis.map((i, n) => {
                  const s = sort && sort.i === i ? (sort.d > 0 ? ' ↑' : ' ↓') : '';
                  return (
                    <th
                      key={i}
                      draggable
                      data-i={i}
                      className={frz(n)}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', String(i));
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('.rg-dots, .rg-pop')) return;
                        setSort(
                          sort && sort.i === i ? (sort.d > 0 ? { i, d: -1 } : null) : { i, d: 1 },
                        );
                      }}
                    >
                      <span>
                        {cols[i]}
                        {s}
                      </span>
                      <button
                        type="button"
                        className="rg-dots"
                        aria-label={pt('grid.colMenu')}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPop(pop === i ? null : i);
                        }}
                      >
                        <I d={IC.dots} size={15} />
                      </button>
                      {pop === i && (
                        <div
                          className="rg-pop rg-cmenu"
                          onClick={(e) => {
                            e.stopPropagation();
                            const a = (e.target as HTMLElement).closest('button')?.dataset.a;
                            if (!a) return;
                            if (a === 'asc') setSort({ i, d: 1 });
                            else if (a === 'desc') setSort({ i, d: -1 });
                            else if (a === 'clear') setSort(null);
                            else if (a === 'group') setGroup(i);
                            else if (a === 'hide') setHide({ ...hide, [i]: true });
                            setPop(null);
                          }}
                        >
                          <button type="button" data-a="asc">
                            {pt('grid.asc')}
                          </button>
                          <button type="button" data-a="desc">
                            {pt('grid.desc')}
                          </button>
                          {sort && sort.i === i && (
                            <button type="button" data-a="clear">
                              {pt('grid.clearSort')}
                            </button>
                          )}
                          <button type="button" data-a="group">
                            {pt('grid.group')}
                          </button>
                          {i > 0 && (
                            <button type="button" data-a="hide">
                              {pt('grid.hide')}
                            </button>
                          )}
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
              <tr className="rg-frow">
                {vis.map((i, n) => (
                  <th key={i} className={frz(n)}>
                    <input
                      value={f[i]}
                      aria-label={pt('grid.filterCol', { c: cols[i] })}
                      onChange={(e) => {
                        const nf = f.slice();
                        nf[i] = e.target.value;
                        setF(nf);
                        setPage(0);
                      }}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {slice.length ? (
                body
              ) : (
                <tr>
                  <td className="rg-none" colSpan={vis.length}>
                    {pt('grid.none')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="rg-foot">
          <span className="rg-count">
            {pt('grid.page')} <b>{cur + 1}</b> {pt('grid.of')} <b>{pages}</b> ·{' '}
            {pt('grid.total', { n: list.length })}
          </span>
          <span className="rg-per">
            {pt('grid.perPage')}{' '}
            <label>
              {per}
              <I d={IC.chev} size={13} />
              {/* The styled list over the box, not the browser's own (bug sheet 4 Dec 2026, #10). */}
              <Dropdown
                className="td-ddl--ghost"
                aria-label={pt('grid.perPage')}
                searchable={false}
                value={String(per)}
                onChange={(n) => {
                  setPer(+n);
                  setPage(0);
                }}
                options={[5, 10, 20, 50].map((n) => ({ value: String(n), label: String(n) }))}
              />
            </label>
          </span>
          <span className="rg-pager">
            <button type="button" disabled={!cur} onClick={() => go('first')}>
              {pt('grid.first')}
            </button>
            <button type="button" disabled={!cur} onClick={() => go('back')}>
              {pt('grid.back')}
            </button>
            {Array.from({ length: pages }, (_, k) => (
              <button key={k} type="button" className={k === cur ? 'on' : ''} onClick={() => go(k)}>
                {k + 1}
              </button>
            ))}
            <button type="button" disabled={cur >= pages - 1} onClick={() => go('next')}>
              {pt('grid.next')}
            </button>
            <button type="button" disabled={cur >= pages - 1} onClick={() => go('last')}>
              {pt('grid.last')}
            </button>
          </span>
        </div>
        <div className="rg-demo">{pt('grid.demo')}</div>
      </div>
    </div>
  );
}
