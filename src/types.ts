/** Cloudflare Worker environment bindings. */
export interface Env {
  // Cloudflare D1 database
  DB: D1Database;

  // Cloudflare KV for conversation state
  CONVERSATIONS: KVNamespace;

  // AI provider selection
  AI_PROVIDER: string;

  // Provider API keys
  ANTHROPIC_API_KEY: string;
  OPENAI_API_KEY: string;
  GROQ_API_KEY: string;
  GOOGLE_API_KEY: string;

  // Twilio credentials
  TWILIO_ACCOUNT_SID: string;
  TWILIO_AUTH_TOKEN: string;
  TWILIO_PHONE_NUMBER: string;

  // ElevenLabs
  ELEVENLABS_API_KEY: string;

  // App config
  APP_BASE_URL: string;
  APP_ENV: string;
}
