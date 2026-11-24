import { api } from "./api";
import type {
  AdminEmailOutboxFilters,
  AdminEmailOutboxList,
  AdminEmailOutboxMessage,
} from "../types/admin";

export function listAdminEmailOutbox(filters: AdminEmailOutboxFilters): Promise<AdminEmailOutboxList> {
  const params = new URLSearchParams({
    page: String(filters.page),
    page_size: String(filters.pageSize ?? 20),
  });
  if (filters.status) params.set("status", filters.status);
  return api.request<AdminEmailOutboxList>(`/admin/email-outbox?${params}`);
}

export function retryAdminEmail(emailID: number): Promise<AdminEmailOutboxMessage> {
  return api.request<AdminEmailOutboxMessage>(`/admin/email-outbox/${emailID}/retry`, {
    method: "POST",
  });
}
