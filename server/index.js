import express from "express";
import cors from "cors";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB = process.env.LEADERBOARD_FILE || join(dirname(__dirname), "data", "leaderboard.json");

// --- simple file-backed storage (swap for a real DB later) ---
function load() {
  try {
    if (fs.existsSync(DB)) return JSON.parse(fs.readFileSync(DB, "utf8"));
  } catch (e) {
    console.error("leaderboard file corrupt, starting fresh:", e.message);
  }
  return [];
}

function save(rows) {
  fs.mkdirSync(dirname(DB), { recursive: true });
  fs.writeFileSync(DB, JSON.stringify(rows, null, 2));
}

const app = express();
app.use(cors());
app.use(express.json());

// serve the static site (index.html, chocolate.html, style.css, ...)
app.use(express.static(dirname(__dirname)));

// GET current leaderboard (top 10 by score)
app.get("/api/leaderboard", (req, res) => {
  const rows = load()
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
  res.json(rows);
});

// POST a new score: { name, score }
app.post("/api/score", (req, res) => {
  const name = String(req.body?.name ?? "").trim().slice(0, 24) || "mystery";
  const score = Math.max(0, Math.floor(Number(req.body?.score) || 0));
  if (!Number.isFinite(score)) return res.status(400).json({ error: "bad score" });
  const rows = load();
  rows.push({ name, score, at: Date.now() });
  save(rows);
  res.json({ ok: true, name, score });
});

// clock-sync endpoint the existing index.html already expects
app.get("/api/time", (req, res) => {
  res.json({ now: Date.now(), target: new Date("2032-12-29T03:00:00-05:00").getTime() });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`chocolate server running on http://localhost:${port}`));
