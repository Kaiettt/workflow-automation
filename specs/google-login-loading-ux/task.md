# Tasks: Google Login Loading UX Fix

- [x] **1. Reproduce bug**: Created temporary `GoogleSignInButton.repro.test.tsx`; confirmed Red (`expect(screen.queryByRole('status')).not.toBeNull()` failed with `null`). User confirmed exact symptom: login modal stays visible for a few seconds with no loading effect while Google login completes.
- [x] **2. Spec & scenarios**: Created concise `spec.md` and `task.md`.
- [x] **3. Red (Regression tests)**: Added `AuthModal.test.tsx` covering SC-AUTH-GGL-01..04.
  - Red run (`npm --prefix frontend test -- src/features/auth/components/AuthModal.test.tsx`): 4/4 failed (`Unable to find role="status"`).
- [x] **4. Green (Implementation)**:
  - Updated `GoogleSignInButton.tsx` to stabilize GSI init via refs (`[clientId]` dependency only) and report `isPending` via `onLoadingChange`.
  - Updated `LoginForm.tsx` to accept `onGoogleLoadingChange`, disable inputs/buttons while Google login is pending, and clear stale errors when pending starts.
  - Updated `AuthModal.tsx` to show accessible loading overlay (`role="status"`, `"Signing in with Google..."`), disable tab switcher and close button, block Escape/backdrop dismissal while pending, and reset pending state on open/close transitions.
- [x] **5. Verify & clean up**:
  - Deleted temporary `GoogleSignInButton.repro.test.tsx`.
  - `npm --prefix frontend test -- src/features/auth`: 6/7 files passed (31/32 tests); only `AuthModal.test.tsx` SC-AUTH-GGL-01 had a duplicate `"Sign In"` button query (tab + submit).
  - Updated SC-AUTH-GGL-01 to assert both `"Sign In"` buttons are disabled.
  - `npm --prefix frontend test -- src/features/auth/components/AuthModal.test.tsx`: 1 passed (4/4 tests).
  - `npm --prefix frontend run lint` (`eslint . --cache`): passed (exit code 0).
  - `npm --prefix frontend run build` (`tsc -b && vite build`): passed (exit code 0, built in 7.88s).
