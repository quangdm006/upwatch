import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

/** 99.5 -> "99.50%", null -> "—" (no data yet). */
export function formatUptime(value: number | null): string {
  return value === null ? '—' : `${value.toFixed(2)}%`;
}

/** 3725 -> "1h 2m 5s". */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const parts: string[] = [];
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  if (seconds % 60 || parts.length === 0) parts.push(`${seconds % 60}s`);
  return parts.join(' ');
}

/** "3 minutes ago", or "never". */
export function fromNow(iso: string | null): string {
  return iso ? dayjs(iso).fromNow() : 'never';
}

export function formatDateTime(iso: string): string {
  return dayjs(iso).format('YYYY-MM-DD HH:mm:ss');
}

/** Short label for an interval in seconds: 30 -> "30s", 300 -> "5m". */
export function formatInterval(seconds: number): string {
  return seconds % 60 === 0 ? `${seconds / 60}m` : `${seconds}s`;
}

/** What a monitor checks, as shown in tables. */
export function monitorTarget(monitor: {
  type: 'http' | 'tcp';
  url: string | null;
  host: string | null;
  port: number | null;
}): string {
  return monitor.type === 'http'
    ? (monitor.url ?? '')
    : `${monitor.host}:${monitor.port}`;
}
