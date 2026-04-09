import { Hono } from "hono";
import type { Env } from "./types";

import businesses from "./routes/businesses";
import phoneNumbers from "./routes/phone-numbers";
import businessHoursRoutes from "./routes/business-hours";
import routingRules from "./routes/routing-rules";
import callsRoutes from "./routes/calls";
import leadsRoutes from "./routes/leads";
import voicemails from "./routes/voicemails";
import webhooks from "./routes/webhooks";
import simulator from "./routes/simulator";

const app = new Hono<{ Bindings: Env }>();

// Health check
app.get("/health", (c) => c.json({ status: "ok", env: c.env.APP_ENV || "development" }));

// Root
app.get("/", (c) => c.json({ message: "Call2Book.AI API", version: "0.1.0", docs: "/health" }));

// CRUD API routes
app.route("/api/v1/businesses", businesses);
app.route("/api/v1/businesses/:businessId/phone-numbers", phoneNumbers);
app.route("/api/v1/businesses/:businessId/hours", businessHoursRoutes);
app.route("/api/v1/businesses/:businessId/routing-rules", routingRules);
app.route("/api/v1/businesses/:businessId/calls", callsRoutes);
app.route("/api/v1/businesses/:businessId/leads", leadsRoutes);
app.route("/api/v1/voicemails", voicemails);

// Twilio webhooks (root level)
app.route("/webhooks/twilio", webhooks);

// Browser-based call simulator (free testing)
app.route("/simulator", simulator);

export default app;
