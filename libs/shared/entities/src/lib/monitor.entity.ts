import {
  Entity,
  Enum,
  Index,
  ManyToOne,
  OptionalProps,
  Property,
  type Ref,
} from '@mikro-orm/core';
import { BaseEntity } from './base.entity.js';
import { User } from './user.entity.js';

export enum MonitorType {
  Http = 'http',
  Tcp = 'tcp',
}

/** `pending` until the first check result arrives. */
export enum MonitorStatus {
  Pending = 'pending',
  Up = 'up',
  Down = 'down',
}

export const MONITOR_INTERVAL_MIN_SECONDS = 30;
export const MONITOR_INTERVAL_MAX_SECONDS = 600;
export const MONITOR_DEFAULT_TIMEOUT_MS = 10_000;
/** An incident opens after this many consecutive failed checks. */
export const INCIDENT_FAILURE_THRESHOLD = 2;

@Entity({ collection: 'monitors' })
// The scheduler polls for enabled monitors whose nextCheckAt is in the past.
@Index({ properties: ['enabled', 'nextCheckAt'] })
export class Monitor extends BaseEntity {
  [OptionalProps]?:
    | 'createdAt'
    | 'updatedAt'
    | 'timeoutMs'
    | 'enabled'
    | 'status'
    | 'consecutiveFailures'
    | 'nextCheckAt';

  @ManyToOne(() => User, { ref: true, fieldName: 'ownerId', index: true })
  owner!: Ref<User>;

  @Property({ type: 'string' })
  name!: string;

  @Enum({ items: () => MonitorType })
  type!: MonitorType;

  /** HTTP(S) monitors: full URL to request. */
  @Property({ type: 'string', nullable: true })
  url?: string;

  /** HTTP(S) monitors: expected response status code. */
  @Property({ type: 'integer', nullable: true })
  expectedStatusCode?: number;

  /** HTTP(S) monitors: the response body must contain this text (optional). */
  @Property({ type: 'string', nullable: true })
  keyword?: string;

  /** TCP monitors: host and port to connect to. */
  @Property({ type: 'string', nullable: true })
  host?: string;

  @Property({ type: 'integer', nullable: true })
  port?: number;

  /** Seconds between checks, MONITOR_INTERVAL_MIN_SECONDS..MONITOR_INTERVAL_MAX_SECONDS. */
  @Property({ type: 'integer' })
  intervalSeconds!: number;

  @Property({ type: 'integer' })
  timeoutMs: number = MONITOR_DEFAULT_TIMEOUT_MS;

  /** Paused monitors are kept but never scheduled. */
  @Property({ type: 'boolean' })
  enabled = true;

  @Enum({ items: () => MonitorStatus })
  status: MonitorStatus = MonitorStatus.Pending;

  /** Failed checks in a row; drives incident detection. */
  @Property({ type: 'integer' })
  consecutiveFailures = 0;

  @Property({ type: 'Date', nullable: true })
  lastCheckedAt?: Date;

  @Property({ type: 'integer', nullable: true })
  lastLatencyMs?: number;

  /** When the scheduler should publish the next check job. */
  @Property({ type: 'Date' })
  nextCheckAt: Date = new Date();
}
