import {
  MonitorType,
  type Monitor,
  type MonitorStatus,
} from '@upwatch/entities';
import type { UptimeDto } from '../checks/uptime';

export interface MonitorDto {
  id: string;
  name: string;
  type: MonitorType;
  url: string | null;
  expectedStatusCode: number | null;
  keyword: string | null;
  host: string | null;
  port: number | null;
  intervalSeconds: number;
  timeoutMs: number;
  enabled: boolean;
  status: MonitorStatus;
  lastCheckedAt: string | null;
  lastLatencyMs: number | null;
  createdAt: string;
  uptime: UptimeDto;
}

export function toMonitorDto(monitor: Monitor, uptime: UptimeDto): MonitorDto {
  const isHttp = monitor.type === MonitorType.Http;
  return {
    id: monitor.id,
    name: monitor.name,
    type: monitor.type,
    url: isHttp ? (monitor.url ?? null) : null,
    expectedStatusCode: isHttp ? (monitor.expectedStatusCode ?? null) : null,
    keyword: isHttp ? (monitor.keyword ?? null) : null,
    host: isHttp ? null : (monitor.host ?? null),
    port: isHttp ? null : (monitor.port ?? null),
    intervalSeconds: monitor.intervalSeconds,
    timeoutMs: monitor.timeoutMs,
    enabled: monitor.enabled,
    status: monitor.status,
    lastCheckedAt: monitor.lastCheckedAt?.toISOString() ?? null,
    lastLatencyMs: monitor.lastLatencyMs ?? null,
    createdAt: monitor.createdAt.toISOString(),
    uptime,
  };
}
