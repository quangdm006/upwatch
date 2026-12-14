import {
  formatDuration,
  formatInterval,
  formatUptime,
  monitorTarget,
} from './format';

describe('format helpers', () => {
  it('formats uptime', () => {
    expect(formatUptime(null)).toBe('—');
    expect(formatUptime(99.5)).toBe('99.50%');
    expect(formatUptime(100)).toBe('100.00%');
  });

  it('formats durations', () => {
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(3725)).toBe('1h 2m 5s');
    expect(formatDuration(90_000)).toBe('1d 1h');
  });

  it('formats intervals', () => {
    expect(formatInterval(30)).toBe('30s');
    expect(formatInterval(300)).toBe('5m');
  });

  it('describes the monitor target', () => {
    expect(
      monitorTarget({
        type: 'http',
        url: 'https://a.com',
        host: null,
        port: null,
      }),
    ).toBe('https://a.com');
    expect(
      monitorTarget({ type: 'tcp', url: null, host: 'db', port: 5432 }),
    ).toBe('db:5432');
  });
});
