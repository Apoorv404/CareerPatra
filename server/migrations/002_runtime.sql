-- The server connects as this role. The schema remains owned by the migration user.
CREATE ROLE careerpatra_app NOLOGIN;
GRANT USAGE ON SCHEMA careerpatra TO careerpatra_app;
GRANT SELECT, INSERT ON careerpatra.users TO careerpatra_app;
GRANT SELECT, INSERT, UPDATE ON careerpatra.resumes TO careerpatra_app;
GRANT SELECT, INSERT, DELETE ON careerpatra.sessions TO careerpatra_app;
GRANT SELECT, UPDATE (pdf_exports) ON careerpatra.statistics TO careerpatra_app;

-- Express checks account ownership. No policies are granted to Supabase clients.
CREATE POLICY runtime_users ON careerpatra.users TO careerpatra_app USING (true) WITH CHECK (true);
CREATE POLICY runtime_resumes ON careerpatra.resumes TO careerpatra_app USING (true) WITH CHECK (true);
CREATE POLICY runtime_sessions ON careerpatra.sessions TO careerpatra_app USING (true) WITH CHECK (true);
CREATE POLICY runtime_stats ON careerpatra.statistics TO careerpatra_app USING (true) WITH CHECK (true);
