import { RANGE_SETTINGS, toPercent } from './uptime';

describe('toPercent', () => {
  it('returns null without data', () => {
    expect(toPercent(0, 0)).toBeNull();
  });

  it('rounds to two decimals', () => {
    expect(toPercent(2, 3)).toBe(66.67);
    expect(toPercent(10, 10)).toBe(100);
  });
});

describe('RANGE_SETTINGS', () => {
  it('keeps every chart under ~150 points', () => {
    for (const { durationMs, unit, binSize } of Object.values(RANGE_SETTINGS)) {
      const binMs = binSize * (unit === 'minute' ? 60_000 : 3_600_000);
      expect(durationMs / binMs).toBeLessThanOrEqual(150);
    }
  });
});
