# Google Login Loading UX Fix

## Requirements

When a user completes Google Sign-In and returns to the frontend app, the backend verification request (`POST /api/auth/google`) can take several seconds (Google `tokeninfo` check, user lookup/creation, subscription allocation, token issuance). While this request is in flight:

- The auth modal must immediately display an accessible loading indicator (`role="status"`, e.g. `"Signing in with Google..."`) instead of showing an idle login panel.
- The login form inputs, action buttons, tab switcher, close button, Escape key dismissal, and backdrop click dismissal must be disabled/blocked until the request settles.
- If the request fails, the loading state must clear, controls must re-enable, and the error message must remain visible.
- `GoogleSignInButton` must not tear down and re-initialize the Google GSI button whenever `useMutation` updates or parent callbacks change identity.
- When `AuthModal` closes and reopens, loading state must reset cleanly.

## Acceptance Criteria

- **AC-1**: While `POST /api/auth/google` is pending, `AuthModal` renders an accessible `role="status"` loading state (`"Signing in with Google..."`) and disables form inputs, submit button, tab switcher, and modal dismissal (X button, backdrop, Escape).
- **AC-2**: On successful Google login, auth store is updated and `onClose` is called to close the modal without flashing back to an idle form.
- **AC-3**: On failed Google login, the loading state clears, controls re-enable, and the error message is shown inside `LoginForm`.
- **AC-4**: `GoogleSignInButton` initializes Google GSI once per `clientId` and does not re-initialize or wipe the button DOM when `isPending` changes or parent callbacks re-render.

## Scenarios

### SC-AUTH-GGL-01: Loading state shown and modal locked while Google login is pending
Given `AuthModal` is open on the `login` tab
When the Google GSI credential callback triggers a pending `POST /api/auth/google` request
Then a `role="status"` indicator with `"Signing in with Google..."` is visible
And the email/password inputs, Sign In button, tab buttons, and close button are disabled
And pressing Escape or clicking the backdrop does not close the modal

### SC-AUTH-GGL-02: Success updates auth store and closes modal
Given Google login verification is pending
When `POST /api/auth/google` resolves with tokens and user data
Then `useAuthStore` is authenticated with the returned user and tokens
And `onClose` is called

### SC-AUTH-GGL-03: Failure clears loading state and shows error
Given Google login verification is pending
When `POST /api/auth/google` rejects with an error
Then the `role="status"` loading indicator is removed
And the login form controls and close button are re-enabled
And the error message is displayed

### SC-AUTH-GGL-04: Google GSI button is not re-initialized on pending state or callback changes
Given `GoogleSignInButton` has initialized Google GSI for a `clientId`
When the Google login mutation transitions to pending or parent callbacks change identity
Then `window.google.accounts.id.initialize` and `renderButton` are not called again
