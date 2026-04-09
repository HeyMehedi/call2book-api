/** Twilio webhook endpoints — handles inbound calls, speech, transfers, recordings. */

import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { Env } from "../types";
import { processCallerSpeech, buildConversationSummary } from "../services/ai-agent";
import { findBusinessBySystemNumber, determineCallAction, determineTransferFallback, getRoutingRule } from "../services/call-router";
import { getOrCreateConversation, endConversation } from "../services/conversation-state";
import {
  buildGreetingTwiml,
  buildGatherTwiml,
  buildTransferTwiml,
  buildVoicemailTwiml,
  buildEndCallTwiml,
} from "../services/twilio";

const app = new Hono<{ Bindings: Env }>();
const XML_TYPE = "application/xml";

const ELEVENLABS_AGENT_ID = "agent_3401knqzhwk8fjhswrmqkr3dhy12";

/** POST /inbound — Handle new inbound call from Twilio.
 *  If ElevenLabs is configured, streams audio to ElevenLabs for ultra-realistic voice.
 *  Otherwise, falls back to Twilio TTS + our AI agent.
 */
app.post("/inbound", async (c) => {
  const form = await c.req.formData();
  const callSid = form.get("CallSid") as string;
  const from = form.get("From") as string;
  const to = form.get("To") as string;

  const db = getDb(c.env.DB);
  const lookup = await findBusinessBySystemNumber(to, db);

  if (!lookup) {
    return c.body(buildEndCallTwiml("Sorry, this number is not currently in service. Goodbye."), 200, { "Content-Type": XML_TYPE });
  }

  const { business } = lookup;

  // Log the call
  const [call] = await db
    .insert(schema.calls)
    .values({ businessId: business.id, callSid, fromNumber: from, toNumber: to, status: "in-progress" })
    .returning();

  // If ElevenLabs is configured, use ultra-realistic voice
  if (c.env.ELEVENLABS_API_KEY) {
    // Get a signed URL for this conversation session
    const signedUrlRes = await fetch(
      `https://api.elevenlabs.io/v1/convai/conversation/get_signed_url?agent_id=${ELEVENLABS_AGENT_ID}`,
      { headers: { "xi-api-key": c.env.ELEVENLABS_API_KEY } }
    );

    if (signedUrlRes.ok) {
      const data = await signedUrlRes.json() as { signed_url: string };

      // Return TwiML that connects Twilio audio stream to ElevenLabs
      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <Stream url="${data.signed_url}">
      <Parameter name="call_id" value="${call.id}" />
      <Parameter name="business_id" value="${business.id}" />
    </Stream>
  </Connect>
</Response>`;
      return c.body(twiml, 200, { "Content-Type": XML_TYPE });
    }
    // If signed URL fails, fall through to standard TTS
  }

  // Fallback: standard Twilio TTS
  const gatherUrl = `${c.env.APP_BASE_URL}/webhooks/twilio/gather?call_id=${call.id}&business_id=${business.id}`;
  return c.body(buildGreetingTwiml(business.name, gatherUrl), 200, { "Content-Type": XML_TYPE });
});

/** POST /gather — Process caller speech via AI agent */
app.post("/gather", async (c) => {
  const callId = c.req.query("call_id")!;
  const businessId = c.req.query("business_id")!;

  const form = await c.req.formData();
  const speechResult = (form.get("SpeechResult") as string) || "";

  const db = getDb(c.env.DB);
  const call = await db.select().from(schema.calls).where(eq(schema.calls.id, callId)).get();

  if (!call) {
    return c.body(buildEndCallTwiml("Sorry, something went wrong. Please call back."), 200, { "Content-Type": XML_TYPE });
  }

  if (!speechResult) {
    const gatherUrl = `${c.env.APP_BASE_URL}/webhooks/twilio/gather?call_id=${callId}&business_id=${businessId}`;
    return c.body(buildGatherTwiml("I didn't catch that. Could you say that again?", gatherUrl), 200, { "Content-Type": XML_TYPE });
  }

  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  const businessName = business?.name ?? "the business";
  const timezone = business?.timezone ?? "America/New_York";

  const conversation = await getOrCreateConversation(c.env.CONVERSATIONS, callId, businessId, businessName);
  const aiResponse = await processCallerSpeech(speechResult, conversation, c.env, undefined, timezone);

  // Update call record
  await db.update(schema.calls).set({
    aiSummary: buildConversationSummary(conversation),
    intent: conversation.intent,
  }).where(eq(schema.calls.id, callId));

  const gatherUrl = `${c.env.APP_BASE_URL}/webhooks/twilio/gather?call_id=${callId}&business_id=${businessId}`;

  // Handle AI action
  if (aiResponse.action === "transfer") {
    const now = new Date();
    const callAction = await determineCallAction("emergency", businessId, now.getDay(), `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`, db);
    if (callAction.forwardNumber) {
      const transferUrl = `${c.env.APP_BASE_URL}/webhooks/twilio/transfer-status?call_id=${callId}&business_id=${businessId}`;
      await endConversation(c.env.CONVERSATIONS, callId);
      return c.body(buildTransferTwiml(callAction.forwardNumber, transferUrl, callAction.maxRingTime), 200, { "Content-Type": XML_TYPE });
    }
  }

  if (aiResponse.action === "save_lead") {
    await db.insert(schema.leads).values({
      businessId,
      callId,
      customerName: conversation.collected.customer_name ?? null,
      phone: conversation.collected.phone ?? call.fromNumber,
      address: conversation.collected.address ?? null,
      serviceType: conversation.collected.service_type ?? null,
      urgency: conversation.intent === "emergency" ? "emergency" : "standard",
      preferredTime: conversation.collected.preferred_time ?? null,
      notes: buildConversationSummary(conversation),
    });
    await db.update(schema.calls).set({ status: "completed", endedAt: new Date().toISOString() }).where(eq(schema.calls.id, callId));
    await endConversation(c.env.CONVERSATIONS, callId);
    return c.body(buildEndCallTwiml(aiResponse.speech), 200, { "Content-Type": XML_TYPE });
  }

  if (aiResponse.action === "voicemail") {
    const recUrl = `${c.env.APP_BASE_URL}/webhooks/twilio/recording?call_id=${callId}&business_id=${businessId}`;
    await endConversation(c.env.CONVERSATIONS, callId);
    return c.body(buildVoicemailTwiml(businessName, recUrl), 200, { "Content-Type": XML_TYPE });
  }

  if (aiResponse.action === "end") {
    await db.update(schema.calls).set({ status: "completed", endedAt: new Date().toISOString() }).where(eq(schema.calls.id, callId));
    await endConversation(c.env.CONVERSATIONS, callId);
    return c.body(buildEndCallTwiml(aiResponse.speech), 200, { "Content-Type": XML_TYPE });
  }

  // Default: continue conversation
  return c.body(buildGatherTwiml(aiResponse.speech, gatherUrl), 200, { "Content-Type": XML_TYPE });
});

/** POST /transfer-status — Handle transfer result */
app.post("/transfer-status", async (c) => {
  const callId = c.req.query("call_id")!;
  const businessId = c.req.query("business_id")!;

  const form = await c.req.formData();
  const dialStatus = (form.get("DialCallStatus") as string) || "no-answer";
  const dialDuration = parseInt((form.get("DialCallDuration") as string) || "0", 10);

  const db = getDb(c.env.DB);
  const routingRule = await getRoutingRule(businessId, db);
  const voicemailEnabled = routingRule?.voicemailEnabled ?? true;
  const nextAction = determineTransferFallback(dialStatus, voicemailEnabled);

  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  const businessName = business?.name ?? "the business";

  if (nextAction === "completed") {
    await db.update(schema.calls).set({ status: "completed", duration: dialDuration, endedAt: new Date().toISOString() }).where(eq(schema.calls.id, callId));
    return c.body(buildEndCallTwiml("Thank you. Goodbye."), 200, { "Content-Type": XML_TYPE });
  }

  if (nextAction === "voicemail") {
    await db.update(schema.calls).set({ status: "voicemail" }).where(eq(schema.calls.id, callId));
    const recUrl = `${c.env.APP_BASE_URL}/webhooks/twilio/recording?call_id=${callId}&business_id=${businessId}`;
    return c.body(buildVoicemailTwiml(businessName, recUrl), 200, { "Content-Type": XML_TYPE });
  }

  await db.update(schema.calls).set({ status: "no-answer", endedAt: new Date().toISOString() }).where(eq(schema.calls.id, callId));
  return c.body(buildEndCallTwiml(`Sorry, no one is available at ${businessName} right now. Please try again later. Goodbye.`), 200, { "Content-Type": XML_TYPE });
});

/** POST /recording — Save voicemail recording */
app.post("/recording", async (c) => {
  const callId = c.req.query("call_id")!;
  const form = await c.req.formData();
  const recordingUrl = (form.get("RecordingUrl") as string) || "";
  const recordingDuration = parseInt((form.get("RecordingDuration") as string) || "0", 10);
  const transcription = (form.get("TranscriptionText") as string) || "";

  if (!recordingUrl) {
    return c.body(buildEndCallTwiml("Thank you for calling. Goodbye."), 200, { "Content-Type": XML_TYPE });
  }

  const db = getDb(c.env.DB);
  await db.insert(schema.voicemails).values({ callId, recordingUrl, transcription: transcription || null });
  await db.update(schema.calls).set({ status: "voicemail", recordingUrl, duration: recordingDuration, endedAt: new Date().toISOString() }).where(eq(schema.calls.id, callId));

  return c.body(buildEndCallTwiml("Your message has been recorded. Someone will get back to you soon. Goodbye."), 200, { "Content-Type": XML_TYPE });
});

/** POST /status — Call status callback */
app.post("/status", async (c) => {
  const form = await c.req.formData();
  const callSid = form.get("CallSid") as string;
  const callStatus = form.get("CallStatus") as string;
  const callDuration = parseInt((form.get("CallDuration") as string) || "0", 10);

  const db = getDb(c.env.DB);
  const call = await db.select().from(schema.calls).where(eq(schema.calls.callSid, callSid)).get();

  if (call) {
    const updates: Record<string, unknown> = { status: callStatus, duration: callDuration };
    if (["completed", "failed", "canceled", "no-answer"].includes(callStatus)) {
      updates.endedAt = new Date().toISOString();
    }
    await db.update(schema.calls).set(updates).where(eq(schema.calls.id, call.id));
  }

  return c.json({ status: "ok" });
});

export default app;
