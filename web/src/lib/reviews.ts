import type { HotelReviewList, Review, ReviewInput } from "../types/review";
import { api } from "./api";

export function getReviewForBooking(bookingID: number): Promise<Review> {
  return api.request<Review>(`/me/bookings/${bookingID}/review`);
}

export function createReview(bookingID: number, input: ReviewInput): Promise<Review> {
  return api.request<Review>(`/me/bookings/${bookingID}/review`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateReview(reviewID: number, input: ReviewInput): Promise<Review> {
  return api.request<Review>(`/me/reviews/${reviewID}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteReview(reviewID: number): Promise<void> {
  return api.request<void>(`/me/reviews/${reviewID}`, { method: "DELETE" });
}

export function listHotelReviews(hotelID: number, page: number, pageSize = 5): Promise<HotelReviewList> {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  return api.request<HotelReviewList>(`/hotels/${hotelID}/reviews?${params}`);
}
