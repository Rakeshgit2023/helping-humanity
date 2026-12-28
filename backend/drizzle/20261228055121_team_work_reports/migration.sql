CREATE TABLE "completion_report_members" (
	"report_id" uuid,
	"volunteer_id" uuid,
	CONSTRAINT "completion_report_members_pkey" PRIMARY KEY("report_id","volunteer_id")
);
--> statement-breakpoint
CREATE INDEX "completion_report_members_volunteer_idx" ON "completion_report_members" ("volunteer_id");--> statement-breakpoint
ALTER TABLE "completion_report_members" ADD CONSTRAINT "completion_report_members_report_id_completion_reports_id_fkey" FOREIGN KEY ("report_id") REFERENCES "completion_reports"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "completion_report_members" ADD CONSTRAINT "completion_report_members_volunteer_id_users_id_fkey" FOREIGN KEY ("volunteer_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
-- Reports saved before team reports existed: each covered only its submitter.
INSERT INTO "completion_report_members" ("report_id", "volunteer_id")
SELECT "id", "volunteer_id" FROM "completion_reports"
ON CONFLICT DO NOTHING;
