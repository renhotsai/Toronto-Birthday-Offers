-- Fold the separate "conditions" text into the details so a card and the form have one notes field.
UPDATE "offers" SET "details" = btrim("details" || ' ' || "conditions") WHERE "conditions" <> '';--> statement-breakpoint
UPDATE "offers" SET "details_zh" = btrim("details_zh" || ' ' || "conditions") WHERE "conditions" <> '' AND "details_zh" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ALTER COLUMN "official_url" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" DROP COLUMN "conditions";