import cors from "cors";
import express from "express";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { addScore, DatabaseConfigError, getTopScores } from "../lib/leaderboard-store.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = dirname(__dirname);

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(rootDir));


app.get("/api/leaderboard", async (req, res) => {
  try {
    const rows = await getTopScores(10);
    res.json(rows);
  } catch (err) {
    console.error("leaderboard fetch failed:", err);
    const status = err instanceof DatabaseConfigError ? 503 : 500;
    res.status(status).json({ error: err.message || "leaderboard unavailable" });
  }
});

app.post("/api/score", async (req, res) => {
  const name = String(req.body?.name ?? "").trim().slice(0, 24) || "mystery";
  const rawScore = Number(req.body?.score);
  if (!Number.isFinite(rawScore) || rawScore < 0) {
    return res.status(400).json({ error: "bad score" });
  }
  const score = Math.floor(rawScore);

  try {
    await addScore(name, score);
    res.json({ ok: true, name, score });
  } catch (err) {
    console.error("score save failed:", err);
    const status = err instanceof DatabaseConfigError ? 503 : 500;
    res.status(status).json({ error: err.message || "could not save score" });
  }
});


const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`chocolate server running on http://localhost:${port}`));
