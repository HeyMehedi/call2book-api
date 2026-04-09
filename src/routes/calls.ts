import { Hono } from "hono";
import { eq, and, desc } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { Env } from "../types";

const app = new Hono<{ Bindings: Env }>();

/** POST / — Log a new call */
app.post("/", async (c) => {
  const businessId = c.req.param("businessId")!;
  const body = await c.req.json<{
    callSid: string;
    fromNumber: string;
    toNumber: string;
    status?: string;
    intent?: string;
    aiSummary?: string;
  }>();

  const db = getDb(c.env.DB);

  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  if (!business) return c.json({ error: "Business not found" }, 404);

  const [call] = await db
    .insert(schema.calls)
    .values({
      businessId,
      callSid: body.callSid,
      fromNumber: body.fromNumber,
      toNumber: body.toNumber,
      status: body.status ?? "initiated",
      intent: body.intent ?? null,
      aiSummary: body.aiSummary ?? null,
    })
    .returning();

  return c.json(call, 201);
});

/** GET / — List calls with optional filters */
app.get("/", async (c) => {
  const businessId = c.req.param("businessId")!;
  const statusFilter = c.req.query("status");
  const intentFilter = c.req.query("intent");
  const db = getDb(c.env.DB);

  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  if (!business) return c.json({ error: "Business not found" }, 404);

  let conditions = [eq(schema.calls.businessId, businessId)];
  if (statusFilter) conditions.push(eq(schema.calls.status, statusFilter));
  if (intentFilter) conditions.push(eq(schema.calls.intent, intentFilter));

  const results = await db
    .select()
    .from(schema.calls)
    .where(and(...conditions))
    .orderBy(desc(schema.calls.createdAt));

  return c.json(results);
});

/** GET /:callId — Get a specific call */
app.get("/:callId", async (c) => {
  const businessId = c.req.param("businessId")!;
  const callId = c.req.param("callId")!;
  const db = getDb(c.env.DB);

  const call = await db
    .select()
    .from(schema.calls)
    .where(and(eq(schema.calls.id, callId), eq(schema.calls.businessId, businessId)))
    .get();

  if (!call) return c.json({ error: "Call not found" }, 404);
  return c.json(call);
});

/** PATCH /:callId — Update call details */
app.patch("/:callId", async (c) => {
  const businessId = c.req.param("businessId")!;
  const callId = c.req.param("callId")!;
  const body = await c.req.json<Partial<{
    status: string;
    duration: number;
    recordingUrl: string;
    intent: string;
    aiSummary: string;
    endedAt: string;
  }>>();
  const db = getDb(c.env.DB);

  const call = await db
    .select()
    .from(schema.calls)
    .where(and(eq(schema.calls.id, callId), eq(schema.calls.businessId, businessId)))
    .get();

  if (!call) return c.json({ error: "Call not found" }, 404);

  const [updated] = await db
    .update(schema.calls)
    .set(body)
    .where(eq(schema.calls.id, callId))
    .returning();

  return c.json(updated);
});

export default app;
