import { Entity, OptionalProps, Property, Unique } from '@mikro-orm/core';
import { BaseEntity } from './base.entity.js';

@Entity({ collection: 'users' })
export class User extends BaseEntity {
  [OptionalProps]?: 'createdAt' | 'updatedAt';

  /** Stored lower-cased; used to log in. */
  @Property({ type: 'string' })
  @Unique()
  email!: string;

  /** Never serialized into API responses. */
  @Property({ type: 'string', hidden: true })
  passwordHash!: string;

  /** Public status page path: /status/<statusSlug>. */
  @Property({ type: 'string' })
  @Unique()
  statusSlug!: string;

  /** Telegram chat that receives incident notifications (optional). */
  @Property({ type: 'string', nullable: true })
  telegramChatId?: string;
}
