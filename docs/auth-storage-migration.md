# Auth storage

Production uses PostgreSQL through `AUTH_DATABASE_URL`. Local development may use SQLite at `data/app.db`. The production build does not connect to either database.

`scripts/migrate-auth-sqlite-to-postgres.mjs` migrates only `users`, `sessions` and `password_reset_tokens`. It is not a full application data migration. Before using it, make and verify a backup of both source and target, confirm which records are real, and plan the remaining tables separately. Never point it at a live target without an approved migration window.

Normal release deployment does not copy, reset or seed database contents. Schema migrations are run explicitly on the VPS with the runtime database configured.
