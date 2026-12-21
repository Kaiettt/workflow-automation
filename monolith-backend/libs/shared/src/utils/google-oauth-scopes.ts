export const GOOGLE_SHEETS_WRITE_SCOPE =
  'https://www.googleapis.com/auth/spreadsheets';

/** OAuth scope values are space-delimited identifiers. */
export function hasGoogleSheetsWriteScope(scope: unknown): boolean {
  return (
    typeof scope === 'string' &&
    scope.split(/\s+/).some((token) => token === GOOGLE_SHEETS_WRITE_SCOPE)
  );
}
