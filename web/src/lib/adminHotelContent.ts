import { api } from "./api";
import type { Amenity, HotelImage } from "../types/hotels";

export function listHotelImages(hotelID: number): Promise<HotelImage[]> {
  return api.request<HotelImage[]>(`/hotels/${hotelID}/images`);
}

export function addHotelImage(hotelID: number, imageURL: string): Promise<HotelImage> {
  return api.request<HotelImage>(`/hotels/${hotelID}/images`, {
    method: "POST",
    body: JSON.stringify({ image_url: imageURL }),
  });
}

export function setPrimaryHotelImage(hotelID: number, imageID: number): Promise<HotelImage> {
  return api.request<HotelImage>(`/hotels/${hotelID}/images/${imageID}/primary`, { method: "PUT" });
}

export function removeHotelImage(hotelID: number, imageID: number): Promise<void> {
  return api.request<void>(`/hotels/${hotelID}/images/${imageID}`, { method: "DELETE" });
}

export function listAmenities(): Promise<Amenity[]> {
  return api.request<Amenity[]>("/amenities");
}

export function listHotelAmenities(hotelID: number): Promise<Amenity[]> {
  return api.request<Amenity[]>(`/hotels/${hotelID}/amenities`);
}

export function createAmenity(name: string): Promise<Amenity> {
  return api.request<Amenity>("/amenities", { method: "POST", body: JSON.stringify({ name }) });
}

export function attachHotelAmenity(hotelID: number, amenityID: number): Promise<{ hotel_id: number; amenity_id: number }> {
  return api.request(`/hotels/${hotelID}/amenities`, { method: "POST", body: JSON.stringify({ amenity_id: amenityID }) });
}

export function detachHotelAmenity(hotelID: number, amenityID: number): Promise<void> {
  return api.request<void>(`/hotels/${hotelID}/amenities/${amenityID}`, { method: "DELETE" });
}
