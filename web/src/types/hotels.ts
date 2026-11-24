export type Currency = "USD" | "VND";

export interface HotelSearchCriteria {
  city: string;
  checkIn: string;
  checkOut: string;
  roomsCount: number;
  guestCount: number;
  page: number;
  pageSize: number;
  sort: "price_asc" | "price_desc";
}

export interface HotelSearchItem {
  id: number;
  name: string;
  address: string;
  city: string;
  description: string | null;
  primary_image_url: string | null;
  starting_price: number;
  currency: Currency;
  available_room_type_count: number;
  created_at: string;
}

export interface HotelSearchResult {
  hotels: HotelSearchItem[];
  pagination: {
    page: number;
    page_size: number;
    has_more: boolean;
  };
}

export interface HotelImage {
  id: number;
  hotel_id: number;
  image_url: string;
  is_primary: boolean;
  created_at: string;
}

export interface Amenity {
  id: number;
  name: string;
  created_at: string;
}

export interface RoomType {
  id: number;
  hotel_id: number;
  name: string;
  description: string | null;
  price_per_night: number;
  capacity: number;
  total_rooms: number;
  is_active: boolean;
  created_at: string;
  currency: Currency;
}

export interface AvailableRoomType {
  id: number;
  hotel_id: number;
  name: string;
  description: string | null;
  price_per_night: number;
  capacity: number;
  total_rooms: number;
  created_at: string;
  rooms_available: number;
}

export interface HotelDetails {
  id: number;
  name: string;
  address: string;
  city: string;
  description: string | null;
  images: HotelImage[];
  amenities: Amenity[];
  room_types: RoomType[];
  review_summary: {
    average_rating: number | null;
    review_count: number;
  };
}
