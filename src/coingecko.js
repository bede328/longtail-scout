// CoinGecko API client. With COINGECKO_API_KEY -> Pro base + x-cg-pro-api-key
// (Analyst hackathon key unlocks token info / top holders / megafilter).
// Without a key -> public base; pools/markets/trending endpoints still work,
// key-only endpoints return 401 and callers degrade gracefully (never fabricate).
const KEY = process.env.COINGECKO_API_KEY || "";
const BASE = KEY ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const fs = require("fs"), os = require("os"), pathMod = require("path");
const cache = new Map();
const diskFile = pathMod.join(os.tmpdir(), "longtail-scout-cache.json");
let disk = {}; try { disk = JSON.parse(fs.readFileSync(diskFile, "utf8")); } catch {}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(path, ttlMs = 120_000) {
  const hit = cache.get(path) || disk[path];
  if (hit && Date.now() - hit.at < ttlMs) return hit.data;
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(BASE + path, {
        headers: KEY ? { "x-cg-pro-api-key": KEY } : {},
        signal: AbortSignal.timeout(20_000),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const e = new Error(body?.status?.error_message || `HTTP ${res.status}`);
        e.status = res.status; e.path = path; throw e;
      }
      cache.set(path, { at: Date.now(), data: body });
      disk[path] = cache.get(path);
      try { fs.writeFileSync(diskFile, JSON.stringify(disk)); } catch {}
      return body;
    } catch (e) { lastErr = e; if (e.status === 401 && KEY) break; await sleep(1500 * (attempt + 1)); }
  }
  if (hit) return hit.data; // stale-but-real beats fabricated
  throw lastErr;
}
module.exports = { get, hasKey: !!KEY, BASE };
