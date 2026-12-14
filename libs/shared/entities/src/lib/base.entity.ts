import {
  Entity,
  PrimaryKey,
  Property,
  SerializedPrimaryKey,
} from '@mikro-orm/core';
import { ObjectId } from '@mikro-orm/mongodb';

/** Common fields of every regular (non time-series) collection. */
@Entity({ abstract: true })
export abstract class BaseEntity {
  @PrimaryKey({ type: 'ObjectId' })
  _id!: ObjectId;

  /** String form of `_id`, used in API responses. */
  @SerializedPrimaryKey({ type: 'string' })
  id!: string;

  @Property({ type: 'Date', onCreate: () => new Date() })
  createdAt: Date = new Date();

  @Property({
    type: 'Date',
    onCreate: () => new Date(),
    onUpdate: () => new Date(),
  })
  updatedAt: Date = new Date();
}
