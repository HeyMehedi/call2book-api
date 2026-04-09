import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

// ── Businesses ───────────────────────────────────────────────────────

export const businesses = sqliteTable("businesses", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  timezone: text("timezone").notNull().default("America/New_York"),
  status: text("status").notNull().default("active"), // active | inactive | suspended
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
});

// ── Phone Numbers ────────────────────────────────────────────────────

export const phoneNumbers = sqliteTable("phone_numbers", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  businessId: text("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  originalNumber: text("original_number").notNull(),
  systemNumber: text("system_number").notNull().unique(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});

// ── Calls ────────────────────────────────────────────────────────────

export const calls = sqliteTable("calls", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  businessId: text("business_id").notNull().references(() => businesses.id),
  callSid: text("call_sid").notNull().unique(),
  fromNumber: text("from_number").notNull(),
  toNumber: text("to_number").notNull(),
  status: text("status").notNull().default("initiated"), // initiated | in-progress | completed | failed | transferred | voicemail
  duration: integer("duration"),
  recordingUrl: text("recording_url"),
  intent: text("intent"), // emergency | booking | inquiry
  aiSummary: text("ai_summary"),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  endedAt: text("ended_at"),
});

// ── Leads ────────────────────────────────────────────────────────────

export const leads = sqliteTable("leads", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  businessId: text("business_id").notNull().references(() => businesses.id),
  callId: text("call_id").references(() => calls.id),
  customerName: text("customer_name"),
  phone: text("phone").notNull(),
  address: text("address"),
  serviceType: text("service_type"),
  urgency: text("urgency").notNull().default("standard"), // emergency | standard | low
  preferredTime: text("preferred_time"),
  notes: text("notes"),
  status: text("status").notNull().default("new"), // new | contacted | booked | closed
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
});

// ── Voicemails ───────────────────────────────────────────────────────

export const voicemails = sqliteTable("voicemails", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  callId: text("call_id").notNull().references(() => calls.id),
  recordingUrl: text("recording_url").notNull(),
  transcription: text("transcription"),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});

// ── Routing Rules ────────────────────────────────────────────────────

export const routingRules = sqliteTable("routing_rules", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  businessId: text("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  forwardNumber: text("forward_number").notNull(),
  fallbackNumber: text("fallback_number"),
  voicemailEnabled: integer("voicemail_enabled", { mode: "boolean" }).notNull().default(true),
  maxRingTime: integer("max_ring_time").notNull().default(30),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
});

// ── Business Hours ───────────────────────────────────────────────────

export const businessHours = sqliteTable("business_hours", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  businessId: text("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  dayOfWeek: integer("day_of_week").notNull(), // 0=Monday, 6=Sunday
  openTime: text("open_time").notNull(), // "08:00"
  closeTime: text("close_time").notNull(), // "17:00"
  isClosed: integer("is_closed", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});
