import { randomBytes } from 'node:crypto';

/**
 * Public status page slug derived from the email's local part plus a random suffix,
 * e.g. "jane.doe@example.com" -> "jane-doe-3f9a1c". The suffix avoids guessing and clashes.
 */
export function createStatusSlug(email: string): string {
  const base =
    email
      .split('@')[0]
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || 'status';
  return `${base}-${randomBytes(3).toString('hex')}`;
}
