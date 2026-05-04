// normalize.js
const cheerio = require("cheerio");

function toAlertSchema({
  id,
  title,
  summary,
  content,
  imageUrl,
  time,
  category,
  severity,
  region,
  sourceName,
  sourceUrl,
}) {
  return {
    id,
    title,
    summary,
    content,
    imageUrl,
    time,
    category, // "disease" | "government" | "weather" | "news"
    severity, // "info" | "warning" | "urgent"
    region,
    source: { name: sourceName, url: sourceUrl },
  };
}

function mapSeverityFromText(text = "") {
  const t = text.toLowerCase();
  if (t.includes("warning") || t.includes("watch") || t.includes("outbreak") || t.includes("severe")) {
    if (t.includes("severe") || t.includes("outbreak")) return "urgent";
    return "warning";
  }
  return "info";
}

function extractFirstImageFromHtml(html = "") {
  const $ = cheerio.load(html);
  const img = $("img").first().attr("src");
  return img || null;
}

function summarize(content = "", maxChars = 220) {
  const clean = content.replace(/\s+/g, " ").trim();
  return clean.length > maxChars ? clean.slice(0, maxChars) + "…" : clean;
}

module.exports = { toAlertSchema, mapSeverityFromText, extractFirstImageFromHtml, summarize };
