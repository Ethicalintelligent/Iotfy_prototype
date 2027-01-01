// Temperature setup compartments and probes (30 Dec 2026, P-0154).
import { describe, expect, it } from 'vitest';
import { tempDraftErrors, tempDraftOf, tempSaveOf, tempSourcesOf, type TempDraft } from './tempSetupForm';

const oneWire = (port: number) => ({ kind: '1-Wire', port, category: 'Temperature Sensor', make: 'Maxim', model: '1-Wire temperature probe', signal: 'Temperature Sensor' });
const ble = { kind: 'Bluetooth', port: 1, category: 'Temperature Sensor', make: 'Generic', model: 'BLE temperature/humidity sensor', signal: 'Temperature / Humidity' };

/** 3 probes without humidity + 1 with, two compartments (the developer's example). */
function fourProbes(): { v: TempDraft; sources: ReturnType<typeof tempSourcesOf> } {
  const sources = tempSourcesOf([oneWire(1), oneWire(2), oneWire(3), ble, { kind: 'Digital input', port: 1, category: 'Door Sensor', signal: 'Door' }]);
  const v = tempDraftOf(undefined, {});
  v.ncomp = '2';
  v.comps[0] = { name: 'Front', profile: '', min: '0', max: '5', hMin: '', hMax: '' };
  v.comps[1] = { name: 'Rear', profile: '', min: '-25', max: '-15', hMin: '60', hMax: '90' };
  v.probeList = v.probeList.map((p, i) => ({ ...p, comp: i < 2 ? '0' : '1' }));
  return { v, sources };
}

describe('tempSourcesOf', () => {
  it('turns each temperature sensor row into a probe, with humidity from the sensor model', () => {
    const { sources } = fourProbes();
    expect(sources.map((s) => [s.kind, s.port, s.humidity])).toEqual([
      ['1-Wire', 1, false],
      ['1-Wire', 2, false],
      ['1-Wire', 3, false],
      ['Bluetooth', 1, true],
    ]);
  });
  it('counts a Bluetooth "Temperature / Humidity" input saved before the catalogue as humidity', () => {
    expect(tempSourcesOf([{ kind: 'Bluetooth', port: 2, signal: 'Temperature / Humidity' }])[0]!.humidity).toBe(true);
  });
  it('keeps at most 4 probes', () => {
    expect(tempSourcesOf([1, 2, 3, 4, 5].map(oneWire))).toHaveLength(4);
  });
});

describe('compartments', () => {
  it('saves compartment 1 in the row and each probe range from its compartment', () => {
    const { v, sources } = fourProbes();
    expect(tempDraftErrors(v, sources)).toEqual({});
    const out = tempSaveOf(v, 7, 1, sources);
    expect(out.row).toMatchObject({ probes: 4, temp_min_c: 0, temp_max_c: 5, humidity_min_pct: null, sensor_model: 'Maxim 1-Wire temperature probe, Generic BLE temperature/humidity sensor' });
    expect(out.probeRanges).toEqual([null, null, { profile: null, min: -25, max: -15 }, { profile: null, min: -25, max: -15 }]);
    // humidity only where a probe measures it (compartment 2 has the Bluetooth probe)
    expect(out.compartments.map((c) => [c.hMin, c.hMax])).toEqual([
      [null, null],
      [60, 90],
    ]);
  });
  it('asks for a probe in every compartment', () => {
    const { v, sources } = fourProbes();
    v.probeList = v.probeList.map((p) => ({ ...p, comp: '0' }));
    expect(tempDraftErrors(v, sources)).toHaveProperty('c1profile');
  });
  it('asks for every compartment range', () => {
    const { v, sources } = fourProbes();
    v.comps[1]!.min = '';
    expect(tempDraftErrors(v, sources)).toHaveProperty('c1min');
  });
  it('opens a setup saved with per-probe ranges (P-0152) with each distinct range as a compartment', () => {
    const d = tempDraftOf(undefined, { probeRanges: [null, null, { profile: null, min: 5, max: 12 }, { profile: null, min: 5, max: 12 }] });
    expect(d.ncomp).toBe('2');
    expect(d.comps[1]).toMatchObject({ min: '5', max: '12' });
    expect(d.probeList.map((p) => p.comp)).toEqual(['0', '0', '1', '1']);
  });
  it('reads saved compartments and probes back', () => {
    const { v, sources } = fourProbes();
    v.probeList[3]!.sensorId = 'BLE-77';
    const out = tempSaveOf(v, 7, 1, sources);
    const d = tempDraftOf(
      { ...(out.row as object), temp_min_c: 0, temp_max_c: 5 } as never,
      { compartments: out.compartments, probes: out.probes },
    );
    expect(d.ncomp).toBe('2');
    expect(d.comps[1]).toMatchObject({ name: 'Rear', min: '-25', max: '-15', hMin: '60', hMax: '90' });
    expect(d.probeList.map((p) => p.comp)).toEqual(['0', '0', '1', '1']);
    expect(d.probeList[3]!.sensorId).toBe('BLE-77');
  });
});
