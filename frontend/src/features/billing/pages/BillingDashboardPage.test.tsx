import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BillingDashboardPage } from './BillingDashboardPage';

const billingMocks = vi.hoisted(() => ({
  useBillingSubscription: vi.fn(),
  useBillingPlans: vi.fn(),
  usePaymentHistory: vi.fn(),
  useBillingActions: vi.fn(),
}));

vi.mock('../api/billing.api', () => billingMocks);

function renderDashboard(initialEntry: string | { pathname: string; state?: unknown }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/billing" element={<BillingDashboardPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('BillingDashboardPage', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    billingMocks.useBillingSubscription.mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        id: 'sub-1',
        status: 'ACTIVE',
        currentPeriodStart: '2026-12-01T00:00:00.000Z',
        currentPeriodEnd: '2027-01-01T00:00:00.000Z',
        nextPlanId: null,
        autoRenew: true,
        plan: { id: 'plan-pro', code: 'PRO', name: 'Pro', priceVnd: 299000, monthlyQuota: 1000, isActive: true },
        usage: { totalQuota: 1000, usedQuota: 10, manualUsage: 10, webhookUsage: 0, scheduleUsage: 0 },
      },
      refetch: vi.fn(),
    });
    billingMocks.useBillingPlans.mockReturnValue({ isPending: false, isError: false, data: [], refetch: vi.fn() });
    billingMocks.usePaymentHistory.mockReturnValue({ isPending: false, isError: false, data: [], refetch: vi.fn() });
    billingMocks.useBillingActions.mockReturnValue({
      checkout: { isPending: false, error: null, mutate: vi.fn() },
      downgrade: { isPending: false, error: null, isSuccess: false, mutate: vi.fn() },
      switchToFree: { isPending: false, error: null, isSuccess: false, mutate: vi.fn() },
    });
  });

  it('shows a dismissible confirmation banner when redirected after a successful payment', () => {
    renderDashboard({ pathname: '/billing', state: { paymentSuccess: true, orderCode: 'txn-1' } });

    expect(screen.getByText(/Đã xác nhận thanh toán/i)).toBeTruthy();
    expect(screen.getByText(/txn-1/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Bỏ qua/i }));
    expect(screen.queryByText(/Đã xác nhận thanh toán/i)).toBeNull();
  });

  it('does not show the payment confirmation banner on normal navigation', () => {
    renderDashboard('/billing');
    expect(screen.queryByText(/Đã xác nhận thanh toán/i)).toBeNull();
  });
});
