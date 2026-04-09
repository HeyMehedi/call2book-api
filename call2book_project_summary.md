# 🧠 Call2Book.AI — Project Overview

## 🎯 Core Purpose

Call2Book.AI is an AI-powered voice automation system that handles inbound phone calls for service-based businesses (starting with plumbers).

Its goal is to:
- Capture every call
- Qualify the customer
- Either book a job, forward the call, or collect lead details

---

## 📞 High-Level Call Flow

1. Customer calls the business’s existing phone number
2. The call is forwarded to a managed voice number
3. The system receives the call and triggers a voice workflow
4. The call is handled by an AI voice agent
5. The AI:
   - Greets the caller
   - Understands intent (emergency, booking, inquiry)
   - Collects key details (name, phone, address, issue)
6. Based on logic:
   - Urgent → transfer call to business
   - Standard → book appointment or callback
   - No answer → voicemail + notification
7. All interactions are logged for tracking and follow-up

---

## 🧩 System Components

### 1. Voice Infrastructure
- Receives inbound calls
- Routes calls into the system
- Executes call instructions such as:
  - speaking to the caller
  - collecting input
  - transferring calls
  - recording messages

---

### 2. Voice AI Layer

Responsible for real-time conversation:
- Speech-to-text (understanding caller speech)
- Text-to-speech (responding naturally)
- Conversation flow management
- Intent detection
- Data extraction

---

### 3. AI Agent Logic

The AI follows structured behavior.

#### Responsibilities:
- Identify caller intent:
  - Emergency
  - Booking
  - Inquiry
- Collect required information step-by-step
- Keep responses short and natural
- Trigger system actions

#### Example Internal State:

```json
{
  "intent": "emergency",
  "service_type": "burst_pipe",
  "customer_name": "John",
  "phone": "+15550001111",
  "address": "12 Main St",
  "preferred_time": "ASAP",
  "next_action": "transfer_call"
}
```

---

### 4. Backend Logic

Handles:
- Call processing
- Business rules
- Data storage
- Execution of actions

#### Example Actions:
- Check availability
- Create booking
- Save lead details
- Transfer call
- Send confirmation notification

---

## 🗄️ Core Data Models

### Business
- id
- name
- timezone
- status

### Phone Numbers
- business_id
- original_number
- system_number

### Calls
- call_id
- from_number
- to_number
- status
- duration
- recording_url

### Leads
- customer_name
- phone
- address
- service_type
- urgency

### Voicemails
- recording_url
- transcription

### Routing Rules
- forward_number
- fallback_number
- voicemail_enabled

### Business Hours
- day_of_week
- open/close time

---

## ⚙️ Call Decision Logic

- If emergency and within working hours → transfer immediately
- If standard request → collect details and schedule booking or callback
- If after hours → collect details and notify for follow-up
- If transfer fails → fallback or voicemail

---

## 🚀 MVP Scope

- Call forwarding into system
- AI-based conversation handling
- Call transfer capability
- Voicemail fallback
- Notification system
- Call logging

---

## 🧠 Long-Term Vision

- Real-time booking integration
- Multi-language support
- AI-driven upselling
- Automated follow-ups
- Analytics and conversion tracking

---

## 🏁 One-Line Summary

Call2Book.AI is a voice-first AI system that answers, qualifies, and converts inbound service calls into booked jobs automatically.

