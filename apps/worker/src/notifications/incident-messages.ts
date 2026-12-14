import { MonitorType, type Incident, type Monitor } from '@upwatch/entities';

/** Escapes text for Telegram's HTML parse mode. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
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

function target(monitor: Monitor): string {
  return monitor.type === MonitorType.Http
    ? (monitor.url ?? '')
    : `${monitor.host ?? ''}:${monitor.port ?? ''}`;
}

function utc(date: Date): string {
  return `${date.toISOString().replace('T', ' ').slice(0, 19)} UTC`;
}

export function incidentOpenedMessage(
  monitor: Monitor,
  incident: Incident,
): string {
  return [
    `🔴 <b>${escapeHtml(monitor.name)}</b> is DOWN`,
    `Target: ${escapeHtml(target(monitor))}`,
    `Reason: ${escapeHtml(incident.cause)}`,
    `Since: ${utc(incident.startedAt)}`,
  ].join('\n');
}

export function incidentResolvedMessage(
  monitor: Monitor,
  incident: Incident,
): string {
  const end = incident.resolvedAt ?? new Date();
  const downtime = (end.getTime() - incident.startedAt.getTime()) / 1000;
  return [
    `🟢 <b>${escapeHtml(monitor.name)}</b> is UP again`,
    `Target: ${escapeHtml(target(monitor))}`,
    `Downtime: ${formatDuration(downtime)}`,
    `Resolved: ${utc(end)}`,
  ].join('\n');
}
