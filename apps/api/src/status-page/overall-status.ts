import { MonitorStatus } from '@upwatch/entities';

export type OverallStatus =
  'operational' | 'partial_outage' | 'major_outage' | 'unknown';

/** Summary shown at the top of a public status page. */
export function overallStatus(statuses: MonitorStatus[]): OverallStatus {
  const known = statuses.filter((s) => s !== MonitorStatus.Pending);
  if (known.length === 0) return 'unknown';
  const down = known.filter((s) => s === MonitorStatus.Down).length;
  if (down === 0) return 'operational';
  return down === known.length ? 'major_outage' : 'partial_outage';
}
