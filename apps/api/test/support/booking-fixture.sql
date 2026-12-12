-- Testcontainers only, until the event and booking migrations exist.
-- Remove this fixture when those migrations land. An existing table must fail setup.
CREATE TABLE events (
  id uuid PRIMARY KEY,
  event_code text NOT NULL,
  name text NOT NULL,
  venue text NOT NULL,
  category text NOT NULL,
  starts_at timestamptz NOT NULL,
  ticket_price numeric(12,2) NOT NULL,
  capacity integer NOT NULL,
  seats_available integer NOT NULL,
  deleted_at timestamptz
);

CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id),
  user_id uuid NOT NULL REFERENCES users(id),
  tickets integer NOT NULL,
  unit_price numeric(12,2) NOT NULL,
  total_price numeric(22,2) NOT NULL,
  booked_at timestamptz NOT NULL,
  status text NOT NULL,
  cancelled_at timestamptz
);
