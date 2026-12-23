ALTER DATABASE :"db_name" OWNER TO :"db_migrator";
GRANT CONNECT ON DATABASE :"db_name" TO :"db_user", :"db_migrator";
REVOKE CREATE ON DATABASE :"db_name" FROM PUBLIC, :"db_user";
