-- Completion report form + rating is shelved for now (it lived on the rohit-be-fix branch).
-- IF EXISTS: databases built only from this branch never had these tables.
DROP TABLE IF EXISTS "completion_report_members";--> statement-breakpoint
DROP TABLE IF EXISTS "completion_report_photos";--> statement-breakpoint
DROP TABLE IF EXISTS "completion_reports";--> statement-breakpoint
DROP TYPE IF EXISTS "report_status";
