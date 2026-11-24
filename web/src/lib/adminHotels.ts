import { api } from "./api";
import type { AdminHotel, AdminHotelList, HotelInput } from "../types/admin";

export interface AdminHotelFilters {
  search?: string;
  page: number;
  pageSize?: number;
}

export function listAdminHotels(filters: AdminHotelFilters): Promise<AdminHotelList> {
  const params = new URLSearchParams({
    page: String(filters.page),
    page_size: String(filters.pageSize ?? 20),
  });
  if (filters.search?.trim()) params.set("q", filters.search.trim());
  return api.request<AdminHotelList>(`/admin/hotels?${params}`);
}

export function createHotel(input: HotelInput): Promise<AdminHotel> {
  return api.request<AdminHotel>("/hotels", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateHotel(hotelID: number, input: HotelInput): Promise<AdminHotel> {
  return api.request<AdminHotel>(`/hotels/${hotelID}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deactivateHotel(hotelID: number): Promise<void> {
  return api.request<void>(`/hotels/${hotelID}`, { method: "DELETE" });
}
