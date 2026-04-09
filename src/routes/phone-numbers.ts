import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { Env } from "../types";

const app = new Hono<{ Bindings: Env }>();

/** POST / — Add a phone number to a business */
app.post("/", async (c) => {
  const businessId = c.req.param("businessId")!;
  const body = await c.req.json<{
    originalNumber: string;
    systemNumber: string;
    isActive?: boolean;
  }>();

  const db = getDb(c.env.DB);

  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  if (!business) return c.json({ error: "Business not found" }, 404);

  const [phone] = await db
    .insert(schema.phoneNumbers)
    .values({
      businessId,
      originalNumber: body.originalNumber,
      systemNumber: body.systemNumber,
      isActive: body.isActive ?? true,
    })
    .returning();

  return c.json(phone, 201);
});

/** GET / — List phone numbers for a business */
app.get("/", async (c) => {
  const businessId = c.req.param("businessId")!;
  const db = getDb(c.env.DB);

  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  if (!business) return c.json({ error: "Business not found" }, 404);

  const results = await db.select().from(schema.phoneNumbers).where(eq(schema.phoneNumbers.businessId, businessId));
  return c.json(results);
});

/** PATCH /:phoneId — Update a phone number */
app.patch("/:phoneId", async (c) => {
  const businessId = c.req.param("businessId")!;
  const phoneId = c.req.param("phoneId")!;
  const body = await c.req.json<Partial<{ originalNumber: string; systemNumber: string; isActive: boolean }>>();
  const db = getDb(c.env.DB);

  const phone = await db
    .select()
    .from(schema.phoneNumbers)
    .where(and(eq(schema.phoneNumbers.id, phoneId), eq(schema.phoneNumbers.businessId, businessId)))
    .get();

  if (!phone) return c.json({ error: "Phone number not found" }, 404);

  const [updated] = await db
    .update(schema.phoneNumbers)
    .set(body)
    .where(eq(schema.phoneNumbers.id, phoneId))
    .returning();

  return c.json(updated);
});

/** DELETE /:phoneId — Remove a phone number */
app.delete("/:phoneId", async (c) => {
  const businessId = c.req.param("businessId")!;
  const phoneId = c.req.param("phoneId")!;
  const db = getDb(c.env.DB);

  const phone = await db
    .select()
    .from(schema.phoneNumbers)
    .where(and(eq(schema.phoneNumbers.id, phoneId), eq(schema.phoneNumbers.businessId, businessId)))
    .get();

  if (!phone) return c.json({ error: "Phone number not found" }, 404);

  await db.delete(schema.phoneNumbers).where(eq(schema.phoneNumbers.id, phoneId));
  return c.body(null, 204);
});

export default app;
