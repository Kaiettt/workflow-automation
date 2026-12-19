# Frontend Loading UX Audit Fixes

## Requirements

Ensure every UI view, dialog, and action that triggers async fetching or mutations communicates pending/loading state clearly and prevents accidental duplicate submissions or mid-request dismissal:

- **Auth (`RegisterForm`, `ForgotPasswordForm`)**: Separate `resending` from form `loading`, disable inputs/navigation links during pending requests, and show spinner feedback on resend and submit actions.
- **Billing (`PaymentResultPage`, `BillingDashboardPage`, `PricingPlansGrid`)**: Show spinner on initial load, disable and spin `Check status again` during `order.isFetching`, and show spinner + pending text on the active plan button while plan mutations are in flight.
- **Admin (`AdminBillingPage`, `ConnectorsPage`, `PlanEditDialog`, `ConnectorPolicyDialog`)**: Use spinners on initial load, surface `isFetching` states during filter/page refetches, add retry on connector load failure, show plan filter loading state in `SubscriptionsPanel`, guard dialog dismissal while saving, and disable inputs during `PlanEditDialog` save.
- **Workflow (`PropertiesPanel`/`ConfigField`/`CredentialField`, `DesignerPage`/`TemplateReplaceDialog`, `VersionHistoryDialog`, `RestoreConflictDialog`, `AddCredentialDialog`, `DesignerLayout`, `TemplateGalleryDialog`)**: Add connecting state to Google OAuth connect button, loading/lock state to `TemplateReplaceDialog`, `VersionHistoryDialog`, `RestoreConflictDialog`, `AddCredentialDialog`, and `TemplateGalleryDialog`, and add spinner icon to `Publish`.

## Acceptance Criteria

- **AC-1**: Clicking `Resend code` in `RegisterForm` or `ForgotPasswordForm` shows loading feedback on resend without changing the submit button label to `"Verifying..."` / `"Resetting Password..."`, and inputs/links disable during any pending action.
- **AC-2**: `PaymentResultPage` disables `Check status again` with a spinner while `order.isFetching` is true; `BillingDashboardPage` renders a spinner while loading; `PricingPlansGrid` shows a spinner and pending label on the active plan action while busy.
- **AC-3**: `AdminBillingPage` and `ConnectorsPage` display spinner-backed loading states, `aria-busy` feedback on refetch, and retry on `ConnectorsPage` error; `PlanEditDialog` and `ConnectorPolicyDialog` block dismissal and show a spinner while saving.
- **AC-4**: Workflow OAuth connect, template replace, version restore, restore conflict, add credential, template gallery, and publish actions all show spinners/pending labels and block duplicate actions or unsafe dialog dismissal while in flight.

## Scenarios

### SC-UX-LOAD-01: Auth resend vs submit loading separation
Given `RegisterForm` or `ForgotPasswordForm` is on the OTP step
When the user clicks `Resend code`
Then the resend action shows `"Sending..."` and inputs/navigation are disabled while the submit button keeps its idle label (disabled).

### SC-UX-LOAD-02: Billing refetch and mutation feedback
Given `PaymentResultPage` is in `PENDING` or error state
When `order.refetch()` is in flight (`isFetching: true`)
Then `Check status again` is disabled and shows `"Checking…"`.

### SC-UX-LOAD-03: Workflow OAuth connect and template replace locking
Given a user clicks `Connect {connector}` in `PropertiesPanel` or `Replace Draft` in `TemplateReplaceDialog`
When the async call is pending
Then the button is disabled with a spinner and `"Connecting…"` / `"Replacing…"`, and `TemplateReplaceDialog` cannot be dismissed.

### SC-UX-LOAD-04: Admin dialogs and tables loading/retry
Given `ConnectorsPage` fails to load or `PlanEditDialog`/`ConnectorPolicyDialog` is saving
When the user views the page or attempts to close the dialog
Then `ConnectorsPage` offers a retry button and the dialogs stay open with disabled controls and a spinner.
