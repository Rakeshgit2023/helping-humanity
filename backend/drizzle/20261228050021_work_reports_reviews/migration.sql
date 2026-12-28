CREATE TYPE "report_status" AS ENUM('pending_review', 'satisfied', 'not_satisfied');--> statement-breakpoint
CREATE TABLE "completion_report_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"report_id" uuid NOT NULL,
	"photo_url" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "completion_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"request_id" uuid NOT NULL,
	"volunteer_id" uuid NOT NULL,
	"note" text NOT NULL,
	"status" "report_status" DEFAULT 'pending_review'::"report_status" NOT NULL,
	"rating" integer,
	"review_comment" text,
	"highlights" text[] DEFAULT '{}'::text[] NOT NULL,
	"reviewed_at" timestamp with time zone,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "completion_report_photos_report_idx" ON "completion_report_photos" ("report_id");--> statement-breakpoint
CREATE UNIQUE INDEX "completion_reports_request_volunteer_uidx" ON "completion_reports" ("request_id","volunteer_id");--> statement-breakpoint
CREATE INDEX "completion_reports_volunteer_idx" ON "completion_reports" ("volunteer_id","submitted_at");--> statement-breakpoint
CREATE INDEX "completion_reports_status_idx" ON "completion_reports" ("status");--> statement-breakpoint
ALTER TABLE "completion_report_photos" ADD CONSTRAINT "completion_report_photos_report_id_completion_reports_id_fkey" FOREIGN KEY ("report_id") REFERENCES "completion_reports"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "completion_reports" ADD CONSTRAINT "completion_reports_request_id_requests_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "completion_reports" ADD CONSTRAINT "completion_reports_volunteer_id_users_id_fkey" FOREIGN KEY ("volunteer_id") REFERENCES "users"("id") ON DELETE CASCADE;