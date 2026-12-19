import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { billingKeys } from '../api/billing.api';
import { PaymentResultPage } from './PaymentResultPage';

const orderQuery = vi.hoisted(() => vi.fn());
vi.mock('../api/billing.api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/billing.api')>();
  return { ...actual, usePaymentOrder: orderQuery };
});

function BillingStub() {
  const location = useLocation();
  const state = location.state as { paymentSuccess?: boolean; orderCode?: string } | null;
  return (
    <div>
      <p>Dashboard</p>
      {state?.paymentSuccess && <p>Success state: {state.orderCode}</p>}
    </div>
  );
}

function renderResult(initialEntry: string, client?: QueryClient) {
  const queryClient =
    client ?? new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/billing/payment-result" element={<PaymentResultPage />} />
            <Route path="/billing" element={<BillingStub />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

describe('PaymentResultPage', () => {
  beforeEach(() => {
    orderQuery.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('confirms success, invalidates billing caches, and auto-redirects to /billing after 3s', () => {
    vi.useFakeTimers();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
    orderQuery.mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        id: 'ord-1',
        orderCode: 'txn-1',
        amountVnd: 299000,
        status: 'COMPLETED',
        createdAt: '2026-12-17T10:00:00.000Z',
        payDate: '2026-12-17T10:01:00.000Z',
      },
      refetch: vi.fn(),
    });

    renderResult('/billing/payment-result?txnRef=txn-1&vnp_ResponseCode=24', client);

    expect(screen.getByText('Thanh toán thành công')).toBeTruthy();
    expect(screen.getByText('txn-1')).toBeTruthy();
    expect(screen.getByText(/299[.,]000\s*₫/)).toBeTruthy();
    expect(screen.getByText(/Tự động về trang thanh toán sau 3 giây/i)).toBeTruthy();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: billingKeys.subscription });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: billingKeys.history });

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(screen.getByText('Dashboard')).toBeTruthy();
    expect(screen.getByText('Success state: txn-1')).toBeTruthy();
  });

  it('allows immediate navigation to /billing on completed payment', () => {
    orderQuery.mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        id: 'ord-1',
        orderCode: 'txn-2',
        amountVnd: 299000,
        status: 'COMPLETED',
        createdAt: '2026-12-17T10:00:00.000Z',
        payDate: '2026-12-17T10:01:00.000Z',
      },
      refetch: vi.fn(),
    });

    renderResult('/billing/payment-result?txnRef=txn-2');
    fireEvent.click(screen.getByRole('button', { name: /Đến trang thanh toán/i }));

    expect(screen.getByText('Dashboard')).toBeTruthy();
  });

  it('shows distinct failure UX and recovery action when payment fails', () => {
    orderQuery.mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        id: 'ord-2',
        orderCode: 'txn-fail',
        amountVnd: 299000,
        status: 'FAILED',
        createdAt: '2026-12-17T10:00:00.000Z',
        payDate: null,
      },
      refetch: vi.fn(),
    });

    renderResult('/billing/payment-result?txnRef=txn-fail');

    expect(screen.getByText('Thanh toán thất bại')).toBeTruthy();
    expect(screen.getByText(/bạn chưa bị tính phí/i)).toBeTruthy();
    expect(screen.getByText('txn-fail')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Thử lại/i }).getAttribute('href')).toBe('/billing');
  });

  it('shows distinct cancellation UX when payment is cancelled', () => {
    orderQuery.mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        id: 'ord-3',
        orderCode: 'txn-cancel',
        amountVnd: 99000,
        status: 'CANCELLED',
        createdAt: '2026-12-17T10:00:00.000Z',
        payDate: null,
      },
      refetch: vi.fn(),
    });

    renderResult('/billing/payment-result?txnRef=txn-cancel');

    expect(screen.getByText('Đã hủy thanh toán')).toBeTruthy();
    expect(screen.getByText(/đã bị hủy trước khi hoàn tất/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Thử lại/i }).getAttribute('href')).toBe('/billing');
  });

  it('allows manual re-check when payment is pending or verification fails', () => {
    const refetch = vi.fn();
    orderQuery.mockReturnValue({
      isPending: false,
      isError: true,
      data: undefined,
      refetch,
    });

    renderResult('/billing/payment-result?txnRef=txn-err');

    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra lại trạng thái/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('does not confirm success from a response code when no order reference is present', () => {
    orderQuery.mockReturnValue({
      isPending: false,
      isError: false,
      data: undefined,
      refetch: vi.fn(),
    });
    renderResult('/billing/payment-result?vnp_ResponseCode=00');
    expect(screen.getByText('Không xác minh được thanh toán')).toBeTruthy();
    expect(screen.getByText('Kết quả trả về từ trang thanh toán thiếu mã đơn hàng.')).toBeTruthy();
  });
});
