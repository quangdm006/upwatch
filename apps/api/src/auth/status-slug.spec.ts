import { createStatusSlug } from './status-slug';

describe('createStatusSlug', () => {
  it('uses a cleaned email local part and a random suffix', () => {
    expect(createStatusSlug('Jane.Doe+test@example.com')).toMatch(
      /^jane-doe-test-[a-f0-9]{6}$/,
    );
  });

  it('falls back when nothing usable is left', () => {
    expect(createStatusSlug('...@example.com')).toMatch(/^status-[a-f0-9]{6}$/);
  });
});
