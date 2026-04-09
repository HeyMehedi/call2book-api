import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { Env } from "../types";

const app = new Hono<{ Bindings: Env }>();

/** POST / — Register a new business */
app.post("/", async (c) => {
  const body = await c.req.json<{
    name: string;
    timezone?: string;
    status?: string;
  }>();

  if (!body.name) return c.json({ error: "name is required" }, 422);

  const db = getDb(c.env.DB);
  const [business] = await db
    .insert(schema.businesses)
    .values({
      name: body.name,
      timezone: body.timezone ?? "America/New_York",
      status: body.status ?? "active",
    })
    .returning();

  return c.json(business, 201);
});

/** GET / — List all businesses */
app.get("/", async (c) => {
  const statusFilter = c.req.query("status");
  const db = getDb(c.env.DB);

  let query = db.select().from(schema.businesses);
  if (statusFilter) {
    query = query.where(eq(schema.businesses.status, statusFilter)) as typeof query;
  }

  const results = await query;
  return c.json(results);
});

/** GET /:id — Get a single business */
app.get("/:id", async (c) => {
  const db = getDb(c.env.DB);
  const business = await db
    .select()
    .from(schema.businesses)
    .where(eq(schema.businesses.id, c.req.param("id")))
    .get();

  if (!business) return c.json({ error: "Business not found" }, 404);
  return c.json(business);
});

/** PATCH /:id — Update business details */
app.patch("/:id", async (c) => {
  const body = await c.req.json<Partial<{ name: string; timezone: string; status: string }>>();
  const db = getDb(c.env.DB);

  const existing = await db
    .select()
    .from(schema.businesses)
    .where(eq(schema.businesses.id, c.req.param("id")))
    .get();

  if (!existing) return c.json({ error: "Business not found" }, 404);

  const [updated] = await db
    .update(schema.businesses)
    .set({ ...body, updatedAt: new Date().toISOString() })
    .where(eq(schema.businesses.id, c.req.param("id")))
    .returning();

  return c.json(updated);
});

/** DELETE /:id — Delete a business */
app.delete("/:id", async (c) => {
  const db = getDb(c.env.DB);

  const existing = await db
    .select()
    .from(schema.businesses)
    .where(eq(schema.businesses.id, c.req.param("id")))
    .get();

  if (!existing) return c.json({ error: "Business not found" }, 404);

  await db.delete(schema.businesses).where(eq(schema.businesses.id, c.req.param("id")));
  return c.body(null, 204);
});

export default app;
