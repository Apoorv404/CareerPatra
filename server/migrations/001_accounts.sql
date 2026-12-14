-- Run once inside a transaction. Fail if the schema already exists.
CREATE SCHEMA careerpatra;
REVOKE ALL ON SCHEMA careerpatra FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE careerpatra.users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL
);

CREATE TABLE careerpatra.resumes (
  user_id uuid PRIMARY KEY REFERENCES careerpatra.users(id) ON DELETE CASCADE,
  resume jsonb,
  version integer NOT NULL DEFAULT 0 CHECK (version >= 0)
);

CREATE TABLE careerpatra.sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES careerpatra.users(id) ON DELETE CASCADE,
  expires bigint NOT NULL
);
CREATE INDEX sessions_expires ON careerpatra.sessions (expires);
CREATE INDEX sessions_user_id ON careerpatra.sessions (user_id);

CREATE TABLE careerpatra.statistics (
  id integer PRIMARY KEY CHECK (id = 1),
  pdf_exports bigint NOT NULL DEFAULT 0 CHECK (pdf_exports >= 0)
);
INSERT INTO careerpatra.statistics (id) VALUES (1);

REVOKE ALL ON ALL TABLES IN SCHEMA careerpatra FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE careerpatra.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE careerpatra.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE careerpatra.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE careerpatra.statistics ENABLE ROW LEVEL SECURITY;
