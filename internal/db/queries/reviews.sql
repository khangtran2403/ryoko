-- name: CreateReviewForCompletedBooking :one
INSERT INTO reviews (
    booking_id,
    rating,
    comment
)
SELECT
    b.id,
    sqlc.arg(rating)::smallint,
    sqlc.narg(comment)::text
FROM bookings AS b
WHERE b.id = sqlc.arg(booking_id)
  AND b.user_id = sqlc.arg(user_id)
  AND b.status = 'completed'
RETURNING
    id,
    booking_id,
    rating,
    comment,
    created_at,
    updated_at,
    edited_at,
    deleted_at;

-- name: GetReviewByBookingForUser :one
SELECT
    r.id,
    r.booking_id,
    r.rating,
    r.comment,
    r.created_at,
    r.updated_at,
    r.edited_at,
    r.deleted_at
FROM reviews AS r
JOIN bookings AS b
    ON b.id = r.booking_id
WHERE r.booking_id = sqlc.arg(booking_id)
  AND b.user_id = sqlc.arg(user_id);

-- name: GetReviewByID :one
SELECT
    r.id,
    r.rating,
    r.comment,
    r.created_at,
    r.updated_at,
    u.full_name AS reviewer_name,
    rt.name AS room_type_name,
    rt.hotel_id
FROM reviews AS r
JOIN bookings AS b
    ON b.id = r.booking_id
JOIN users AS u
    ON u.id = b.user_id
JOIN room_types AS rt
    ON rt.id = b.room_type_id
WHERE r.id = sqlc.arg(review_id)
  AND r.deleted_at IS NULL;
-- name: ListReviewsByHotel :many
SELECT
    r.id,
    r.rating,
    r.comment,
    r.created_at,
    r.updated_at,
    u.full_name AS reviewer_name,
    rt.name AS room_type_name
FROM reviews AS r
JOIN bookings AS b
    ON b.id = r.booking_id
JOIN users AS u
    ON u.id = b.user_id
JOIN room_types AS rt
    ON rt.id = b.room_type_id
WHERE rt.hotel_id = sqlc.arg(hotel_id)
  AND r.deleted_at IS NULL
ORDER BY r.created_at DESC, r.id DESC
LIMIT sqlc.arg(result_limit)::bigint
OFFSET sqlc.arg(result_offset)::bigint;
-- name: UpdateReviewByUser :one
UPDATE reviews AS r
SET
    rating = sqlc.arg(rating)::smallint,
    comment = sqlc.narg(comment)::text,
    edited_at = now(),
    updated_at = now()
FROM bookings AS b
WHERE r.id = sqlc.arg(review_id)
  AND b.id = r.booking_id
  AND b.user_id = sqlc.arg(user_id)
  AND r.edited_at IS NULL
  AND r.deleted_at IS NULL
RETURNING
    r.id,
    r.booking_id,
    r.rating,
    r.comment,
    r.created_at,
    r.updated_at,
    r.edited_at,
    r.deleted_at;
-- name: DeleteReviewByUser :one
UPDATE reviews AS r
SET
    deleted_at = now(),
    updated_at = now()
FROM bookings AS b
WHERE r.id = sqlc.arg(review_id)
  AND b.id = r.booking_id
  AND b.user_id = sqlc.arg(user_id)
  AND r.deleted_at IS NULL
RETURNING r.id;
-- name: GetHotelReviewSummary :one
SELECT
    COALESCE(
        AVG(r.rating),
        0
    )::numeric(3, 2) AS average_rating,
    COUNT(r.id)::int AS review_count
FROM reviews AS r
JOIN bookings AS b
    ON b.id = r.booking_id
JOIN room_types AS rt
    ON rt.id = b.room_type_id
WHERE rt.hotel_id = sqlc.arg(hotel_id)
  AND r.deleted_at IS NULL;
