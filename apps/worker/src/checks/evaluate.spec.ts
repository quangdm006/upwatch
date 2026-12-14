import { MonitorStatus } from '@upwatch/entities';
import { evaluateCheck, type MonitorState } from './evaluate';

const { Pending, Up, Down } = MonitorStatus;

/** Feeds a sequence of results and returns the events and final state. */
function run(
  results: boolean[],
  start: MonitorState = { status: Pending, consecutiveFailures: 0 },
) {
  let state = start;
  const events: (string | null)[] = [];
  for (const ok of results) {
    const next = evaluateCheck(state, ok);
    events.push(next.event);
    state = {
      status: next.status,
      consecutiveFailures: next.consecutiveFailures,
    };
  }
  return { state, events };
}

describe('evaluateCheck', () => {
  it('goes UP on the first success', () => {
    expect(run([true])).toEqual({
      state: { status: Up, consecutiveFailures: 0 },
      events: [null],
    });
  });

  it('ignores a single failure', () => {
    expect(run([true, false, true]).events).toEqual([null, null, null]);
    expect(run([true, false]).state).toEqual({
      status: Up,
      consecutiveFailures: 1,
    });
  });

  it('opens an incident after 2 consecutive failures, once', () => {
    const { state, events } = run([true, false, false, false]);
    expect(events).toEqual([null, null, 'opened', null]);
    expect(state).toEqual({ status: Down, consecutiveFailures: 3 });
  });

  it('resolves the incident on DOWN -> UP', () => {
    const { state, events } = run([false, false, true]);
    expect(events).toEqual([null, 'opened', 'resolved']);
    expect(state).toEqual({ status: Up, consecutiveFailures: 0 });
  });

  it('opens an incident for a monitor that is down from the start', () => {
    expect(run([false, false]).events).toEqual([null, 'opened']);
  });
});
