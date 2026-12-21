import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { businesses, demoSites, emailLogs } from "@/db/schema";

export async function getDashboard() {
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(businesses);
  const [demoAgg] = await db
    .select({ demos: sql<number>`count(*)::int`, views: sql<number>`coalesce(sum(${demoSites.views}),0)::int` })
    .from(demoSites);
  const [mailAgg] = await db
    .select({
      sent: sql<number>`count(*) filter (where ${emailLogs.status} = 'sent')::int`,
      failed: sql<number>`count(*) filter (where ${emailLogs.status} = 'failed')::int`,
      opened: sql<number>`count(*) filter (where ${emailLogs.openedAt} is not null)::int`,
    })
    .from(emailLogs);
  const pipeline = await db
    .select({ status: businesses.status, count: sql<number>`count(*)::int` })
    .from(businesses)
    .groupBy(businesses.status);
  const byCategory = await db
    .select({ category: businesses.category, count: sql<number>`count(*)::int` })
    .from(businesses)
    .groupBy(businesses.category)
    .orderBy(desc(sql`count(*)`))
    .limit(6);
  const recentEmails = await db
    .select({
      id: emailLogs.id,
      businessId: emailLogs.businessId,
      name: businesses.name,
      toEmail: emailLogs.toEmail,
      status: emailLogs.status,
      openedAt: emailLogs.openedAt,
      openCount: emailLogs.openCount,
      createdAt: emailLogs.createdAt,
    })
    .from(emailLogs)
    .innerJoin(businesses, eq(businesses.id, emailLogs.businessId))
    .orderBy(desc(emailLogs.createdAt))
    .limit(6);
  const topDemos = await db
    .select({ businessId: demoSites.businessId, name: businesses.name, slug: demoSites.slug, views: demoSites.views })
    .from(demoSites)
    .innerJoin(businesses, eq(businesses.id, demoSites.businessId))
    .orderBy(desc(demoSites.views))
    .limit(5);

  return { total, demos: demoAgg.demos, views: demoAgg.views, sent: mailAgg?.sent ?? 0, failed: mailAgg?.failed ?? 0, opened: mailAgg?.opened ?? 0, pipeline, byCategory, recentEmails, topDemos };
}
