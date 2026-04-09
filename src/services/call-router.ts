/** Call routing logic — determines how to handle inbound calls based on intent and business hours. */

import { eq, and } from "drizzle-orm";
import type { Database } from "../db";
import { schema } from "../db";

export interface CallAction {
  action: "transfer" | "voicemail" | "collect_info" | "end_call";
  forwardNumber?: string;
  fallbackNumber?: string;
  voicemailEnabled: boolean;
  maxRingTime: number;
  businessName: string;
  isAfterHours: boolean;
}

/** Look up which business owns a Twilio system number. */
export async function findBusinessBySystemNumber(systemNumber: string, db: Database) {
  const phone = await db
    .select()
    .from(schema.phoneNumbers)
    .where(and(eq(schema.phoneNumbers.systemNumber, systemNumber), eq(schema.phoneNumbers.isActive, true)))
    .get();

  if (!phone) return null;

  const business = await db
    .select()
    .from(schema.businesses)
    .where(and(eq(schema.businesses.id, phone.businessId), eq(schema.businesses.status, "active")))
    .get();

  if (!business) return null;
  return { business, phone };
}

/** Check if a time string (HH:MM) falls within business hours for a given day. */
export async function isWithinBusinessHours(
  businessId: string,
  dayOfWeek: number,
  currentTime: string, // "HH:MM" format
  db: Database,
): Promise<boolean> {
  const hours = await db
    .select()
    .from(schema.businessHours)
    .where(and(eq(schema.businessHours.businessId, businessId), eq(schema.businessHours.dayOfWeek, dayOfWeek)))
    .get();

  if (!hours) return true; // No hours configured — assume open
  if (hours.isClosed) return false;

  return currentTime >= hours.openTime && currentTime <= hours.closeTime;
}

/** Get the first routing rule for a business. */
export async function getRoutingRule(businessId: string, db: Database) {
  return db
    .select()
    .from(schema.routingRules)
    .where(eq(schema.routingRules.businessId, businessId))
    .get();
}

/** Core decision engine — determines what to do with a call. */
export async function determineCallAction(
  intent: string,
  businessId: string,
  dayOfWeek: number,
  currentTime: string,
  db: Database,
): Promise<CallAction> {
  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  const businessName = business?.name ?? "the business";

  const routingRule = await getRoutingRule(businessId, db);
  const withinHours = await isWithinBusinessHours(businessId, dayOfWeek, currentTime, db);

  if (!routingRule) {
    return {
      action: "collect_info",
      voicemailEnabled: true,
      maxRingTime: 30,
      businessName,
      isAfterHours: !withinHours,
    };
  }

  // Emergency — always try to transfer
  if (intent === "emergency") {
    return {
      action: "transfer",
      forwardNumber: routingRule.forwardNumber,
      fallbackNumber: routingRule.fallbackNumber ?? undefined,
      voicemailEnabled: routingRule.voicemailEnabled,
      maxRingTime: routingRule.maxRingTime,
      businessName,
      isAfterHours: !withinHours,
    };
  }

  // During hours — collect info
  if (withinHours) {
    return {
      action: "collect_info",
      forwardNumber: routingRule.forwardNumber,
      voicemailEnabled: routingRule.voicemailEnabled,
      maxRingTime: routingRule.maxRingTime,
      businessName,
      isAfterHours: false,
    };
  }

  // After hours — collect info, flag as after hours
  return {
    action: "collect_info",
    voicemailEnabled: routingRule.voicemailEnabled,
    maxRingTime: routingRule.maxRingTime,
    businessName,
    isAfterHours: true,
  };
}

/** Decide what to do when a call transfer fails. */
export function determineTransferFallback(dialStatus: string, voicemailEnabled: boolean): string {
  if (dialStatus === "completed") return "completed";
  if (voicemailEnabled) return "voicemail";
  return "end_call";
}
