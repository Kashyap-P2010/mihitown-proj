import { addScore, DatabaseConfigError } from "../lib/leaderboard-store.js";

function parseBody(raw) {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch (err) {
      console.warn("invalid json body:", err.message);
      return {};
    }
  }
  return raw;
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method not allowed" });
  }

  const body = parseBody(req.body);
  const name = String(body?.name ?? "").trim().slice(0, 24) || "mystery";
  const rawScore = Number(body?.score);
  if (!Number.isFinite(rawScore) || rawScore < 0) {
    return res.status(400).json({ error: "bad score" });
  }
  const score = Math.floor(rawScore);

  try {
    await addScore(name, score);
    return res.status(200).json({ ok: true, name, score });
  } catch (err) {
    console.error("score save failed:", err);
    const status = err instanceof DatabaseConfigError ? 503 : 500;
    return res.status(status).json({ error: err.message || "could not save score" });
  }
}
