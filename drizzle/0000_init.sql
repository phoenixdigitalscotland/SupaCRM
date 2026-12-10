CREATE TABLE "activities" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_id" integer NOT NULL,
	"type" text NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "businesses" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category" text DEFAULT 'general' NOT NULL,
	"contact_name" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"website" text DEFAULT '' NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"region" text DEFAULT '' NOT NULL,
	"postcode" text DEFAULT '' NOT NULL,
	"country" text DEFAULT '' NOT NULL,
	"tagline" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"services" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"hours" text DEFAULT '' NOT NULL,
	"facebook" text DEFAULT '' NOT NULL,
	"instagram" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'lead' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"last_follow_up_at" timestamp,
	"follow_up_count" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"slug" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"template_id" text NOT NULL,
	"aliases" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_builtin" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "custom_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"base_template_id" text NOT NULL,
	"overrides" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customization_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"demo_site_id" integer,
	"business_id" integer,
	"logo_url" text DEFAULT '' NOT NULL,
	"primary_color" text DEFAULT '' NOT NULL,
	"accent_color" text DEFAULT '' NOT NULL,
	"heading_font" text DEFAULT '' NOT NULL,
	"body_font" text DEFAULT '' NOT NULL,
	"features" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"features_done" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"extra_request" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"applied_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "demo_sites" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_id" integer NOT NULL,
	"slug" text NOT NULL,
	"template_id" text NOT NULL,
	"model" jsonb NOT NULL,
	"content_patch" jsonb,
	"live_model" jsonb,
	"status" text DEFAULT 'demo' NOT NULL,
	"content_version" integer DEFAULT 1 NOT NULL,
	"review_status" text DEFAULT 'not_requested' NOT NULL,
	"review_requested_at" timestamp,
	"reviewed_at" timestamp,
	"reviewer_name" text DEFAULT '' NOT NULL,
	"reviewer_email" text DEFAULT '' NOT NULL,
	"review_comment" text DEFAULT '' NOT NULL,
	"review_version" integer,
	"published_at" timestamp,
	"went_live_at" timestamp,
	"views" integer DEFAULT 0 NOT NULL,
	"last_viewed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "demo_sites_business_id_unique" UNIQUE("business_id"),
	CONSTRAINT "demo_sites_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "email_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"business_id" integer NOT NULL,
	"demo_site_id" integer,
	"to_email" text NOT NULL,
	"subject" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"status" text NOT NULL,
	"kind" text DEFAULT 'demo' NOT NULL,
	"error" text DEFAULT '' NOT NULL,
	"message_id" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_reviews" (
	"id" serial PRIMARY KEY NOT NULL,
	"site_id" integer NOT NULL,
	"content_version" integer NOT NULL,
	"decision" text NOT NULL,
	"reviewer_name" text DEFAULT '' NOT NULL,
	"reviewer_email" text DEFAULT '' NOT NULL,
	"comment" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_versions" (
	"id" serial PRIMARY KEY NOT NULL,
	"site_id" integer NOT NULL,
	"model" jsonb NOT NULL,
	"content_patch" jsonb,
	"label" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customization_requests" ADD CONSTRAINT "customization_requests_demo_site_id_demo_sites_id_fk" FOREIGN KEY ("demo_site_id") REFERENCES "public"."demo_sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customization_requests" ADD CONSTRAINT "customization_requests_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_sites" ADD CONSTRAINT "demo_sites_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_logs" ADD CONSTRAINT "email_logs_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_logs" ADD CONSTRAINT "email_logs_demo_site_id_demo_sites_id_fk" FOREIGN KEY ("demo_site_id") REFERENCES "public"."demo_sites"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_reviews" ADD CONSTRAINT "site_reviews_site_id_demo_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."demo_sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_versions" ADD CONSTRAINT "site_versions_site_id_demo_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."demo_sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activities_business_idx" ON "activities" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "activities_business_created_idx" ON "activities" USING btree ("business_id","created_at");--> statement-breakpoint
CREATE INDEX "businesses_category_idx" ON "businesses" USING btree ("category");--> statement-breakpoint
CREATE INDEX "businesses_status_idx" ON "businesses" USING btree ("status");--> statement-breakpoint
CREATE INDEX "businesses_email_idx" ON "businesses" USING btree ("email");--> statement-breakpoint
CREATE INDEX "customization_requests_demo_idx" ON "customization_requests" USING btree ("demo_site_id");--> statement-breakpoint
CREATE INDEX "demo_sites_slug_idx" ON "demo_sites" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "email_logs_business_idx" ON "email_logs" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "email_logs_business_created_idx" ON "email_logs" USING btree ("business_id","created_at");--> statement-breakpoint
CREATE INDEX "site_reviews_site_idx" ON "site_reviews" USING btree ("site_id");--> statement-breakpoint
CREATE INDEX "site_reviews_site_created_idx" ON "site_reviews" USING btree ("site_id","created_at");