import {
  GOOGLE_SHEETS_WRITE_SCOPE,
  hasGoogleSheetsWriteScope,
} from '@app/shared/utils/google-oauth-scopes';

it('accepts the exact Sheets write scope among other OAuth scopes', () => {
  expect(hasGoogleSheetsWriteScope(GOOGLE_SHEETS_WRITE_SCOPE)).toBe(true);
  expect(
    hasGoogleSheetsWriteScope('openid  ' + GOOGLE_SHEETS_WRITE_SCOPE),
  ).toBe(true);
});

it.each([
  undefined,
  [[GOOGLE_SHEETS_WRITE_SCOPE]],
  GOOGLE_SHEETS_WRITE_SCOPE + '.readonly',
  'https://example.invalid/' + GOOGLE_SHEETS_WRITE_SCOPE,
  GOOGLE_SHEETS_WRITE_SCOPE + '?extra=1',
])('rejects values without an exact write scope', (scope) => {
  expect(hasGoogleSheetsWriteScope(scope)).toBe(false);
});
