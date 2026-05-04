// sources.js
module.exports = [
  {
    key: "unma",
    type: "rss",
    name: "UNMA",
    url: "https://www.unma.go.ug/alerts", // If no RSS, use page and parse HTML
    regionHint: "National",
    category: "weather",
  },
  {
    key: "maaif",
    type: "rss",
    name: "MAAIF",
    url: "https://www.agriculture.go.ug/feed/", // MAAIF WordPress RSS feed
    regionHint: "National",
    category: "government",
  },
  {
    key: "nilepost",
    type: "rss",
    name: "Nile Post Agriculture",
    url: "https://nilepost.co.ug/feed", // general feed; filter by agriculture keywords
    regionHint: "National",
    category: "news",
  },
  {
    key: "ein_uganda_agriculture",
    type: "rss",
    name: "EIN Agriculture Uganda",
    url: "https://agriculture.einnews.com/country/uganda/rss",
    regionHint: "National",
    category: "news",
  },
];
