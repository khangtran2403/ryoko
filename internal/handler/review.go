package handler

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	"github.com/khangtran2403/ryoko/internal/db/sqlc"
	"github.com/khangtran2403/ryoko/internal/middleware"
	"github.com/khangtran2403/ryoko/internal/review"
)

type reviewService interface {
	CreateReview(ctx context.Context, input review.CreateReview) (sqlc.Review, error)
	GetReviewByID(ctx context.Context, reviewID int64) (sqlc.GetReviewByIDRow, error)
	GetReviewByBookingForUser(ctx context.Context, bookingID, userID int64) (sqlc.Review, error)
	ListReviewByHotel(ctx context.Context, input review.ListReviewsByHotelInput) (review.HotelReviewResult, error)
	UpdateReviewByUser(ctx context.Context, input review.UpdateReviewInput) (sqlc.Review, error)
	DeleteReview(ctx context.Context, reviewID int64, userID int64) (int64, error)
}

type ReviewHandler struct {
	service reviewService
}

func NewReviewHandler(service reviewService) *ReviewHandler {
	return &ReviewHandler{
		service: service,
	}
}

func (h *ReviewHandler) GetReviewByBookingForUser(w http.ResponseWriter, r *http.Request) {
	bookingID, err := strconv.ParseInt(r.PathValue("bookingID"), 10, 64)
	if err != nil || bookingID <= 0 {
		http.Error(w, "Invalid booking ID", http.StatusBadRequest)
		return
	}
	principal, ok := middleware.PrincipalFromContext(r.Context())
	if !ok {
		w.Header().Set("WWW-Authenticate", "Bearer")
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	result, err := h.service.GetReviewByBookingForUser(r.Context(), bookingID, principal.UserID)
	if errors.Is(err, review.ErrReviewNotFound) {
		http.Error(w, "Review not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "get review failed", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(result)
}

type CreateReviewRequest struct {
	Rating  int16   `json:"rating"`
	Comment *string `json:"comment"`
}

func (h *ReviewHandler) CreateReview(w http.ResponseWriter, r *http.Request) {
	var req CreateReviewRequest
	bookingID := r.PathValue("bookingID")
	convID, err := strconv.ParseInt(bookingID, 10, 64)
	if err != nil {
		http.Error(w, "Invalid booking ID", http.StatusBadRequest)
		return
	}
	if convID <= 0 {
		http.Error(w, "booking ID must be positive", http.StatusBadRequest)
		return
	}
	principal, ok := middleware.PrincipalFromContext(r.Context())
	if !ok {
		w.Header().Set("WWW-Authenticate", "Bearer")
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if !decodeJSONRequest(w, r, &req, false) {
		return
	}
	c, err := h.service.CreateReview(r.Context(), review.CreateReview{
		Rating:    req.Rating,
		Comment:   req.Comment,
		BookingID: convID,
		UserID:    principal.UserID,
	})
	switch {
	case errors.Is(err, review.ErrInvalidRating),
		errors.Is(err, review.ErrBlankComment):
		http.Error(w, err.Error(), http.StatusBadRequest)

	case errors.Is(err, review.ErrBookingNotReviewable):
		http.Error(w, err.Error(), http.StatusConflict)

	case errors.Is(err, review.ErrReviewAlreadyExists):
		http.Error(w, "Review already exists", http.StatusConflict)

	case err != nil:
		http.Error(w, "create review failed", http.StatusInternalServerError)
	default:
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusCreated)
		json.NewEncoder(w).Encode(c)
	}
}
func (h ReviewHandler) GetReviewByID(w http.ResponseWriter, r *http.Request) {
	getID := r.PathValue("reviewID")
	if getID == "" {
		http.Error(w, "review ID is required", http.StatusBadRequest)
		return
	}
	convID, err := strconv.ParseInt(getID, 10, 64)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}
	getReview, err := h.service.GetReviewByID(r.Context(), convID)
	if errors.Is(err, review.ErrReviewNotFound) {
		http.Error(w, "Review not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "get review failed", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(getReview)
}
func (h ReviewHandler) ListReviewByHotel(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	getID := r.PathValue("hotelID")
	if getID == "" {
		http.Error(w, "hotel ID is required", http.StatusBadRequest)
		return
	}
	convID, err := strconv.ParseInt(getID, 10, 64)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}
	if convID <= 0 {
		http.Error(w, "hotel ID must be positive", http.StatusBadRequest)
		return
	}
	page := int64(review.DefaultReviewPage)
	if rawPage := query.Get("page"); rawPage != "" {
		page, err = strconv.ParseInt(rawPage, 10, 32)
		if err != nil || page <= 0 {
			http.Error(w, "page must be a positive integer", http.StatusBadRequest)
			return
		}
	}

	pageSize := int64(review.DefaultReviewPageSize)
	if rawPageSize := query.Get("page_size"); rawPageSize != "" {
		pageSize, err = strconv.ParseInt(rawPageSize, 10, 32)
		if err != nil || pageSize <= 0 || pageSize > int64(review.MaxReviewPageSize) {
			http.Error(w, "page_size must be between 1 and 100", http.StatusBadRequest)
			return
		}
	}

	getReview, err := h.service.ListReviewByHotel(r.Context(), review.ListReviewsByHotelInput{
		HotelID:  convID,
		Page:     int32(page),
		PageSize: int32(pageSize),
	})
	if errors.Is(err, review.ErrReviewNotFound) {
		http.Error(w, "Review not found", http.StatusNotFound)
		return
	}
	if errors.Is(err, review.ErrInvalidPage) || errors.Is(err, review.ErrInvalidPageSize) {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if err != nil {
		http.Error(w, "list review failed", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(getReview)
}
func (h *ReviewHandler) UpdateReviewByUser(w http.ResponseWriter, r *http.Request) {
	var req CreateReviewRequest
	reviewID := r.PathValue("reviewID")
	convID, err := strconv.ParseInt(reviewID, 10, 64)
	if err != nil {
		http.Error(w, "Invalid review ID", http.StatusBadRequest)
		return
	}
	if convID <= 0 {
		http.Error(w, "review ID must be positive", http.StatusBadRequest)
		return
	}
	principal, ok := middleware.PrincipalFromContext(r.Context())
	if !ok {
		w.Header().Set("WWW-Authenticate", "Bearer")
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if !decodeJSONRequest(w, r, &req, false) {
		return
	}
	update, err := h.service.UpdateReviewByUser(r.Context(), review.UpdateReviewInput{
		ReviewID: convID,
		UserID:   principal.UserID,
		Rating:   req.Rating,
		Comment:  req.Comment,
	})
	switch {
	case errors.Is(err, review.ErrInvalidRating),
		errors.Is(err, review.ErrBlankComment):
		http.Error(w, err.Error(), http.StatusBadRequest)

	case errors.Is(err, review.ErrReviewNotEditable):
		http.Error(w, "Review cannot be edited", http.StatusConflict)

	case err != nil:
		http.Error(w, "update review failed", http.StatusInternalServerError)
	default:
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(update)
	}
}
func (h *ReviewHandler) DeleteReview(w http.ResponseWriter, r *http.Request) {
	reviewID := r.PathValue("reviewID")
	convID, err := strconv.ParseInt(reviewID, 10, 64)
	if err != nil {
		http.Error(w, "Invalid review ID", http.StatusBadRequest)
		return
	}
	if convID <= 0 {
		http.Error(w, "review ID must be positive", http.StatusBadRequest)
		return
	}
	principal, ok := middleware.PrincipalFromContext(r.Context())
	if !ok {
		w.Header().Set("WWW-Authenticate", "Bearer")
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	_, err = h.service.DeleteReview(r.Context(), convID, principal.UserID)

	if errors.Is(err, review.ErrReviewNotFound) {
		http.Error(w, "review not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "delete review failed", http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)

}
