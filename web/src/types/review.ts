export interface Review {
  id: number;
  booking_id: number;
  rating: number;
  comment: string | null;
  created_at: string;
  updated_at: string;
  edited_at: string | null;
  deleted_at: string | null;
}

export interface ReviewInput {
  rating: number;
  comment: string | null;
}

export interface HotelReview {
  id: number;
  rating: number;
  comment: string | null;
  created_at: string;
  updated_at: string;
  reviewer_name: string;
  room_type_name: string;
}

export interface HotelReviewList {
  reviews: HotelReview[];
  pagination: {
    page: number;
    page_size: number;
    has_more: boolean;
  };
}
