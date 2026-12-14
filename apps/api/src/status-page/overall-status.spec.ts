import { MonitorStatus } from '@upwatch/entities';
import { overallStatus } from './overall-status';

const { Up, Down, Pending } = MonitorStatus;

describe('overallStatus', () => {
  it.each([
    [[], 'unknown'],
    [[Pending], 'unknown'],
    [[Up, Up, Pending], 'operational'],
    [[Up, Down], 'partial_outage'],
    [[Down, Down, Pending], 'major_outage'],
  ])('%j -> %s', (statuses, expected) => {
    expect(overallStatus(statuses as MonitorStatus[])).toBe(expected);
  });
});
