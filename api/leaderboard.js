import { DatabaseConfigError, getTopScores } from "../lib/leaderboard-store.js";

export default async function handler(req, res) {
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "method not allowed" });
  }

  try {
    const rows = await getTopScores(10);
    return res.status(200).json(rows);
  } catch (err) {
    console.error("leaderboard fetch failed:", err);
    const status = err instanceof DatabaseConfigError ? 503 : 500;
    return res.status(status).json({ error: err.message || "leaderboard unavailable" });
  }
}
