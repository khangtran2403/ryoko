import { api } from "./api";
import type { BlockedInventoryInput, InventoryResult } from "../types/admin";

export function getRoomTypeInventory(roomTypeID: number, dateFrom: string, dateTo: string): Promise<InventoryResult> {
  const params = new URLSearchParams({ date_from: dateFrom, date_to: dateTo });
  return api.request<InventoryResult>(`/admin/room-types/${roomTypeID}/inventory?${params}`);
}

export function setBlockedInventory(roomTypeID: number, input: BlockedInventoryInput): Promise<InventoryResult> {
  return api.request<InventoryResult>(`/admin/room-types/${roomTypeID}/blocked-inventory`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}
