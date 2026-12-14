import { Incident, Monitor, MonitorType } from '@upwatch/entities';
import {
  escapeHtml,
  formatDuration,
  incidentOpenedMessage,
  incidentResolvedMessage,
} from './incident-messages';

function monitor(fields: Partial<Monitor>): Monitor {
  return Object.assign(new Monitor(), {
    name: 'Shop',
    type: MonitorType.Http,
    ...fields,
  });
}

function incident(fields: Partial<Incident>): Incident {
  return Object.assign(new Incident(), fields);
}

describe('incident messages', () => {
  const startedAt = new Date('2026-03-01T10:00:00Z');

  it('describes an opened incident', () => {
    expect(
      incidentOpenedMessage(
        monitor({
          name: 'Shop <prod>',
          url: 'https://shop.example.com/?a=1&b=2',
        }),
        incident({ startedAt, cause: 'expected status 200, got 503' }),
      ),
    ).toBe(
      [
        '🔴 <b>Shop &lt;prod&gt;</b> is DOWN',
        'Target: https://shop.example.com/?a=1&amp;b=2',
        'Reason: expected status 200, got 503',
        'Since: 2026-03-01 10:00:00 UTC',
      ].join('\n'),
    );
  });

  it('describes a resolved incident with its downtime', () => {
    expect(
      incidentResolvedMessage(
        monitor({ type: MonitorType.Tcp, host: 'db.example.com', port: 5432 }),
        incident({ startedAt, resolvedAt: new Date('2026-03-01T11:02:05Z') }),
      ),
    ).toBe(
      [
        '🟢 <b>Shop</b> is UP again',
        'Target: db.example.com:5432',
        'Downtime: 1h 2m 5s',
        'Resolved: 2026-03-01 11:02:05 UTC',
      ].join('\n'),
    );
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '0s'],
    [59, '59s'],
    [60, '1m'],
    [3725, '1h 2m 5s'],
    [90_000, '1d 1h'],
  ])('%d -> %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});

describe('escapeHtml', () => {
  it('escapes the characters Telegram HTML cares about', () => {
    expect(escapeHtml('a < b && c > d')).toBe('a &lt; b &amp;&amp; c &gt; d');
  });
});
