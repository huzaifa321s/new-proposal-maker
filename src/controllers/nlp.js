// src/controllers/nlp.js
import axios from "axios";

const GROQ_API = "https://api.groq.com/openai/v1/chat/completions";

/**
 * extractBusinessInfo – IT & Digital Services Proposal Maker
 * Returns structured JSON with recommended services + count
 */
export async function extractBusinessInfo(polishedText) {
  const GROQ_KEY = process.env.GROQ_API_KEY;

  if (!GROQ_KEY) {
    console.warn("Warning: GROQ_API_KEY missing. Skipping extraction.");
    return { error: "GROQ_API_KEY missing" };
  }

const prompt = `
You are a senior proposal strategist for a full-stack digital agency.
Our services include:

**Web Development:**
- WordPress (themes, plugins, SEO, blogs, business sites)
- Shopify (e-commerce stores, themes, apps, payments)
- Custom Web Development (HTML, CSS, JavaScript – static sites, landing pages, front-end only)

**Digital Services:**
- Content Writing (blogs, product descriptions, SEO content)
- Digital Marketing (Google Ads, SEO, email campaigns)
- Social Media Management (Instagram, Facebook, TikTok – posting, growth)
- Video Editing (shorts, reels, ads, product videos)

Analyze the transcript and return ONLY a pure JSON object. No markdown, no explanations.

If the transcript does **not contain any business-related information**, respond with:
{
  "info": "The transcript does not appear to contain business-related information, so no proposal insights could be extracted."
}


Otherwise, return a JSON object with the following structure:

{
  "business_details": "Detailed description of the business, including what they do, how they operate, and any relevant context from the transcript. Avoid vague summaries.",
  "business_type": "e.g., Local Cafe, E-commerce Brand, Startup SaaS",
  "goals": "Main objectives",
  "target_audience": "Customer profile",
  "technology_preferences": ["Any tech mentioned"],
  "pain_points": "Key challenges",
  "recommended_services": [
    "Select 1–5 matching services from our list above. Be specific: e.g., 'Shopify E-commerce Store', 'WordPress Blog Setup', 'Instagram Reels Video Editing'"
  ],
  "num_services": "Integer: length of recommended_services array (1–5)",
  "proposed_solution": "This must be based entirely on the business_details. Do not invent unrelated strategies.\\n\\nExact format:\\nCore Problem Identification: [2 sentences max].\\n\\nA 5-Point Actionable Solution Plan:\\n1. [Step]\\n2. [Step]\\n3. [Step]\\n4. [Step]\\n5. [Step]\\n\\nRecommended Development Platforms & Tech Stack: [3–4 items: e.g., Shopify, Klaviyo, Canva]"
}

Rules:
- Only generate proposed_solution if business_details are present and meaningful
- proposed_solution must directly address the business context and recommended_services
- num_services = recommended_services.length
- Keep JSON clean and parseable

Transcript:
${polishedText}
`;



  const headers = {
    Authorization: `Bearer ${GROQ_KEY}`,
    "Content-Type": "application/json",
  };

  const body = {
    model: "openai/gpt-oss-120b",
    messages: [{ role: "user", content: prompt }],
    temperature: 0.2,
    max_tokens: 1800,
  };

  try {
    const resp = await axios.post(GROQ_API, body, { headers, timeout: 60000 });
    let raw = resp.data?.choices?.[0]?.message?.content || "";

    raw = raw
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .replace(/^[\s\n]*|[\s\n]*$/g, "")
      .trim();

    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    let jsonStr = raw;
    if (start !== -1 && end !== -1 && end > start) {
      jsonStr = raw.slice(start, end + 1);
    }

    try {
      return JSON.parse(jsonStr);
    } catch (err) {
      console.warn("Primary parse failed:", err.message);
      const fallback = jsonStr.replace(/[\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
      try {
        return JSON.parse(fallback);
      } catch (e2) {
        console.error("Fallback failed:", e2.message);
        return { error: "Invalid JSON", raw, attempted: jsonStr };
      }
    }
  } catch (err) {
    console.error("Groq error:", err.response?.data || err.message);
    return { error: "Request failed", details: err.message };
  }
}