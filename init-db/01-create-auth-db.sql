-- This script runs once when the MySQL container is first created.
-- It creates the auth_db database in addition to content_db 
-- (content_db is created automatically by MYSQL_DATABASE env var).
CREATE DATABASE IF NOT EXISTS auth_db;
