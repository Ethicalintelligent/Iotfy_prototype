// Grid View list layout (approved design's listHtml): one row per vehicle, 10 columns, plus the fuel
// design's Fuel column after Odometer (8 Dec 2026).
import type { ReactNode } from 'react';
import { cardLook } from './cardLook';
import { Indicator } from './icons';
import { statusText, type GridVehicle } from './model';
import { fuelFg, fuelText } from './fuel';

function Th({ children, pad = '10px 12px' }: { children: ReactNode; pad?: string }) {
  return (
    <th scope="col" style={{ padding: pad }}>
      {children}
    </th>
  );
}

export function VehicleList({ vehicles }: { vehicles: GridVehicle[] }) {
  const hasFuel = vehicles.some((v) => v.fuel);
  return (
    <div
      className="vgv-scroll"
      style={{
        overflowX: 'auto',
        borderRadius: 10,
        background: 'var(--stx-bg-ffffff, #fff)',
        boxShadow: 'inset 0 0 0 1px var(--stx-ln-e9ecef, #E9ECEF)',
        padding: 6,
      }}
    >
      {/* Heading row: the one table heading look of every page (shared/table-head.css). */}
      <table
        className="vgv-list"
        style={{ width: '100%', minWidth: hasFuel ? 1400 : 1300, borderCollapse: 'separate', borderSpacing: 0, fontSize: 12.5 }}
      >
        <thead>
          <tr style={{ textAlign: 'left' }}>
            <Th pad="10px 12px">Vehicle</Th>
            <Th>Status</Th>
            <Th>Indicators</Th>
            <Th>Operator</Th>
            <Th>Speed</Th>
            <Th>Location</Th>
            <Th>Odometer</Th>
            {hasFuel && <Th>Fuel</Th>}
            <Th>Sensors</Th>
            <Th>Vehicle status</Th>
            <Th pad="10px 12px">Last update</Th>
          </tr>
        </thead>
        <tbody>
          {vehicles.map((v) => {
            const c = cardLook(v);
            return (
              <tr key={v.id} className="h-row" style={{ boxShadow: 'inset 0 -1px 0 var(--stx-ln-eef0f2, #EEF0F2)' }}>
                <td style={{ padding: '6px 12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <img
                      src={v.image}
                      alt=""
                      style={{ width: 40, height: 28, objectFit: v.imageFit }}
                    />
                    <span style={{ display: 'flex', flexDirection: 'column', lineHeight: '15px' }}>
                      {/* The plate dark and bold, the name (call sign) light; no plate: the name leads. */}
                      <b style={{ fontWeight: 700 }}>{v.plate !== '—' ? v.plate : v.name}</b>
                      <span style={{ fontSize: 11.5, color: 'var(--stx-fg-6b7685, #6B7685)' }}>{v.plate !== '—' ? v.name : '—'}</span>
                    </span>
                  </div>
                </td>
                <td style={{ padding: '6px 12px' }}>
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
                <td style={{ padding: '6px 12px' }}>
                  {/* Each indicator in the card's outlined box (VehicleCard), 11 Dec 2026. */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    {c.indicators.map((i) => (
                      <span
                        key={i.key}
                        title={i.title}
                        style={{
                          position: 'relative',
                          flexShrink: 0,
                          width: 20,
                          height: 20,
                          boxSizing: 'border-box',
                          borderRadius: 6,
                          background: 'var(--stx-bg-ffffff, #fff)',
                          boxShadow: 'inset 0 0 0 1px var(--stx-ln-e3e6ea, #E3E6EA)',
                          display: 'grid',
                          placeItems: 'center',
                          color: i.color,
                        }}
                      >
                        <Indicator icon={i.icon} />
                        {i.badge && (
                          <span
                            style={{
                              position: 'absolute',
                              top: -5,
                              right: -5,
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
                <td style={{ padding: '6px 12px', color: c.opFg, whiteSpace: 'nowrap' }}>
                  {v.operator}
                </td>
                <td
                  style={{
                    padding: '6px 12px',
                    fontWeight: 700,
                    color: c.speedFg,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {v.speed}
                </td>
                <td
                  title={v.location}
                  style={{
                    padding: '6px 12px',
                    maxWidth: 220,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {v.location}
                </td>
                <td style={{ padding: '6px 12px', whiteSpace: 'nowrap' }}>{v.odometer}</td>
                {hasFuel && (
                  <td style={{ padding: '6px 12px', fontWeight: 600, color: fuelFg(v.fuel), whiteSpace: 'nowrap' }}>
                    {fuelText(v.fuel)}
                  </td>
                )}
                <td style={{ padding: '6px 12px' }}>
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
                <td style={{ padding: '6px 12px', fontWeight: 700, color: c.vsFg }}>{v.vstatus}</td>
                <td style={{ padding: '6px 12px', whiteSpace: 'nowrap', color: 'var(--stx-fg-3d4a5c, #3D4A5C)' }}>
                  {v.updated}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
