/** TwiML response builders for Twilio voice webhooks. */

function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function buildGreetingTwiml(businessName: string, gatherUrl: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" action="${escapeXml(gatherUrl)}" method="POST" speechTimeout="auto" language="en-US">
    <Say voice="Polly.Joanna-Neural">Hi, thanks for calling ${escapeXml(businessName)}. How can I help you today?</Say>
  </Gather>
  <Say voice="Polly.Joanna-Neural">I didn't catch that. Please tell me how I can help you.</Say>
  <Redirect method="POST">${escapeXml(gatherUrl)}</Redirect>
</Response>`;
}

export function buildGatherTwiml(speechText: string, actionUrl: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" action="${escapeXml(actionUrl)}" method="POST" speechTimeout="auto" language="en-US">
    <Say voice="Polly.Joanna-Neural">${escapeXml(speechText)}</Say>
  </Gather>
  <Say voice="Polly.Joanna-Neural">Are you still there? I'm here to help.</Say>
  <Redirect method="POST">${escapeXml(actionUrl)}</Redirect>
</Response>`;
}

export function buildTransferTwiml(
  forwardNumber: string,
  fallbackUrl: string,
  maxRingTime = 30,
  callerId?: string,
): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna-Neural">I'm connecting you now. Please hold.</Say>
  <Dial timeout="${maxRingTime}" action="${escapeXml(fallbackUrl)}" method="POST"${callerId ? ` callerId="${escapeXml(callerId)}"` : ""}>
    ${escapeXml(forwardNumber)}
  </Dial>
</Response>`;
}

export function buildVoicemailTwiml(
  businessName: string,
  recordingCallbackUrl: string,
  maxLength = 120,
): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna-Neural">Sorry, no one is available at ${escapeXml(businessName)} right now. Please leave a message after the beep and we'll get back to you as soon as possible.</Say>
  <Record maxLength="${maxLength}" action="${escapeXml(recordingCallbackUrl)}" recordingStatusCallback="${escapeXml(recordingCallbackUrl)}" recordingStatusCallbackMethod="POST" transcribe="true" transcribeCallback="${escapeXml(recordingCallbackUrl)}" playBeep="true" />
  <Say voice="Polly.Joanna-Neural">We didn't receive a message. Goodbye.</Say>
  <Hangup />
</Response>`;
}

export function buildEndCallTwiml(message: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna-Neural">${escapeXml(message)}</Say>
  <Hangup />
</Response>`;
}
