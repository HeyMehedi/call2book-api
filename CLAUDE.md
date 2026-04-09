# Call2Book.AI — Development Guide

## Stack
- **Runtime**: Cloudflare Workers
- **Framework**: Hono.js
- **Database**: Cloudflare D1 (SQLite) + Drizzle ORM
- **AI**: Multi-provider (Claude, OpenAI, Groq, Gemini — switchable via `AI_PROVIDER` env var)
- **Voice**: Twilio
- **State**: Cloudflare KV (conversation state)
- **Language**: TypeScript
- **Testing**: Vitest

## Commands
- `npm run dev` — Start local dev server (wrangler)
- `npm run deploy` — Deploy to Cloudflare Workers
- `npm run db:generate` — Generate Drizzle migrations
- `npm run db:migrate:local` — Apply migrations locally
- `npm run db:migrate:remote` — Apply migrations to production
- `npm test` — Run tests
- `npm run typecheck` — TypeScript type checking

## Project Structure
```
src/
  index.ts              — Hono app entry + route registration
  types.ts              — Cloudflare env bindings
  db/
    schema.ts           — Drizzle ORM models (7 tables)
    index.ts            — DB connection helper
  routes/
    businesses.ts       — Business CRUD
    phone-numbers.ts    — Phone number CRUD
    business-hours.ts   — Business hours CRUD
    routing-rules.ts    — Routing rules CRUD
    calls.ts            — Call logging CRUD
    leads.ts            — Lead capture CRUD
    voicemails.ts       — Voicemail CRUD
    webhooks.ts         — Twilio webhook handlers
  services/
    ai/                 — AI provider abstraction
      types.ts          — AIResponse, Message, AIProvider interface
      claude.ts         — Anthropic Claude
      openai.ts         — OpenAI GPT-4o
      groq.ts           — Groq (Llama)
      gemini.ts         — Google Gemini
      index.ts          — Provider factory
    ai-agent.ts         — Conversation logic + system prompt
    call-router.ts      — Call decision engine
    conversation-state.ts — KV-backed multi-turn state
    twilio.ts           — TwiML XML builders
test/                   — Vitest test files
```

## Conventions
- All IDs are UUIDs (crypto.randomUUID())
- All timestamps are ISO strings stored as TEXT in D1
- Conversation state stored in Cloudflare KV with 1-hour TTL
- AI provider is swappable via `AI_PROVIDER` env var (claude/openai/groq/gemini)
- Secrets set via `wrangler secret put KEY_NAME`
