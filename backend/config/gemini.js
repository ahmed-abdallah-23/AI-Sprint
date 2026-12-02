const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = () => process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Calls Gemini and retries. `json: true` asks for a JSON response and parses it.
// Returns null (never throws) when every attempt fails, so callers can use a fallback.
async function generate(prompt, { json = false, retries = 3 } = {}) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL(),
        contents: prompt,
        config: json ? { responseMimeType: 'application/json' } : undefined,
      });
      const text = response.text;
      if (!text) throw new Error('Empty AI response');
      return json ? JSON.parse(text.replace(/```json|```/g, '').trim()) : text.trim();
    } catch (err) {
      console.error(`AI attempt ${attempt}/${retries} failed:`, err.message);
      if (attempt < retries) await wait(2000);
    }
  }
  return null;
}

module.exports = { generate };
