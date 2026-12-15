CREATE TABLE IF NOT EXISTS users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  gender VARCHAR(32),
  nationality VARCHAR(16) NOT NULL DEFAULT 'Rwanda',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT users_gender_check CHECK (gender IS NULL OR gender IN ('Female', 'Male', 'Prefer not to say')),
  CONSTRAINT users_nationality_check CHECK (nationality IN ('Rwanda', 'Other'))
);

CREATE INDEX IF NOT EXISTS users_created_at_idx ON users (created_at DESC);
