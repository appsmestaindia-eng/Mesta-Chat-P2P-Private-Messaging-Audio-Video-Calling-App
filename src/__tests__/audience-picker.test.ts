import { describe, expect, it } from 'vitest';
import {
  audienceOptionsFor,
  defaultAudienceFor,
  resolveAudience,
} from '@/components/movements/AudiencePicker';

describe('audienceOptionsFor', () => {
  it('offers Everyone and Favourite Friends when the account allows everyone', () => {
    expect(audienceOptionsFor('everyone').map((option) => option.value)).toEqual([
      'everyone',
      'fav_friends',
    ]);
  });

  it('never offers Everyone when the account restricts to Favourite Friends', () => {
    const values = audienceOptionsFor('fav_friends').map((option) => option.value);
    expect(values).toEqual(['fav_friends']);
    expect(values).not.toContain('everyone');
  });

  it('never offers Everyone when the account restricts to contacts or selected', () => {
    expect(audienceOptionsFor('contacts').map((o) => o.value)).not.toContain('everyone');
    expect(audienceOptionsFor('selected').map((o) => o.value)).not.toContain('everyone');
  });

  it('offers only the private option when the account is closed', () => {
    expect(audienceOptionsFor('nobody').map((o) => o.value)).toEqual(['nobody']);
  });
});

describe('resolveAudience', () => {
  it('keeps a selection that is still permitted', () => {
    expect(resolveAudience('fav_friends', 'everyone')).toBe('fav_friends');
  });

  it('drops a selection that the account no longer permits', () => {
    expect(resolveAudience('everyone', 'fav_friends')).toBe('fav_friends');
  });

  it('falls back to the account default when nothing is selected', () => {
    expect(resolveAudience(null, 'contacts')).toBe(defaultAudienceFor('contacts'));
  });
});
