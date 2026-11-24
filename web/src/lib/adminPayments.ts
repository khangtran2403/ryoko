import { api } from "./api";
import type { AdminPayment, AdminPaymentFilters, AdminPaymentList, AdminPaymentOperationsSummary, AdminRefundAttemptList } from "../types/admin";

export function listAdminPayments(filters: AdminPaymentFilters): Promise<AdminPaymentList> {
  const params = new URLSearchParams({ page: String(filters.page), page_size: String(filters.pageSize ?? 20) });
  if (filters.status) params.set("status", filters.status);
  if (filters.provider?.trim()) params.set("provider", filters.provider.trim());
  if (filters.bookingID) params.set("booking_id", String(filters.bookingID));
  return api.request<AdminPaymentList>(`/admin/payments?${params}`);
}

export function getAdminPaymentSummary(): Promise<AdminPaymentOperationsSummary> {
  return api.request<AdminPaymentOperationsSummary>("/admin/payments/summary");
}

export function getAdminPayment(paymentID: number): Promise<AdminPayment> {
  return api.request<AdminPayment>(`/admin/payments/${paymentID}`);
}

export function listAdminRefundAttempts(paymentID: number, page = 1): Promise<AdminRefundAttemptList> {
  const params = new URLSearchParams({ page: String(page), page_size: "20" });
  return api.request<AdminRefundAttemptList>(`/admin/payments/${paymentID}/refund-attempts?${params}`);
}

export function retryAdminRefund(paymentID: number): Promise<AdminPayment> {
  return api.request<AdminPayment>(`/admin/payments/${paymentID}/retry-refund`, { method: "POST" });
}
