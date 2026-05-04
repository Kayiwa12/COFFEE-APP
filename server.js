// server.js
// Local-only Coffee KB server
// Usage:
// 1) npm install express cors body-parser dotenv
// 2) Create kb.json in the same folder (sample below)
// 3) node server.js
require("dotenv").config();
const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: "10mb" }));

const PORT = process.env.PORT || 4000;
const KB_PATH = path.join(__dirname, "kb.json");
const LOG_PATH = path.join(__dirname, "kb_interactions.log");

function log(obj) {
  try {
    const line = JSON.stringify(Object.assign({ ts: new Date().toISOString() }, obj));
    fs.appendFileSync(LOG_PATH, line + "\n");
  } catch (e) {}
}

/* ---------------------------
   Load KB
   --------------------------- */
let KB = [];
function loadKB() {
  try {
    const raw = fs.readFileSync(KB_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("kb.json must be an array");
    KB = parsed.map((entry, idx) => {
      // normalize triggers and prepare variants
      const triggers = (entry.triggers || []).map(t => String(t).toLowerCase());
      const variants = entry.answer_variants && Array.isArray(entry.answer_variants)
        ? entry.answer_variants
        : [String(entry.answer || "")];
      return {
        id: entry.id || `kb_${idx}`,
        triggers,
        variants,
        tags: entry.tags || []
      };
    });
    console.log(`Loaded KB with ${KB.length} entries`);
    log({ type: "kb_load", count: KB.length });
  } catch (err) {
    console.error("Failed to load KB:", err.message || err);
    log({ type: "kb_load_error", error: err.message || String(err) });
    KB = [];
  }
}
loadKB();

/* ---------------------------
   Tokenize and scoring helpers
   --------------------------- */
function tokenize(text) {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function scoreEntry(questionTokens, entry) {
  // Score by trigger substring matches and token overlap
  const q = questionTokens.join(" ");
  let score = 0;
  for (const t of entry.triggers) {
    if (q.includes(t)) score += 20; // strong boost for trigger match
  }
  // token overlap
  const entryText = entry.triggers.join(" ") + " " + entry.variants.join(" ");
  const entryTokens = new Set(tokenize(entryText));
  for (const qt of questionTokens) {
    if (entryTokens.has(qt)) score += 1;
  }
  // small length penalty to prefer concise entries
  score -= (entry.variants[0].length || 0) / 1000;
  return score;
}

function findBestMatches(question, maxResults = 3) {
  const qTokens = tokenize(question);
  const scored = KB.map(e => ({ entry: e, score: scoreEntry(qTokens, e) }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxResults).filter(s => s.score > 0);
}

/* ---------------------------
   Answer selection and variation
   --------------------------- */
function pickVariant(entry) {
  // pick a random variant to vary style
  const variants = entry.variants;
  if (!variants || variants.length === 0) return "";
  const idx = Math.floor(Math.random() * variants.length);
  return variants[idx];
}

function buildFallbackAnswer(question, matches) {
  // Compose a helpful fallback by combining top matches and giving practical steps
  if (!matches || matches.length === 0) {
    return "I don't have an exact match in the local KB. Try describing the symptom, crop stage, and recent weather. Immediate steps: isolate affected plants, remove heavily infected material, improve airflow, and consult local extension for treatment.";
  }
  const parts = matches.map(m => pickVariant(m.entry));
  // vary composition: sometimes numbered, sometimes paragraph
  if (Math.random() < 0.5) {
    // numbered combined steps
    const steps = parts
      .map((p, i) => `${i + 1}. ${p.replace(/\n/g, " ")}`)
      .join("\n");
    return `Related guidance:\n${steps}\nIf you need more detail, describe the symptom, location, and crop stage.`;
  } else {
    // paragraph with related notes
    return `Related notes:\n- ${parts.join("\n- ")}\nFor tailored advice, share photos and crop stage.`;
  }
}

/* ---------------------------
   Endpoints
   --------------------------- */
app.get("/health", (req, res) => {
  res.json({ ok: true, kb_entries: KB.length });
});

app.post("/ask", (req, res) => {
  try {
    const question = req.body && req.body.question ? String(req.body.question).trim() : "";
    if (!question) return res.status(400).json({ error: "question required" });

    // Basic scope filter: keep answers coffee-related
    const nonCoffee = ["programming", "history", "math", "medicine", "law", "sports", "finance"];
    const qLower = question.toLowerCase();
    if (nonCoffee.some(k => qLower.includes(k))) {
      const msg = "I focus on coffee-related questions (agronomy, processing, roasting, brewing, storage). Try asking about pruning, pests, roasting, or brewing.";
      log({ type: "ask_non_coffee", question });
      return res.json({ jobId: Date.now().toString(), answer: msg, source: "local" });
    }

    const matches = findBestMatches(question, 3);
    if (matches.length === 0) {
      const fallback = buildFallbackAnswer(question, []);
      log({ type: "ask_no_match", question });
      return res.json({ jobId: Date.now().toString(), answer: fallback, source: "local" });
    }

    // If top match is clearly best, return a single variant; otherwise combine
    const top = matches[0];
    const second = matches[1];
    let answerText = "";
    if (second && Math.abs(top.score - second.score) < 6) {
      // combine top two
      answerText = buildFallbackAnswer(question, [top, second]);
    } else {
      answerText = pickVariant(top.entry);
    }

    log({ type: "ask_success", question, topId: top.entry.id, score: top.score });
    return res.json({ jobId: Date.now().toString(), answer: answerText, source: "local", matched: top.entry.id });
  } catch (err) {
    log({ type: "ask_error", error: (err && err.message) || String(err) });
    return res.status(500).json({ error: "server error", details: (err && err.message) || String(err) });
  }
});

/* Admin endpoint to reload KB without restarting */
app.post("/reload-kb", (req, res) => {
  try {
    loadKB();
    return res.json({ ok: true, kb_count: KB.length });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

/* ---------------------------
   Start server
   --------------------------- */
app.listen(PORT, () => {
  console.log(`Local KB server listening on port ${PORT}`);
  console.log(`KB entries: ${KB.length}`);
});
