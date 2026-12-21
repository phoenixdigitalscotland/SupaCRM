import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { SiteContentPatch, SiteModel, TemplateOverrides } from "@/templates/types";

/** Business categories (built-in ones are seeded from the template registry). */
export const categories = pgTable("categories", {
  slug: text("slug").primaryKey(),
  label: text("label").notNull(),
  /** Template used when a demo is generated for a business in this category. */
  templateId: text("template_id").notNull(),
  aliases: jsonb("aliases").$type<string[]>().notNull().default([]),
  isBuiltin: boolean("is_builtin").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** User-created template variants (a built-in template + overrides). */
export const customTemplates = pgTable("custom_templates", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  baseTemplateId: text("base_template_id").notNull(),
  overrides: jsonb("overrides").$type<TemplateOverrides>().notNull().default({}),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const BUSINESS_STATUSES = [
  "lead",
  "demo_ready",
  "contacted",
  "replied",
  "won",
  "lost",
] as const;
export type BusinessStatus = (typeof BUSINESS_STATUSES)[number];

export const businesses = pgTable(
  "businesses",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    category: text("category").notNull().default("general"),
    contactName: text("contact_name").notNull().default(""),
    email: text("email").notNull().default(""),
    phone: text("phone").notNull().default(""),
    website: text("website").notNull().default(""),
    address: text("address").notNull().default(""),
    city: text("city").notNull().default(""),
    region: text("region").notNull().default(""),
    postcode: text("postcode").notNull().default(""),
    country: text("country").notNull().default(""),
    tagline: text("tagline").notNull().default(""),
    description: text("description").notNull().default(""),
    services: jsonb("services").$type<string[]>().notNull().default([]),
    hours: text("hours").notNull().default(""),
    facebook: text("facebook").notNull().default(""),
    instagram: text("instagram").notNull().default(""),
    status: text("status").$type<BusinessStatus>().notNull().default("lead"),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    lastFollowUpAt: timestamp("last_follow_up_at"),
    followUpCount: integer("follow_up_count").notNull().default(0),
    /** Timestamp when the business/client opted out of CRM emails. Null means subscribed. */
    emailOptedOutAt: timestamp("email_opted_out_at"),
  },
  (t) => [
    index("businesses_category_idx").on(t.category),
    index("businesses_status_idx").on(t.status),
    index("businesses_email_idx").on(t.email),
  ],
);

export const REVIEW_STATUSES = ["not_requested", "pending", "approved", "changes_requested"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

/** One generated, hosted demo website per business. */
export const demoSites = pgTable(
  "demo_sites",
  {
    id: serial("id").primaryKey(),
    businessId: integer("business_id")
      .notNull()
      .unique()
      .references(() => businesses.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    templateId: text("template_id").notNull(),
    /** Fully-resolved, self-contained snapshot the renderer draws from (mutable draft). */
    model: jsonb("model").$type<SiteModel>().notNull(),
    /** Manual content overrides applied on top of the generated model. */
    contentPatch: jsonb("content_patch").$type<SiteContentPatch>(),
    /** Immutable production snapshot. */
    liveModel: jsonb("live_model").$type<SiteModel>(),
    /** "demo" = noindex preview; "published" = ready for review; "live" = production snapshot; "archived" = retired. */
    status: text("status").$type<"demo" | "published" | "live" | "archived">().notNull().default("demo"),
    contentVersion: integer("content_version").notNull().default(1),
    /** Client approval state. "pending" means a review link was sent. */
    reviewStatus: text("review_status").$type<ReviewStatus>().notNull().default("not_requested"),
    reviewRequestedAt: timestamp("review_requested_at"),
    reviewedAt: timestamp("reviewed_at"),
    reviewerName: text("reviewer_name").notNull().default(""),
    reviewerEmail: text("reviewer_email").notNull().default(""),
    reviewComment: text("review_comment").notNull().default(""),
    reviewVersion: integer("review_version"),
    publishedAt: timestamp("published_at"),
    wentLiveAt: timestamp("went_live_at"),
    views: integer("views").notNull().default(0),
    lastViewedAt: timestamp("last_viewed_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("demo_sites_slug_idx").on(t.slug)],
);

export const SITE_REVIEW_DECISIONS = ["approved", "changes_requested", "comment"] as const;
export type SiteReviewDecision = (typeof SITE_REVIEW_DECISIONS)[number];

/** Audit trail of client review decisions and comments. */
export const siteReviews = pgTable(
  "site_reviews",
  {
    id: serial("id").primaryKey(),
    siteId: integer("site_id")
      .notNull()
      .references(() => demoSites.id, { onDelete: "cascade" }),
    contentVersion: integer("content_version").notNull(),
    decision: text("decision").$type<SiteReviewDecision>().notNull(),
    reviewerName: text("reviewer_name").notNull().default(""),
    reviewerEmail: text("reviewer_email").notNull().default(""),
    comment: text("comment").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("site_reviews_site_idx").on(t.siteId), index("site_reviews_site_created_idx").on(t.siteId, t.createdAt)],
);

export const emailLogs = pgTable(
  "email_logs",
  {
    id: serial("id").primaryKey(),
    businessId: integer("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    demoSiteId: integer("demo_site_id").references(() => demoSites.id, {
      onDelete: "set null",
    }),
    toEmail: text("to_email").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull().default(""),
    status: text("status").$type<"sent" | "failed">().notNull(),
    kind: text("kind").$type<"demo" | "live" | "changes" | "followup" | "review" | "won">().notNull().default("demo"),
    error: text("error").notNull().default(""),
    messageId: text("message_id").notNull().default(""),
    trackingToken: text("tracking_token"),
    openedAt: timestamp("opened_at"),
    openCount: integer("open_count").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("email_logs_business_idx").on(t.businessId),
    index("email_logs_business_created_idx").on(t.businessId, t.createdAt),
    uniqueIndex("email_logs_tracking_token_idx").on(t.trackingToken),
  ],
);

export const activities = pgTable(
  "activities",
  {
    id: serial("id").primaryKey(),
    businessId: integer("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    message: text("message").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("activities_business_idx").on(t.businessId),
    index("activities_business_created_idx").on(t.businessId, t.createdAt),
  ],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
});

export type Business = typeof businesses.$inferSelect;
export type NewBusiness = typeof businesses.$inferInsert;
export type DemoSite = typeof demoSites.$inferSelect;
export type EmailLog = typeof emailLogs.$inferSelect;
export type SiteReview = typeof siteReviews.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type Category = typeof categories.$inferSelect;
export const customizationRequests = pgTable(
  "customization_requests",
  {
    id: serial("id").primaryKey(),
    demoSiteId: integer("demo_site_id").references(() => demoSites.id, { onDelete: "cascade" }),
    businessId: integer("business_id").references(() => businesses.id, { onDelete: "cascade" }),
    logoUrl: text("logo_url").notNull().default(""),
    primaryColor: text("primary_color").notNull().default(""),
    accentColor: text("accent_color").notNull().default(""),
    headingFont: text("heading_font").notNull().default(""),
    bodyFont: text("body_font").notNull().default(""),
    features: jsonb("features").$type<string[]>().notNull().default([]),
    featuresDone: jsonb("features_done").$type<string[]>().notNull().default([]),
    extraRequest: text("extra_request").notNull().default(""),
    status: text("status").$type<"pending" | "in_progress" | "done">().notNull().default("pending"),
    appliedAt: timestamp("applied_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("customization_requests_demo_idx").on(t.demoSiteId)],
);

export const siteVersions = pgTable("site_versions", {
  id: serial("id").primaryKey(),
  siteId: integer("site_id")
    .notNull()
    .references(() => demoSites.id, { onDelete: "cascade" }),
  model: jsonb("model").$type<SiteModel>().notNull(),
  contentPatch: jsonb("content_patch").$type<SiteContentPatch>(),
  label: text("label").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type CustomTemplateRow = typeof customTemplates.$inferSelect;
export type CustomizationRequest = typeof customizationRequests.$inferSelect;
