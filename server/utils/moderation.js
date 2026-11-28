const BAD_WORDS = [
  "fuck", "shit", "bitch", "bastard", "asshole", "slut", "dick",
  "madarchod", "bhenchod", "chutiya", "gandu", "randi", "harami", "kamina",
];
const SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly"];
const BAD_TLDS = [".xyz", ".top", ".click", ".zip", ".tk", ".ru"];

const normalize = (t) =>
  t.toLowerCase()
    .replace(/[@4]/g, "a").replace(/[1!]/g, "i")
    .replace(/0/g, "o").replace(/\$/g, "s");

// null = sab theek, warna error message
export const checkContent = (text) => {
  // 1. abusive words
  const n = normalize(text);
  for (const w of BAD_WORDS) {
    if (new RegExp(`\\b${w}\\b`).test(n)) {
      return "Abusive language is not allowed";
    }
  }
  // 2. repeated special characters (!!!!!, ?????)
  if (/([^\p{L}\p{N}\s])\1{4,}/u.test(text)) {
    return "Too many repeated special characters";
  }
  // 3. same character ya same word bahut baar
  if (/(.)\1{9,}/u.test(text)) return "Spam detected (repeated characters)";
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const freq = {};
  for (const w of words) {
    freq[w] = (freq[w] || 0) + 1;
    if (words.length >= 5 && freq[w] >= 5) return "Spam detected (repeated words)";
  }
  // 4. excessive emojis
  const emojis = text.match(/\p{Extended_Pictographic}/gu) || [];
  const nonSpace = text.replace(/\s/g, "").length;
  if (emojis.length > 10 || (emojis.length >= 5 && emojis.length / nonSpace > 0.5)) {
    return "Too many emojis";
  }
  // 5. malicious / spam links
  const links = text.match(/(https?:\/\/|www\.)\S+/gi) || [];
  if (links.length > 2) return "Too many links";
  for (const l of links) {
    try {
      const u = new URL(l.startsWith("www.") ? "http://" + l : l);
      const host = u.hostname.toLowerCase();
      if (
        SHORTENERS.includes(host) ||
        BAD_TLDS.some((t) => host.endsWith(t)) ||
        /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
        u.username
      ) {
        return "Suspicious link blocked";
      }
    } catch {
      return "Invalid link blocked";
    }
  }
  return null;
};

export const extractMentions = (text) =>
  [...new Set((text.match(/@([\w.]+)/g) || []).map((m) => m.slice(1)))];