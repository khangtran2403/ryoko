BEGIN;

INSERT INTO users (email, password_hash, role, full_name)
VALUES (
    'admin@ryoko.e2e',
    '$2a$10$yi4ZbVM4Yz4s15AsK1qe9e71q6xaTSCu0IowI0flBTlOjR.JafjZy',
    'admin',
    'Ryoko E2E Admin'
);

WITH hotel AS (
    INSERT INTO hotels (name, address, city, description)
    VALUES (
        'E2E Riverside Hotel',
        '12 Test River Road',
        'Da Nang',
        'A deterministic hotel used only by the disposable browser-test database.'
    )
    RETURNING id
)
INSERT INTO room_types (
    hotel_id,
    name,
    description,
    price_per_night,
    capacity,
    total_rooms,
    currency
)
SELECT
    id,
    'E2E River Suite',
    'A seeded room for the customer booking journey.',
    1750000.00,
    3,
    5,
    'VND'
FROM hotel;

COMMIT;

