// server.js
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const RSSParser = require("rss-parser");
const fetch = require("node-fetch"); // or use global fetch on Node 18+
const bodyParser = require("body-parser");

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: "1mb" }));

const parser = new RSSParser();

/* Basic health and alerts (unchanged) */
app.get("/health", (req, res) => res.json({ ok: true }));

app.get("/alerts", async (req, res) => {
  try {
    const feed = await parser.parseURL("https://agriculture.einnews.com/country/uganda/rss");
    const alerts = feed.items.map(item => ({
      id: item.guid || item.link,
      title: item.title,
      summary: item.contentSnippet,
      content: item.contentSnippet,
      imageUrl: item.enclosure?.url || null,
      time: item.pubDate,
      category: "agriculture",
      severity: "info",
      region: "Uganda",
      source: { name: "EIN Presswire", url: item.link }
    }));
    res.json({ alerts });
  } catch (e) {
    console.error("Failed to fetch EIN Presswire:", e.message);
    res.json({ alerts: [] });
  }
});

/* -------------------------
   Hugging Face / Ask route
   ------------------------- */

const HF_KEY = process.env.HUGGINGFACE_API_KEY || "";
// Default prediction server URL: if you run your prediction server locally on port 4000
const PRED_SERVER = process.env.PREDICTION_SERVER_URL || "http://localhost:4000/predict";
const HF_MODEL = process.env.HF_MODEL || "google/flan-t5-small";
const HF_MAX_TOKENS = parseInt(process.env.HF_MAX_TOKENS || "300", 10);
const HF_RETRY_ATTEMPTS = parseInt(process.env.HF_RETRY_ATTEMPTS || "2", 10);

if (!HF_KEY) {
  console.warn("Warning: HUGGINGFACE_API_KEY is not set. /ask endpoint will still accept requests but HF calls will fail until you set it.");
}
if (!process.env.PREDICTION_SERVER_URL) {
  console.info(`PREDICTION_SERVER_URL not set; defaulting to ${PRED_SERVER}. If your prediction server is remote, set PREDICTION_SERVER_URL in .env.`);
}

function buildPrompt({ label, confidence, question, retrievedText }) {
  return `
You are a coffee agronomist assistant. Answer only about coffee plant health, pests, diseases, and agronomy.
Do NOT invent facts. If unsure, say you are unsure and recommend re-uploading a clearer photo or consulting a local expert.

Vision result:
- label: ${label}
- confidence: ${Math.round(confidence * 100)}%

User question:
${question || "(none)"}

${retrievedText ? `Context:\n${retrievedText}\n` : ""}

Provide:
1) A short diagnosis summary (1-2 sentences).
2) Up to 4 actionable steps grouped by Immediate / Short term / Long term (bullet list).
3) If confidence < 60%, include a clear suggestion to re-take photo or consult an expert.
4) Provide any sources or references (URLs) if available.

Return the answer as plain text.
`.trim();
}

async function callPredictionServer(imageUrl) {
  if (!PRED_SERVER) return null;
  try {
    const resp = await fetch(PRED_SERVER, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl }),
    });
    if (!resp.ok) {
      console.warn("Prediction server returned non-OK:", resp.status);
      return null;
    }
    const json = await resp.json();
    // Expect { label, confidence } from your prediction server
    return {
      label: json.label || "unknown",
      confidence: typeof json.confidence === "number" ? json.confidence : (parseFloat(json.confidence) || 0)
    };
  } catch (err) {
    console.warn("Prediction server error:", err.message || err);
    return null;
  }
}

async function callHuggingFace(prompt) {
  if (!HF_KEY) throw new Error("Hugging Face API key not configured");
  const url = `https://api-inference.huggingface.co/models/${HF_MODEL}`;
  const body = { inputs: prompt, parameters: { max_new_tokens: HF_MAX_TOKENS } };

  let lastErr = null;
  for (let attempt = 0; attempt <= HF_RETRY_ATTEMPTS; attempt++) {
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${HF_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const text = await resp.text();
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          return parsed[0]?.generated_text || parsed[0]?.text || String(parsed[0] || "");
        }
        return parsed.generated_text || parsed[0]?.generated_text || String(parsed);
      } catch {
        return text;
      }
    } catch (err) {
      lastErr = err;
      console.warn(`HF call attempt ${attempt} failed:`, err.message || err);
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }
  throw lastErr || new Error("Hugging Face inference failed");
}

function extractStepsFromText(text) {
  if (!text) return [];
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  return lines.slice(0, 8);
}

app.post("/ask", async (req, res) => {
  try {
    const { userId, imageUrl, question } = req.body || {};
    if (!imageUrl && !question) return res.status(400).json({ error: "imageUrl or question required" });

    // 1) Get vision prediction if image provided
    let prediction = { label: "unknown", confidence: 0 };
    if (imageUrl) {
      const pred = await callPredictionServer(imageUrl);
      if (pred) prediction = pred;
      else console.info("No prediction returned; continuing with LLM only.");
    }

    // 2) (Optional) RAG: fetch small context from your knowledge base (not implemented here)
    const retrievedText = "";

    // 3) Build prompt and call HF
    const prompt = buildPrompt({
      label: prediction?.label || "N/A",
      confidence: prediction?.confidence || 0,
      question: question || "",
      retrievedText,
    });

    let llmText = "";
    try {
      llmText = await callHuggingFace(prompt);
    } catch (hfErr) {
      console.error("Hugging Face call failed:", hfErr?.message || hfErr);
      llmText = "Sorry, I couldn't generate a full answer right now. Please try again later.";
    }

    // 4) Parse LLM output into advice steps
    const advice = extractStepsFromText(llmText);

    // 5) Build response
    const response = {
      jobId: Date.now().toString(),
      prediction,
      answer: llmText,
      advice,
      sources: [],
    };

    return res.json(response);
  } catch (err) {
    console.error("/ask error:", err);
    return res.status(500).json({ error: err.message || "server error" });
  }
});

/* Start server */
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
