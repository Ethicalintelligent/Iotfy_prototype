// Bug sheet 12 Dec 2026 (Jameel): #63 / #64 alert names and #69 one description format.
import { describe, expect, it } from 'vitest';
import { alertStyle, configType, pageType, tidyDescription } from './demo';

describe('tidyDescription (#69)', () => {
  it('puts all-caps texts in sentence case, keeping abbreviations and units', () => {
    expect(tidyDescription('VEHICLE WOKE UP')).toBe('Vehicle woke up');
    expect(tidyDescription('ENGINE STATUS: IGNITION ON')).toBe('Ignition on');
    expect(tidyDescription('GPS SIGNAL LOST AT 80 KM/H')).toBe('GPS signal lost at 80 km/h');
  });
  it('drops a leading type tag and a trailing full stop', () => {
    expect(tidyDescription('STOP: Vehicle stopped for 4 min (limit 1 min).')).toBe(
      'Vehicle stopped for 4 min (limit 1 min)',
    );
  });
  it('keeps normal texts as they are', () => {
    expect(tidyDescription('132 km/h in a 120 km/h limit')).toBe('132 km/h in a 120 km/h limit');
    expect(tidyDescription('Entered Head Office')).toBe('Entered Head Office');
    expect(tidyDescription('  ')).toBe('');
    expect(tidyDescription(null)).toBe('');
  });
});

describe('alert names (#63, #64)', () => {
  it('shows Harsh acceleration, as in Alert Configuration', () => {
    expect(alertStyle('HARSH_ACCELERATION').label).toBe('Harsh acceleration');
  });
  it('treats UNAUTHORIZED_USE as Operation time', () => {
    expect(pageType('UNAUTHORIZED_USE')).toBe('OPERATION_TIME');
    expect(pageType('OVERSPEED')).toBe('OVERSPEED');
    expect(configType('Operation Time')).toBe('OPERATION_TIME');
    expect(configType('Optime')).toBe('OPERATION_TIME');
  });
});
