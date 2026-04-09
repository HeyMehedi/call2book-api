import { Hono } from "hono";
import { eq, and, asc } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { Env } from "../types";

const app = new Hono<{ Bindings: Env }>();

/** POST / — Set business hours for a day */
app.post("/", async (c) => {
  const businessId = c.req.param("businessId")!;
  const body = await c.req.json<{
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    isClosed?: boolean;
  }>();

  if (body.dayOfWeek < 0 || body.dayOfWeek > 6) {
    return c.json({ error: "dayOfWeek must be 0-6" }, 422);
  }

  const db = getDb(c.env.DB);

  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  if (!business) return c.json({ error: "Business not found" }, 404);

  // Check for duplicate day
  const existing = await db
    .select()
    .from(schema.businessHours)
    .where(and(eq(schema.businessHours.businessId, businessId), eq(schema.businessHours.dayOfWeek, body.dayOfWeek)))
    .get();

  if (existing) {
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    return c.json({ error: `Hours already set for ${days[body.dayOfWeek]}. Use PATCH to update.` }, 409);
  }

  const [hours] = await db
    .insert(schema.businessHours)
    .values({
      businessId,
      dayOfWeek: body.dayOfWeek,
      openTime: body.openTime,
      closeTime: body.closeTime,
      isClosed: body.isClosed ?? false,
    })
    .returning();

  return c.json(hours, 201);
});

/** GET / — List all business hours sorted by day */
app.get("/", async (c) => {
  const businessId = c.req.param("businessId")!;
  const db = getDb(c.env.DB);

  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  if (!business) return c.json({ error: "Business not found" }, 404);

  const results = await db
    .select()
    .from(schema.businessHours)
    .where(eq(schema.businessHours.businessId, businessId))
    .orderBy(asc(schema.businessHours.dayOfWeek));

  return c.json(results);
});

/** PATCH /:hoursId — Update business hours */
app.patch("/:hoursId", async (c) => {
  const businessId = c.req.param("businessId")!;
  const hoursId = c.req.param("hoursId")!;
  const body = await c.req.json<Partial<{ openTime: string; closeTime: string; isClosed: boolean }>>();
  const db = getDb(c.env.DB);

  const hours = await db
    .select()
    .from(schema.businessHours)
    .where(and(eq(schema.businessHours.id, hoursId), eq(schema.businessHours.businessId, businessId)))
    .get();

  if (!hours) return c.json({ error: "Business hours not found" }, 404);

  const [updated] = await db
    .update(schema.businessHours)
    .set(body)
    .where(eq(schema.businessHours.id, hoursId))
    .returning();

  return c.json(updated);
});

/** DELETE /:hoursId — Remove business hours entry */
app.delete("/:hoursId", async (c) => {
  const businessId = c.req.param("businessId")!;
  const hoursId = c.req.param("hoursId")!;
  const db = getDb(c.env.DB);

  const hours = await db
    .select()
    .from(schema.businessHours)
    .where(and(eq(schema.businessHours.id, hoursId), eq(schema.businessHours.businessId, businessId)))
    .get();

  if (!hours) return c.json({ error: "Business hours not found" }, 404);

  await db.delete(schema.businessHours).where(eq(schema.businessHours.id, hoursId));
  return c.body(null, 204);
});

export default app;
