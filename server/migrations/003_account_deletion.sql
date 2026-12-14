-- Deleting a user also removes their sessions and résumé via the existing foreign keys.
GRANT DELETE ON careerpatra.users TO careerpatra_app;
