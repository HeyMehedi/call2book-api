import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { Env } from "../types";

const app = new Hono<{ Bindings: Env }>();

/** POST / — Save a voicemail record */
app.post("/", async (c) => {
  const body = await c.req.json<{
    callId: string;
    recordingUrl: string;
    transcription?: string;
  }>();

  const db = getDb(c.env.DB);

  const call = await db.select().from(schema.calls).where(eq(schema.calls.id, body.callId)).get();
  if (!call) return c.json({ error: "Call not found" }, 404);

  const [voicemail] = await db
    .insert(schema.voicemails)
    .values({
      callId: body.callId,
      recordingUrl: body.recordingUrl,
      transcription: body.transcription ?? null,
    })
    .returning();

  return c.json(voicemail, 201);
});

/** GET /:voicemailId — Get a voicemail */
app.get("/:voicemailId", async (c) => {
  const db = getDb(c.env.DB);
  const voicemail = await db
    .select()
    .from(schema.voicemails)
    .where(eq(schema.voicemails.id, c.req.param("voicemailId")))
    .get();

  if (!voicemail) return c.json({ error: "Voicemail not found" }, 404);
  return c.json(voicemail);
});

/** GET /by-call/:callId — Get voicemail by call ID */
app.get("/by-call/:callId", async (c) => {
  const db = getDb(c.env.DB);
  const voicemail = await db
    .select()
    .from(schema.voicemails)
    .where(eq(schema.voicemails.callId, c.req.param("callId")))
    .get();

  if (!voicemail) return c.json({ error: "Voicemail not found for this call" }, 404);
  return c.json(voicemail);
});

export default app;
