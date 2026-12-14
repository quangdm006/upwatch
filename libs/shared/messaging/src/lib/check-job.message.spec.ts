import { parseCheckJobMessage } from './check-job.message.js';

describe('parseCheckJobMessage', () => {
  it('accepts a valid message', () => {
    const message = {
      monitorId: '65a1f0c2e4b0a1b2c3d4e5f6',
      scheduledAt: '2026-01-01T00:00:00.000Z',
    };
    expect(parseCheckJobMessage(message)).toEqual(message);
  });

  it('rejects a malformed monitor id', () => {
    expect(() =>
      parseCheckJobMessage({
        monitorId: 'not-an-id',
        scheduledAt: '2026-01-01T00:00:00.000Z',
      }),
    ).toThrow('must be a MongoDB ObjectId');
  });

  it('rejects a missing timestamp', () => {
    expect(() =>
      parseCheckJobMessage({ monitorId: '65a1f0c2e4b0a1b2c3d4e5f6' }),
    ).toThrow();
  });
});
