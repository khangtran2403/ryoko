import { api } from "./api";
import type {
  AvailableRoomType,
  HotelDetails,
  HotelSearchCriteria,
  HotelSearchResult,
  RoomType,
} from "../types/hotels";

export function hotelSearchParams(criteria: HotelSearchCriteria): URLSearchParams {
  return new URLSearchParams({
    city: criteria.city,
    check_in: criteria.checkIn,
    check_out: criteria.checkOut,
    rooms_count: String(criteria.roomsCount),
    guest_count: String(criteria.guestCount),
    page: String(criteria.page),
    page_size: String(criteria.pageSize),
    sort: criteria.sort,
  });
}

export function searchHotels(criteria: HotelSearchCriteria): Promise<HotelSearchResult> {
  return api.request<HotelSearchResult>(`/hotels/search?${hotelSearchParams(criteria)}`);
}

export function getHotelDetails(hotelID: number): Promise<HotelDetails> {
  return api.request<HotelDetails>(`/hotels/${hotelID}`);
}

export function getAvailableRoomTypes(
  hotelID: number,
  criteria: HotelSearchCriteria,
): Promise<AvailableRoomType[]> {
  const params = hotelSearchParams(criteria);
  params.delete("city");
  params.delete("page");
  params.delete("page_size");
  params.delete("sort");
  return api.request<AvailableRoomType[]>(
    `/hotels/${hotelID}/available-room-types?${params}`,
  );
}

export function getRoomType(roomTypeID: number): Promise<RoomType> {
  return api.request<RoomType>(`/room-types/${roomTypeID}`);
}
