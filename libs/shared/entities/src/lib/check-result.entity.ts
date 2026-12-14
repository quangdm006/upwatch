import {
  Entity,
  Enum,
  ManyToOne,
  PrimaryKey,
  Property,
  SerializedPrimaryKey,
  type Ref,
} from '@mikro-orm/core';
import { ObjectId } from '@mikro-orm/mongodb';
import { Monitor } from './monitor.entity.js';

export enum CheckStatus {
  Up = 'up',
  Down = 'down',
}

export const CHECK_RESULTS_COLLECTION = 'check_results';
/** Check results older than 90 days are removed by MongoDB automatically. */
export const CHECK_RESULTS_TTL_SECONDS = 90 * 24 * 60 * 60;

/**
 * One check execution. Stored in a MongoDB time-series collection
 * (timeField `ts`, metaField `monitorId`), created by `ensureDatabaseSchema()`:
 * MikroORM itself cannot create time-series collections.
 * Results are append-only: never update them.
 */
@Entity({ collection: CHECK_RESULTS_COLLECTION })
export class CheckResult {
  @PrimaryKey({ type: 'ObjectId' })
  _id!: ObjectId;

  @SerializedPrimaryKey({ type: 'string' })
  id!: string;

  /** Time-series timeField. */
  @Property({ type: 'Date' })
  ts!: Date;

  /** Time-series metaField. */
  @ManyToOne(() => Monitor, { ref: true, fieldName: 'monitorId' })
  monitor!: Ref<Monitor>;

  @Enum({ items: () => CheckStatus })
  status!: CheckStatus;

  @Property({ type: 'integer' })
  latencyMs!: number;

  /** HTTP checks only. */
  @Property({ type: 'integer', nullable: true })
  statusCode?: number;

  /** Set when status is `down`. */
  @Property({ type: 'string', nullable: true })
  error?: string;
}
