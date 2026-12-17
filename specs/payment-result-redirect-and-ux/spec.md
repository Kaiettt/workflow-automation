# Payment Result Redirect & Failure UX

## Requirements

After VNPay returns to `/billing/payment-result?txnRef=...`, `PaymentResultPage` must verify the persisted order status via `usePaymentOrder(txnRef)` and provide clear, accessible UI/UX for every outcome:

- **COMPLETED**: Invalidate cached `billingKeys.subscription` and `billingKeys.history`, show a success state with order code and amount, display a 3-second auto-redirect countdown to `/billing` (resolving to `https://workflow-automation-topaz.vercel.app/billing` in production) with an immediate "Go to billing" action, and pass router state (`{ paymentSuccess: true, orderCode }`) so `BillingDashboardPage` shows a dismissible confirmation banner.
- **FAILED / CANCELLED**: Show distinct failure vs. cancellation messaging ("Payment failed" vs. "Payment cancelled — no charge was made"), order summary (order code and formatted VND amount), and recovery actions ("Try again" / "Return to billing" navigating to `/billing`).
- **PENDING**: Show a verifying/pending state with a "Check status again" (`refetch`) action and "Return to billing".
- **API Error / Missing `txnRef`**: Show an error or missing-reference alert; include "Check status again" when `txnRef` is present, plus "Return to billing".

## Acceptance Criteria

- **AC-1**: `COMPLETED` status invalidates billing subscription/history queries, displays order details + 3s countdown, and navigates to `/billing` with `{ paymentSuccess: true, orderCode }` (immediately on button click or after 3s).
- **AC-2**: `BillingDashboardPage` displays a dismissible confirmation banner when navigated to with `paymentSuccess` state.
- **AC-3**: `FAILED` and `CANCELLED` statuses render distinct, helpful failure/cancellation states with order details and a "Try again" CTA to `/billing`.
- **AC-4**: `PENDING` and API error states with `txnRef` allow manual re-check (`refetch`); missing `txnRef` shows a clear warning without confirming payment.

## Scenarios

### SC-PAY-UX-01: Completed payment invalidates cache and auto-redirects to `/billing`
Given `usePaymentOrder` returns `status: 'COMPLETED'` for `txnRef`
When `PaymentResultPage` renders
Then it invalidates subscription and history queries, shows the success state with order details, and navigates to `/billing` after 3 seconds (or immediately when clicking "Go to billing").

### SC-PAY-UX-02: Billing dashboard shows dismissible confirmation banner
Given a user arrives at `/billing` with router state `{ paymentSuccess: true, orderCode }`
When `BillingDashboardPage` renders
Then it displays a dismissible confirmation banner mentioning the confirmed payment.

### SC-PAY-UX-03: Failed or cancelled payment shows distinct recovery UX
Given `usePaymentOrder` returns `status: 'FAILED'` or `'CANCELLED'`
When `PaymentResultPage` renders
Then it displays distinct failure or cancellation guidance, order details, and a "Try again" link/button to `/billing`.

### SC-PAY-UX-04: Pending or verification error allows retry; missing reference is rejected
Given `usePaymentOrder` returns `PENDING` or `isError: true` with `txnRef`, or `txnRef` is missing
When `PaymentResultPage` renders
Then `PENDING`/error states offer "Check status again" (`refetch`), and missing `txnRef` shows an unverified warning without confirming success.
