/** Shapes returned by the UpWatch API (/api/v1). */

export type MonitorType = 'http' | 'tcp';
export type MonitorStatus = 'pending' | 'up' | 'down';

export interface Uptime {
  h24: number | null;
  d7: number | null;
  d30: number | null;
}

export interface User {
  id: string;
  email: string;
  statusSlug: string;
  telegramChatId: string | null;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface Monitor {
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
  uptime: Uptime;
}

export type MonitorInput =
  | {
      type: 'http';
      name: string;
      url: string;
      expectedStatusCode: number;
      keyword?: string;
      intervalSeconds: number;
      timeoutMs: number;
      enabled: boolean;
    }
  | {
      type: 'tcp';
      name: string;
      host: string;
      port: number;
      intervalSeconds: number;
      timeoutMs: number;
      enabled: boolean;
    };

/** Fields accepted by PATCH /monitors/:id (the type cannot change). */
export interface MonitorChanges {
  name?: string;
  url?: string;
  expectedStatusCode?: number;
  /** null removes the keyword. */
  keyword?: string | null;
  host?: string;
  port?: number;
  intervalSeconds?: number;
  timeoutMs?: number;
  enabled?: boolean;
}

export type LatencyRange = '1h' | '24h' | '7d' | '30d';

export interface LatencyPoint {
  ts: string;
  avgLatencyMs: number | null;
  checks: number;
  failures: number;
}

export interface Incident {
  id: string;
  startedAt: string;
  resolvedAt: string | null;
  cause: string;
  durationSeconds: number;
}

export type OverallStatus =
  'operational' | 'partial_outage' | 'major_outage' | 'unknown';

export interface StatusPage {
  slug: string;
  overall: OverallStatus;
  monitors: {
    id: string;
    name: string;
    status: MonitorStatus;
    lastCheckedAt: string | null;
    uptime: Uptime;
  }[];
}
