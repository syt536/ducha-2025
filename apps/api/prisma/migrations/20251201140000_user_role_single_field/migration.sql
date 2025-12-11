-- Create new enum for single-role model
CREATE TYPE "user_role" AS ENUM (
  'SYSTEM_ADMIN',
  'CITY_ADMIN',
  'CITY_OPERATOR',
  'DISTRICT_ADMIN',
  'DISTRICT_HANDLER',
  'TRANSFER_HANDLER'
);

-- Add dedicated role column with temporary default to backfill data
ALTER TABLE "users"
  ADD COLUMN "role" "user_role" NOT NULL DEFAULT 'DISTRICT_HANDLER';

-- Copy existing first role into the new column
UPDATE "users"
SET "role" = (
  CASE
    WHEN "roles"[1] IS NULL THEN 'DISTRICT_HANDLER'
    WHEN "roles"[1]::text = 'DISTRICT_OPERATOR' THEN 'DISTRICT_HANDLER'
    WHEN "roles"[1]::text = 'TRANSFER_OPERATOR' THEN 'TRANSFER_HANDLER'
    ELSE "roles"[1]::text
  END
)::"user_role";

-- Remove temporary default after data migration
ALTER TABLE "users"
  ALTER COLUMN "role" DROP DEFAULT;

-- Drop legacy roles array column
ALTER TABLE "users"
  DROP COLUMN "roles";

-- Drop old enum type to avoid confusion
DROP TYPE IF EXISTS "Role";

-- Create index for role queries
CREATE INDEX "users_role_idx" ON "users"("role");
