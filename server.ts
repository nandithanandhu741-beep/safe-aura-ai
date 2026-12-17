import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import twilio from "twilio";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
app.use(express.json());

// Initialize server-side Gemini client securely
let aiClient: GoogleGenAI | null = null;
try {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    aiClient = new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
    console.log("Secure Gemini client loaded successfully on the server.");
  } else {
    console.warn("GEMINI_API_KEY environment variable is not defined.");
  }
} catch (e) {
  console.error("Error initializing Gemini client:", e);
}

// Resilient wrapper helper with exponential backoff, retries, and multi-model fallbacks (503 and 429 recovery)
async function generateContentWithRetry(
  params: {
    model: string;
    contents: any;
    config?: any;
  },
  maxRetries = 3,
  initialDelay = 1000
): Promise<any> {
  if (!aiClient) {
    throw new Error("Gemini AI service is not initialized on the server. Please verify GEMINI_API_KEY is configured in Settings > Secrets.");
  }

  let delay = initialDelay;
  // A robust sequence of valid, responsive and high-quota models to try
  const modelsToTry = [
    params.model === "gemini-3.5-flash" ? "gemini-3.1-flash-lite" : params.model,
    "gemini-3.1-flash-lite",
    "gemini-flash-latest",
    "gemini-3.5-flash"
  ].filter((v, i, a) => a.indexOf(v) === i); // deduplicate to guarantee clean traversal
  
  for (let modelIndex = 0; modelIndex < modelsToTry.length; modelIndex++) {
    const currentModel = modelsToTry[modelIndex];
    const attempts = modelIndex === 0 ? maxRetries : 1; // Perform robust retries for the primary model, and 1 direct try for fallback models

    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        console.log(`[Gemini Request] Model: ${currentModel}, Attempt: ${attempt}/${attempts}`);
        const response = await aiClient.models.generateContent({
          ...params,
          model: currentModel
        });
        return response;
      } catch (error: any) {
        console.error(`[Gemini Error] Model: ${currentModel}, Attempt: ${attempt} failed:`, error.message || error);
        
        const isTemporary = 
          error.status === 503 || 
          error.status === 429 || 
          error.statusCode === 503 || 
          error.statusCode === 429 || 
          (error.message && (
            error.message.includes("503") || 
            error.message.includes("429") || 
            error.message.includes("high demand") || 
            error.message.includes("temporary") || 
            error.message.includes("quota") ||
            error.message.includes("UNAVAILABLE") ||
            error.message.includes("RESOURCE_EXHAUSTED")
          )) ||
          (error.error && (
            error.error.code === 503 ||
            error.error.code === 429 ||
            error.error.status === "UNAVAILABLE" ||
            error.error.status === "RESOURCE_EXHAUSTED"
          ));

        const isQuotaOrHighDemand = 
          error.status === 503 || 
          error.status === 429 ||
          error.statusCode === 503 || 
          error.statusCode === 429 || 
          (error.message && (
            error.message.includes("503") || 
            error.message.includes("429") || 
            error.message.includes("high demand") || 
            error.message.includes("temporary") || 
            error.message.includes("quota") ||
            error.message.includes("UNAVAILABLE") ||
            error.message.includes("RESOURCE_EXHAUSTED")
          )) ||
          (error.error && (
            error.error.code === 503 ||
            error.error.code === 429 ||
            error.error.status === "UNAVAILABLE" ||
            error.error.status === "RESOURCE_EXHAUSTED"
          ));

        // If the error is high demand / 503 or quota limits, and we have fallback models left, switch immediately to prevent browser timeouts
        if (isQuotaOrHighDemand && modelIndex < modelsToTry.length - 1) {
          console.warn(`Model ${currentModel} returned 503/429. Switching immediately to fallback model ${modelsToTry[modelIndex + 1]}...`);
          break; // Breaks out of the attempts loop, moving to the next model in modelsToTry
        }

        if (attempt === attempts) {
          if (modelIndex < modelsToTry.length - 1) {
            console.warn(`Switching from ${currentModel} to fallback model ${modelsToTry[modelIndex + 1]} due to persistent errors.`);
            break; // Move to the next fallback model in the list
          } else {
            throw error; // All retry attempts and fallback models exhausted. Throw final error.
          }
        }

        if (isTemporary) {
          console.warn(`Temporary high-demand or quota error detected. Retrying in ${delay}ms...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
          delay *= 1.5; // Exponential backoff scaling
        } else {
          // If it is a hard error, try to switch models immediately rather than doing useless retries
          if (modelIndex < modelsToTry.length - 1) {
            console.warn(`Urgent fallback transition to model ${modelsToTry[modelIndex + 1]}...`);
            break; 
          } else {
            throw error;
          }
        }
      }
    }
  }
}

// 1. Gemini Chat proxy endpoint
app.post("/api/gemini/chat", async (req, res) => {
  const { message, history } = req.body;
  if (!message) {
    return res.status(400).json({ error: "Message is required" });
  }

  if (!aiClient) {
    return res.status(503).json({ error: "Gemini AI service is not initialized on the server. Please verify GEMINI_API_KEY is configured in Settings > Secrets." });
  }

  try {
    const formattedHistory = (history || []).map((h: any) => ({
      role: h.role === 'user' ? 'user' : 'model',
      parts: [{ text: h.content }]
    }));

    const response = await generateContentWithRetry({
      model: "gemini-3.1-flash-lite",
      contents: [
        ...formattedHistory,
        { parts: [{ text: message }] }
      ],
      config: {
        systemInstruction: "You are SafeAura AI, a dedicated personal safety and security assistant. Your single focus is to keep users safe by offering actionable, practical, empathetic, and professional advice. Always prioritize immediate human life and physical safety. Guide user proactively on: personal safety measures, emergency preparedness, natural disaster survival instructions, crisis management, first aid guidance, smart neighborhood safety protocols, and safe travelling check-ins. If the user presents emergency keywords or a high-risk scenario, clearly guide them to immediately secure their physical location, utilize local emergency dialing services (like 911/112/100) or tap SafeAura's primary SOS emergency contact beacons. Be precise, highly structured, encouraging, and maintain an authoritative, calm demeanor.",
        temperature: 0.7,
      },
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Gemini Chat Proxy API Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate safety companion response." });
  }
});

// 2. Gemini Route proxy endpoint
app.post("/api/gemini/route", async (req, res) => {
  const { currentLocation, destination } = req.body;
  if (!currentLocation || !destination) {
    return res.status(400).json({ error: "currentLocation and destination are required" });
  }

  if (!aiClient) {
    return res.status(503).json({ error: "Gemini AI service is not initialized." });
  }

  try {
    const response = await generateContentWithRetry({
      model: "gemini-3.1-flash-lite",
      contents: `Suggest a safe walking/driving route from my current location (${currentLocation.lat}, ${currentLocation.lng}) to ${destination}. Consider crime data, lighting conditions, and crowd density in your analysis.`,
      config: {
        systemInstruction: "You are a safety expert. Provide a safe route suggestion. Return a JSON object with 'routeDescription', 'safetyTips', and 'estimatedSafetyScore' (1-100). Be specific about avoiding poorly lit areas or high-crime zones if known, otherwise give general safety-first routing advice.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            routeDescription: { type: Type.STRING },
            safetyTips: { type: Type.ARRAY, items: { type: Type.STRING } },
            estimatedSafetyScore: { type: Type.NUMBER }
          },
          required: ["routeDescription", "safetyTips", "estimatedSafetyScore"]
        }
      }
    });
    res.json(JSON.parse(response.text || "{}"));
  } catch (error: any) {
    console.error("Gemini Route API Error:", error);
    res.status(500).json({ error: error.message || "Route synthesis failed" });
  }
});

// 3. Gemini Analyze proxy endpoint
app.post("/api/gemini/analyze", async (req, res) => {
  const { imageData, audioTranscript } = req.body;

  if (!aiClient) {
    return res.status(503).json({ error: "Gemini AI service is not initialized." });
  }

  try {
    const parts: any[] = [{ text: "Analyze the current environment for safety risks. Look for suspicious behavior, poor lighting, or dangerous surroundings." }];
    if (imageData) {
      parts.push({
        inlineData: {
          mimeType: "image/jpeg",
          data: imageData
        }
      });
    }
    if (audioTranscript) {
      parts.push({ text: `Audio context: ${audioTranscript}` });
    }

    const response = await generateContentWithRetry({
      model: "gemini-3.1-flash-lite",
      contents: { parts },
      config: {
        systemInstruction: "You are a real-time safety monitor. Analyze the provided visual/audio data. Return a JSON object with 'riskLevel' (Low, Medium, High), 'detectedThreats' (array), and 'immediateAdvice'.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            riskLevel: { type: Type.STRING, enum: ["Low", "Medium", "High"] },
            detectedThreats: { type: Type.ARRAY, items: { type: Type.STRING } },
            immediateAdvice: { type: Type.STRING }
          },
          required: ["riskLevel", "detectedThreats", "immediateAdvice"]
        }
      }
    });
    res.json(JSON.parse(response.text || "{}"));
  } catch (error: any) {
    console.error("Gemini Analyze API Error:", error);
    res.status(500).json({ error: error.message || "Neural scanner failed" });
  }
});

// 4. Gemini Anomalies proxy endpoint
app.post("/api/gemini/anomalies", async (req, res) => {
  const { userLogs } = req.body;

  if (!aiClient) {
    return res.status(503).json({ error: "Gemini AI service is not initialized." });
  }

  try {
    const response = await generateContentWithRetry({
      model: "gemini-3.1-flash-lite",
      contents: `Analyze these user safety logs for unusual patterns or potential future risks: ${JSON.stringify(userLogs)}`,
      config: {
        systemInstruction: "Analyze user behavior patterns. If you detect an anomaly or a trend leading to risk, provide a proactive alert. Return a JSON object with 'hasAlert' (boolean), 'alertMessage', and 'preventionTips'.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            hasAlert: { type: Type.BOOLEAN },
            alertMessage: { type: Type.STRING },
            preventionTips: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["hasAlert", "alertMessage", "preventionTips"]
        }
      }
    });
    res.json(JSON.parse(response.text || "{}"));
  } catch (error: any) {
    console.error("Gemini Anomalies API Error:", error);
    res.status(500).json({ error: error.message || "Anomaly detection failed" });
  }
});

// 5. Gemini Decoy proxy endpoint
app.post("/api/gemini/decoy", async (req, res) => {
  const { callerName, situation } = req.body;

  if (!aiClient) {
    return res.status(503).json({ error: "Gemini AI service is not initialized." });
  }

  try {
    const response = await generateContentWithRetry({
      model: "gemini-3.1-flash-lite",
      contents: `Generate a short list of 5-7 lines of dialogue for a decoy phone call from "${callerName}". The goal is to make it sound like a real person talking to the user to help them exit a potentially unsafe or uncomfortable situation. 
      Current situation context: ${situation || "general"}.
      Provide lines that sound natural, like: "Hey, where are you?", "Are you coming home soon?", "I'm waiting for you at the entrance", etc.`,
      config: {
        systemInstruction: "You are a decoy dialogue generator. Return a JSON object with a 'script' array of strings. Each string is a single line of speech. Keep lines natural and conversational.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            script: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["script"]
        }
      }
    });
    res.json(JSON.parse(response.text || "{}"));
  } catch (error: any) {
    console.error("Gemini Decoy API Error:", error);
    res.status(500).json({ error: error.message || "Decoy dialogue generation failed" });
  }
});

const PORT = 3000;

// Twilio Client (Lazy Init)
let twilioClient: any = null;
let isTwilioConfigured = true;

function getTwilio() {
  if (twilioClient) return twilioClient;
  
  // Handle potential typo 'WILIO' from user and trim whitespace
  let sid = (process.env.TWILIO_ACCOUNT_SID || process.env.WILIO_ACCOUNT_SID)?.trim();
  let token = (process.env.TWILIO_AUTH_TOKEN || process.env.WILIO_AUTH_TOKEN)?.trim();
  
  // Strip accidental quotes and deep whitespace
  const sanitize = (str: string | undefined) => {
    if (!str) return str;
    let val = str.trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1).trim();
    }
    return val.replace(/\s+/g, '');
  };

  sid = sanitize(sid);
  token = sanitize(token);

  if (!sid || !token || sid === "YOUR_TWILIO_ACCOUNT_SID" || token === "YOUR_TWILIO_AUTH_TOKEN") {
    isTwilioConfigured = false;
    return null;
  }
  
  if (!sid.startsWith('AC')) {
    isTwilioConfigured = false;
    return null;
  }

  try {
    twilioClient = twilio(sid, token);
    isTwilioConfigured = true;
    return twilioClient;
  } catch (e) {
    isTwilioConfigured = false;
    return null;
  }
}

// Rate limiting (in-memory for demo)
const lastTriggered = new Map<string, number>();
const RATE_LIMIT_MS = 60000; // 1 minute

// Helper to map Twilio errors
const mapTwilioError = (e: any, type: string, phone: string) => {
  console.error(`Twilio Error (${type} to ${phone}):`, e);
  const msg = e.message || "";
  
  if (e.code === 21608 || msg.toLowerCase().includes('unverified')) {
    return {
      message: `Trial Account Limit: The number ${phone} is NOT verified. You must verify it in your Twilio Console (twilio.com/user/account/phone-numbers/verified) or use the direct dial buttons below.`,
      isTrialLimit: true
    };
  }
  if (e.code === 21211) return { message: "The number is invalid or doesn't support calls/texts." };
  if (e.code === 21408) return { message: "Twilio account doesn't have permission to call this region." };
  if (e.code === 20003) return { message: "Twilio balance exhausted (Insufficient funds)" };
  if (e.code === 63018 || msg.toLowerCase().includes('channel')) {
    return { 
      message: "WhatsApp: Number not configured or sandbox not joined. Ensure your From number is registered for WhatsApp.",
      isTrialLimit: true 
    };
  }
  if (e.code === 30007) return { message: "Message filtered by carrier (Carrier block)" };
  
  return { message: msg || "Unknown Twilio error" };
};

// SOS API Endpoint
app.post("/api/sos", async (req, res) => {
  const { contacts, location, userEmail, userName, customMessage, userId } = req.body;
  
  // Rate limit check
  if (userId) {
    const now = Date.now();
    const last = lastTriggered.get(userId) || 0;
    if (now - last < RATE_LIMIT_MS) {
      const waitSec = Math.ceil((RATE_LIMIT_MS - (now - last)) / 1000);
      return res.status(429).json({ error: `Please wait ${waitSec} seconds before triggering SOS again.` });
    }
    lastTriggered.set(userId, now);
  }

  let mapsLink = "";
  if (location && typeof location.lat === 'number' && typeof location.lng === 'number') {
    mapsLink = `https://maps.google.com/?q=${location.lat},${location.lng}`;
  }
  
  const displayName = userName || userEmail || "a user";
  let message = customMessage;
  if (!message) {
    if (mapsLink) {
      message = `🚨 EMERGENCY ALERT FROM ${displayName}! 🚨\nI am in DANGER and need HELP immediately.\nMy live location: ${mapsLink}\nPlease respond now!`;
    } else {
      message = `🚨 EMERGENCY ALERT FROM ${displayName}! 🚨\nI am in DANGER and need HELP immediately! (Live location unavailable)`;
    }
  }

  try {
    const client = getTwilio();
    if (!client) {
      return res.status(401).json({ 
        error: "Twilio credentials missing. Please set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in the Secrets panel.",
        isUnconfigured: true 
      });
    }

    let from = (process.env.TWILIO_PHONE_NUMBER || process.env.WILIO_PHONE_NUMBER)?.trim();
    
    // Strip quotes and whitespace
    if (from) {
      if ((from.startsWith('"') && from.endsWith('"')) || (from.startsWith("'") && from.endsWith("'"))) {
        from = from.slice(1, -1).trim();
      }
      from = from.replace(/\s+/g, '');
    }

    if (!from || from === "YOUR_TWILIO_PHONE_NUMBER") {
      return res.status(401).json({ 
        error: "TWILIO_PHONE_NUMBER is missing or invalid in the Secrets panel.",
        isUnconfigured: true 
      });
    }

    console.log(`SOS Alert Triggered using Twilio number: ${from.substring(0, 3)}...${from.substring(from.length - 4)}`);

    // 1. Validate and deduplicate numbers
    const uniqueContacts = Array.from(new Map(contacts.map((c: any) => [c.phone.replace(/\s+/g, ''), c])).values());
    
    const results: any[] = [];
    const fromWhatsApp = process.env.TWILIO_WHATSAPP_NUMBER || from;

      const processContact = async (contact: any) => {
        const originalPhone = contact.phone.trim();
        let phone = originalPhone.replace(/\s+/g, '');
        
        // Auto-fix: if doesn't start with +, add it (assuming India +91 if 10 digits and not starting with 0)
        if (!phone.startsWith('+')) {
          if (phone.length === 10) phone = '+91' + phone;
          else phone = '+' + phone;
        }
        
        console.log(`Processing contact: ${contact.name || phone}, normalized: ${phone}`);

        // Basic E.164 validation
        if (phone.length < 10 || !phone.match(/^\+[1-9]\d{1,14}$/)) {
          results.push({ type: 'call', to: originalPhone, status: 'error', message: 'Invalid phone format. Must be like +919876543210' });
          results.push({ type: 'sms', to: originalPhone, status: 'error', message: 'Invalid phone format' });
          return;
        }

        // 1. Emergency Call
        const callPromise = (async () => {
          try {
            const voiceName = displayName.replace(/[^\w\s]/gi, ''); // Safe name for voice
            await client.calls.create({
              twiml: `<Response><Say voice="alice">Emergency alert from SafeAura. Your contact, ${voiceName}, is in danger and needs help immediately. Their precise location link was sent to you via S M S and WhatsApp. Please check your messages and take action now. I repeat, ${voiceName} needs help.</Say></Response>`,
              to: phone,
              from: from,
            });
            results.push({ type: 'call', to: phone, status: 'success' });
          } catch (e: any) {
            const mapped = mapTwilioError(e, 'Call', phone);
            results.push({ type: 'call', to: phone, status: 'error', ...mapped });
          }
        })();

        // 2. SMS Alert
        const smsPromise = (async () => {
          try {
            await client.messages.create({
              body: message,
              to: phone,
              from: from,
            });
            results.push({ type: 'sms', to: phone, status: 'success' });
          } catch (e: any) {
            const mapped = mapTwilioError(e, 'SMS', phone);
            results.push({ type: 'sms', to: phone, status: 'error', ...mapped });
          }
        })();

        // 3. WhatsApp Alert
        const whatsappPromise = (async () => {
          const rawWaFrom = (process.env.TWILIO_WHATSAPP_NUMBER)?.trim();
          if (!rawWaFrom || rawWaFrom === "YOUR_TWILIO_WHATSAPP_NUMBER") {
            results.push({ 
              type: 'whatsapp', 
              to: phone, 
              status: 'error', 
              message: "TWILIO_WHATSAPP_NUMBER is not configured in the Secrets panel." 
            });
            return;
          }

          try {
            const waFrom = rawWaFrom.startsWith('whatsapp:') ? rawWaFrom : `whatsapp:${rawWaFrom.replace(/\s+/g, '')}`;
            const waTo = phone.startsWith('whatsapp:') ? phone : `whatsapp:${phone}`;
            
            await client.messages.create({
              body: message,
              to: waTo,
              from: waFrom,
            });
            results.push({ type: 'whatsapp', to: phone, status: 'success' });
          } catch (e: any) {
            const mapped = mapTwilioError(e, 'WhatsApp', phone);
            results.push({ type: 'whatsapp', to: phone, status: 'error', ...mapped });
          }
        })();

        await Promise.allSettled([callPromise, smsPromise, whatsappPromise]);
      };

    // Process all contacts simultaneously
    await Promise.all(uniqueContacts.map(processContact));

    res.json({ status: "ok", results });
  } catch (error: any) {
    console.error("SOS Error:", error);
    res.status(error.statusCode || 500).json({ error: error.message });
  }
});

// SOS Call Only Endpoint (as requested)
app.post("/api/sos-call", async (req, res) => {
  const { contacts } = req.body;
  // Fallback to user's provided contacts if body is empty
  const targetContacts = contacts || ["+919876543210", "+918888888888"];

  try {
    const client = getTwilio();
    if (!client) {
      return res.status(401).json({ 
        error: "Twilio credentials missing. Please set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in the Secrets panel.",
        isUnconfigured: true 
      });
    }

    let from = (process.env.TWILIO_PHONE_NUMBER || process.env.WILIO_PHONE_NUMBER)?.trim();

    // Strip quotes and whitespace
    if (from) {
      if ((from.startsWith('"') && from.endsWith('"')) || (from.startsWith("'") && from.endsWith("'"))) {
        from = from.slice(1, -1).trim();
      }
      from = from.replace(/\s+/g, '');
    }

    if (!from || from === "YOUR_TWILIO_PHONE_NUMBER") {
      return res.status(401).json({ 
        error: "TWILIO_PHONE_NUMBER is missing or invalid in the Secrets panel.",
        isUnconfigured: true 
      });
    }

    // Deduplicate numbers
    const uniqueNumbers = Array.from(new Set(targetContacts.map((n: any) => (typeof n === 'string' ? n : n.phone).trim().replace(/\s+/g, ''))));

    const results: any[] = [];
    
    const processCall = async (phone: string) => {
      try {
        // Basic E.164 validation
        if (!phone.startsWith('+') || phone.length < 10) {
          results.push({ type: 'call', to: phone, status: 'error', message: 'Invalid E.164 format' });
          return;
        }

        await client.calls.create({
          to: phone,
          from: from,
          url: "http://demo.twilio.com/docs/voice.xml"
        });
        results.push({ type: 'call', to: phone, status: 'success' });
      } catch (e: any) {
        results.push({ type: 'call', to: phone, status: 'error', message: mapTwilioError(e, 'Call', phone) });
      }
    };

    await Promise.all(uniqueNumbers.map(processCall));
    res.json({ status: "ok", results });
  } catch (error: any) {
    console.error("SOS Call Error:", error);
    res.status(error.statusCode || 500).json({ error: error.message });
  }
});

// Register API Endpoint
app.post("/api/register", async (req, res) => {
  const { name, email, password } = req.body;

  if (name && email && password && email.includes("@") && password.length >= 6) {
    res.json({ 
      status: "ok", 
      message: "User registered successfully" 
    });
  } else {
    res.status(400).json({ error: "Invalid registration data" });
  }
});

// Login API Endpoint
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;

  if (email && password && email.includes("@") && password.length >= 6) {
    res.json({ 
      status: "ok", 
      token: "mock-jwt-token-" + Date.now(),
      user: { email, displayName: email.split("@")[0] }
    });
  } else {
    res.status(401).json({ error: "Invalid email or password" });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
