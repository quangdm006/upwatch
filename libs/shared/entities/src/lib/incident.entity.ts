import {
  Entity,
  Index,
  ManyToOne,
  OptionalProps,
  Property,
  type Ref,
} from '@mikro-orm/core';
import { BaseEntity } from './base.entity.js';
import { Monitor } from './monitor.entity.js';

/**
 * A period during which a monitor was DOWN.
 * Opened on a confirmed UP→DOWN change, resolved (resolvedAt set) on DOWN→UP.
 */
@Entity({ collection: 'incidents' })
// Finds the open incident of a monitor and lists its incident history.
@Index({ properties: ['monitor', 'startedAt'] })
export class Incident extends BaseEntity {
  [OptionalProps]?: 'createdAt' | 'updatedAt';

  @ManyToOne(() => Monitor, { ref: true, fieldName: 'monitorId' })
  monitor!: Ref<Monitor>;

  @Property({ type: 'Date' })
  startedAt!: Date;

  /** Null while the incident is still open. */
  @Property({ type: 'Date', nullable: true })
  resolvedAt?: Date;

  /** Error of the check that opened the incident, e.g. "timeout after 10000 ms". */
  @Property({ type: 'string' })
  cause!: string;
}
