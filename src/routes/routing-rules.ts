import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { Env } from "../types";

const app = new Hono<{ Bindings: Env }>();

/** POST / — Create a routing rule */
app.post("/", async (c) => {
  const businessId = c.req.param("businessId")!;
  const body = await c.req.json<{
    forwardNumber: string;
    fallbackNumber?: string;
    voicemailEnabled?: boolean;
    maxRingTime?: number;
  }>();

  const db = getDb(c.env.DB);

  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  if (!business) return c.json({ error: "Business not found" }, 404);

  const [rule] = await db
    .insert(schema.routingRules)
    .values({
      businessId,
      forwardNumber: body.forwardNumber,
      fallbackNumber: body.fallbackNumber ?? null,
      voicemailEnabled: body.voicemailEnabled ?? true,
      maxRingTime: body.maxRingTime ?? 30,
    })
    .returning();

  return c.json(rule, 201);
});

/** GET / — List routing rules */
app.get("/", async (c) => {
  const businessId = c.req.param("businessId")!;
  const db = getDb(c.env.DB);

  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  if (!business) return c.json({ error: "Business not found" }, 404);

  const results = await db.select().from(schema.routingRules).where(eq(schema.routingRules.businessId, businessId));
  return c.json(results);
});

/** PATCH /:ruleId — Update a routing rule */
app.patch("/:ruleId", async (c) => {
  const businessId = c.req.param("businessId")!;
  const ruleId = c.req.param("ruleId")!;
  const body = await c.req.json<Partial<{
    forwardNumber: string;
    fallbackNumber: string;
    voicemailEnabled: boolean;
    maxRingTime: number;
  }>>();
  const db = getDb(c.env.DB);

  const rule = await db
    .select()
    .from(schema.routingRules)
    .where(and(eq(schema.routingRules.id, ruleId), eq(schema.routingRules.businessId, businessId)))
    .get();

  if (!rule) return c.json({ error: "Routing rule not found" }, 404);

  const [updated] = await db
    .update(schema.routingRules)
    .set({ ...body, updatedAt: new Date().toISOString() })
    .where(eq(schema.routingRules.id, ruleId))
    .returning();

  return c.json(updated);
});

/** DELETE /:ruleId — Remove a routing rule */
app.delete("/:ruleId", async (c) => {
  const businessId = c.req.param("businessId")!;
  const ruleId = c.req.param("ruleId")!;
  const db = getDb(c.env.DB);

  const rule = await db
    .select()
    .from(schema.routingRules)
    .where(and(eq(schema.routingRules.id, ruleId), eq(schema.routingRules.businessId, businessId)))
    .get();

  if (!rule) return c.json({ error: "Routing rule not found" }, 404);

  await db.delete(schema.routingRules).where(eq(schema.routingRules.id, ruleId));
  return c.body(null, 204);
});

export default app;
