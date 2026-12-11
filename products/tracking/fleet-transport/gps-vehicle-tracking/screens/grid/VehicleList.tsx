// Grid View list layout (approved design's listHtml): one row per vehicle, 10 columns, plus the fuel
// design's Fuel column after Odometer (8 Dec 2026).
import type { ReactNode } from 'react';
import { activeLanguage, useT } from '@iotify/ui';
import { cardLook } from './cardLook';
import { Indicator } from './icons';
import { operatorText, statusText, type GridVehicle } from './model';
import { NS, unitText, valueText } from './locales';
import { fuelFg, fuelText } from './fuel';

/** `pad` = [block, inline start, inline end] (logical, so the first column is on the right in Arabic). */
function Th({ children, pad = ['10px', '8px', '8px'] }: { children: ReactNode; pad?: [string, string, string] }) {
  return (
    <th scope="col" style={{ paddingBlock: pad[0], paddingInline: `${pad[1]} ${pad[2]}`, fontSize: 12, fontWeight: 700, color: 'var(--stx-fg-3d4a5c, #3D4A5C)' }}>
      {children}
    </th>
  );
}

/** The last update: in Arabic the time (AM/PM) is kept whole after an Arabic comma. */
const updatedText = (s: string) => {
  const i = s.lastIndexOf(', ');
  if (activeLanguage() !== 'ar' || i < 0) return s;
  return (
    <>
      {s.slice(0, i)}، <bdi>{s.slice(i + 2)}</bdi>
    </>
  );
};

export function VehicleList({ vehicles, selectedId }: { vehicles: GridVehicle[]; selectedId?: string | null }) {
  const t = useT(NS);
  const hasFuel = vehicles.some((v) => v.fuel);
  return (
    <div
      className="vgv-scroll"
      style={{
        overflowX: 'auto',
        borderRadius: 10,
        background: 'var(--stx-bg-ffffff, #fff)',
        boxShadow: 'inset 0 0 0 1px var(--stx-ln-e9ecef, #E9ECEF)',
      }}
    >
      <table style={{ width: '100%', minWidth: hasFuel ? 1280 : 1180, borderCollapse: 'collapse', fontSize: 12.5 }}>
        <thead>
          <tr style={{ background: 'var(--stx-bg-f4f6f8, #F4F6F8)', textAlign: 'start' }}>
            <Th pad={['10px', '12px', '12px']}>{t('list.vehicle')}</Th>
            <Th>{t('list.status')}</Th>
            <Th>{t('list.indicators')}</Th>
            <Th>{t('list.operator')}</Th>
            <Th>{t('list.speed')}</Th>
            <Th>{t('list.location')}</Th>
            <Th>{t('list.odometer')}</Th>
            {hasFuel && <Th>{t('list.fuel')}</Th>}
            <Th>{t('list.sensors')}</Th>
            <Th>{t('list.vehicleStatus')}</Th>
            <Th pad={['10px', '8px', '12px']}>{t('list.lastUpdate')}</Th>
          </tr>
        </thead>
        <tbody>
          {vehicles.map((v) => {
            const c = cardLook(v);
            return (
              <tr
                key={v.id}
                className={'h-row' + (v.id === selectedId ? ' is-selected' : '')}
                data-vid={v.id}
                style={{
                  boxShadow:
                    v.id === selectedId
                      ? 'inset 0 0 0 2px #03AD86'
                      : 'inset 0 -1px 0 var(--stx-ln-eef0f2, #EEF0F2)',
                  transition: 'box-shadow .6s ease',
                }}
              >
                <td style={{ padding: '6px 12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <img
                      src={v.image}
                      alt=""
                      style={{ width: 40, height: 28, objectFit: v.imageFit }}
                    />
                    <span style={{ display: 'flex', flexDirection: 'column', lineHeight: '15px' }}>
                      {/* The plate dark and bold, the name (call sign) light; no plate: the name leads. */}
                      <b style={{ fontWeight: 700 }}><bdi className="vgl-plate">{v.plate !== '—' ? v.plate : v.name}</bdi></b>
                      <span style={{ fontSize: 11.5, color: 'var(--stx-fg-6b7685, #6B7685)' }}>{v.plate !== '—' ? v.name : '—'}</span>
                    </span>
                  </div>
                </td>
                <td style={{ padding: '6px 8px' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      height: 20,
                      padding: '0 8px',
                      borderRadius: 999,
                      background: c.grad,
                      color: '#fff',
                      fontSize: 11,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      textShadow: '0 1px 2px rgba(1,29,50,.35)',
                    }}
                  >
                    <span
                      style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--stx-bg-ffffff, #fff)' }}
                    />
                    {statusText(v.status)}
                  </span>
                </td>
                <td style={{ padding: '6px 8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    {c.indicators.map((i) => (
                      <span
                        key={i.key}
                        title={i.title}
                        style={{
                          position: 'relative',
                          display: 'block',
                          width: 12,
                          height: 12,
                          color: i.color,
                        }}
                      >
                        <Indicator icon={i.icon} />
                        {i.badge && (
                          <span
                            style={{
                              position: 'absolute',
                              top: -6,
                              insetInlineEnd: -7,
                              minWidth: 12,
                              height: 12,
                              padding: '0 2px',
                              boxSizing: 'border-box',
                              borderRadius: 999,
                              background: '#F76C09',
                              color: '#fff',
                              fontSize: 8.5,
                              fontWeight: 800,
                              lineHeight: '12px',
                              textAlign: 'center',
                            }}
                          >
                            {i.badge}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </td>
                <td style={{ padding: '6px 8px', color: c.opFg, whiteSpace: 'nowrap' }}>
                  {operatorText(v.operator)}
                </td>
                <td
                  style={{
                    padding: '6px 8px',
                    fontWeight: 700,
                    color: c.speedFg,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {unitText(v.speed)}
                </td>
                <td
                  title={v.location}
                  style={{
                    padding: '6px 8px',
                    maxWidth: 220,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {v.location}
                </td>
                <td style={{ padding: '6px 8px', whiteSpace: 'nowrap' }}>{unitText(v.odometer)}</td>
                {hasFuel && (
                  <td style={{ padding: '6px 8px', fontWeight: 600, color: fuelFg(v.fuel), whiteSpace: 'nowrap' }}>
                    {fuelText(v.fuel)}
                  </td>
                )}
                <td style={{ padding: '6px 8px' }}>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {c.sensorChips.map((s, i) => (
                      <span
                        key={i}
                        style={{
                          height: 20,
                          lineHeight: '20px',
                          padding: '0 7px',
                          borderRadius: 6,
                          background: s.bg,
                          color: s.fg,
                          fontSize: 11,
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {s.text}
                      </span>
                    ))}
                    {!c.sensors.length && <span style={{ color: 'var(--stx-fg-94a0af, #94A0AF)' }}>—</span>}
                  </div>
                </td>
                <td style={{ padding: '6px 8px', fontWeight: 700, color: c.vsFg }}>{valueText(v.vstatus)}</td>
                <td style={{ paddingBlock: '6px', paddingInline: '8px 12px', whiteSpace: 'nowrap', color: 'var(--stx-fg-3d4a5c, #3D4A5C)' }}>
                  {updatedText(v.updated)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
