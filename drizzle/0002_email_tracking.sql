ALTER TABLE "email_logs" ADD COLUMN "tracking_token" text;--> statement-breakpoint
ALTER TABLE "email_logs" ADD COLUMN "opened_at" timestamp;--> statement-breakpoint
ALTER TABLE "email_logs" ADD COLUMN "open_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "email_logs_tracking_token_idx" ON "email_logs" USING btree ("tracking_token");