export async function getSafetyAdvice(message: string, history: { role: string, content: string }[]): Promise<string> {
  try {
    const response = await fetch("/api/gemini/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Server responded with status ${response.status}`);
    }

    const data = await response.json();
    return data.text || "I was unable to synthesize a protective strategy. Please remain vigilant.";
  } catch (error: any) {
    console.error("getSafetyAdvice Error:", error);
    throw new Error(error.message || "Unable to reach the safety analysis engine. Please check your connectivity.");
  }
}

export async function getSafeRoute(currentLocation: { lat: number, lng: number }, destination: string) {
  try {
    const response = await fetch("/api/gemini/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentLocation, destination }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Server responded with status ${response.status}`);
    }

    return await response.json();
  } catch (error: any) {
    console.error("getSafeRoute Error:", error);
    throw new Error(error.message || "Failed to synthesize safe paths. Please stick to main routes.");
  }
}

export async function analyzeEnvironment(imageData?: string, audioTranscript?: string) {
  try {
    const response = await fetch("/api/gemini/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageData, audioTranscript }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Server responded with status ${response.status}`);
    }

    return await response.json();
  } catch (error: any) {
    console.error("analyzeEnvironment Error:", error);
    throw new Error(error.message || "Environment scanner offline. Stay alert.");
  }
}

export async function detectAnomalies(userLogs: any[]) {
  try {
    const response = await fetch("/api/gemini/anomalies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userLogs }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Server responded with status ${response.status}`);
    }

    return await response.json();
  } catch (error: any) {
    console.error("detectAnomalies Error:", error);
    throw new Error(error.message || "Anomaly analysis offline.");
  }
}

export async function generateDecoyDialogue(callerName: string, situation: string = "general") {
  try {
    const response = await fetch("/api/gemini/decoy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ callerName, situation }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Server responded with status ${response.status}`);
    }

    return await response.json();
  } catch (error: any) {
    console.error("generateDecoyDialogue Error:", error);
    throw new Error(error.message || "Failed to load audio dialogue decoy script.");
  }
}

