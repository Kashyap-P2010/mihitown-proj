import crypto from "node:crypto";
import fs from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_FILE = process.env.LEADERBOARD_FILE || join(dirname(__dirname), "data", "leaderboard.json");
const REDIS_KEY = "choco:leaderboard";


export class DatabaseConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "DatabaseConfigError";
  }
}

function getRedisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ""), token };
}

async function redisCommand(config, args) {
  const res = await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(args)
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Redis request failed (${res.status}): ${text}`);
  }

  const body = await res.json();
  if (body.error) throw new Error(body.error);
  return body.result;
}


function loadLocalRows() {
  if (!fs.existsSync(DB_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error("leaderboard file corrupt, starting fresh:", err.message);
    return [];
  }
}

function saveLocalRows(rows) {
  fs.mkdirSync(dirname(DB_FILE), { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(rows, null, 2));
}


export async function getTopScores(limit = 10) {
  const redis = getRedisConfig();
  if (redis) {
    const raw = await redisCommand(redis, ["ZREVRANGE", REDIS_KEY, 0, Math.max(0, limit - 1), "WITHSCORES"]);
    const rows = [];
    for (let i = 0; i < raw.length; i += 2) {
      const score = Number(raw[i + 1]);
      let name = "mystery";
      let at = 0;
      try {
        const meta = JSON.parse(raw[i]);
        name = String(meta.name || "mystery");
        at = Number(meta.at) || 0;
      } catch (err) {
        console.warn("malformed leaderboard entry:", err.message);
        name = String(raw[i]);
      }
      rows.push({ name, score, at });
    }
    return rows;
  }

  if (process.env.VERCEL) {
    throw new DatabaseConfigError("Leaderboard database not configured. Connect Upstash Redis in Vercel.");
  }

  return loadLocalRows()
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export async function addScore(name, score) {
  const entry = {
    name,
    score,
    at: Date.now()
  };

  const redis = getRedisConfig();
  if (redis) {
    const member = JSON.stringify({
      name: entry.name,
      at: entry.at,
      id: crypto.randomUUID().slice(0, 8)
    });
    await redisCommand(redis, ["ZADD", REDIS_KEY, entry.score, member]);
    return entry;
  }

  if (process.env.VERCEL) {
    throw new DatabaseConfigError("Leaderboard database not configured. Connect Upstash Redis in Vercel.");
  }

  const rows = loadLocalRows();
  rows.push(entry);
  saveLocalRows(rows);
  return entry;
}
