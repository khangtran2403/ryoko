package handler

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/khangtran2403/ryoko/internal/db/sqlc"
	"github.com/khangtran2403/ryoko/internal/hotel"
)

type hotelService interface {
	GetHotelDetailsByID(ctx context.Context, hotelID int64) (hotel.HotelResponse, error)
	DeactivateHotel(ctx context.Context, hotelID int64) error
	ListHotelsForAdmin(ctx context.Context, input hotel.AdminHotelListInput) (hotel.AdminHotelList, error)
}
type HotelHandler struct {
	queries *sqlc.Queries
	service hotelService
}

type CreateHotelRequest struct {
	Name        string
	Address     string
	City        string
	Description string
}

func NewHotelHandler(queries *sqlc.Queries, service hotelService) *HotelHandler {
	return &HotelHandler{
		queries: queries,
		service: service,
	}
}
func (req CreateHotelRequest) Validate() []string {
	var problems []string
	if strings.TrimSpace(req.Name) == "" {
		problems = append(problems, "name is required")
	}
	if strings.TrimSpace(req.Address) == "" {
		problems = append(problems, "address is required")
	}
	if strings.TrimSpace(req.City) == "" {
		problems = append(problems, "city is required")
	}
	return problems
}

func (h *HotelHandler) Create(w http.ResponseWriter, r *http.Request) {
	var req CreateHotelRequest
	if !decodeJSONRequest(w, r, &req, false) {
		return
	}
	if problems := req.Validate(); len(problems) > 0 {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]any{"errors": problems})
		return
	}

	c, err := h.queries.CreateHotel(r.Context(), sqlc.CreateHotelParams{
		Name:        req.Name,
		Address:     req.Address,
		City:        req.City,
		Description: PgtypeconvertToString(req.Description),
	})
	if err != nil {
		http.Error(w, "Failed to create hotel", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(c)
}
func (h *HotelHandler) GetByID(w http.ResponseWriter, r *http.Request) {
	getId := r.PathValue("id")
	if getId == "" {
		http.Error(w, "Missing hotel ID", http.StatusBadRequest)
		return
	}
	convId, err := strconv.ParseInt(getId, 10, 64)
	if err != nil {
		http.Error(w, "invalid hotel id", http.StatusBadRequest)
		return
	}

	getHotel, err := h.service.GetHotelDetailsByID(r.Context(), convId)
	switch {
	case errors.Is(err, hotel.ErrHotelNotFound):
		http.Error(w, "Hotel not found", http.StatusNotFound)
		return
	case errors.Is(err, hotel.ErrInvalidHotelID):
		http.Error(w, "Invalid hotel ID", http.StatusBadRequest)
		return
	case err != nil:
		http.Error(w, "failed to fetch hotel", http.StatusInternalServerError)
		return

	default:
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(getHotel)
	}
}
func (h *HotelHandler) ListHotelsByCity(w http.ResponseWriter, r *http.Request) {
	c := r.URL.Query().Get("city")
	if c == "" {
		http.Error(w, "Missing city", http.StatusBadRequest)
		return
	}
	hotels, err := h.queries.ListHotelsByCity(r.Context(), c)
	if err != nil {
		http.Error(w, "failed to list hotels", http.StatusInternalServerError)
		return

	}
	// hotels is []Hotel{} (empty, not nil-error) when there are zero matches
	// that's a valid 200 with an empty array, not a 404.
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(hotels)
}

func (h *HotelHandler) ListHotelsForAdmin(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	page := int32(1)
	pageSize := int32(20)

	if rawPage := query.Get("page"); rawPage != "" {
		parsed, err := strconv.ParseInt(rawPage, 10, 32)
		if err != nil || parsed <= 0 {
			http.Error(w, "page must be a positive integer", http.StatusBadRequest)
			return
		}
		page = int32(parsed)
	}
	if rawPageSize := query.Get("page_size"); rawPageSize != "" {
		parsed, err := strconv.ParseInt(rawPageSize, 10, 32)
		if err != nil || parsed <= 0 || parsed > 100 {
			http.Error(w, "page_size must be between 1 and 100", http.StatusBadRequest)
			return
		}
		pageSize = int32(parsed)
	}

	result, err := h.service.ListHotelsForAdmin(r.Context(), hotel.AdminHotelListInput{
		Search: query.Get("q"), Page: page, PageSize: pageSize,
	})
	if err != nil {
		http.Error(w, "failed to list hotels", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"hotels": result.Hotels, "pagination": result.Pagination,
	})
}
func (h *HotelHandler) UpdateHotel(w http.ResponseWriter, r *http.Request) {
	var req CreateHotelRequest
	getId := r.PathValue("id")
	if getId == "" {
		http.Error(w, "Missing hotel ID", http.StatusBadRequest)
		return
	}
	convId, err := strconv.ParseInt(getId, 10, 64)
	if err != nil {
		http.Error(w, "Invalid hotel ID", http.StatusBadRequest)
		return
	}
	if !decodeJSONRequest(w, r, &req, false) {
		return
	}
	if problems := req.Validate(); len(problems) > 0 {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]any{"errors": problems})
		return
	}
	updatedHotel, err := h.queries.UpdateHotel(r.Context(), sqlc.UpdateHotelParams{
		ID:          convId,
		Name:        req.Name,
		Address:     req.Address,
		City:        req.City,
		Description: PgtypeconvertToString(req.Description),
	})
	if errors.Is(err, pgx.ErrNoRows) {
		http.Error(w, "Hotel not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "Failed to update hotel", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(updatedHotel)
}
func (h *HotelHandler) DeleteHotel(w http.ResponseWriter, r *http.Request) {
	getId := r.PathValue("id")
	if getId == "" {
		http.Error(w, "Missing hotel ID", http.StatusBadRequest)
		return
	}
	convId, err := strconv.ParseInt(getId, 10, 64)
	if err != nil {
		http.Error(w, "Invalid hotel ID", http.StatusBadRequest)
		return
	}
	err = h.service.DeactivateHotel(r.Context(), convId)
	if errors.Is(err, hotel.ErrInvalidHotelID) {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if errors.Is(err, hotel.ErrHotelNotFound) {
		http.Error(w, "Hotel not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "Failed to deactivate hotel", http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// stringToPgText converts a plain (possibly empty) Go string into pgx's
// nullable text type. Empty string is treated as NULL, not as an empty
// stored value.
func PgtypeconvertToString(s string) pgtype.Text {
	if s == "" {
		return pgtype.Text{Valid: false}
	}
	return pgtype.Text{String: s, Valid: true}
}
