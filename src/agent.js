// LongTail Scout agent core: screens Solana pools + writes grounded memos.
// Every number in output traces to a named CoinGecko endpoint (see `sources`).
const cg = require("./coingecko");
const { scorePool } = require("./score");

const poolRow = (p, source) => {
  const s = scorePool(p);
  return { name: p.attributes?.name, pool: p.attributes?.address,
    createdAt: p.attributes?.pool_created_at, dex: p.relationships?.dex?.data?.id || null,
    baseToken: p.relationships?.base_token?.data?.id?.replace(/^solana_/, "") || null,
    ...s, source };
};

async function scout({ limit = 20 } = {}) {
  const [trending, fresh, markets] = await Promise.all([
    cg.get("/onchain/networks/solana/trending_pools"),
    cg.get("/onchain/networks/solana/new_pools?page=1"),
    cg.get("/coins/markets?vs_currency=usd&ids=solana&price_change_percentage=24h"),
  ]);
  const seen = new Set(), rows = [];
  for (const [data, src] of [[trending.data, "trending_pools"], [fresh.data, "new_pools"]])
    for (const p of data || []) {
      if (seen.has(p.attributes?.address)) continue;
      seen.add(p.attributes?.address); rows.push(poolRow(p, src));
    }
  rows.sort((a, b) => b.score - a.score);
  const sol = markets?.[0];
  return {
    generatedAt: new Date().toISOString(), network: "solana", apiKeyUsed: cg.hasKey,
    solContext: sol ? { priceUsd: sol.current_price, change24hPct: sol.price_change_percentage_24h,
      marketCapUsd: sol.market_cap, volume24hUsd: sol.total_volume } : null,
    counts: { screened: rows.length,
      pass: rows.filter(r => r.verdict === "PASS").length,
      watch: rows.filter(r => r.verdict === "WATCH").length,
      avoid: rows.filter(r => r.verdict === "AVOID").length },
    pools: rows.slice(0, limit),
    sources: ["GET /onchain/networks/solana/trending_pools",
              "GET /onchain/networks/solana/new_pools?page=1",
              "GET /coins/markets?ids=solana"],
    attribution: "Data by CoinGecko API. Scores/verdicts are LongTail Scout computations, not CoinGecko fields. Not financial advice.",
  };
}

// Grounded memo for one Solana token address. Key-only sections (token info,
// top holders) are attempted and reported as unavailable without a key —
// never filled with invented numbers.
async function memo(address) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) throw new Error("not a Solana address");
  const sections = {}, unavailable = [];
  const tryGet = async (name, path) => {
    try { sections[name] = await cg.get(path); }
    catch (e) { unavailable.push({ section: name, endpoint: path, error: e.message }); }
  };
  await Promise.all([
    tryGet("tokenInfo", `/onchain/networks/solana/tokens/${address}/info`),
    tryGet("token", `/onchain/networks/solana/tokens/${address}?include=top_pools`),
    tryGet("price", `/onchain/simple/networks/solana/token_price/${address}?include_24hr_change=true&include_24hr_vol=true`),
    tryGet("topHolders", `/onchain/networks/solana/tokens/${address}/top_holders`),
  ]);
  const info = sections.tokenInfo?.data?.attributes;
  const pools = (sections.token?.included || []).filter(i => i.type === "pool").map(p => poolRow(p, "token top_pools"));
  const flags = [];
  if (info?.mint_authority) flags.push(`mint authority still live: ${info.mint_authority}`);
  if (info?.freeze_authority) flags.push(`freeze authority still live: ${info.freeze_authority}`);
  if (info?.gt_score != null && info.gt_score < 50) flags.push(`low GT Score ${info.gt_score}`);
  return { address, generatedAt: new Date().toISOString(), apiKeyUsed: cg.hasKey,
    name: info?.name || null, symbol: info?.symbol || null, gtScore: info?.gt_score ?? null,
    holders: info?.holders ?? null, flags, topPools: pools, unavailable,
    verdict: unavailable.length && !pools.length ? "INSUFFICIENT DATA (needs Analyst API key)"
      : flags.length ? "WATCH — authority/score flags" : pools[0]?.verdict || "WATCH",
    attribution: "Data by CoinGecko API. Verdict is a LongTail Scout computation. Not financial advice." };
}
module.exports = { scout, memo };
