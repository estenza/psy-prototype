SELECT format('CREATE ROLE %I LOGIN', :'db_migrator')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'db_migrator')\gexec
ALTER ROLE :"db_migrator" WITH LOGIN PASSWORD :'db_migrator_password';
SELECT format('CREATE ROLE %I LOGIN', :'db_user')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'db_user')\gexec
ALTER ROLE :"db_user" WITH LOGIN PASSWORD :'db_password';
SELECT format('CREATE DATABASE %I OWNER %I', :'db_name', :'db_migrator')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'db_name')\gexec
