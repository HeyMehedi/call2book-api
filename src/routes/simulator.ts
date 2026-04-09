/** Browser-based call simulator with VOICE — speak with mic, hear AI via ElevenLabs. */

import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { Env } from "../types";
import { processCallerSpeech, buildConversationSummary } from "../services/ai-agent";
import { getOrCreateConversation, endConversation } from "../services/conversation-state";

const app = new Hono<{ Bindings: Env }>();

/** GET / — Serve the voice simulator HTML page */
app.get("/", (c) => {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Call2Book.AI — Voice Call Simulator</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f172a; color: #e2e8f0; min-height: 100vh; display: flex; justify-content: center; align-items: center; }
    .container { width: 100%; max-width: 480px; padding: 20px; }
    h1 { text-align: center; font-size: 1.5rem; margin-bottom: 4px; color: #38bdf8; }
    .subtitle { text-align: center; color: #64748b; font-size: 0.85rem; margin-bottom: 24px; }
    .phone { background: #1e293b; border-radius: 16px; padding: 24px; box-shadow: 0 8px 32px rgba(0,0,0,0.4); }
    .status { text-align: center; padding: 12px; margin-bottom: 16px; border-radius: 8px; font-size: 0.9rem; background: #334155; }
    .status.connected { background: #064e3b; color: #6ee7b7; }
    .status.ended { background: #7f1d1d; color: #fca5a5; }
    .status.listening { background: #1e3a5f; color: #93c5fd; }
    .status.speaking { background: #3b0764; color: #d8b4fe; }
    .messages { height: 350px; overflow-y: auto; padding: 12px; background: #0f172a; border-radius: 8px; margin-bottom: 16px; display: flex; flex-direction: column; gap: 10px; }
    .msg { padding: 10px 14px; border-radius: 12px; max-width: 85%; font-size: 0.95rem; line-height: 1.4; animation: fadeIn 0.3s ease; }
    .msg.agent { background: #1e40af; color: #dbeafe; align-self: flex-start; border-bottom-left-radius: 4px; }
    .msg.caller { background: #065f46; color: #d1fae5; align-self: flex-end; border-bottom-right-radius: 4px; }
    .msg.system { background: #334155; color: #94a3b8; align-self: center; font-size: 0.8rem; font-style: italic; }
    .msg .label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.05em; opacity: 0.7; margin-bottom: 4px; }
    .controls { display: flex; flex-direction: column; gap: 8px; }
    .mode-toggle { display: flex; gap: 8px; margin-bottom: 8px; }
    .mode-toggle button { flex: 1; padding: 8px; border-radius: 8px; border: 2px solid #334155; background: transparent; color: #94a3b8; font-size: 0.85rem; cursor: pointer; }
    .mode-toggle button.active { border-color: #38bdf8; color: #38bdf8; background: #1e293b; }
    .input-row { display: flex; gap: 8px; }
    input { flex: 1; padding: 12px 16px; border-radius: 12px; border: 1px solid #334155; background: #0f172a; color: #e2e8f0; font-size: 1rem; outline: none; }
    input:focus { border-color: #38bdf8; }
    input:disabled { opacity: 0.5; }
    button { padding: 12px 20px; border-radius: 12px; border: none; font-size: 1rem; font-weight: 600; cursor: pointer; transition: all 0.2s; }
    button:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-send { background: #2563eb; color: white; }
    .btn-send:hover:not(:disabled) { background: #1d4ed8; }
    .btn-call { background: #059669; color: white; width: 100%; padding: 14px; font-size: 1.1rem; }
    .btn-call:hover:not(:disabled) { background: #047857; }
    .btn-mic { background: #7c3aed; color: white; width: 100%; padding: 16px; font-size: 1.1rem; display: flex; align-items: center; justify-content: center; gap: 8px; }
    .btn-mic:hover:not(:disabled) { background: #6d28d9; }
    .btn-mic.recording { background: #dc2626; animation: pulse 1.5s infinite; }
    .btn-end { background: #dc2626; color: white; width: 100%; }
    .btn-end:hover:not(:disabled) { background: #b91c1c; }
    .info { margin-top: 16px; padding: 12px; background: #1e293b; border-radius: 8px; font-size: 0.8rem; color: #64748b; }
    .info strong { color: #94a3b8; }
    .voice-wave { display: none; justify-content: center; gap: 3px; padding: 8px 0; }
    .voice-wave.active { display: flex; }
    .voice-wave span { width: 4px; background: #7c3aed; border-radius: 2px; animation: wave 1s ease-in-out infinite; }
    .voice-wave span:nth-child(2) { animation-delay: 0.1s; }
    .voice-wave span:nth-child(3) { animation-delay: 0.2s; }
    .voice-wave span:nth-child(4) { animation-delay: 0.3s; }
    .voice-wave span:nth-child(5) { animation-delay: 0.4s; }
    @keyframes wave { 0%,100% { height: 8px; } 50% { height: 24px; } }
    @keyframes pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(220,38,38,0.4); } 50% { box-shadow: 0 0 0 12px rgba(220,38,38,0); } }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
  </style>
</head>
<body>
  <div class="container">
    <h1>Call2Book.AI</h1>
    <p class="subtitle">Voice Call Simulator — Speak or Type, Hear AI Respond</p>

    <div class="phone">
      <div class="status" id="status">Ready to call</div>

      <div class="voice-wave" id="voiceWave">
        <span></span><span></span><span></span><span></span><span></span>
      </div>

      <div class="messages" id="messages"></div>

      <div class="controls" id="controls" style="display:none;">
        <div class="mode-toggle">
          <button id="voiceModeBtn" class="active" onclick="setMode('voice')">Voice Mode</button>
          <button id="textModeBtn" onclick="setMode('text')">Text Mode</button>
        </div>

        <button class="btn-mic" id="micBtn" onclick="toggleMic()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
          Hold to Talk
        </button>

        <div class="input-row" id="textInput" style="display:none;">
          <input type="text" id="speechInput" placeholder="Type what you'd say..." />
          <button class="btn-send" id="sendBtn" onclick="sendText()">Send</button>
        </div>

        <button class="btn-end" id="endBtn" onclick="endCall()">End Call</button>
      </div>

      <button class="btn-call" id="callBtn" onclick="startCall()">Call Ace Plumbing Services</button>

      <div class="info">
        <strong>Voice Mode:</strong> Hold the purple button and speak — release to send. AI responds with ultra-realistic ElevenLabs voice.<br>
        <strong>Text Mode:</strong> Type your message — AI responds with voice + text.<br>
        <strong>Cost:</strong> Free! No Twilio charges.
      </div>
    </div>
  </div>

  <script>
    let callId = null, businessId = null, mode = 'voice';
    let recognition = null, isRecording = false, audioQueue = [];
    const BASE = window.location.origin;

    function addMessage(text, type) {
      const div = document.getElementById('messages');
      const msg = document.createElement('div');
      msg.className = 'msg ' + type;
      const label = type === 'agent' ? 'Agent' : type === 'caller' ? 'You' : '';
      msg.innerHTML = (label ? '<div class="label">' + label + '</div>' : '') + text;
      div.appendChild(msg);
      div.scrollTop = div.scrollHeight;
    }

    function setStatus(text, cls) {
      const el = document.getElementById('status');
      el.textContent = text;
      el.className = 'status ' + (cls || '');
    }

    function setMode(m) {
      mode = m;
      document.getElementById('voiceModeBtn').className = m === 'voice' ? 'active' : '';
      document.getElementById('textModeBtn').className = m === 'text' ? 'active' : '';
      document.getElementById('micBtn').style.display = m === 'voice' ? 'flex' : 'none';
      document.getElementById('textInput').style.display = m === 'text' ? 'flex' : 'none';
    }

    async function startCall() {
      document.getElementById('callBtn').style.display = 'none';
      document.getElementById('controls').style.display = 'flex';
      setStatus('Connecting...', '');

      try {
        const res = await fetch(BASE + '/simulator/api/start-call', { method: 'POST' });
        const data = await res.json();
        if (data.error) { addMessage(data.error, 'system'); setStatus('Error', 'ended'); return; }

        callId = data.callId;
        businessId = data.businessId;
        setStatus('Connected — Ace Plumbing Services', 'connected');
        addMessage(data.greeting, 'agent');

        // Speak the greeting
        await playVoice(data.greeting);

        // Init speech recognition
        initSpeechRecognition();
      } catch (e) {
        addMessage('Failed to connect: ' + e.message, 'system');
        setStatus('Error', 'ended');
      }
    }

    function initSpeechRecognition() {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        addMessage('Voice not supported in this browser. Use Text Mode or try Chrome.', 'system');
        setMode('text');
        return;
      }
      recognition = new SR();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = (e) => {
        const text = e.results[0][0].transcript;
        processSpeech(text);
      };
      recognition.onerror = (e) => {
        if (e.error !== 'aborted' && e.error !== 'no-speech') {
          addMessage('Mic error: ' + e.error, 'system');
        }
        stopRecording();
      };
      recognition.onend = () => { stopRecording(); };
    }

    function toggleMic() {
      if (isRecording) {
        recognition.stop();
        stopRecording();
      } else {
        startRecording();
      }
    }

    function startRecording() {
      if (!recognition) return;
      isRecording = true;
      const btn = document.getElementById('micBtn');
      btn.className = 'btn-mic recording';
      btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="6"/></svg> Listening...';
      setStatus('Listening...', 'listening');
      recognition.start();
    }

    function stopRecording() {
      isRecording = false;
      const btn = document.getElementById('micBtn');
      btn.className = 'btn-mic';
      btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg> Hold to Talk';
    }

    async function sendText() {
      const input = document.getElementById('speechInput');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      await processSpeech(text);
    }

    async function processSpeech(text) {
      if (!callId) return;
      addMessage(text, 'caller');
      setStatus('AI thinking...', 'speaking');

      document.getElementById('micBtn').disabled = true;
      document.getElementById('sendBtn') && (document.getElementById('sendBtn').disabled = true);

      try {
        const res = await fetch(BASE + '/simulator/api/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ callId, businessId, speech: text }),
        });
        const data = await res.json();

        addMessage(data.speech, 'agent');
        setStatus('Agent speaking...', 'speaking');
        document.getElementById('voiceWave').className = 'voice-wave active';

        await playVoice(data.speech);

        document.getElementById('voiceWave').className = 'voice-wave';

        if (['end', 'save_lead', 'transfer'].includes(data.action)) {
          if (data.action === 'save_lead') addMessage('Lead saved to database', 'system');
          if (data.action === 'transfer') addMessage('Call would be transferred to business', 'system');
          setStatus('Call ended', 'ended');
          document.getElementById('controls').style.display = 'none';
          document.getElementById('callBtn').style.display = 'block';
          document.getElementById('callBtn').textContent = 'Start New Call';
          callId = null;
          return;
        }

        setStatus('Connected — your turn to speak', 'connected');
      } catch (e) {
        addMessage('Error: ' + e.message, 'system');
        setStatus('Error', 'ended');
      }

      document.getElementById('micBtn').disabled = false;
      if (document.getElementById('sendBtn')) document.getElementById('sendBtn').disabled = false;
      if (mode === 'text') document.getElementById('speechInput').focus();
    }

    async function playVoice(text) {
      try {
        const res = await fetch(BASE + '/simulator/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        });
        if (!res.ok) throw new Error('TTS failed');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        return new Promise((resolve) => {
          const audio = new Audio(url);
          audio.onended = () => { URL.revokeObjectURL(url); resolve(); };
          audio.onerror = () => { URL.revokeObjectURL(url); resolve(); };
          audio.play().catch(() => resolve());
        });
      } catch {
        // Fallback to browser TTS
        return new Promise((resolve) => {
          const u = new SpeechSynthesisUtterance(text);
          u.rate = 1; u.pitch = 1;
          u.onend = resolve; u.onerror = resolve;
          speechSynthesis.speak(u);
        });
      }
    }

    async function endCall() {
      if (callId) {
        await fetch(BASE + '/simulator/api/end-call', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ callId }),
        });
      }
      if (recognition && isRecording) recognition.stop();
      addMessage('Call ended', 'system');
      setStatus('Call ended', 'ended');
      document.getElementById('controls').style.display = 'none';
      document.getElementById('callBtn').style.display = 'block';
      document.getElementById('callBtn').textContent = 'Start New Call';
      callId = null;
    }

    document.getElementById('speechInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendText();
    });
  </script>
</body>
</html>`;
  return c.html(html);
});

/** POST /api/start-call — Start a simulated call */
app.post("/api/start-call", async (c) => {
  const db = getDb(c.env.DB);
  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.status, "active")).get();
  if (!business) return c.json({ error: "No active business found." });

  const callSid = `SIM_${crypto.randomUUID().slice(0, 8)}`;
  const [call] = await db
    .insert(schema.calls)
    .values({ businessId: business.id, callSid, fromNumber: "simulator", toNumber: "simulator", status: "in-progress" })
    .returning();

  return c.json({
    callId: call.id,
    businessId: business.id,
    greeting: `Hi, thanks for calling ${business.name}. How can I help you today?`,
  });
});

/** POST /api/speak — Send speech to the AI agent */
app.post("/api/speak", async (c) => {
  const { callId, businessId, speech } = await c.req.json<{ callId: string; businessId: string; speech: string }>();
  const db = getDb(c.env.DB);
  const business = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId)).get();
  const businessName = business?.name ?? "the business";
  const timezone = business?.timezone ?? "America/New_York";

  const conversation = await getOrCreateConversation(c.env.CONVERSATIONS, callId, businessId, businessName);
  const aiResponse = await processCallerSpeech(speech, conversation, c.env, undefined, timezone);

  await db.update(schema.calls).set({ aiSummary: buildConversationSummary(conversation), intent: conversation.intent }).where(eq(schema.calls.id, callId));

  if (aiResponse.action === "save_lead") {
    const call = await db.select().from(schema.calls).where(eq(schema.calls.id, callId)).get();
    await db.insert(schema.leads).values({
      businessId, callId,
      customerName: conversation.collected.customer_name ?? null,
      phone: conversation.collected.phone ?? call?.fromNumber ?? "simulator",
      address: conversation.collected.address ?? null,
      serviceType: conversation.collected.service_type ?? null,
      urgency: conversation.intent === "emergency" ? "emergency" : "standard",
      preferredTime: conversation.collected.preferred_time ?? null,
      notes: buildConversationSummary(conversation),
    });
    await db.update(schema.calls).set({ status: "completed", endedAt: new Date().toISOString() }).where(eq(schema.calls.id, callId));
    await endConversation(c.env.CONVERSATIONS, callId);
  }

  if (aiResponse.action === "end") {
    await db.update(schema.calls).set({ status: "completed", endedAt: new Date().toISOString() }).where(eq(schema.calls.id, callId));
    await endConversation(c.env.CONVERSATIONS, callId);
  }

  return c.json({ speech: aiResponse.speech, intent: aiResponse.intent, action: aiResponse.action, collected: aiResponse.collected });
});

/** POST /api/tts — Convert text to speech using ElevenLabs */
app.post("/api/tts", async (c) => {
  const { text } = await c.req.json<{ text: string }>();

  const voiceId = "EXAVITQu4vr4xnSDxMaL"; // Sarah - professional female voice
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: "POST",
    headers: {
      "xi-api-key": c.env.ELEVENLABS_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text,
      model_id: "eleven_turbo_v2_5",
      voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.3 },
    }),
  });

  if (!res.ok) {
    return c.json({ error: "TTS failed" }, 500);
  }

  return new Response(res.body, {
    headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-cache" },
  });
});

/** POST /api/end-call — End a simulated call */
app.post("/api/end-call", async (c) => {
  const { callId } = await c.req.json<{ callId: string }>();
  const db = getDb(c.env.DB);
  await db.update(schema.calls).set({ status: "completed", endedAt: new Date().toISOString() }).where(eq(schema.calls.id, callId));
  await endConversation(c.env.CONVERSATIONS, callId);
  return c.json({ status: "ok" });
});

export default app;
