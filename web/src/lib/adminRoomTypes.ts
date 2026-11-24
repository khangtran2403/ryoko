import { api } from "./api";
import type { RoomTypeInput } from "../types/admin";
import type { RoomType } from "../types/hotels";

export function listAdminRoomTypes(hotelID: number): Promise<RoomType[]> {
  return api.request<RoomType[]>(`/hotels/${hotelID}/room-types`);
}

export function createRoomType(hotelID: number, input: RoomTypeInput): Promise<RoomType> {
  return api.request<RoomType>(`/hotels/${hotelID}/room-types`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateRoomType(roomTypeID: number, input: RoomTypeInput): Promise<RoomType> {
  return api.request<RoomType>(`/room-types/${roomTypeID}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deactivateRoomType(roomTypeID: number): Promise<void> {
  return api.request<void>(`/room-types/${roomTypeID}`, { method: "DELETE" });
}
