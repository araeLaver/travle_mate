import { authLink, getAuthDestination } from './authDestination';

describe('recruitment authentication destination', () => {
  it('returns to the shared recruitment after signup or login', () => {
    expect(getAuthDestination('?next=%2Fgroups%2F42')).toBe('/groups/42');
    expect(getAuthDestination('?next=%2Fgroups%2Fcreate')).toBe('/groups/create');
    expect(authLink('/register', '/groups/42')).toBe('/register?next=%2Fgroups%2F42');
  });
  it.each([
    'https://example.com',
    '//example.com',
    '/admin',
    '/groups/42/../admin',
    '/groups/42?next=https://example.com',
  ])('rejects unsafe or unsupported destination %s', next => {
    expect(getAuthDestination(`?next=${encodeURIComponent(next)}`)).toBe('/dashboard');
  });
  it('preserves the existing default when no recruitment was selected', () => {
    expect(getAuthDestination('')).toBe('/dashboard');
  });
});
