import { Hono } from "hono";
import { eq, and, desc } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { Env } from "../types";

const app = new Hono<{ Bindings: Env }>();

/** POST / — Capture a new lead */
app.post("/", async (c) => {
  const businessId = c.req.param("businessId")!;
  const body = await c.req.json<{
    callId?: string;
    customerName?: string;
    phone: string;
    address?: string;
    serviceType?: string;
    urgency?: string;
    preferredTime?: string;
    notes?: string;
  }>();

  if (!body.phone) return c.json({ error: "phone is required" }, 422);

  const db = getDb(c.env.DB);

  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  if (!business) return c.json({ error: "Business not found" }, 404);

  const [lead] = await db
    .insert(schema.leads)
    .values({
      businessId,
      callId: body.callId ?? null,
      customerName: body.customerName ?? null,
      phone: body.phone,
      address: body.address ?? null,
      serviceType: body.serviceType ?? null,
      urgency: body.urgency ?? "standard",
      preferredTime: body.preferredTime ?? null,
      notes: body.notes ?? null,
    })
    .returning();

  return c.json(lead, 201);
});

/** GET / — List leads with filters */
app.get("/", async (c) => {
  const businessId = c.req.param("businessId")!;
  const urgencyFilter = c.req.query("urgency");
  const statusFilter = c.req.query("status");
  const db = getDb(c.env.DB);

  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  if (!business) return c.json({ error: "Business not found" }, 404);

  let conditions = [eq(schema.leads.businessId, businessId)];
  if (urgencyFilter) conditions.push(eq(schema.leads.urgency, urgencyFilter));
  if (statusFilter) conditions.push(eq(schema.leads.status, statusFilter));

  const results = await db
    .select()
    .from(schema.leads)
    .where(and(...conditions))
    .orderBy(desc(schema.leads.createdAt));

  return c.json(results);
});

/** GET /:leadId — Get a specific lead */
app.get("/:leadId", async (c) => {
  const businessId = c.req.param("businessId")!;
  const leadId = c.req.param("leadId")!;
  const db = getDb(c.env.DB);

  const lead = await db
    .select()
    .from(schema.leads)
    .where(and(eq(schema.leads.id, leadId), eq(schema.leads.businessId, businessId)))
    .get();

  if (!lead) return c.json({ error: "Lead not found" }, 404);
  return c.json(lead);
});

/** PATCH /:leadId — Update lead details */
app.patch("/:leadId", async (c) => {
  const businessId = c.req.param("businessId")!;
  const leadId = c.req.param("leadId")!;
  const body = await c.req.json<Partial<{
    customerName: string;
    phone: string;
    address: string;
    serviceType: string;
    urgency: string;
    preferredTime: string;
    notes: string;
    status: string;
  }>>();
  const db = getDb(c.env.DB);

  const lead = await db
    .select()
    .from(schema.leads)
    .where(and(eq(schema.leads.id, leadId), eq(schema.leads.businessId, businessId)))
    .get();

  if (!lead) return c.json({ error: "Lead not found" }, 404);

  const [updated] = await db
    .update(schema.leads)
    .set({ ...body, updatedAt: new Date().toISOString() })
    .where(eq(schema.leads.id, leadId))
    .returning();

  return c.json(updated);
});

/** DELETE /:leadId — Delete a lead */
app.delete("/:leadId", async (c) => {
  const businessId = c.req.param("businessId")!;
  const leadId = c.req.param("leadId")!;
  const db = getDb(c.env.DB);

  const lead = await db
    .select()
    .from(schema.leads)
    .where(and(eq(schema.leads.id, leadId), eq(schema.leads.businessId, businessId)))
    .get();

  if (!lead) return c.json({ error: "Lead not found" }, 404);

  await db.delete(schema.leads).where(eq(schema.leads.id, leadId));
  return c.body(null, 204);
});

export default app;
